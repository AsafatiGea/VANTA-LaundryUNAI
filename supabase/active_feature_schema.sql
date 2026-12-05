-- Feature schema snapshot from the remote catalog after migrations
-- 20261205033106 and 20261205033904. Later function changes are in the
-- timestamped migrations. This file is for inspection; replay migrations instead.
set search_path = public;

create table if not exists public.customer_ratings (
  id uuid default gen_random_uuid() not null,
  ticket_id uuid not null,
  user_id uuid not null,
  rating smallint not null,
  comment text,
  created_at timestamp with time zone default now() not null,
  constraint customer_ratings_comment_check CHECK (((comment IS NULL) OR (char_length(comment) <= 1000))),
  constraint customer_ratings_pkey PRIMARY KEY (id),
  constraint customer_ratings_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
  constraint customer_ratings_ticket_id_key UNIQUE (ticket_id)
);
alter table public.customer_ratings add constraint customer_ratings_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE;
alter table public.customer_ratings add constraint customer_ratings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

create table if not exists public.fulfillment_requests (
  ticket_id uuid not null,
  pickup_address text,
  pickup_notes text,
  pickup_window_start timestamp with time zone,
  pickup_status text default 'not_requested'::text not null,
  delivery_address text,
  delivery_notes text,
  delivery_window_start timestamp with time zone,
  delivery_status text default 'not_requested'::text not null,
  staff_notes text,
  updated_at timestamp with time zone default now() not null,
  updated_by uuid,
  constraint fulfillment_requests_delivery_status_check CHECK ((delivery_status = ANY (ARRAY['not_requested'::text, 'scheduled'::text, 'out_for_delivery'::text, 'delivered'::text]))),
  constraint fulfillment_requests_pickup_status_check CHECK ((pickup_status = ANY (ARRAY['not_requested'::text, 'requested'::text, 'scheduled'::text, 'collected'::text]))),
  constraint fulfillment_requests_pkey PRIMARY KEY (ticket_id)
);
alter table public.fulfillment_requests add constraint fulfillment_requests_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE;
alter table public.fulfillment_requests add constraint fulfillment_requests_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);

