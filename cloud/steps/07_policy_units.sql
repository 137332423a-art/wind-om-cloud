create policy "authenticated manage units"
on public.units
for all
to authenticated
using (true)
with check (true);
