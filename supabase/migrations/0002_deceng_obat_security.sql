-- Every row belongs to one account, and only that account can see or change it.

create policy own_select on deceng_obat.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_insert on deceng_obat.profiles for insert to authenticated
  with check (id = (select auth.uid()) and email is not distinct from ((select auth.jwt()) ->> 'email'));
create policy own_update on deceng_obat.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_remove on deceng_obat.profiles for delete to authenticated using (id = (select auth.uid()));

do $$
declare name text;
begin
  foreach name in array array['family_members', 'medications', 'dose_logs'] loop
    execute format('create policy own_select on deceng_obat.%I for select to authenticated using (owner_id = (select auth.uid()))', name);
    execute format('create policy own_insert on deceng_obat.%I for insert to authenticated with check (owner_id = (select auth.uid()))', name);
    execute format('create policy own_update on deceng_obat.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', name);
    execute format('create policy own_remove on deceng_obat.%I for delete to authenticated using (owner_id = (select auth.uid()))', name);
  end loop;
end $$;

grant usage on schema deceng_obat to authenticated;
revoke all on all functions in schema deceng_obat from public, anon, authenticated;
grant select, delete, insert (id, email, full_name), update (full_name) on deceng_obat.profiles to authenticated;
grant select, delete, insert, update on deceng_obat.family_members, deceng_obat.medications, deceng_obat.dose_logs to authenticated;

-- The Data API of Supabase serves the public schema. These views are the door to the schema behind it. They run with the rights of whoever
-- asks, so the policies above decide, and no project setting has to change.
create view public.deceng_obat_profiles with (security_invoker = true) as select id, email, full_name, created_at from deceng_obat.profiles;
create view public.deceng_obat_members with (security_invoker = true) as select * from deceng_obat.family_members;
create view public.deceng_obat_medications with (security_invoker = true) as select * from deceng_obat.medications;
create view public.deceng_obat_doses with (security_invoker = true) as select * from deceng_obat.dose_logs;

revoke all on public.deceng_obat_profiles, public.deceng_obat_members, public.deceng_obat_medications, public.deceng_obat_doses from public, anon, authenticated;
grant select, delete, insert (id, email, full_name), update (full_name) on public.deceng_obat_profiles to authenticated;
grant select, delete, insert, update on public.deceng_obat_members, public.deceng_obat_medications, public.deceng_obat_doses to authenticated;
