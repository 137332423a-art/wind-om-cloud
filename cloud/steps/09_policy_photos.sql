create policy "authenticated manage photos"
on public.photos
for all
to authenticated
using (true)
with check (true);
