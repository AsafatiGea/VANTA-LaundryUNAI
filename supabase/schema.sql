-- VANTA MVBP schema v2. Jalankan sekali di Supabase SQL Editor.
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

alter table public.staff_profiles enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;
alter table public.feedback enable row level security;
alter table public.notification_preferences enable row level security;

create or replace function public.is_vanta_staff()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.staff_profiles s where s.user_id=auth.uid()); $$;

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

-- Publik hanya dapat meminta status untuk satu kode tiket; tidak dapat membaca tabel.
create or replace function public.public_ticket_status(p_ticket_code text)
returns table(ticket_code text, created_at timestamptz, estimated_at timestamptz, status text)
language sql security definer set search_path=public
as $$
 select t.ticket_code,t.created_at,t.estimated_at,t.status
 from public.tickets t where t.ticket_code=upper(trim(p_ticket_code)) limit 1;
$$;
revoke all on function public.public_ticket_status(text) from public;
grant execute on function public.public_ticket_status(text) to anon, authenticated;

-- Status update hanya melalui fungsi yang memeriksa role staf dan menulis audit event.
create or replace function public.staff_update_ticket_status(p_ticket_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public
as $$
begin
 if not public.is_vanta_staff() then raise exception 'Akses petugas diperlukan'; end if;
 if p_status not in ('Diterima','Diproses','Selesai','Diambil') then raise exception 'Status tidak valid'; end if;
 update public.tickets set status=p_status,updated_at=now() where id=p_ticket_id;
 if not found then raise exception 'Tiket tidak ditemukan'; end if;
 insert into public.ticket_events(ticket_id,status,changed_by) values(p_ticket_id,p_status,auth.uid());
end; $$;
revoke all on function public.staff_update_ticket_status(uuid,text) from public;
grant execute on function public.staff_update_ticket_status(uuid,text) to authenticated;

-- Jangan memberi hak akses langsung ke anon pada tabel operasional.
revoke all on public.tickets,public.ticket_events,public.notification_preferences,public.staff_profiles from anon;
grant select,insert,update on public.tickets to authenticated;
grant select on public.ticket_events,public.staff_profiles,public.notification_preferences to authenticated;
grant insert on public.feedback to anon,authenticated;
grant select on public.feedback to authenticated;

-- Setelah membuat user melalui Authentication > Users, admin menjalankan:
-- insert into public.staff_profiles(user_id,display_name,role)
-- select id,'Nama Petugas','admin' from auth.users where email='EMAIL_PETUGAS';
