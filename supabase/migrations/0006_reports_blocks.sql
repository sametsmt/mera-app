-- 0006_reports_blocks: ilan şikayeti ve kullanıcı engelleme (Aşama 4A-1).
-- Bağımlılık: 0001_profiles.sql (public.profiles), 0002_listings.sql (public.listings).
--
-- Not: reports, listings ile profiles arasında yeni bir ilişki yolu açar (PostgREST gömmelerinde belirsizlik).
-- İstemcide listings -> profiles gömmesi açık kısıt adıyla yapılmalıdır (profiles!listings_seller_id_fkey).

------------------------------------------------------------------------------
-- 1. blocks
------------------------------------------------------------------------------

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);

-- Profil silinince cascade; "Engellediklerim" listesi (en yeni üstte).
create index blocks_blocked_id_idx on public.blocks (blocked_id);
create index blocks_blocker_id_created_at_idx on public.blocks (blocker_id, created_at desc);

alter table public.blocks enable row level security;

-- Kullanıcı yalnızca kendi engellerini görür, ekler, kaldırır. Engellenen kişi engellendiğini göremez.
create policy "blocks_select_own"
  on public.blocks for select
  to authenticated
  using (blocker_id = (select auth.uid()));

create policy "blocks_insert_own"
  on public.blocks for insert
  to authenticated
  with check (blocker_id = (select auth.uid()));

create policy "blocks_delete_own"
  on public.blocks for delete
  to authenticated
  using (blocker_id = (select auth.uid()));

-- UPDATE yok. anon yetkisiz. created_at istemciden yazılamaz.
revoke all on table public.blocks from anon, authenticated;
grant select on table public.blocks to authenticated;
grant insert (blocker_id, blocked_id) on table public.blocks to authenticated;
grant delete on table public.blocks to authenticated;

------------------------------------------------------------------------------
-- 2. Engellenen satıcının ilanları engelleyene görünmez (RESTRICTIVE politika)
------------------------------------------------------------------------------

-- Restrictive politikalar mevcut (permissive) politikalarla VE'lenir; listings_select_visible'a dokunulmaz.
-- Feed, arama, Favorilerim (listings!inner), ilan detayı, listing_images (alt sorgu) ve favori ekleme koşulu
-- bu politikadan geçer. Satıcı kendini engelleyemediği için kendi ilanları hep görünür.
-- Geri alma: drop policy "listings_hide_blocked_sellers" on public.listings;
create policy "listings_hide_blocked_sellers"
  on public.listings as restrictive
  for select
  to authenticated
  using (
    not exists (
      select 1 from public.blocks b
      where b.blocker_id = (select auth.uid())
        and b.blocked_id = seller_id
    )
  );

------------------------------------------------------------------------------
-- 3. reports
------------------------------------------------------------------------------

create table public.reports (
  id            uuid primary key default gen_random_uuid(),
  -- Şikayetçi hesabı silinirse rapor kalır, kimlik düşer. Ekleme anında reporter_id = auth.uid() şartı sürer.
  reporter_id   uuid references public.profiles (id) on delete set null,
  -- İlan silinirse rapor kalır (kanıt). seller_id ve listing_title ilan silinince de saklanan kopyalardır.
  listing_id    uuid references public.listings (id) on delete set null,
  seller_id     uuid,
  listing_title text,
  reason        text not null
                check (reason in ('yaniltici', 'sahte_dolandiricilik', 'uygunsuz_icerik', 'yasakli_urun', 'diger')),
  note          text check (char_length(note) <= 500),
  status        text not null default 'open'
                check (status in ('open', 'reviewed', 'dismissed', 'actioned')),
  created_at    timestamptz not null default now(),
  -- "Diğer" seçilince açıklama zorunlu (en az 5 karakter).
  constraint reports_note_required_for_diger
    check (reason <> 'diger' or char_length(btrim(coalesce(note, ''))) >= 5),
  -- Aynı kullanıcı aynı ilanı iki kez şikayet edemez.
  constraint reports_reporter_listing_key unique (reporter_id, listing_id)
);

create index reports_status_created_at_idx on public.reports (status, created_at desc);
create index reports_listing_id_idx on public.reports (listing_id);
create index reports_seller_id_idx on public.reports (seller_id);

-- seller_id ve listing_title ilandan kopyalanır; istemci yazamaz (kolon grant'inde yok).
-- BEFORE INSERT, WITH CHECK politikasından önce çalışır; politika reddederse satır eklenmez.
create function public.reports_fill_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select l.seller_id, l.title
    into new.seller_id, new.listing_title
    from public.listings l
   where l.id = new.listing_id;
  return new;
end;
$$;

create trigger reports_fill_snapshot
  before insert on public.reports
  for each row execute function public.reports_fill_snapshot();

revoke execute on function public.reports_fill_snapshot() from public, anon, authenticated;

alter table public.reports enable row level security;

-- Yalnızca kendi adına ve yalnızca görünür, başkasına ait bir ilan için. Alt sorgu listings RLS'ine (restrictive
-- engel politikası dahil) tabidir: engellenen satıcının ilanı, engelleyen için görünmez, şikayet edilemez.
create policy "reports_insert_own"
  on public.reports for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.seller_id <> (select auth.uid())
    )
  );

-- Kullanıcı için SELECT/UPDATE/DELETE politikası ve grant'i yok: şikayetleri yalnızca service_role okur.
-- İstemci insert'ten sonra .select() / returning KULLANAMAZ (SELECT yetkisi yok, RLS hatası verir).
revoke all on table public.reports from anon, authenticated;
grant insert (reporter_id, listing_id, reason, note) on table public.reports to authenticated;
-- "Automatically expose" kapalı: admin paneli (Aşama 5) için service_role'e açık grant.
grant select, update, delete on table public.reports to service_role;
