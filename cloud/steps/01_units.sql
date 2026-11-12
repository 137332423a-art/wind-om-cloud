create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('turbine', 'transformer', 'line', 'tower', 'cable')),
  brand text not null default '',
  name text not null,
  farm text not null default '默认风场',
  model text not null default '',
  created_at timestamptz not null default now()
);
