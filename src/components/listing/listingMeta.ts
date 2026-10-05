// Kompakt ilan kartının soluk bilgi satırı için kısa biçimler. Veri ay ve kg olarak saklanır.

// 12 aydan küçük: "N ay". 12 ay ve üzeri: "N yaş"; yalnızca 3 yaşından küçükse artan ay eklenir ("1 yaş 6 ay").
export function compactAge(months: number | null | undefined): string | null {
  if (months == null || !Number.isFinite(months) || months < 0) return null;
  const total = Math.floor(months);
  if (total < 12) return `${total} ay`;
  const years = Math.floor(total / 12);
  const rest = total % 12;
  return years < 3 && rest > 0 ? `${years} yaş ${rest} ay` : `${years} yaş`;
}

export function compactWeight(kg: number | null | undefined): string | null {
  if (kg == null || !Number.isFinite(kg) || kg <= 0) return null;
  return `${String(kg).replace('.', ',')} kg`;
}

// Irk (yoksa hayvan sınıfı) · yaş · kilo. Olmayan parçalar gösterilmez; hiçbiri yoksa null.
export function metaLine(item: {
  breeds: { name: string } | null;
  animal_classes: { name: string } | null;
  age_months: number | null;
  weight_kg: number | null;
}): string | null {
  const parts = [
    item.breeds?.name ?? item.animal_classes?.name ?? null,
    compactAge(item.age_months),
    compactWeight(item.weight_kg),
  ].filter((p): p is string => !!p);
  return parts.length > 0 ? parts.join(' · ') : null;
}
