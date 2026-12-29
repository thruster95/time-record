-- "함께" 탭(공부시간 공유)용 테이블. Supabase SQL Editor에 붙여 넣고 Run 하세요. (한 번만, schema.sql 실행 후)
-- 공유되는 것: 닉네임, 공부 항목의 이름·색·시작 전 누적, 항목별 일별 공부시간. 메모는 올라가지 않습니다.
-- 이전 버전(일별 총합만 공유)을 이미 실행했어도 그대로 다시 실행하면 됩니다. (올려 둔 일별 데이터는 앱이 자동으로 다시 올립니다)

create table if not exists public.profiles (
  user_id         uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nickname        text not null check (char_length(nickname) between 1 and 20),
  share_enabled   boolean not null default false,
  initial_minutes integer not null default 0 check (initial_minutes >= 0),
  updated_at      timestamptz not null default now()
);

drop table if exists public.shared_daily;

create table public.shared_daily (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  subject_id text not null,
  minutes    integer not null check (minutes > 0),
  primary key (user_id, date, subject_id)
);

create table if not exists public.shared_subjects (
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id      text not null,
  name            text not null check (char_length(name) between 1 and 40),
  color           text not null,
  initial_minutes integer not null default 0 check (initial_minutes >= 0),
  primary key (user_id, subject_id)
);

alter table public.profiles enable row level security;
alter table public.shared_daily enable row level security;
alter table public.shared_subjects enable row level security;

-- 프로필: 내 것 또는 공유를 켠 사람의 것만 읽을 수 있고, 쓰기는 내 것만
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
  for select to authenticated
  using (share_enabled or auth.uid() = user_id);

drop policy if exists "profiles write" on public.profiles;
create policy "profiles write" on public.profiles
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 일별 공부시간: 내 것 또는 공유를 켠 사람의 것만 읽을 수 있고, 쓰기는 내 것만
drop policy if exists "daily read" on public.shared_daily;
create policy "daily read" on public.shared_daily
  for select to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.profiles p
      where p.user_id = shared_daily.user_id and p.share_enabled
    )
  );

drop policy if exists "daily write" on public.shared_daily;
create policy "daily write" on public.shared_daily
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "subjects read" on public.shared_subjects;
create policy "subjects read" on public.shared_subjects
  for select to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.profiles p
      where p.user_id = shared_subjects.user_id and p.share_enabled
    )
  );

drop policy if exists "subjects write" on public.shared_subjects;
create policy "subjects write" on public.shared_subjects
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.shared_daily to authenticated;
grant select, insert, update, delete on public.shared_subjects to authenticated;
