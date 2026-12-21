import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import { useRouter } from 'expo-router'
import { signOut } from 'firebase/auth'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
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
import {
  DISTRICT_CENTERS,
  DISTRICT_OPTIONS,
  DIY_DEFAULT_REGION,
  STATUS_LABELS,
} from '../../lib/format'
import { useReports } from '../../lib/useReports'
import type { DiyDistrict, ReportStatus } from '../../types/database'

const STATUS_FILTERS: Array<{ key: ReportStatus; color: string }> = [
  { key: 'menunggu', color: COLORS.statusMenunggu },
  { key: 'diproses', color: COLORS.statusDiproses },
  { key: 'selesai', color: COLORS.statusSelesai },
  { key: 'ditolak', color: COLORS.statusDitolak },
]

export default function OperatorMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const mapRef = useRef<MapView | null>(null)
  const { reports, loading, error } = useReports()

  const [selectedDistrict, setSelectedDistrict] = useState<
    'Semua wilayah' | DiyDistrict
  >('Semua wilayah')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [selectedStatus, setSelectedStatus] = useState<ReportStatus | null>(
    null
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [tracksChanges, setTracksChanges] = useState(true)

  const districtReports = useMemo(() => {
    if (selectedDistrict === 'Semua wilayah') return reports
    return reports.filter((item) => item.district === selectedDistrict)
  }, [reports, selectedDistrict])

  const statusCounts = useMemo(() => {
    const counts: Record<ReportStatus, number> = {
      menunggu: 0,
      diproses: 0,
      selesai: 0,
      ditolak: 0,
    }
    for (const item of districtReports) {
      counts[item.status] += 1
    }
    return counts
  }, [districtReports])

  const visibleReports = useMemo(() => {
    if (!selectedStatus) return districtReports
    return districtReports.filter((item) => item.status === selectedStatus)
  }, [districtReports, selectedStatus])

  const selectedReport = useMemo(() => {
    if (visibleReports.length === 0) return null
    return (
      visibleReports.find((item) => item.id === selectedId) ?? visibleReports[0]
    )
  }, [visibleReports, selectedId])

  useEffect(() => {
    setTracksChanges(true)
    const timer = setTimeout(() => setTracksChanges(false), 600)
    return () => clearTimeout(timer)
  }, [visibleReports.length, selectedId, selectedDistrict, selectedStatus])

  const handleSelectDistrict = (option: 'Semua wilayah' | DiyDistrict) => {
    setSelectedDistrict(option)
    setDropdownOpen(false)
    setSelectedId(null)

    if (option === 'Semua wilayah') {
      mapRef.current?.animateToRegion(DIY_DEFAULT_REGION, 450)
      return
    }

    const center = DISTRICT_CENTERS[option]
    mapRef.current?.animateToRegion(
      {
        latitude: center.latitude,
        longitude: center.longitude,
        latitudeDelta: 0.16,
        longitudeDelta: 0.16,
      },
      450
    )
  }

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

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })

      mapRef.current?.animateToRegion(
        {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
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
        onPress={() => {
          if (dropdownOpen) setDropdownOpen(false)
        }}
      >
        {visibleReports.map((report) => {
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
                setDropdownOpen(false)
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
            <Text style={styles.brandText}>Monitoring</Text>
          </View>

          <Pressable
            style={styles.dropdownTrigger}
            onPress={() => setDropdownOpen((prev) => !prev)}
            hitSlop={6}
          >
            <Text style={styles.dropdownTriggerText} numberOfLines={1}>
              {selectedDistrict}
            </Text>
            <Ionicons
              name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={COLORS.primary}
            />
          </Pressable>
        </View>

        {dropdownOpen ? (
          <View style={styles.dropdownMenu}>
            {DISTRICT_OPTIONS.map((option) => {
              const active = option === selectedDistrict
              return (
                <Pressable
                  key={option}
                  style={[
                    styles.dropdownOption,
                    active && styles.dropdownOptionActive,
                  ]}
                  onPress={() => handleSelectDistrict(option)}
                >
                  <Text
                    style={[
                      styles.dropdownOptionText,
                      active && styles.dropdownOptionTextActive,
                    ]}
                  >
                    {option}
                  </Text>
                  {active ? (
                    <Ionicons
                      name="checkmark"
                      size={16}
                      color={COLORS.primary}
                    />
                  ) : null}
                </Pressable>
              )
            })}
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {STATUS_FILTERS.map((item) => {
            const active = selectedStatus === item.key
            return (
              <Pressable
                key={item.key}
                style={[styles.statusPill, active && styles.statusPillActive]}
                onPress={() =>
                  setSelectedStatus((prev) =>
                    prev === item.key ? null : item.key
                  )
                }
              >
                <View
                  style={[styles.statusDot, { backgroundColor: item.color }]}
                />
                <Text
                  style={[
                    styles.statusPillText,
                    active && styles.statusPillTextActive,
                  ]}
                >
                  {STATUS_LABELS[item.key]} {statusCounts[item.key]}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>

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
              Tidak ada laporan pada filter wilayah atau status ini.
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
    zIndex: 10,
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
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 150,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  dropdownTriggerText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.primary,
  },
  dropdownMenu: {
    alignSelf: 'flex-end',
    width: 196,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dropdownOptionActive: {
    backgroundColor: '#EDF4EF',
  },
  dropdownOptionText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  dropdownOptionTextActive: {
    fontFamily: FONTS.bodySemiBold,
    color: COLORS.primary,
  },
  chipsScroll: {
    gap: 6,
    paddingVertical: 2,
    paddingRight: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  statusPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusPillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    color: COLORS.textPrimary,
  },
  statusPillTextActive: {
    color: COLORS.surface,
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