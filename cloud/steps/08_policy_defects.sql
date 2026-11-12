create policy "authenticated manage defects"
on public.defects
for all
to authenticated
using (true)
with check (true);
