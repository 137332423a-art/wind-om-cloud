-- Full schema for Supabase CLI, psql, DBeaver, Navicat or another database client.
-- Do not paste this file into the single-statement web SQL editor.

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('turbine', 'transformer', 'line', 'tower', 'cable')),
  brand text not null default '',
  name text not null,
  farm text not null default '默认风场',
  model text not null default '',
  latitude double precision,
  longitude double precision,
  location_accuracy double precision,
  located_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.units
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists location_accuracy double precision,
  add column if not exists located_at timestamptz;

create table if not exists public.defects (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  brand text not null default '',
  part text not null,
  category text not null,
  level smallint not null check (level between 1 and 4),
  description text not null default '',
  found_date date,
  reporter text not null default '',
  remind_days integer not null default 0 check (remind_days >= 0),
  next_remind date,
  status text not null default 'reported'
    check (status in ('reported', 'confirmed', 'processing', 'resolved')),
  photos jsonb not null default '[]'::jsonb,
  resolved_date date,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  defect_id uuid not null references public.defects(id) on delete cascade,
  name text not null default '',
  storage_path text not null unique,
  mime text not null default 'image/jpeg',
  size integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.cable_routes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  from_unit_id uuid references public.units(id) on delete set null,
  to_unit_id uuid references public.units(id) on delete set null,
  path jsonb not null default '[]'::jsonb,
  length_m double precision not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists defects_unit_id_idx on public.defects(unit_id);
create index if not exists defects_status_idx on public.defects(status);
create index if not exists defects_next_remind_idx on public.defects(next_remind);
create index if not exists photos_defect_id_idx on public.photos(defect_id);

alter table public.units enable row level security;
alter table public.defects enable row level security;
alter table public.photos enable row level security;
alter table public.cable_routes enable row level security;

grant select, insert, update, delete on all tables in schema public to authenticated;

drop policy if exists "authenticated manage units" on public.units;
drop policy if exists "authenticated read units" on public.units;
drop policy if exists "authenticated insert units" on public.units;
drop policy if exists "authenticated update units" on public.units;
drop policy if exists "authenticated delete units" on public.units;
drop policy if exists "admin manage units" on public.units;
create policy "authenticated read units"
on public.units
for select
to authenticated
using (true);
create policy "admin manage units"
on public.units
for all
to authenticated
using (lower(auth.jwt() ->> 'email') = '1373324231@qq.com')
with check (lower(auth.jwt() ->> 'email') = '1373324231@qq.com');

drop policy if exists "authenticated insert units" on public.units;
create policy "authenticated insert units"
on public.units
for insert
to authenticated
with check (true);

drop policy if exists "authenticated update units" on public.units;
create policy "authenticated update units"
on public.units
for update
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated manage defects" on public.defects;
create policy "authenticated manage defects"
on public.defects
for all
to authenticated
using (true)
with check (true);

drop policy if exists "authenticated manage photos" on public.photos;
create policy "authenticated manage photos"
on public.photos
for all
to authenticated
using (true)
with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'defect-photos',
  'defect-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "authenticated manage defect photos" on storage.objects;
create policy "authenticated manage defect photos"
on storage.objects
for all
to authenticated
using (bucket_id = 'defect-photos')
with check (bucket_id = 'defect-photos');

drop policy if exists "authenticated read cable routes" on public.cable_routes;
create policy "authenticated read cable routes"
on public.cable_routes
for select
to authenticated
using (true);

drop policy if exists "admin manage cable routes" on public.cable_routes;
create policy "admin manage cable routes"
on public.cable_routes
for all
to authenticated
using (lower(auth.jwt() ->> 'email') = '1373324231@qq.com')
with check (lower(auth.jwt() ->> 'email') = '1373324231@qq.com');

drop policy if exists "authenticated insert cable routes" on public.cable_routes;
create policy "authenticated insert cable routes"
on public.cable_routes
for insert
to authenticated
with check (true);

drop policy if exists "authenticated update cable routes" on public.cable_routes;
create policy "authenticated update cable routes"
on public.cable_routes
for update
to authenticated
using (true)
with check (true);
