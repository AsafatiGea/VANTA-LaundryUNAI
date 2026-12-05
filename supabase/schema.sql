-- Legacy bootstrap schema v2 (pre-customer-orders).
-- This file is retained as the original MVP baseline, not as a full mirror of
-- the active remote database. See active_feature_schema.sql and migrations/.
-- Existing remote tables and data must be evolved only through additive migrations.
-- Data demo: isi hanya data fiktif. Jangan masukkan data mahasiswa nyata sebelum pilot disetujui.
create extension if not exists pgcrypto;

create table if not exists public.staff_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null,
 role text not null default 'staff' check (role in ('staff','admin')),
 created_at timestamptz not null default now()
);

create table if not exists public.tickets (
 id uuid primary key default gen_random_uuid(),
 ticket_code text not null unique check (ticket_code ~ '^VNT-[A-Z0-9]{5,10}$'),
 status text not null default 'Diterima' check (status in ('Diterima','Diproses','Selesai','Diambil')),
 created_at timestamptz not null default now(),
 estimated_at timestamptz,
 note text check (char_length(note) <= 160),
 created_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);

create table if not exists public.ticket_events (
 id uuid primary key default gen_random_uuid(),
 ticket_id uuid not null references public.tickets(id) on delete cascade,
 status text not null check (status in ('Diterima','Diproses','Selesai','Diambil')),
 changed_by uuid references auth.users(id),
 changed_at timestamptz not null default now()
);

create table if not exists public.feedback (
 id uuid primary key default gen_random_uuid(),
 category text not null check (category in ('Masukan','Kendala','Permintaan privasi')),
 message text not null check (char_length(message) between 1 and 1000),
 created_at timestamptz not null default now()
);

create table if not exists public.notification_preferences (
 id uuid primary key default gen_random_uuid(),
 ticket_id uuid not null references public.tickets(id) on delete cascade,
 phone text,
 whatsapp_opt_in boolean not null default false,
 consent_text_version text,
 consent_at timestamptz,
 withdrawn_at timestamptz,
 created_at timestamptz not null default now(),
 check ((whatsapp_opt_in = false) or (phone is not null and consent_at is not null))
);

-- Live Chat: tabel/izin untuk integrasi User dan Staff.
-- CREATE TABLE IF NOT EXISTS menjaga kompatibilitas dengan tabel chat yang sudah ada.
create table if not exists public.chat_conversations (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 subject text,
 status text not null default 'open',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_message_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_role text not null check (sender_role in ('user','staff','admin')),
 message_type text not null default 'text',
 content text,
 is_read boolean not null default false,
 read_at timestamptz,
 created_at timestamptz not null default now()
);

create table if not exists public.chat_attachments (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
 message_id uuid not null references public.chat_messages(id) on delete cascade,
 uploaded_by uuid not null references auth.users(id) on delete cascade,
 file_name text not null,
 storage_path text not null,
 mime_type text,
 file_size bigint,
 created_at timestamptz not null default now()
);

create table if not exists public.chat_conversation_hides (
 conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 hidden_at timestamptz not null default now(),
 primary key (conversation_id,user_id)
);

create index if not exists chat_conversations_user_last_idx
 on public.chat_conversations(user_id,last_message_at desc);
create index if not exists chat_messages_conversation_created_idx
 on public.chat_messages(conversation_id,created_at);
create index if not exists chat_attachments_message_idx
 on public.chat_attachments(message_id);

alter table public.staff_profiles enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;
alter table public.feedback enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_attachments enable row level security;
alter table public.chat_conversation_hides enable row level security;

create or replace function public.is_vanta_staff()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.staff_profiles s where s.user_id=auth.uid()); $$;

