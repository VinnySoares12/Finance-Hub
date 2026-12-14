-- Salário mensal explícito para preservar o histórico quando o padrão mudar.
create table if not exists public.monthly_salaries (
  user_id uuid not null references auth.users (id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, month_key)
);

alter table public.monthly_salaries enable row level security;

create policy "monthly_salaries_select_own" on public.monthly_salaries
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "monthly_salaries_insert_own" on public.monthly_salaries
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "monthly_salaries_update_own" on public.monthly_salaries
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "monthly_salaries_delete_own" on public.monthly_salaries
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger monthly_salaries_set_updated_at
  before update on public.monthly_salaries
  for each row execute function public.set_updated_at();
