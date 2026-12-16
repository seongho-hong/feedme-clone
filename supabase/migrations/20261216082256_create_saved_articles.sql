-- Saved articles: a snapshot of a conversion result, one row per user and source URL.

create table public.saved_articles (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  -- Final URL after redirects; identifies "the same article" for a user.
  url text not null,
  site text not null default '',
  title text not null default '',
  author text not null default '',
  published text not null default '',
  favicon text not null default '',
  word_count integer not null default 0,
  content text not null,
  -- Last time the user saved (or re-saved) this article; drives list order.
  saved_at timestamptz not null default now(),
  primary key (id),
  unique (user_id, url)
);

-- The list reads one user's rows newest first.
create index saved_articles_user_id_saved_at_idx
  on public.saved_articles (user_id, saved_at desc);

alter table public.saved_articles enable row level security;

revoke all on public.saved_articles from anon, authenticated;
grant select, insert, update, delete on public.saved_articles to authenticated;
grant select, insert, update, delete on public.saved_articles to service_role;

create policy "Users can view their own saved articles"
  on public.saved_articles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can save articles for themselves"
  on public.saved_articles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can re-save their own saved articles"
  on public.saved_articles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own saved articles"
  on public.saved_articles for delete
  to authenticated
  using ((select auth.uid()) = user_id);