create or replace function public.is_chat_conversation_participant(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
 select public.is_vanta_staff() or exists (
   select 1 from public.chat_conversations c
   where c.id=p_conversation_id and c.user_id=auth.uid()
 );
$$;

drop policy if exists "staff can read own profile" on public.staff_profiles;
create policy "staff can read own profile" on public.staff_profiles for select to authenticated using (user_id=auth.uid());
drop policy if exists "staff read tickets" on public.tickets;
create policy "staff read tickets" on public.tickets for select to authenticated using (public.is_vanta_staff());
drop policy if exists "staff create tickets" on public.tickets;
create policy "staff create tickets" on public.tickets for insert to authenticated with check (public.is_vanta_staff() and (created_by is null or created_by=auth.uid()));
drop policy if exists "staff update tickets" on public.tickets;
create policy "staff update tickets" on public.tickets for update to authenticated using (public.is_vanta_staff()) with check (public.is_vanta_staff());
drop policy if exists "staff read events" on public.ticket_events;
create policy "staff read events" on public.ticket_events for select to authenticated using (public.is_vanta_staff());
drop policy if exists "staff read feedback" on public.feedback;
create policy "staff read feedback" on public.feedback for select to authenticated using (public.is_vanta_staff());
drop policy if exists "public submit feedback" on public.feedback;
create policy "public submit feedback" on public.feedback for insert to anon, authenticated with check (char_length(message) between 1 and 1000);
drop policy if exists "staff read preferences" on public.notification_preferences;
create policy "staff read preferences" on public.notification_preferences for select to authenticated using (public.is_vanta_staff());

-- Percakapan: pemilik dapat membuka/membuat/mengubah, Staff/Admin dapat melihat semua.
drop policy if exists "chat users own conversations" on public.chat_conversations;
create policy "chat users own conversations" on public.chat_conversations
 for select to authenticated
 using (user_id=auth.uid() or public.is_vanta_staff());
drop policy if exists "chat users create conversations" on public.chat_conversations;
create policy "chat users create conversations" on public.chat_conversations
 for insert to authenticated
 with check (user_id=auth.uid());
drop policy if exists "chat participants update conversations" on public.chat_conversations;
create policy "chat participants update conversations" on public.chat_conversations
 for update to authenticated
 using (user_id=auth.uid() or public.is_vanta_staff())
 with check (user_id=auth.uid() or public.is_vanta_staff());

-- Pesan: hanya peserta percakapan yang dapat membaca atau mengirim.
drop policy if exists "chat participants read messages" on public.chat_messages;
create policy "chat participants read messages" on public.chat_messages
 for select to authenticated
 using (public.is_chat_conversation_participant(conversation_id));
drop policy if exists "chat participants insert messages" on public.chat_messages;
create policy "chat participants insert messages" on public.chat_messages
 for insert to authenticated
 with check (
   sender_id=auth.uid()
   and public.is_chat_conversation_participant(conversation_id)
   and (
     (sender_role='user' and not public.is_vanta_staff())
     or (sender_role in ('staff','admin') and public.is_vanta_staff())
   )
 );
drop policy if exists "chat participants update messages" on public.chat_messages;
create policy "chat participants update messages" on public.chat_messages
 for update to authenticated
 using (public.is_chat_conversation_participant(conversation_id))
 with check (public.is_chat_conversation_participant(conversation_id));

-- Lampiran mengikuti hak akses percakapan.
drop policy if exists "chat participants read attachments" on public.chat_attachments;
create policy "chat participants read attachments" on public.chat_attachments
 for select to authenticated
 using (public.is_chat_conversation_participant(conversation_id));
drop policy if exists "chat participants insert attachments" on public.chat_attachments;
create policy "chat participants insert attachments" on public.chat_attachments
 for insert to authenticated
 with check (
   uploaded_by=auth.uid()
   and public.is_chat_conversation_participant(conversation_id)
 );

-- Penyembunyian percakapan bersifat per akun.
drop policy if exists "chat users manage hides" on public.chat_conversation_hides;
create policy "chat users manage hides" on public.chat_conversation_hides
 for all to authenticated
 using (user_id=auth.uid())
 with check (user_id=auth.uid());

alter table public.chat_messages replica identity full;

-- Aktifkan Realtime untuk tabel yang dipakai Live Chat.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='chat_conversations'
  ) then
    alter publication supabase_realtime add table public.chat_conversations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='chat_attachments'
  ) then
    alter publication supabase_realtime add table public.chat_attachments;
  end if;
end $$;

-- Bucket lampiran Live Chat (struktur UI lama dipertahankan).
insert into storage.buckets (id,name,public)
values ('chat-attachments','chat-attachments',false)
on conflict (id) do nothing;

drop policy if exists "chat participants read attachments bucket" on storage.objects;
create policy "chat participants read attachments bucket" on storage.objects
 for select to authenticated
 using (
   bucket_id='chat-attachments'
   and public.is_chat_conversation_participant((storage.foldername(name))[1]::uuid)
 );

drop policy if exists "chat participants upload attachments bucket" on storage.objects;
create policy "chat participants upload attachments bucket" on storage.objects
 for insert to authenticated
 with check (
   bucket_id='chat-attachments'
   and public.is_chat_conversation_participant((storage.foldername(name))[1]::uuid)
 );
```
