create policy "authenticated read units"
on public.units
for select
to authenticated
using (true);
