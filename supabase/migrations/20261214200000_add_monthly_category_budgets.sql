-- Limites de gastos por categoria, definidos separadamente para cada mês.
create table if not exists public.monthly_category_budgets (
  user_id uuid not null references auth.users (id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  category_key text not null check (char_length(category_key) between 1 and 60),
  amount numeric(14, 2) not null check (amount > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, month_key, category_key)
);

alter table public.monthly_category_budgets enable row level security;

create policy "monthly_category_budgets_select_own" on public.monthly_category_budgets
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "monthly_category_budgets_insert_own" on public.monthly_category_budgets
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "monthly_category_budgets_update_own" on public.monthly_category_budgets
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "monthly_category_budgets_delete_own" on public.monthly_category_budgets
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger monthly_category_budgets_set_updated_at
  before update on public.monthly_category_budgets
  for each row execute function public.set_updated_at();
