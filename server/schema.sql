-- One row per saved game, plate, gang, chat message and so on. The server creates this by itself.
create table if not exists data(
  kind text not null,               -- save, plates, gang, friends, chat ...
  id text not null,                 -- the rest of the path, for example the player's id
  value jsonb not null,
  changed timestamptz not null default now(),
  primary key(kind,id));
create or replace function try_json(t text) returns jsonb language plpgsql immutable as $$
begin return t::jsonb; exception when others then return null; end $$;
-- easy to read lists
create or replace view players as select id as player, s->>'name' as name, s->>'money' as money, s->'cars' as cars, changed as last_save
  from (select id, changed, try_json(value->>'v') as s from data where kind='save') q;
create or replace view plates as select id as number, value->>'o' as player from data where kind='plates';
create or replace view gangs as select id as gang, value->>'n' as name, value->>'l' as level, value->>'m' as bank,
  (select count(*) from jsonb_object_keys(case when jsonb_typeof(value->'u')='object' then value->'u' else '{}'::jsonb end)) as members from data where kind='gang';
create or replace view businesses as select id as place, value->>'n' as owner, value->>'l' as level, value->>'g' as guards, value->>'h' as walls from data where kind='biz';
create or replace view records as select split_part(id,'/',1) as race, value->>'n' as name, value->>'t' as milliseconds, value->>'c' as car from data where kind='best';
create or replace view land as select id as plot, value->>'n' as owner, case value->>'k' when '1' then 'shops' when '2' then 'restaurant' when '3' then 'offices' when '4' then 'hotel' when '5' then 'living complex' else 'empty' end as building, value->>'l' as size, value->>'p' as price from data where kind='land';
