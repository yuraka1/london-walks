-- The way back from 20270110100000_experiments.sql. The results of the experiments go with it. Before 20270109_counting.sql.
begin;
drop function if exists public.count_tries();
drop function if exists public.count_try_start(text, text, text, integer);
drop function if exists public.count_try_end(bigint);
drop function if exists public.count_try_list();
drop function if exists public.count_try_ways(bigint);
drop table if exists public.count_tries;
commit;
