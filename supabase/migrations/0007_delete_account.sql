-- 0007_delete_account: kullanıcının kendi hesabını silmesi (Aşama 4A-2).
-- Bağımlılık: 0001 (profiles -> auth.users), 0002 (listings, listing_images), 0005 (favorites), 0006 (blocks, reports).
--
-- Silme zinciri (hepsi mevcut FK'lerin on delete davranışıdır, fonksiyon ek silme yapmaz):
--   auth.users -> profiles (cascade) -> listings (cascade) -> listing_images (cascade)
--   profiles/listings -> favorites (cascade, iki yönde: kullanıcının favorileri ve ilanındaki favoriler)
--   profiles -> blocks (cascade, iki yönde: kullanıcının engelleri ve onu engelleyenlerin satırları)
--   reports: reporter_id ve listing_id on delete SET NULL; seller_id ve listing_title kanıt kopyası kalır.
-- Storage dosyaları (listing-images) bu fonksiyonla silinemez (storage.objects'e doğrudan DELETE engelli):
-- uygulama dosyaları ÖNCE siler, SONRA bu fonksiyonu çağırır.
--
-- Geri alma (fonksiyon kaldırılır, silinen hesaplar geri gelmez):
--   drop function public.delete_my_account();

-- Argümansız: yalnızca çağıranın kendi hesabı (auth.uid()); başkasını silmenin yolu yoktur.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Oturum gerekli' using errcode = '42501';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
