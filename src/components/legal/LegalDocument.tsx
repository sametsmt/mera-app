import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { policyMeta, type LegalSection } from '@/constants/legalTexts';
import { colors, fontSize, spacing } from '@/theme';

type Props = { title: string; sections: LegalSection[] };

// Kaydırılabilir düz metin: başlık, sürüm/tarih satırı ve bölümler.
export function LegalDocument({ title, sections }: Props) {
  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.meta}>{policyMeta()}</Text>
      {sections.map((section, index) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.heading}>
            {index + 1}. {section.title}
          </Text>
          {section.paragraphs.map((p, i) => (
            <Text key={i} style={styles.paragraph}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  title: { fontSize: fontSize.lg, fontWeight: '800', color: colors.text },
  meta: { fontSize: fontSize.sm, color: colors.textMuted },
  section: { gap: spacing.sm },
  heading: { fontSize: fontSize.md, fontWeight: '700', color: colors.text, marginTop: spacing.sm },
  paragraph: { fontSize: fontSize.md, lineHeight: 22, color: colors.text },
});
