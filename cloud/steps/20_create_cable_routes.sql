create table if not exists public.cable_routes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  from_unit_id uuid references public.units(id) on delete set null,
  to_unit_id uuid references public.units(id) on delete set null,
  path jsonb not null default '[]'::jsonb,
  length_m double precision not null default 0,
  created_at timestamptz not null default now()
);
