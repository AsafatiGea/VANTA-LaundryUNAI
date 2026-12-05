CREATE OR REPLACE FUNCTION public.staff_schedule_fulfillment(p_ticket_id uuid, p_pickup_window_start timestamp with time zone DEFAULT NULL::timestamp with time zone, p_delivery_window_start timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_ticket_code text;
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  update public.fulfillment_requests set
    pickup_window_start=coalesce(p_pickup_window_start,pickup_window_start),
    delivery_window_start=coalesce(p_delivery_window_start,delivery_window_start),
    updated_at=now(),updated_by=auth.uid()
  where ticket_id=p_ticket_id;
  if not found then raise exception 'Permintaan logistik tidak ditemukan'; end if;
  select user_id,ticket_code into v_user_id,v_ticket_code from public.tickets where id=p_ticket_id;
  if v_user_id is not null then
    insert into public.notifications(user_id,ticket_id,ticket_code,title,description,category)
    values(v_user_id,p_ticket_id,v_ticket_code,'Jadwal logistik diperbarui',
      'Staff memperbarui jadwal penjemputan/pengantaran pesanan.','Pesanan');
  end if;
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
  v_user_id uuid;
  v_ticket_code text;
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Nilai penawaran harus lebih dari nol'; end if;
  if p_note is not null and char_length(p_note)>1000 then raise exception 'Catatan maksimal 1000 karakter'; end if;
  select user_id,ticket_code into v_user_id,v_ticket_code
  from public.tickets where id=p_ticket_id and user_id is not null and deleted_at is null;
  if not found then raise exception 'Permintaan pesanan tidak ditemukan'; end if;

  update public.order_quotes set status='expired'
  where ticket_id=p_ticket_id and status='offered';
  update public.order_quotes set amount=p_amount,note=p_note,status='offered',
    created_by=auth.uid(),created_at=now(),expires_at=p_expires_at,responded_at=null
  where id=(select q.id from public.order_quotes q where q.ticket_id=p_ticket_id and q.status='requested' order by q.version desc limit 1)
  returning id into v_quote_id;

  if v_quote_id is null then
    select coalesce(max(q.version),0)+1 into v_version from public.order_quotes q where q.ticket_id=p_ticket_id;
    insert into public.order_quotes(ticket_id,version,amount,note,status,created_by,expires_at)
    values(p_ticket_id,v_version,p_amount,p_note,'offered',auth.uid(),p_expires_at)
    returning id into v_quote_id;
  end if;

  insert into public.notifications(user_id,ticket_id,ticket_code,title,description,category)
  values(v_user_id,p_ticket_id,v_ticket_code,'Penawaran harga tersedia',
    'Staff mengirim penawaran sebesar Rp '||to_char(p_amount,'FM999G999G999G990'),
    'Pesanan');
  return v_quote_id;
end;
$function$


CREATE OR REPLACE FUNCTION public.staff_update_fulfillment_status(p_ticket_id uuid, p_pickup_status text, p_delivery_status text, p_staff_notes text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid;
  v_ticket_code text;
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  if p_pickup_status not in ('not_requested','requested','scheduled','collected') then raise exception 'Status jemput tidak valid'; end if;
  if p_delivery_status not in ('not_requested','scheduled','out_for_delivery','delivered') then raise exception 'Status antar tidak valid'; end if;
  if p_staff_notes is not null and char_length(p_staff_notes)>1000 then raise exception 'Catatan maksimal 1000 karakter'; end if;

  update public.fulfillment_requests set pickup_status=p_pickup_status,delivery_status=p_delivery_status,
    staff_notes=p_staff_notes,updated_at=now(),updated_by=auth.uid()
  where ticket_id=p_ticket_id;
  if not found then raise exception 'Permintaan logistik tidak ditemukan'; end if;
  select user_id,ticket_code into v_user_id,v_ticket_code from public.tickets where id=p_ticket_id;
  if v_user_id is not null then
    insert into public.notifications(user_id,ticket_id,ticket_code,title,description,category)
    values(v_user_id,p_ticket_id,v_ticket_code,'Pembaruan logistik',
      'Jemput: '||p_pickup_status||' Â· Antar: '||p_delivery_status,'Pesanan');
  end if;
end;
$function$


CREATE OR REPLACE FUNCTION public.staff_update_ticket_status(p_ticket_id uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_payment_status text;
  v_current_status text;
begin
  if not public.is_vanta_staff() then raise exception 'Akses petugas diperlukan'; end if;
  if p_status not in (
    'Diterima','Diproses','Sedang Dicuci','Sedang Disetrika','Sedang Dilipat',
    'Selesai','Siap Diambil','Diambil'
  ) then raise exception 'Status tidak valid'; end if;

  select payment_status,status into v_payment_status,v_current_status
  from public.tickets where id=p_ticket_id for update;
  if not found then raise exception 'Tiket tidak ditemukan'; end if;
  if v_payment_status is distinct from 'Lunas' then
    raise exception 'Pesanan belum lunas. Status tidak dapat diubah.';
  end if;
  if v_current_status=p_status then raise exception 'Pesanan sudah memiliki status tersebut'; end if;

  update public.tickets set status=p_status,updated_at=now() where id=p_ticket_id;
  insert into public.ticket_events(ticket_id,status,changed_by,changed_at)
  values(p_ticket_id,p_status,auth.uid(),now());
end;
$function$


grant execute on function public.staff_update_ticket_status(uuid,text) to authenticated;
grant execute on function public.staff_submit_order_quote(uuid,numeric,text,timestamptz) to authenticated;
grant execute on function public.staff_update_fulfillment_status(uuid,text,text,text) to authenticated;
grant execute on function public.staff_schedule_fulfillment(uuid,timestamptz,timestamptz) to authenticated;


