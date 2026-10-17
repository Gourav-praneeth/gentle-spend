create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  currency text not null,
  monthly_limit_minor bigint not null check (monthly_limit_minor >= 0),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  updated_at timestamptz not null,
  deleted_at timestamptz
);

create table public.categories (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, icon text not null, color text not null,
  type text not null check (type in ('expense', 'income')), archived boolean not null default false,
  updated_at timestamptz not null, deleted_at timestamptz
);

create table public.category_budgets (
  id text primary key, user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null, month text not null, limit_minor bigint not null check (limit_minor >= 0),
  updated_at timestamptz not null, deleted_at timestamptz
);

create table public.recurring_rules (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('expense', 'income')), amount_minor bigint not null check (amount_minor > 0), currency text not null,
  category_id uuid not null, merchant text not null, note text not null default '',
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null, next_due_date date not null, end_date date, paused boolean not null default false,
  updated_at timestamptz not null, deleted_at timestamptz
);

create table public.transactions (
  id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('expense', 'income')), amount_minor bigint not null check (amount_minor > 0), currency text not null,
  category_id uuid not null, merchant text not null, note text not null default '', occurred_at timestamptz not null,
  recurrence_id uuid, recurrence_occurrence text, created_at timestamptz not null, updated_at timestamptz not null, deleted_at timestamptz,
  unique(user_id, recurrence_occurrence)
);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.category_budgets enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.transactions enable row level security;

create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own categories" on public.categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own budgets" on public.category_budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own recurring rules" on public.recurring_rules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own transactions" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index categories_user_idx on public.categories(user_id);
create index budgets_user_idx on public.category_budgets(user_id, month);
create index recurring_user_idx on public.recurring_rules(user_id);
create index transactions_user_date_idx on public.transactions(user_id, occurred_at desc);