create table if not exists public.order_quotes (
  id uuid default gen_random_uuid() not null,
  ticket_id uuid not null,
  version integer not null,
  amount numeric not null,
  note text,
  status text default 'requested'::text not null,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  expires_at timestamp with time zone,
  responded_at timestamp with time zone,
  constraint order_quotes_amount_check CHECK ((amount >= (0)::numeric)),
  constraint order_quotes_pkey PRIMARY KEY (id),
  constraint order_quotes_status_check CHECK ((status = ANY (ARRAY['requested'::text, 'offered'::text, 'accepted'::text, 'rejected'::text, 'expired'::text]))),
  constraint order_quotes_ticket_id_version_key UNIQUE (ticket_id, version),
  constraint order_quotes_version_check CHECK ((version > 0))
);
alter table public.order_quotes add constraint order_quotes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
alter table public.order_quotes add constraint order_quotes_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS customer_ratings_ticket_id_key ON public.customer_ratings USING btree (ticket_id);
CREATE INDEX IF NOT EXISTS customer_ratings_user_created_idx ON public.customer_ratings USING btree (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS fulfillment_delivery_status_idx ON public.fulfillment_requests USING btree (delivery_status, delivery_window_start);
CREATE INDEX IF NOT EXISTS fulfillment_pickup_status_idx ON public.fulfillment_requests USING btree (pickup_status, pickup_window_start);
CREATE UNIQUE INDEX IF NOT EXISTS order_quotes_ticket_id_version_key ON public.order_quotes USING btree (ticket_id, version);
CREATE INDEX IF NOT EXISTS order_quotes_ticket_latest_idx ON public.order_quotes USING btree (ticket_id, version DESC);

alter table public.customer_ratings enable row level security;
alter table public.fulfillment_requests enable row level security;
alter table public.order_quotes enable row level security;

create policy customer_ratings_read_participants on public.customer_ratings for select to authenticated using ((is_vanta_staff() OR (user_id = ( SELECT auth.uid() AS uid))));
create policy fulfillment_read_participants on public.fulfillment_requests for select to authenticated using ((is_vanta_staff() OR is_vanta_ticket_owner(ticket_id)));
create policy order_quotes_read_participants on public.order_quotes for select to authenticated using ((is_vanta_staff() OR is_vanta_ticket_owner(ticket_id)));

CREATE OR REPLACE FUNCTION public.customer_confirm_receipt(p_ticket_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  if not exists(
    select 1 from public.tickets t
    where t.id=p_ticket_id and t.user_id=v_user_id
      and t.status in ('Selesai','Siap Diambil')
      and (not exists(select 1 from public.fulfillment_requests f where f.ticket_id=t.id and f.delivery_status<>'not_requested')
        or exists(select 1 from public.fulfillment_requests f where f.ticket_id=t.id and f.delivery_status='delivered'))
      and (not exists(select 1 from public.fulfillment_requests f where f.ticket_id=t.id and f.pickup_status<>'not_requested')
        or exists(select 1 from public.fulfillment_requests f where f.ticket_id=t.id and f.pickup_status='collected'))
  ) then raise exception 'Pesanan belum siap dikonfirmasi';
  end if;
  update public.tickets set status='Diambil',updated_at=now() where id=p_ticket_id;
  insert into public.ticket_events(ticket_id,status,changed_by)
  values(p_ticket_id,'Diambil',v_user_id);
end;
$function$


CREATE OR REPLACE FUNCTION public.customer_create_order_request(p_service_code text, p_weight_kg numeric, p_items jsonb DEFAULT '[]'::jsonb, p_note text DEFAULT NULL::text, p_phone text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_ticket_id uuid;
  v_price numeric;
  v_item jsonb;
  v_item_code text;
  v_quantity integer;
  v_item_id uuid;
  v_item_name text;
  v_variant text;
  v_unit_price numeric;
  v_line_total numeric;
  v_items_total numeric := 0;
  v_base numeric;
  v_total numeric;
  v_version integer;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  if p_weight_kg is null or p_weight_kg <= 0 then raise exception 'Berat harus lebih dari 0 kg'; end if;
  if p_note is not null and char_length(p_note) > 160 then raise exception 'Catatan maksimal 160 karakter'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Daftar item tidak valid'; end if;
  if nullif(trim(p_phone), '') is null then raise exception 'Nomor telepon wajib diisi'; end if;

  select sc.price_per_kg into v_price
  from public.service_catalog sc
  where sc.service_code = upper(trim(p_service_code)) and sc.active = true;
  if not found or v_price is null then raise exception 'Layanan tidak tersedia'; end if;

  v_base := p_weight_kg * v_price;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_item_code := upper(trim(v_item->>'item_code'));
    if v_item_code is null or v_item_code = '' then raise exception 'Kode item wajib diisi'; end if;
    if coalesce(v_item->>'quantity','') !~ '^[1-9][0-9]*$' then raise exception 'Jumlah item tidak valid'; end if;
    v_quantity := (v_item->>'quantity')::integer;
    select ic.id, ic.item_name, ic.variant, ic.price
      into v_item_id, v_item_name, v_variant, v_unit_price
    from public.item_catalog ic
    where ic.item_code = v_item_code and ic.active = true;
    if not found then raise exception 'Item tidak tersedia: %', v_item_code; end if;
    v_line_total := v_unit_price * v_quantity;
    v_items_total := v_items_total + v_line_total;
  end loop;
  v_total := v_base + v_items_total;

  insert into public.tickets (
    ticket_code,status,created_at,updated_at,created_by,customer_name,customer_phone,
    weight_kg,service_code,subtotal,extra_fee,discount,total_amount,payment_status,
    user_id,customer_email,note
  )
  select null,'Menunggu Pembayaran',now(),now(),v_user_id,
    coalesce(nullif(trim(au.raw_user_meta_data->>'full_name'),''),split_part(au.email,'@',1)),
    trim(p_phone),p_weight_kg,upper(trim(p_service_code)),v_total,0,0,v_total,
    'Belum Bayar',v_user_id,au.email,p_note
  from auth.users au where au.id = v_user_id
  returning id into v_ticket_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_item_code := upper(trim(v_item->>'item_code'));
    v_quantity := (v_item->>'quantity')::integer;
    select ic.item_name, ic.variant, ic.price
      into v_item_name, v_variant, v_unit_price
    from public.item_catalog ic where ic.item_code = v_item_code and ic.active = true;
    insert into public.ticket_items(ticket_id,item_type,item_name,variant,quantity,unit_price,line_total,notes)
    values(v_ticket_id,v_item_code,v_item_name,v_variant,v_quantity,v_unit_price,
      v_unit_price*v_quantity,null);
  end loop;

  select coalesce(max(q.version),0)+1 into v_version
  from public.order_quotes q where q.ticket_id = v_ticket_id;
  insert into public.order_quotes(ticket_id,version,amount,status)
  values(v_ticket_id,v_version,v_total,'requested');
  insert into public.ticket_events(ticket_id,status,changed_by)
  values(v_ticket_id,'Menunggu Pembayaran',v_user_id);
  return v_ticket_id;
end;
$function$


CREATE OR REPLACE FUNCTION public.customer_rate_order(p_ticket_id uuid, p_rating integer, p_comment text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_id uuid;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  if p_rating not between 1 and 5 then raise exception 'Rating harus bernilai 1 sampai 5'; end if;
  if p_comment is not null and char_length(p_comment)>1000 then raise exception 'Komentar maksimal 1000 karakter'; end if;
  if not exists(select 1 from public.tickets t where t.id=p_ticket_id and t.user_id=v_user_id and t.status='Diambil') then
    raise exception 'Rating hanya tersedia setelah cucian diterima';
  end if;
  insert into public.customer_ratings(ticket_id,user_id,rating,comment)
  values(p_ticket_id,v_user_id,p_rating,p_comment)
  on conflict(ticket_id) do update set rating=excluded.rating,comment=excluded.comment
  returning id into v_id;
  return v_id;
end;
$function$


CREATE OR REPLACE FUNCTION public.customer_request_fulfillment(p_ticket_id uuid, p_pickup boolean, p_pickup_address text, p_pickup_notes text, p_pickup_window_start timestamp with time zone, p_delivery boolean, p_delivery_address text, p_delivery_notes text, p_delivery_window_start timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  if not exists(select 1 from public.tickets t where t.id=p_ticket_id and t.user_id=v_user_id and t.deleted_at is null) then
    raise exception 'Pesanan tidak ditemukan';
  end if;
  if not exists(select 1 from public.order_quotes q where q.ticket_id=p_ticket_id and q.status='accepted') then
    raise exception 'Setujui penawaran terlebih dahulu';
  end if;
  if not p_pickup and not p_delivery then raise exception 'Pilih penjemputan atau pengantaran'; end if;
  if p_pickup and nullif(trim(p_pickup_address),'') is null then raise exception 'Alamat penjemputan wajib diisi'; end if;
  if p_delivery and nullif(trim(p_delivery_address),'') is null then raise exception 'Alamat pengantaran wajib diisi'; end if;

  insert into public.fulfillment_requests(
    ticket_id,pickup_address,pickup_notes,pickup_window_start,pickup_status,
    delivery_address,delivery_notes,delivery_window_start,delivery_status,updated_by
  ) values(
    p_ticket_id,case when p_pickup then trim(p_pickup_address) end,p_pickup_notes,p_pickup_window_start,
    case when p_pickup then 'requested' else 'not_requested' end,
    case when p_delivery then trim(p_delivery_address) end,p_delivery_notes,p_delivery_window_start,
    case when p_delivery then 'scheduled' else 'not_requested' end,v_user_id
  )
  on conflict(ticket_id) do update set
    pickup_address=excluded.pickup_address,pickup_notes=excluded.pickup_notes,
    pickup_window_start=excluded.pickup_window_start,
    pickup_status=case when excluded.pickup_status='not_requested' then 'not_requested' else 'requested' end,
    delivery_address=excluded.delivery_address,delivery_notes=excluded.delivery_notes,
    delivery_window_start=excluded.delivery_window_start,
    delivery_status=case when excluded.delivery_status='not_requested' then 'not_requested' else 'scheduled' end,
    updated_at=now(),updated_by=v_user_id;
end;
$function$


CREATE OR REPLACE FUNCTION public.customer_respond_order_quote(p_quote_id uuid, p_accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_ticket_id uuid;
  v_amount numeric;
  v_ticket_code text;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  select q.ticket_id,q.amount into v_ticket_id,v_amount
  from public.order_quotes q
  join public.tickets t on t.id=q.ticket_id
  where q.id=p_quote_id and t.user_id=v_user_id and q.status='offered'
    and (q.expires_at is null or q.expires_at > now())
  for update of q;
  if not found then raise exception 'Penawaran tidak ditemukan atau sudah kedaluwarsa'; end if;

  update public.order_quotes set status=case when p_accept then 'accepted' else 'rejected' end,
    responded_at=now() where id=p_quote_id;

  if p_accept then
    loop
      v_ticket_code := 'VNT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
      exit when not exists(select 1 from public.tickets where ticket_code=v_ticket_code);
    end loop;
    update public.tickets set total_amount=v_amount,subtotal=v_amount,ticket_code=v_ticket_code,
      updated_at=now() where id=v_ticket_id;
  end if;
end;
$function$


CREATE OR REPLACE FUNCTION public.customer_set_whatsapp_consent(p_ticket_id uuid, p_phone text, p_opt_in boolean, p_consent_version text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_id uuid;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  if not exists(select 1 from public.tickets t where t.id=p_ticket_id and t.user_id=v_user_id) then
    raise exception 'Pesanan tidak ditemukan';
  end if;
  if p_opt_in and (nullif(trim(p_phone),'') is null or nullif(trim(p_consent_version),'') is null) then
    raise exception 'Nomor dan teks persetujuan diperlukan';
  end if;
  insert into public.notification_preferences(
    ticket_id,phone,whatsapp_opt_in,consent_text_version,consent_at,withdrawn_at
  ) values(
    p_ticket_id,nullif(trim(p_phone),''),p_opt_in,p_consent_version,
    case when p_opt_in then now() end,case when p_opt_in then null else now() end
  ) returning id into v_id;
  return v_id;
end;
$function$


CREATE OR REPLACE FUNCTION public.staff_schedule_fulfillment(p_ticket_id uuid, p_pickup_window_start timestamp with time zone DEFAULT NULL::timestamp with time zone, p_delivery_window_start timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  update public.fulfillment_requests
  set pickup_window_start=coalesce(p_pickup_window_start,pickup_window_start),
      delivery_window_start=coalesce(p_delivery_window_start,delivery_window_start),
      updated_at=now(),updated_by=auth.uid()
  where ticket_id=p_ticket_id;
  if not found then raise exception 'Permintaan logistik tidak ditemukan'; end if;
end;
$function$


CREATE OR REPLACE FUNCTION public.staff_submit_order_quote(p_ticket_id uuid, p_amount numeric, p_note text DEFAULT NULL::text, p_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_quote_id uuid;
  v_version integer;
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nilai penawaran harus lebih dari nol'; end if;
  if p_note is not null and char_length(p_note) > 1000 then raise exception 'Catatan maksimal 1000 karakter'; end if;
  if not exists (select 1 from public.tickets t where t.id=p_ticket_id and t.user_id is not null and t.deleted_at is null) then
    raise exception 'Permintaan pesanan tidak ditemukan';
  end if;

  update public.order_quotes
    set status='expired'
    where ticket_id=p_ticket_id and status='offered';

  update public.order_quotes
    set amount=p_amount,note=p_note,status='offered',created_by=auth.uid(),
        created_at=now(),expires_at=p_expires_at,responded_at=null
    where id = (
      select q.id from public.order_quotes q
      where q.ticket_id=p_ticket_id and q.status='requested'
      order by q.version desc limit 1
    )
    returning id into v_quote_id;

  if v_quote_id is null then
    select coalesce(max(q.version),0)+1 into v_version
    from public.order_quotes q where q.ticket_id=p_ticket_id;
    insert into public.order_quotes(ticket_id,version,amount,note,status,created_by,expires_at)
    values(p_ticket_id,v_version,p_amount,p_note,'offered',auth.uid(),p_expires_at)
    returning id into v_quote_id;
  end if;
  return v_quote_id;
end;
$function$


CREATE OR REPLACE FUNCTION public.staff_update_fulfillment_status(p_ticket_id uuid, p_pickup_status text, p_delivery_status text, p_staff_notes text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  if p_pickup_status not in ('not_requested','requested','scheduled','collected') then raise exception 'Status jemput tidak valid'; end if;
  if p_delivery_status not in ('not_requested','scheduled','out_for_delivery','delivered') then raise exception 'Status antar tidak valid'; end if;
  if p_staff_notes is not null and char_length(p_staff_notes)>1000 then raise exception 'Catatan maksimal 1000 karakter'; end if;
  update public.fulfillment_requests
  set pickup_status=p_pickup_status,delivery_status=p_delivery_status,
      staff_notes=p_staff_notes,updated_at=now(),updated_by=auth.uid()
  where ticket_id=p_ticket_id;
  if not found then raise exception 'Permintaan logistik tidak ditemukan'; end if;
end;
$function$


revoke execute on function public.customer_create_order_request(text,numeric,jsonb,text,text) from public, anon;
revoke execute on function public.staff_submit_order_quote(uuid,numeric,text,timestamptz) from public, anon;
revoke execute on function public.customer_respond_order_quote(uuid,boolean) from public, anon;
revoke execute on function public.customer_request_fulfillment(uuid,boolean,text,text,timestamptz,boolean,text,text,timestamptz) from public, anon;
revoke execute on function public.staff_update_fulfillment_status(uuid,text,text,text) from public, anon;
revoke execute on function public.customer_confirm_receipt(uuid) from public, anon;
revoke execute on function public.customer_rate_order(uuid,integer,text) from public, anon;
revoke execute on function public.customer_set_whatsapp_consent(uuid,text,boolean,text) from public, anon;
revoke execute on function public.staff_schedule_fulfillment(uuid,timestamptz,timestamptz) from public, anon;
grant execute on function public.customer_create_order_request(text,numeric,jsonb,text,text) to authenticated;
grant execute on function public.staff_submit_order_quote(uuid,numeric,text,timestamptz) to authenticated;
grant execute on function public.customer_respond_order_quote(uuid,boolean) to authenticated;
grant execute on function public.customer_request_fulfillment(uuid,boolean,text,text,timestamptz,boolean,text,text,timestamptz) to authenticated;
grant execute on function public.staff_update_fulfillment_status(uuid,text,text,text) to authenticated;
grant execute on function public.customer_confirm_receipt(uuid) to authenticated;
grant execute on function public.customer_rate_order(uuid,integer,text) to authenticated;
grant execute on function public.customer_set_whatsapp_consent(uuid,text,boolean,text) to authenticated;
grant execute on function public.staff_schedule_fulfillment(uuid,timestamptz,timestamptz) to authenticated;

