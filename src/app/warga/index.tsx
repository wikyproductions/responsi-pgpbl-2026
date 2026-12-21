import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import { useRouter } from 'expo-router'
import { signOut } from 'firebase/auth'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import MapView, { Marker } from 'react-native-maps'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BrandPinLogo } from '../../components/BrandPinLogo'
import { MapPinMarker } from '../../components/MapPinMarker'
import { ReportPreviewCard } from '../../components/ReportPreviewCard'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth } from '../../lib/firebase'
import { DIY_DEFAULT_REGION } from '../../lib/format'
import { useReports } from '../../lib/useReports'

const LEGEND_ITEMS = [
  { label: 'Menunggu', color: COLORS.statusMenunggu },
  { label: 'Diproses', color: COLORS.statusDiproses },
  { label: 'Selesai', color: COLORS.statusSelesai },
  { label: 'Ditolak', color: COLORS.statusDitolak },
]

export default function WargaMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const mapRef = useRef<MapView | null>(null)
  const { reports, loading, error } = useReports()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [tracksChanges, setTracksChanges] = useState(true)

  useEffect(() => {
    setTracksChanges(true)
    const timer = setTimeout(() => setTracksChanges(false), 600)
    return () => clearTimeout(timer)
  }, [reports.length, selectedId])

  const selectedReport = useMemo(() => {
    if (reports.length === 0) return null
    return reports.find((item) => item.id === selectedId) ?? reports[0]
  }, [reports, selectedId])

  const handleRecenter = async () => {
    try {
      setLocating(true)
      const permission = await Location.requestForegroundPermissionsAsync()
      if (!permission.granted) {
        Alert.alert(
          'Izin lokasi diperlukan',
          'Aktifkan izin lokasi agar peta dapat menuju posisi Anda.'
        )
        return
      }

      let position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })

      if (!position) {
        const last = await Location.getLastKnownPositionAsync()
        if (!last) {
          Alert.alert(
            'Lokasi belum terbaca',
            'Pastikan fitur lokasi aktif atau atur titik GPS di menu Location emulator.'
          )
          return
        }
        position = last
      }

      mapRef.current?.animateToRegion(
        {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        },
        500
      )
    } catch {
      Alert.alert(
        'Lokasi belum tersedia',
        'Atur titik GPS melalui panel Location emulator lalu coba lagi.'
      )
    } finally {
      setLocating(false)
    }
  }

  const handleLogout = () => {
    Alert.alert('Keluar dari akun?', 'Anda akan kembali ke halaman Masuk.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => {
          void signOut(auth).then(() => {
            router.replace('/auth/login')
          })
        },
      },
    ])
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={DIY_DEFAULT_REGION}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {reports.map((report) => {
          const isSelected = selectedReport?.id === report.id
          return (
            <Marker
              key={report.id}
              coordinate={{
                latitude: report.latitude,
                longitude: report.longitude,
              }}
              anchor={{ x: 0.5, y: 0.92 }}
              tracksViewChanges={tracksChanges}
              zIndex={isSelected ? 10 : 1}
              onPress={() => {
                setSelectedId(report.id)
                mapRef.current?.animateToRegion(
                  {
                    latitude: report.latitude,
                    longitude: report.longitude,
                    latitudeDelta: 0.08,
                    longitudeDelta: 0.08,
                  },
                  350
                )
              }}
            >
              <MapPinMarker status={report.status} selected={isSelected} />
            </Marker>
          )
        })}
      </MapView>

      <View
        pointerEvents="box-none"
        style={[styles.topOverlay, { paddingTop: Math.max(insets.top, 10) }]}
      >
        <View style={styles.headerCard}>
          <View style={styles.brandRow}>
            <BrandPinLogo size={26} />
            <Text style={styles.brandText}>AyomJogja</Text>
          </View>
          <Text style={styles.countText}>
            {loading ? 'Memuat...' : `${reports.length} laporan di peta`}
          </Text>
        </View>

        <View style={styles.legendPill}>
          {LEGEND_ITEMS.map((item) => (
            <View key={item.label} style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: item.color }]}
              />
              <Text style={styles.legendText}>{item.label}</Text>
            </View>
          ))}
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>

      <View pointerEvents="box-none" style={styles.bottomOverlay}>
        <View style={styles.fabRow}>
          <Pressable
            style={styles.fabButton}
            onPress={handleLogout}
            accessibilityLabel="Keluar akun"
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={COLORS.textPrimary}
            />
          </Pressable>

          <Pressable
            style={styles.fabButton}
            onPress={() => void handleRecenter()}
            disabled={locating}
            accessibilityLabel="Pusatkan ke lokasi saya"
          >
            {locating ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Ionicons name="locate" size={21} color={COLORS.primary} />
            )}
          </Pressable>
        </View>

        {selectedReport ? (
          <ReportPreviewCard
            report={selectedReport}
            onPressDetail={(id) =>
              router.push({ pathname: '/report/[id]', params: { id } })
            }
          />
        ) : !loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              Belum ada laporan pohon di peta. Tekan tab Lapor untuk mengirim
              laporan pertama.
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E9F0EA',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: LAYOUT.screenPaddingX,
    right: LAYOUT.screenPaddingX,
    gap: 8,
  },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandText: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
    color: COLORS.primary,
  },
  countText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexWrap: 'wrap',
    gap: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 10.5,
    color: COLORS.textPrimary,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: LAYOUT.radiusMd,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    color: COLORS.danger,
  },
  bottomOverlay: {
    position: 'absolute',
    left: LAYOUT.screenPaddingX,
    right: LAYOUT.screenPaddingX,
    bottom: 12,
    gap: 10,
  },
  fabRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fabButton: {
    width: LAYOUT.minTouchSize,
    height: LAYOUT.minTouchSize,
    borderRadius: LAYOUT.minTouchSize / 2,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  emptyText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
})