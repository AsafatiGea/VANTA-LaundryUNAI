-- Remove anonymous invocation of RPCs that operate on customer/payment data.
-- Authenticated grants remain; functions still perform their in-function role checks.
revoke execute on function public.create_laundry_order(text,text,text,numeric,jsonb,text) from public, anon;
revoke execute on function public.create_laundry_order(text,text,text,numeric,jsonb,text,text) from public, anon;
revoke execute on function public.customer_submit_payment_proof(uuid,uuid,text) from public, anon;
revoke execute on function public.submit_payment_proof(uuid,uuid,text) from public, anon;
revoke execute on function public.staff_approve_payment_proof(uuid) from public, anon;
revoke execute on function public.staff_cancel_ticket(uuid,text) from public, anon;
revoke execute on function public.staff_confirm_cash_payment(uuid) from public, anon;
revoke execute on function public.staff_delete_ticket(uuid,text) from public, anon;
revoke execute on function public.staff_list_customers() from public, anon;
revoke execute on function public.staff_permanently_delete_tickets(uuid[],text) from public, anon;
revoke execute on function public.staff_reject_payment_proof(uuid,text) from public, anon;
revoke execute on function public.staff_save_payment_method(uuid,text,text,text,text,text,text,text,boolean,integer) from public, anon;
revoke execute on function public.staff_toggle_payment_method(uuid,boolean) from public, anon;
revoke execute on function public.staff_update_own_profile(text) from public, anon;
revoke execute on function public.staff_update_ticket_status(uuid,text) from public, anon;

grant execute on function public.create_laundry_order(text,text,text,numeric,jsonb,text) to authenticated;
grant execute on function public.create_laundry_order(text,text,text,numeric,jsonb,text,text) to authenticated;
grant execute on function public.customer_submit_payment_proof(uuid,uuid,text) to authenticated;
grant execute on function public.submit_payment_proof(uuid,uuid,text) to authenticated;
grant execute on function public.staff_approve_payment_proof(uuid) to authenticated;
grant execute on function public.staff_cancel_ticket(uuid,text) to authenticated;
grant execute on function public.staff_confirm_cash_payment(uuid) to authenticated;
grant execute on function public.staff_delete_ticket(uuid,text) to authenticated;
grant execute on function public.staff_list_customers() to authenticated;
grant execute on function public.staff_permanently_delete_tickets(uuid[],text) to authenticated;
grant execute on function public.staff_reject_payment_proof(uuid,text) to authenticated;
grant execute on function public.staff_save_payment_method(uuid,text,text,text,text,text,text,text,boolean,integer) to authenticated;
grant execute on function public.staff_toggle_payment_method(uuid,boolean) to authenticated;
grant execute on function public.staff_update_own_profile(text) to authenticated;
grant execute on function public.staff_update_ticket_status(uuid,text) to authenticated;
