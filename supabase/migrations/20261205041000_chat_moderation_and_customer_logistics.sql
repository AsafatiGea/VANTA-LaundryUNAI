-- Additive extension. Existing rows and message bodies remain intact.
alter table public.chat_messages
  add column if not exists is_deleted boolean not null default false,
  add column if not exists edited_at timestamptz,
  add column if not exists edited_by uuid references auth.users(id),
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references auth.users(id);

create table if not exists public.chat_message_audit (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id),
  action text not null check (action in ('edit','delete')),
  old_content text,
  actor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.chat_message_audit enable row level security;
drop policy if exists chat_message_audit_admin_read on public.chat_message_audit;
create policy chat_message_audit_admin_read on public.chat_message_audit for select to authenticated using (public.is_vanta_admin());
revoke all on public.chat_message_audit from anon,authenticated;
grant select on public.chat_message_audit to authenticated;

create or replace function public.chat_delete_message(p_message_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_message public.chat_messages%rowtype; v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Sesi login diperlukan'; end if;
  select * into v_message from public.chat_messages where id=p_message_id for update;
  if not found or not public.can_access_chat_conversation(v_message.conversation_id) then raise exception 'Pesan tidak ditemukan atau akses ditolak'; end if;
  if not public.is_vanta_admin() and v_message.sender_id <> v_actor then raise exception 'Anda hanya dapat menghapus pesan sendiri'; end if;
  if v_message.is_deleted then return; end if;
  insert into public.chat_message_audit(message_id,action,old_content,actor_id) values(p_message_id,'delete',v_message.content,v_actor);
  update public.chat_messages set content=null,is_deleted=true,deleted_at=now(),deleted_by=v_actor where id=p_message_id;
end; $$;

create or replace function public.chat_edit_message(p_message_id uuid,p_content text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_message public.chat_messages%rowtype; v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Sesi login diperlukan'; end if;
  if not public.is_vanta_admin() then raise exception 'Hanya Admin dapat mengedit pesan'; end if;
  if nullif(trim(p_content),'') is null or char_length(p_content)>4000 then raise exception 'Isi pesan wajib diisi dan maksimal 4000 karakter'; end if;
  select * into v_message from public.chat_messages where id=p_message_id for update;
  if not found then raise exception 'Pesan tidak ditemukan'; end if;
  if v_message.is_deleted then raise exception 'Pesan yang dihapus tidak dapat diedit'; end if;
  insert into public.chat_message_audit(message_id,action,old_content,actor_id) values(p_message_id,'edit',v_message.content,v_actor);
  update public.chat_messages set content=trim(p_content),edited_at=now(),edited_by=v_actor where id=p_message_id;
end; $$;
revoke all on function public.chat_delete_message(uuid) from public,anon;
revoke all on function public.chat_edit_message(uuid,text) from public,anon;
grant execute on function public.chat_delete_message(uuid) to authenticated;
grant execute on function public.chat_edit_message(uuid,text) to authenticated;

create or replace function public.chat_message_sender_identity(p_conversation_id uuid)
returns table(sender_id uuid,display_name text,email text,role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.can_access_chat_conversation(p_conversation_id) then raise exception 'Akses percakapan ditolak'; end if;
  return query
  select distinct m.sender_id,
    coalesce(nullif(sp.display_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),split_part(coalesce(u.email,''),'@',1)),
    case when m.sender_role in ('staff','admin') or public.is_vanta_staff() then u.email else null end,
    m.sender_role
  from public.chat_messages m join auth.users u on u.id=m.sender_id
  left join public.staff_profiles sp on sp.user_id=u.id where m.conversation_id=p_conversation_id;
end; $$;
revoke all on function public.chat_message_sender_identity(uuid) from public,anon;
grant execute on function public.chat_message_sender_identity(uuid) to authenticated;

create table if not exists public.operational_pricing (
  singleton boolean primary key default true check (singleton),
  pickup_fee numeric not null default 2000 check (pickup_fee>=0),
  delivery_fee numeric not null default 2000 check (delivery_fee>=0),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.operational_pricing enable row level security;
drop policy if exists operational_pricing_read_authenticated on public.operational_pricing;
create policy operational_pricing_read_authenticated on public.operational_pricing for select to authenticated using (true);
insert into public.operational_pricing(singleton,pickup_fee,delivery_fee) values(true,2000,2000) on conflict(singleton) do nothing;
revoke insert,update,delete on public.operational_pricing from anon,authenticated;
grant select on public.operational_pricing to authenticated;

create or replace function public.admin_set_operational_pricing(p_pickup_fee numeric,p_delivery_fee numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_vanta_admin() then raise exception 'Hanya Admin dapat mengubah tarif logistik'; end if;
  if p_pickup_fee<0 or p_delivery_fee<0 then raise exception 'Tarif tidak boleh negatif'; end if;
  update public.operational_pricing set pickup_fee=p_pickup_fee,delivery_fee=p_delivery_fee,updated_at=now(),updated_by=auth.uid() where singleton=true;
end; $$;
revoke all on function public.admin_set_operational_pricing(numeric,numeric) from public,anon;
grant execute on function public.admin_set_operational_pricing(numeric,numeric) to authenticated;

alter table public.fulfillment_requests
  add column if not exists pickup_method text not null default 'self_dropoff',
  add column if not exists return_method text not null default 'self_pickup',
  add column if not exists pickup_fee numeric not null default 0,
  add column if not exists delivery_fee numeric not null default 0;

create or replace function public.customer_create_laundry_request(
  p_service_code text,p_weight_kg numeric,p_items jsonb,p_note text,
  p_pickup_method text,p_return_method text,p_pickup_address text,
  p_pickup_window_start timestamptz,p_delivery_address text,p_delivery_window_start timestamptz
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid:=auth.uid(); v_phone text; v_ticket_id uuid; v_pickup_fee numeric:=0; v_delivery_fee numeric:=0;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  select coalesce(nullif(trim(u.raw_user_meta_data->>'phone'),''),nullif(trim(u.phone),'')) into v_phone from auth.users u where u.id=v_user_id;
  if nullif(trim(v_phone),'') is null then raise exception 'Nomor telepon belum ada di profil. Lengkapi profil terlebih dahulu.'; end if;
  if p_pickup_method not in ('staff_pickup','self_dropoff') or p_return_method not in ('staff_delivery','self_pickup') then raise exception 'Pilihan logistik tidak valid'; end if;
  if p_pickup_method='staff_pickup' and (nullif(trim(p_pickup_address),'') is null or p_pickup_window_start is null) then raise exception 'Alamat dan jadwal penjemputan wajib diisi'; end if;
  if p_return_method='staff_delivery' and (nullif(trim(p_delivery_address),'') is null or p_delivery_window_start is null) then raise exception 'Alamat dan jadwal pengantaran wajib diisi'; end if;
  select case when p_pickup_method='staff_pickup' then pickup_fee else 0 end,case when p_return_method='staff_delivery' then delivery_fee else 0 end into v_pickup_fee,v_delivery_fee from public.operational_pricing where singleton=true;
  v_ticket_id:=public.customer_create_order_request(p_service_code,p_weight_kg,coalesce(p_items,'[]'::jsonb),p_note,v_phone);
  update public.tickets set extra_fee=extra_fee+v_pickup_fee+v_delivery_fee,total_amount=total_amount+v_pickup_fee+v_delivery_fee,updated_at=now() where id=v_ticket_id;
  update public.order_quotes set amount=amount+v_pickup_fee+v_delivery_fee where ticket_id=v_ticket_id and status='requested';
  insert into public.fulfillment_requests(ticket_id,pickup_method,return_method,pickup_fee,delivery_fee,pickup_address,pickup_window_start,pickup_status,delivery_address,delivery_window_start,delivery_status,updated_by)
  values(v_ticket_id,p_pickup_method,p_return_method,v_pickup_fee,v_delivery_fee,nullif(trim(p_pickup_address),''),p_pickup_window_start,case when p_pickup_method='staff_pickup' then 'requested' else 'not_requested' end,nullif(trim(p_delivery_address),''),p_delivery_window_start,case when p_return_method='staff_delivery' then 'scheduled' else 'not_requested' end,v_user_id);
  return v_ticket_id;
end; $$;
revoke all on function public.customer_create_laundry_request(text,numeric,jsonb,text,text,text,text,timestamptz,text,timestamptz) from public,anon;
grant execute on function public.customer_create_laundry_request(text,numeric,jsonb,text,text,text,text,timestamptz,text,timestamptz) to authenticated;

create or replace function public.customer_respond_order_quote(p_quote_id uuid,p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid:=auth.uid(); v_ticket_id uuid; v_amount numeric;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  select q.ticket_id,q.amount into v_ticket_id,v_amount from public.order_quotes q join public.tickets t on t.id=q.ticket_id
  where q.id=p_quote_id and t.user_id=v_user_id and q.status='offered' and (q.expires_at is null or q.expires_at>now()) for update of q;
  if not found then raise exception 'Penawaran tidak ditemukan atau sudah kedaluwarsa'; end if;
  update public.order_quotes set status=case when p_accept then 'accepted' else 'rejected' end,responded_at=now() where id=p_quote_id;
  if p_accept then
    update public.tickets set total_amount=v_amount,subtotal=greatest(v_amount-extra_fee,0),ticket_code=null,status='Menunggu Pembayaran',updated_at=now() where id=v_ticket_id and payment_status<>'Lunas';
    insert into public.ticket_events(ticket_id,status,changed_by) values(v_ticket_id,'Menunggu Pembayaran',v_user_id);
  end if;
end; $$;
revoke all on function public.customer_respond_order_quote(uuid,boolean) from public,anon;
grant execute on function public.customer_respond_order_quote(uuid,boolean) to authenticated;
