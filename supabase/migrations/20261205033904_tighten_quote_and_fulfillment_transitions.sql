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


revoke execute on function public.staff_submit_order_quote(uuid,numeric,text,timestamptz) from public, anon;
revoke execute on function public.customer_confirm_receipt(uuid) from public, anon;
revoke execute on function public.staff_schedule_fulfillment(uuid,timestamptz,timestamptz) from public, anon;
grant execute on function public.staff_submit_order_quote(uuid,numeric,text,timestamptz) to authenticated;
grant execute on function public.customer_confirm_receipt(uuid) to authenticated;
grant execute on function public.staff_schedule_fulfillment(uuid,timestamptz,timestamptz) to authenticated;

