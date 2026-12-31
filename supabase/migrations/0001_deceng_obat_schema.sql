-- Deceng Obat: the optional copy of a family's schedule for people who care for somebody from more than one phone. The app works without it.
-- Everything sits in its own schema, so the app shares a Supabase project, and with it the accounts, with the other Deceng apps.

create schema if not exists deceng_obat;

create table deceng_obat.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text check (char_length(email) <= 320),
  full_name text check (char_length(full_name) <= 120),
  created_at timestamptz not null default now()
);

-- In the three tables below, `updated_at` comes from the phone and decides which of two changes is the newer one. `changed_at` comes from the
-- server and tells a phone what it hasn't seen yet. A removed row stays as a marker, so that the other phones hear about it.
create table deceng_obat.family_members (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references deceng_obat.profiles (id) on delete cascade,
  relation text not null check (relation in ('SELF', 'FATHER', 'MOTHER', 'SPOUSE', 'CHILD', 'OTHER')),
  name text not null check (char_length(name) between 1 and 60),
  birth_year smallint check (birth_year between 1900 and 2100),
  weight_kg numeric(5, 2) check (weight_kg between 1 and 300),
  blood_type text check (blood_type in ('A', 'B', 'AB', 'O')),
  allergies text[] not null default '{}' check (cardinality(allergies) <= 20 and char_length(array_to_string(allergies, '')) <= 1200),
  conditions text[] not null default '{}' check (cardinality(conditions) <= 20 and char_length(array_to_string(conditions, '')) <= 1200),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  changed_at timestamptz not null default now(),
  unique (owner_id, id)
);
create index family_members_changed_idx on deceng_obat.family_members (owner_id, changed_at);

create table deceng_obat.medications (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references deceng_obat.profiles (id) on delete cascade,
  member_id uuid not null,
  brand_name text not null check (char_length(brand_name) between 1 and 80),
  generic_active_ingredient text not null check (char_length(generic_active_ingredient) between 1 and 120),
  strength_mg numeric check (strength_mg > 0),
  strength_label text not null default '' check (char_length(strength_label) <= 40),
  dosage_form text not null check (dosage_form in ('TABLET', 'CAPSULE', 'SYRUP', 'DROPS', 'INHALER')),
  colour text not null check (char_length(colour) <= 12),
  second_colour text check (char_length(second_colour) <= 12),
  dose_amount numeric not null check (dose_amount > 0 and dose_amount <= 100000),
  unit text not null check (unit in ('tablet', 'kapsul', 'ml', 'tetes', 'semprot')),
  meal_timing text not null check (meal_timing in ('BEFORE_MEAL', 'WITH_MEAL', 'AFTER_MEAL', 'ANYTIME', 'PRN_AS_NEEDED')),
  slots text[] not null default '{}' check (slots <@ array['MORNING', 'NOON', 'EVENING', 'BEDTIME'] and cardinality(slots) <= 4),
  frequency_per_day smallint not null check (frequency_per_day between 1 and 12),
  min_gap_hours numeric check (min_gap_hours between 1 and 72),
  is_antibiotic boolean not null default false,
  total_quantity numeric check (total_quantity > 0 and total_quantity <= 100000),
  -- What is left follows from the last count and the doses since. Two phones can therefore never disagree about a subtraction.
  stock_counted numeric not null check (stock_counted >= 0 and stock_counted <= 100000),
  stock_counted_at timestamptz not null,
  plain_indonesian_instructions text not null default '' check (char_length(plain_indonesian_instructions) <= 400),
  food_warnings text[] not null default '{}' check (cardinality(food_warnings) <= 8 and char_length(array_to_string(food_warnings, '')) <= 1600),
  stopped_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  changed_at timestamptz not null default now(),
  unique (owner_id, id),
  -- With the owner in the key, a medicine can only belong to somebody of the same family.
  foreign key (owner_id, member_id) references deceng_obat.family_members (owner_id, id) on delete cascade,
  -- As needed means a gap and no slots. Everything else has at least one slot.
  check ((meal_timing = 'PRN_AS_NEEDED') = (cardinality(slots) = 0) and (meal_timing <> 'PRN_AS_NEEDED' or min_gap_hours is not null))
);
create index medications_member_idx on deceng_obat.medications (owner_id, member_id);
create index medications_changed_idx on deceng_obat.medications (owner_id, changed_at);

create table deceng_obat.dose_logs (
  -- medicine:day:slot. Two people who mark the same dose on two phones write the same row, so it counts once.
  id text primary key check (char_length(id) between 38 and 80),
  owner_id uuid not null default auth.uid() references deceng_obat.profiles (id) on delete cascade,
  medication_id uuid not null,
  care_date date not null,
  slot text check (slot in ('MORNING', 'NOON', 'EVENING', 'BEDTIME')),
  amount numeric not null check (amount > 0 and amount <= 100000),
  taken_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  changed_at timestamptz not null default now(),
  foreign key (owner_id, medication_id) references deceng_obat.medications (owner_id, id) on delete cascade,
  check (id like medication_id::text || ':%' and (slot is null or right(id, char_length(slot) + 1) = ':' || slot))
);
create index dose_logs_medication_idx on deceng_obat.dose_logs (owner_id, medication_id);
create index dose_logs_changed_idx on deceng_obat.dose_logs (owner_id, changed_at);

create function deceng_obat.keep() returns trigger
  language plpgsql set search_path = ''
  as $$
  declare rows integer;
  begin
    if tg_op = 'INSERT' and tg_nargs > 0 then
      execute pg_catalog.format('select count(*) from deceng_obat.%I where owner_id = $1', tg_table_name) into rows using new.owner_id;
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
create trigger keep before insert or update on deceng_obat.family_members for each row execute function deceng_obat.keep(30);
create trigger keep before insert or update on deceng_obat.medications for each row execute function deceng_obat.keep(500);
create trigger keep before insert or update on deceng_obat.dose_logs for each row execute function deceng_obat.keep();

-- Locked from the first moment. The next migration opens the tables to their owners.
alter table deceng_obat.profiles enable row level security;
alter table deceng_obat.family_members enable row level security;
alter table deceng_obat.medications enable row level security;
alter table deceng_obat.dose_logs enable row level security;
