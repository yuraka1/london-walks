-- What kind of place a stop is: chosen by a person or named by the planner. Empty: the app guesses from the name.
alter table public.route_stops add column if not exists place_kind text
  check (place_kind is null or place_kind in ('museum','castle','church','show','food','shop','park','outside','fun','sight'));
