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
