create or replace function public.chat_sync_conversation_activity()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.chat_conversations
  set updated_at = new.created_at, last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname='trg_chat_sync_conversation_activity'
      and tgrelid='public.chat_messages'::regclass and not tgisinternal
  ) then
    create trigger trg_chat_sync_conversation_activity
    after insert on public.chat_messages
    for each row execute function public.chat_sync_conversation_activity();
  end if;
end
$$;

create or replace function public.chat_mark_conversation_read(p_conversation_id uuid)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_rows integer;
begin
  if v_user_id is null then raise exception 'Sesi login diperlukan'; end if;
  if not public.can_access_chat_conversation(p_conversation_id) then
    raise exception 'Percakapan tidak ditemukan atau akses ditolak';
  end if;
  update public.chat_messages
  set is_read=true, read_at=now()
  where conversation_id=p_conversation_id and sender_id<>v_user_id and is_read=false;
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;

revoke execute on function public.chat_mark_conversation_read(uuid) from public, anon;
grant execute on function public.chat_mark_conversation_read(uuid) to authenticated;
revoke execute on function public.chat_sync_conversation_activity() from public, anon, authenticated;
