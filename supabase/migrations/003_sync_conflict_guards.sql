create or replace function public.keep_newest_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.updated_at >= new.updated_at then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_keep_newest_updated_at on public.profiles;
create trigger profiles_keep_newest_updated_at
before update on public.profiles
for each row execute function public.keep_newest_updated_at();

drop trigger if exists categories_keep_newest_updated_at on public.categories;
create trigger categories_keep_newest_updated_at
before update on public.categories
for each row execute function public.keep_newest_updated_at();

drop trigger if exists budgets_keep_newest_updated_at on public.category_budgets;
create trigger budgets_keep_newest_updated_at
before update on public.category_budgets
for each row execute function public.keep_newest_updated_at();

drop trigger if exists recurring_keep_newest_updated_at on public.recurring_rules;
create trigger recurring_keep_newest_updated_at
before update on public.recurring_rules
for each row execute function public.keep_newest_updated_at();

drop trigger if exists transactions_keep_newest_updated_at on public.transactions;
create trigger transactions_keep_newest_updated_at
before update on public.transactions
for each row execute function public.keep_newest_updated_at();
