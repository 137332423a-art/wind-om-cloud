create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  defect_id uuid not null references public.defects(id) on delete cascade,
  name text not null default '',
  storage_path text not null unique,
  mime text not null default 'image/jpeg',
  size integer not null default 0,
  created_at timestamptz not null default now()
);
