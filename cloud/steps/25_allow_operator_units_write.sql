drop policy if exists "authenticated insert units" on public.units;
drop policy if exists "authenticated update units" on public.units;

create policy "authenticated insert units"
on public.units
for insert
to authenticated
with check (true);

create policy "authenticated update units"
on public.units
for update
to authenticated
using (true)
with check (true);
