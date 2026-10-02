-- 0001_profiles: kullanıcı profilleri, RLS ve otomatik profil oluşturma.

create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text,
  avatar_url     text,
  phone          text,
  phone_verified boolean not null default false,
  account_type   text not null default 'bireysel'
                 check (account_type in ('bireysel', 'kurumsal')),
  city           text,
  district       text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- updated_at otomatik güncelleme
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Yeni kullanıcı kaydolunca profil satırı oluştur
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger fonksiyonları istemciden çağrılamasın
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- RLS
alter table public.profiles enable row level security;

create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- INSERT ve DELETE için policy yok: istemciye kapalı.
-- anon/public erişimi kapalı.
revoke all on table public.profiles from anon, authenticated;

-- Column-level yetki: yalnızca bu kolonlar okunabilir/güncellenebilir.
-- phone, phone_verified, account_type istemciden yazılamaz (phone Aşama 4'te açılacak).
grant select on table public.profiles to authenticated;
grant update (full_name, avatar_url, city, district) on table public.profiles to authenticated;
