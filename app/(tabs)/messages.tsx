import { EmptyState } from '@/components/EmptyState';

// Mesajlar: şimdilik boş ekran. Mesajlaşma henüz yok.
export default function MessagesScreen() {
  return (
    <EmptyState
      icon="chatbubble-outline"
      title="Henüz mesajın yok"
      text="İlan sahipleriyle burada yazışacaksın."
    />
  );
}
