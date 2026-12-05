revoke execute on function public.can_access_chat_conversation(uuid) from public, anon;
revoke execute on function public.can_access_chat_storage_path(text) from public, anon;
grant execute on function public.can_access_chat_conversation(uuid) to authenticated;
grant execute on function public.can_access_chat_storage_path(text) to authenticated;

revoke execute on function public.notify_payment_success() from public, anon;
revoke execute on function public.notify_ticket_status_change() from public, anon;
revoke execute on function public.trg_log_payment_proof_activity() from public, anon;
revoke execute on function public.trg_log_staff_profile_activity() from public, anon;
revoke execute on function public.trg_log_ticket_activity() from public, anon;
