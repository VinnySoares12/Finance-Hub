-- Percentual de economia planejada para cada mês.
create table if not exists public.monthly_savings_rates (
  user_id uuid not null references auth.users (id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  savings_percent smallint not null default 20 check (savings_percent between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, month_key)
);

alter table public.monthly_savings_rates enable row level security;

create policy "monthly_savings_rates_select_own" on public.monthly_savings_rates
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "monthly_savings_rates_insert_own" on public.monthly_savings_rates
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "monthly_savings_rates_update_own" on public.monthly_savings_rates
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "monthly_savings_rates_delete_own" on public.monthly_savings_rates
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger monthly_savings_rates_set_updated_at
  before update on public.monthly_savings_rates
  for each row execute function public.set_updated_at();
