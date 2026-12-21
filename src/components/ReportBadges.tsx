import { StyleSheet, Text, View } from 'react-native'
import { COLORS, FONTS } from '../constants/theme'
import { STATUS_LABELS, URGENCY_LABELS } from '../lib/format'
import type { ReportStatus, ReportUrgency } from '../types/database'

const STATUS_STYLES: Record<ReportStatus, { bg: string; text: string }> = {
  menunggu: { bg: '#FDE8E8', text: '#C81E1E' },
  diproses: { bg: '#FEF0DF', text: '#9A4D00' },
  selesai: { bg: '#E0F5F2', text: '#166B61' },
  ditolak: { bg: '#ECEEF0', text: '#495057' },
}

const URGENCY_STYLES: Record<
  ReportUrgency,
  { bg: string; text: string; activeColor: string; mutedColor: string; bars: number }
> = {
  rendah: {
    bg: '#E3F5EA',
    text: '#1E6B45',
    activeColor: '#1E6B45',
    mutedColor: '#B7DFC7',
    bars: 1,
  },
  sedang: {
    bg: '#FDF3D0',
    text: '#8A5A00',
    activeColor: '#B77900',
    mutedColor: '#EBD68E',
    bars: 2,
  },
  darurat: {
    bg: '#A61B23',
    text: '#FFFFFF',
    activeColor: '#FFFFFF',
    mutedColor: 'rgba(255, 255, 255, 0.35)',
    bars: 3,
  },
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const palette = STATUS_STYLES[status]
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.label, { color: palette.text }]}>
        {STATUS_LABELS[status]}
      </Text>
    </View>
  )
}

export function UrgencyBadge({ urgency }: { urgency: ReportUrgency }) {
  const palette = URGENCY_STYLES[urgency]
  return (
    <View style={[styles.badge, styles.row, { backgroundColor: palette.bg }]}>
      <View style={styles.barsWrap}>
        {[5, 8, 11].map((height, index) => (
          <View
            key={height}
            style={[
              styles.bar,
              {
                height,
                backgroundColor:
                  index < palette.bars
                    ? palette.activeColor
                    : palette.mutedColor,
              },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: palette.text }]}>
        {URGENCY_LABELS[urgency]}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  barsWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    height: 11,
  },
  bar: {
    width: 2.5,
    borderRadius: 1,
  },
  label: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
})