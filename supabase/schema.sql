-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run 하세요. (한 번만)
create table if not exists public.items (
  user_id    uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id         text    not null,
  kind       text    not null check (kind in ('subject', 'record')),
  data       jsonb   not null default '{}'::jsonb,
  updated_at timestamptz not null,
  deleted    boolean not null default false,
  primary key (user_id, id)
);

-- 로그인한 사용자는 자기 행만 읽고 쓸 수 있다 (이 정책이 데이터 보호의 핵심)
alter table public.items enable row level security;

drop policy if exists "own rows" on public.items;
create policy "own rows" on public.items
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 로그인한 사용자(authenticated)에게 테이블 사용 권한 부여.
-- (최근 Supabase 프로젝트는 SQL로 만든 테이블에 자동으로 권한을 주지 않는다.
--  행 단위 접근은 위의 RLS 정책이 다시 제한한다.)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.items to authenticated;
