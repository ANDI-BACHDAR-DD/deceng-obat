-- A removed person or medicine stays as a marker, so that the other phones hear about it. What was written about them must not stay.

create function deceng_obat.forget_member() returns trigger
  language plpgsql set search_path = ''
  as $$
  begin
    if new.deleted_at is not null then
      new.name := '-';
      new.birth_year := null;
      new.weight_kg := null;
      new.blood_type := null;
      new.allergies := '{}';
      new.conditions := '{}';
    end if;
    return new;
  end $$;

create function deceng_obat.forget_medication() returns trigger
  language plpgsql set search_path = ''
  as $$
  begin
    if new.deleted_at is not null then
      new.brand_name := '-';
      new.generic_active_ingredient := '-';
      new.strength_mg := null;
      new.strength_label := '';
      new.plain_indonesian_instructions := '';
      new.food_warnings := '{}';
    end if;
    return new;
  end $$;

-- The medicines leave with the person, and the history leaves with the medicine.
create function deceng_obat.forget_medicines_of() returns trigger
  language plpgsql set search_path = ''
  as $$
  begin
    update deceng_obat.medications set deleted_at = new.deleted_at, updated_at = greatest(updated_at, new.updated_at)
      where owner_id = new.owner_id and member_id = new.id and deleted_at is null;
    return null;
  end $$;

create function deceng_obat.forget_doses_of() returns trigger
  language plpgsql set search_path = ''
  as $$
  begin
    delete from deceng_obat.dose_logs where owner_id = new.owner_id and medication_id = new.id;
    return null;
  end $$;

revoke all on function deceng_obat.forget_member(), deceng_obat.forget_medication(), deceng_obat.forget_medicines_of(), deceng_obat.forget_doses_of() from public, anon, authenticated;

create trigger scrub before insert or update on deceng_obat.family_members for each row execute function deceng_obat.forget_member();
create trigger scrub before insert or update on deceng_obat.medications for each row execute function deceng_obat.forget_medication();
create trigger spread after update on deceng_obat.family_members for each row when (new.deleted_at is not null and old.deleted_at is null) execute function deceng_obat.forget_medicines_of();
create trigger spread after update on deceng_obat.medications for each row when (new.deleted_at is not null and old.deleted_at is null) execute function deceng_obat.forget_doses_of();

-- Changing one of 30 people is an insert that finds the row already there. It must not count as a 31st person, and neither does a removed one.
create or replace function deceng_obat.keep() returns trigger
  language plpgsql set search_path = ''
  as $$
  declare rows integer;
  begin
    if tg_op = 'INSERT' and tg_nargs > 0 then
      execute pg_catalog.format('select count(*) from deceng_obat.%I where owner_id = $1 and id <> $2 and deleted_at is null', tg_table_name) into rows using new.owner_id, new.id;
      if rows >= tg_argv[0]::integer then
        raise exception 'This family has reached the limit of %.', tg_argv[0] using errcode = 'check_violation';
      end if;
    -- A phone that was offline for days must not undo what happened since.
    elsif tg_op = 'UPDATE' and new.updated_at < old.updated_at then
      return null;
    end if;
    new.changed_at := pg_catalog.clock_timestamp();
    return new;
  end $$;
