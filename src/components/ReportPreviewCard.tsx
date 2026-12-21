import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { COLORS, FONTS, LAYOUT } from '../constants/theme'
import { formatShortDate } from '../lib/format'
import type { ReportItem } from '../lib/useReports'
import { StatusBadge, UrgencyBadge } from './ReportBadges'

interface ReportPreviewCardProps {
  report: ReportItem
  onPressDetail: (reportId: string) => void
}

export function ReportPreviewCard({
  report,
  onPressDetail,
}: ReportPreviewCardProps) {
  return (
    <Pressable
      style={styles.card}
      onPress={() => onPressDetail(report.id)}
      accessibilityRole="button"
      accessibilityLabel={`Buka detail ${report.title}`}
    >
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {report.title}
        </Text>

        <View style={styles.badgesRow}>
          <StatusBadge status={report.status} />
          <UrgencyBadge urgency={report.urgency} />
        </View>

        <Text style={styles.meta} numberOfLines={1}>
          {report.address} · {formatShortDate(report.createdAt)}
        </Text>
      </View>

      <View style={styles.arrowCircle}>
        <Ionicons name="chevron-forward" size={20} color={COLORS.surface} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
  },
  content: {
    flex: 1,
    gap: 6,
  },
  title: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: COLORS.textPrimary,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  meta: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  arrowCircle: {
    width: LAYOUT.minTouchSize,
    height: LAYOUT.minTouchSize,
    borderRadius: LAYOUT.minTouchSize / 2,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
})