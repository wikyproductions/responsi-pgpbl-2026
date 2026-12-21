import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'
import { COLORS } from '../constants/theme'
import type { ReportStatus } from '../types/database'

const PIN_CONFIG: Record<
  ReportStatus,
  { color: string; icon: 'alert' | 'ellipsis-horizontal' | 'checkmark' | 'close' }
> = {
  menunggu: { color: COLORS.statusMenunggu, icon: 'alert' },
  diproses: { color: COLORS.statusDiproses, icon: 'ellipsis-horizontal' },
  selesai: { color: COLORS.statusSelesai, icon: 'checkmark' },
  ditolak: { color: COLORS.statusDitolak, icon: 'close' },
}

interface MapPinMarkerProps {
  status: ReportStatus
  selected?: boolean
}

export function MapPinMarker({ status, selected = false }: MapPinMarkerProps) {
  const config = PIN_CONFIG[status]
  const size = selected ? 34 : 28

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.drop,
          {
            width: size,
            height: size,
            borderTopLeftRadius: size / 2,
            borderTopRightRadius: size / 2,
            borderBottomRightRadius: size / 2,
            borderBottomLeftRadius: 3,
            backgroundColor: config.color,
            borderColor: selected ? COLORS.accent : COLORS.surface,
            borderWidth: selected ? 2.5 : 2,
          },
        ]}
      >
        <View style={styles.iconWrap}>
          <Ionicons
            name={config.icon}
            size={selected ? 18 : 15}
            color={status === 'diproses' ? '#2B1B0A' : COLORS.surface}
          />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: 48,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 6,
  },
  drop: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-45deg' }],
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  iconWrap: {
    transform: [{ rotate: '45deg' }],
  },
})