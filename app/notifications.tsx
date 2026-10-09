import { EmptyState } from '@/components/EmptyState';

// Bildirimler: şimdilik boş durum. Fiyat düşüşü ve süre dolumu bildirimleri için veri/push altyapısı henüz yok;
// sahte bildirim gösterilmez.
export default function NotificationsScreen() {
  return (
    <EmptyState
      icon="notifications-outline"
      title="Henüz bildirimin yok"
      text="Favori ilanlarının fiyatı düştüğünde ve ilanının süresi dolmadan önce burada haber vereceğiz."
    />
  );
}
