-- Admin-only catalog and account RPCs plus append-only order review history.
-- No existing catalog, account, or order records are deleted.

create table if not exists public.order_review_history (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id),
  actor_id uuid not null references auth.users(id),
  old_weight_kg numeric,
  new_weight_kg numeric not null,
  old_service_code text,
  new_service_code text not null,
  quoted_base numeric not null,
  note text,
  created_at timestamptz not null default now()
);
alter table public.order_review_history enable row level security;
create policy order_review_history_participants_read on public.order_review_history
  for select to authenticated using (public.is_vanta_staff() or public.is_vanta_ticket_owner(ticket_id));
revoke all on public.order_review_history from anon,authenticated;
grant select on public.order_review_history to authenticated;

create or replace function public.staff_update_order_review(
  p_ticket_id uuid,p_weight_kg numeric,p_service_code text,p_note text default null
) returns numeric language plpgsql security definer set search_path = '' as $$
declare v_old public.tickets%rowtype; v_price numeric; v_base numeric; v_items numeric;
begin
  if not public.is_vanta_staff() then raise exception 'Akses Staff diperlukan'; end if;
  if p_weight_kg is null or p_weight_kg<=0 then raise exception 'Berat aktual harus lebih dari nol'; end if;
  if p_note is not null and char_length(p_note)>1000 then raise exception 'Catatan maksimal 1000 karakter'; end if;
  select * into v_old from public.tickets where id=p_ticket_id and user_id is not null and deleted_at is null for update;
  if not found then raise exception 'Permintaan pesanan tidak ditemukan'; end if;
  if v_old.payment_status='Lunas' then raise exception 'Order yang sudah lunas tidak dapat dikoreksi melalui penawaran'; end if;
  select price_per_kg into v_price from public.service_catalog where service_code=upper(trim(p_service_code)) and active=true;
  if not found or v_price is null then raise exception 'Layanan tidak tersedia'; end if;
  select coalesce(sum(coalesce(line_total,unit_price*quantity,0)),0) into v_items from public.ticket_items where ticket_id=p_ticket_id;
  v_base:=p_weight_kg*v_price+v_items;
  insert into public.order_review_history(ticket_id,actor_id,old_weight_kg,new_weight_kg,old_service_code,new_service_code,quoted_base,note)
  values(p_ticket_id,auth.uid(),v_old.weight_kg,p_weight_kg,v_old.service_code,upper(trim(p_service_code)),v_base,p_note);
  update public.tickets set weight_kg=p_weight_kg,service_code=upper(trim(p_service_code)),subtotal=v_base,
    total_amount=greatest(v_base+extra_fee-discount,0),updated_at=now() where id=p_ticket_id;
  return greatest(v_base+v_old.extra_fee-v_old.discount,0);
end; $$;
revoke all on function public.staff_update_order_review(uuid,numeric,text,text) from public,anon;
grant execute on function public.staff_update_order_review(uuid,numeric,text,text) to authenticated;

create or replace function public.admin_upsert_service(p_service_code text,p_service_name text,p_price_per_kg numeric,p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_vanta_admin() then raise exception 'Akses Admin diperlukan'; end if;
  if nullif(trim(p_service_code),'') is null or nullif(trim(p_service_name),'') is null or p_price_per_kg<0 then raise exception 'Kode, nama, dan tarif layanan tidak valid'; end if;
  insert into public.service_catalog(service_code,service_name,price_per_kg,active)
  values(upper(trim(p_service_code)),trim(p_service_name),p_price_per_kg,coalesce(p_active,true))
  on conflict(service_code) do update set service_name=excluded.service_name,price_per_kg=excluded.price_per_kg,active=excluded.active;
end; $$;
revoke all on function public.admin_upsert_service(text,text,numeric,boolean) from public,anon;
grant execute on function public.admin_upsert_service(text,text,numeric,boolean) to authenticated;

create or replace function public.admin_list_accounts()
returns table(id uuid,email text,display_name text,phone text,role text,created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_vanta_admin() then raise exception 'Akses Admin diperlukan'; end if;
  return query select u.id,u.email,
    coalesce(nullif(sp.display_name,''),nullif(u.raw_user_meta_data->>'full_name',''),nullif(u.raw_user_meta_data->>'name',''),split_part(coalesce(u.email,''),'@',1)),
    coalesce(nullif(u.raw_user_meta_data->>'phone',''),u.phone),coalesce(sp.role,'user'),u.created_at
  from auth.users u left join public.staff_profiles sp on sp.user_id=u.id order by u.created_at desc;
end; $$;
revoke all on function public.admin_list_accounts() from public,anon;
grant execute on function public.admin_list_accounts() to authenticated;
