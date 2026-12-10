-- CloudBase PostgreSQL schema for the Ruiyuan wind O&M platform.
-- Run this entire file once in CloudBase PostgreSQL > SQL Editor.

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

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.units to authenticated;
grant select, insert, update, delete on public.defects to authenticated;
grant select, insert, update, delete on public.photos to authenticated;
grant select, insert, update, delete on public.cable_routes to authenticated;

drop policy if exists "authenticated read units" on public.units;
drop policy if exists "authenticated insert units" on public.units;
drop policy if exists "authenticated update units" on public.units;
drop policy if exists "admin delete units" on public.units;
create policy "authenticated read units"
on public.units for select to authenticated using (true);
create policy "authenticated insert units"
on public.units for insert to authenticated with check (true);
create policy "authenticated update units"
on public.units for update to authenticated using (true) with check (true);
create policy "admin delete units"
on public.units for delete to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = '1373324231@qq.com');

drop policy if exists "authenticated read defects" on public.defects;
drop policy if exists "authenticated insert defects" on public.defects;
drop policy if exists "authenticated update defects" on public.defects;
drop policy if exists "admin delete defects" on public.defects;
create policy "authenticated read defects"
on public.defects for select to authenticated using (true);
create policy "authenticated insert defects"
on public.defects for insert to authenticated with check (true);
create policy "authenticated update defects"
on public.defects for update to authenticated using (true) with check (true);
create policy "admin delete defects"
on public.defects for delete to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = '1373324231@qq.com');

drop policy if exists "authenticated read photos" on public.photos;
drop policy if exists "authenticated insert photos" on public.photos;
drop policy if exists "authenticated update photos" on public.photos;
drop policy if exists "admin delete photos" on public.photos;
create policy "authenticated read photos"
on public.photos for select to authenticated using (true);
create policy "authenticated insert photos"
on public.photos for insert to authenticated with check (true);
create policy "authenticated update photos"
on public.photos for update to authenticated using (true) with check (true);
create policy "admin delete photos"
on public.photos for delete to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = '1373324231@qq.com');

drop policy if exists "authenticated read cable routes" on public.cable_routes;
drop policy if exists "authenticated insert cable routes" on public.cable_routes;
drop policy if exists "authenticated update cable routes" on public.cable_routes;
drop policy if exists "admin delete cable routes" on public.cable_routes;
create policy "authenticated read cable routes"
on public.cable_routes for select to authenticated using (true);
create policy "authenticated insert cable routes"
on public.cable_routes for insert to authenticated with check (true);
create policy "authenticated update cable routes"
on public.cable_routes for update to authenticated using (true) with check (true);
create policy "admin delete cable routes"
on public.cable_routes for delete to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = '1373324231@qq.com');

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

drop policy if exists "authenticated read defect photo bucket" on storage.buckets;
create policy "authenticated read defect photo bucket"
on storage.buckets for select to authenticated
using (id = 'defect-photos');

drop policy if exists "authenticated read defect photos" on storage.objects;
drop policy if exists "authenticated insert defect photos" on storage.objects;
drop policy if exists "authenticated update defect photos" on storage.objects;
drop policy if exists "admin delete defect photos" on storage.objects;
create policy "authenticated read defect photos"
on storage.objects for select to authenticated
using (bucket_id = 'defect-photos');
create policy "authenticated insert defect photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'defect-photos');
create policy "authenticated update defect photos"
on storage.objects for update to authenticated
using (bucket_id = 'defect-photos')
with check (bucket_id = 'defect-photos');
create policy "admin delete defect photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'defect-photos'
  and lower(coalesce(auth.jwt() ->> 'email', '')) = '1373324231@qq.com'
);
