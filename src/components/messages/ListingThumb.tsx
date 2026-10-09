import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { CoverPlaceholder } from '@/components/listing/CoverPlaceholder';
import { listingImageUrl } from '@/lib/listings';

type Props = {
  // İlanın ilk fotoğrafı (0011: listing_thumb_path). null: ilan silinmiş ya da fotoğrafsız.
  path: string | null;
  // Kenar uzunluğu (liste 48, sohbet şeridi 40).
  size: number;
};

// Yuvarlak köşeli kare ilan önizlemesi. Arkada her zaman nötr yer tutucu (gri zemin, paw ikonu) durur: görsel yokken,
// yüklenirken ya da hata verince boyut sabit kalır, satır zıplamaz. Görsele açık width/height verilir.
export function ListingThumb({ path, size }: Props) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [path]);

  const box = { width: size, height: size, borderRadius: size >= 48 ? 12 : 8 };
  return (
    <View style={[styles.box, box]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <CoverPlaceholder size={Math.round(size * 0.5)} style={{ width: size, height: size }} />
      {path && !failed ? (
        <Image
          source={{ uri: listingImageUrl(path) }}
          style={[styles.image, { width: size, height: size }]}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  image: { position: 'absolute', top: 0, left: 0 },
});
