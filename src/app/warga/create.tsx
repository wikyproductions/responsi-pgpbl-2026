import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { get, push, ref, serverTimestamp, update } from 'firebase/database'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import MapView, { Marker, type MapPressEvent } from 'react-native-maps'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapPinMarker } from '../../components/MapPinMarker'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth, db } from '../../lib/firebase'
import {
  CATEGORY_LABELS,
  detectDistrict,
  DISTRICT_LIST,
  formatCoord,
  URGENCY_LABELS,
} from '../../lib/format'
import { pickAndCompressImage } from '../../lib/imageHelper'
import type {
  DiyDistrict,
  ReportCategory,
  ReportUrgency,
  TreeReport,
  UserProfile,
} from '../../types/database'

const DEFAULT_COORDS = {
  latitude: -7.801389,
  longitude: 110.364722,
}

const URGENCY_OPTIONS: ReportUrgency[] = ['rendah', 'sedang', 'darurat']

export default function CreateReportScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ editId?: string }>()
  const editId =
    typeof params.editId === 'string' && params.editId.length > 0
      ? params.editId
      : null
  const isEditMode = editId !== null

  const miniMapRef = useRef<MapView | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<ReportCategory>('preventif')
  const [urgency, setUrgency] = useState<ReportUrgency>('darurat')
  const [latitude, setLatitude] = useState(DEFAULT_COORDS.latitude)
  const [longitude, setLongitude] = useState(DEFAULT_COORDS.longitude)
  const [address, setAddress] = useState('Jl. Malioboro, Kota Yogyakarta')
  const [district, setDistrict] = useState<DiyDistrict>('Kota Yogyakarta')
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const [gpsActive, setGpsActive] = useState(false)
  const [locating, setLocating] = useState(false)
  const [photoDataUri, setPhotoDataUri] = useState<string | null>(null)
  const [photoChanged, setPhotoChanged] = useState(false)
  const [pickingPhoto, setPickingPhoto] = useState(false)
  const [loadingEdit, setLoadingEdit] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [tracksChanges, setTracksChanges] = useState(true)

  useEffect(() => {
    setTracksChanges(true)
    const timer = setTimeout(() => setTracksChanges(false), 500)
    return () => clearTimeout(timer)
  }, [latitude, longitude])

  const reverseLookup = useCallback(async (lat: number, lng: number) => {
    try {
      const results = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lng,
      })
      const first = results[0]
      if (!first) {
        setAddress(`${formatCoord(lat)}, ${formatCoord(lng)}`)
        setDistrict(detectDistrict('', lat, lng))
        return
      }

      const streetPart = [first.street, first.streetNumber]
        .filter(Boolean)
        .join(' ')
      const areaPart = first.subregion || first.city || first.district || ''
      const combined = [streetPart || first.name, areaPart]
        .filter(Boolean)
        .join(', ')
      const finalAddress = combined || `${formatCoord(lat)}, ${formatCoord(lng)}`
      const fullHint = [
        first.street,
        first.district,
        first.subregion,
        first.city,
        first.region,
      ]
        .filter(Boolean)
        .join(' ')

      setAddress(finalAddress)
      setDistrict(detectDistrict(fullHint, lat, lng))
    } catch {
      setAddress(`${formatCoord(lat)}, ${formatCoord(lng)}`)
      setDistrict(detectDistrict('', lat, lng))
    }
  }, [])

  const fetchCurrentLocation = useCallback(async () => {
    setLocating(true)
    try {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (!permission.granted) {
        setGpsActive(false)
        setAccuracy(null)
        Alert.alert(
          'Izin lokasi diperlukan',
          'Aktifkan izin lokasi agar titik pohon terdeteksi otomatis.'
        )
        return
      }

      let position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })

      if (!position) {
        const last = await Location.getLastKnownPositionAsync()
        if (!last) {
          setGpsActive(false)
          setAccuracy(null)
          return
        }
        position = last
      }

      const nextLat = position.coords.latitude
      const nextLng = position.coords.longitude
      setLatitude(nextLat)
      setLongitude(nextLng)
      setAccuracy(
        position.coords.accuracy ? Math.round(position.coords.accuracy) : null
      )
      setGpsActive(true)

      miniMapRef.current?.animateToRegion(
        {
          latitude: nextLat,
          longitude: nextLng,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        400
      )

      await reverseLookup(nextLat, nextLng)
    } catch {
      setGpsActive(false)
      setAccuracy(null)
      Alert.alert(
        'GPS belum terbaca',
        'Atur koordinat pada menu Location emulator atau ketuk titik pada mini peta.'
      )
    } finally {
      setLocating(false)
    }
  }, [reverseLookup])

  const resetForm = useCallback(() => {
    setTitle('')
    setDescription('')
    setCategory('preventif')
    setUrgency('darurat')
    setPhotoDataUri(null)
    setPhotoChanged(false)
    setGpsActive(false)
    setAccuracy(null)
    void fetchCurrentLocation()
  }, [fetchCurrentLocation])

  useEffect(() => {
    if (!editId) {
      void fetchCurrentLocation()
      return
    }

    let active = true
    const loadExisting = async () => {
      setLoadingEdit(true)
      try {
        const reportSnap = await get(ref(db, `reports/${editId}`))
        const existing = reportSnap.val() as TreeReport | null

        if (!active) return

        if (!existing) {
          Alert.alert('Laporan tidak ditemukan', 'Data laporan sudah dihapus.')
          router.setParams({ editId: '' })
          return
        }

        if (existing.userId !== auth.currentUser?.uid) {
          Alert.alert(
            'Akses ditolak',
            'Anda hanya dapat mengedit laporan milik sendiri.'
          )
          router.setParams({ editId: '' })
          return
        }

        if (existing.status !== 'menunggu') {
          Alert.alert(
            'Tidak bisa diedit',
            'Laporan ini sudah ditangani petugas.'
          )
          router.setParams({ editId: '' })
          return
        }

        setTitle(existing.title)
        setDescription(existing.description)
        setCategory(existing.category)
        setUrgency(existing.urgency)
        setLatitude(existing.latitude)
        setLongitude(existing.longitude)
        setAddress(existing.address)
        setDistrict(existing.district)
        setPhotoChanged(false)
        setGpsActive(true)
        setAccuracy(null)

        miniMapRef.current?.animateToRegion(
          {
            latitude: existing.latitude,
            longitude: existing.longitude,
            latitudeDelta: 0.008,
            longitudeDelta: 0.008,
          },
          350
        )

        if (existing.hasPhotoBefore) {
          const photoSnap = await get(ref(db, `reportPhotos/${editId}/before`))
          const existingPhoto = photoSnap.val() as string | null
          if (active && existingPhoto) {
            setPhotoDataUri(existingPhoto)
          }
        } else {
          setPhotoDataUri(null)
        }
      } catch {
        Alert.alert('Gagal memuat', 'Tidak dapat mengambil data laporan lama.')
      } finally {
        if (active) setLoadingEdit(false)
      }
    }

    void loadExisting()
    return () => {
      active = false
    }
  }, [editId, fetchCurrentLocation, router])

  const handlePickPhoto = async (source: 'camera' | 'library') => {
    setPickingPhoto(true)
    const result = await pickAndCompressImage(source)
    setPickingPhoto(false)

    if (result.error) {
      Alert.alert('Foto belum diambil', result.error)
      return
    }
    if (result.dataUri) {
      setPhotoDataUri(result.dataUri)
      setPhotoChanged(true)
    }
  }

  const handleMapTap = (event: MapPressEvent) => {
    const coord = event.nativeEvent.coordinate
    setLatitude(coord.latitude)
    setLongitude(coord.longitude)
    setGpsActive(true)
    setAccuracy(null)
    void reverseLookup(coord.latitude, coord.longitude)
  }

  const handleCancelEdit = () => {
    router.setParams({ editId: '' })
    resetForm()
  }

  const handleSubmit = async () => {
    const user = auth.currentUser
    if (!user) {
      Alert.alert('Sesi berakhir', 'Silakan masuk kembali ke akun Anda.')
      router.replace('/auth/login')
      return
    }

    const cleanTitle = title.trim()
    const cleanDescription = description.trim()
    const cleanAddress = address.trim() || `${formatCoord(latitude)}, ${formatCoord(longitude)}`

    if (!cleanTitle) {
      Alert.alert('Judul wajib diisi', 'Tuliskan judul singkat kondisi pohon.')
      return
    }
    if (!cleanDescription) {
      Alert.alert(
        'Deskripsi wajib diisi',
        'Jelaskan kondisi akar, batang, dahan, atau ancaman sekitar.'
      )
      return
    }

    setSubmitting(true)
    try {
      if (isEditMode && editId) {
        const statusSnap = await get(ref(db, `reports/${editId}/status`))
        if (statusSnap.val() !== 'menunggu') {
          Alert.alert(
            'Tidak bisa disimpan',
            'Laporan sudah mulai diproses petugas sehingga tidak dapat diubah.'
          )
          router.setParams({ editId: '' })
          return
        }

        const updates: Record<string, unknown> = {
          [`reports/${editId}/title`]: cleanTitle,
          [`reports/${editId}/description`]: cleanDescription,
          [`reports/${editId}/category`]: category,
          [`reports/${editId}/urgency`]: urgency,
          [`reports/${editId}/latitude`]: latitude,
          [`reports/${editId}/longitude`]: longitude,
          [`reports/${editId}/address`]: cleanAddress,
          [`reports/${editId}/district`]: district,
          [`reports/${editId}/updatedAt`]: serverTimestamp(),
        }

        if (photoChanged) {
          updates[`reports/${editId}/hasPhotoBefore`] = Boolean(photoDataUri)
          updates[`reportPhotos/${editId}/before`] = photoDataUri
            ? photoDataUri
            : null
        }

        await update(ref(db), updates)

        const targetId = editId
        router.setParams({ editId: '' })
        resetForm()
        Alert.alert('Perubahan tersimpan', 'Detail laporan berhasil diperbarui.')
        router.push({ pathname: '/report/[id]', params: { id: targetId } })
        return
      }

      const profileSnap = await get(ref(db, `users/${user.uid}`))
      const profile = profileSnap.val() as UserProfile | null
      const reporterName = profile?.fullName || user.email || 'Warga'

      const newReportRef = push(ref(db, 'reports'))
      const reportId = newReportRef.key
      if (!reportId) {
        throw new Error('ID laporan gagal dibuat')
      }

      const newReport = {
        userId: user.uid,
        userName: reporterName,
        title: cleanTitle,
        description: cleanDescription,
        category,
        urgency,
        status: 'menunggu',
        latitude,
        longitude,
        address: cleanAddress,
        district,
        hasPhotoBefore: Boolean(photoDataUri),
        hasPhotoAfter: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      const updates: Record<string, unknown> = {
        [`reports/${reportId}`]: newReport,
      }
      if (photoDataUri) {
        updates[`reportPhotos/${reportId}/before`] = photoDataUri
      }

      await update(ref(db), updates)
      resetForm()
      Alert.alert(
        'Laporan terkirim',
        'Laporan masuk dengan status Menunggu dan sudah tampil di peta.'
      )
      router.push('/warga/my-reports')
    } catch {
      Alert.alert(
        'Gagal mengirim laporan',
        'Periksa koneksi internet Anda lalu coba kirim kembali.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.pageTitle}>
                {isEditMode ? 'Edit Laporan' : 'Lapor Pohon'}
              </Text>
              <Text style={styles.pageSubtitle}>
                {isEditMode
                  ? 'Perbarui data selama status masih Menunggu.'
                  : 'Foto, titik lokasi, dan tingkat bahaya. Itu saja.'}
              </Text>
            </View>
            {isEditMode ? (
              <Pressable
                style={styles.cancelEditButton}
                onPress={handleCancelEdit}
              >
                <Text style={styles.cancelEditText}>Batal</Text>
              </Pressable>
            ) : null}
          </View>

          {loadingEdit ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loadingText}>Memuat data laporan...</Text>
            </View>
          ) : (
            <>
              <View style={styles.locationCard}>
                <View style={styles.mapFrame}>
                  <MapView
                    ref={miniMapRef}
                    style={StyleSheet.absoluteFill}
                    initialRegion={{
                      latitude,
                      longitude,
                      latitudeDelta: 0.008,
                      longitudeDelta: 0.008,
                    }}
                    onPress={handleMapTap}
                    showsUserLocation
                    showsMyLocationButton={false}
                  >
                    <Marker
                      coordinate={{ latitude, longitude }}
                      anchor={{ x: 0.5, y: 0.92 }}
                      tracksViewChanges={tracksChanges}
                    >
                      <MapPinMarker status="menunggu" selected />
                    </Marker>
                  </MapView>

                  <View style={styles.gpsBadge}>
                    <View
                      style={[
                        styles.gpsDot,
                        {
                          backgroundColor: gpsActive
                            ? COLORS.statusSelesai
                            : COLORS.statusDiproses,
                        },
                      ]}
                    />
                    <Text style={styles.gpsText}>
                      {locating
                        ? 'Mencari GPS...'
                        : gpsActive
                          ? accuracy !== null
                            ? `GPS aktif · ±${accuracy} m`
                            : 'Titik dipilih manual'
                          : 'Ketuk peta / perbarui GPS'}
                    </Text>
                  </View>
                </View>

                <View style={styles.locationBody}>
                  <Text style={styles.addressText} numberOfLines={2}>
                    {address}
                  </Text>
                  <Text style={styles.coordText}>
                    {formatCoord(latitude)}, {formatCoord(longitude)}
                  </Text>

                  <Pressable
                    style={styles.refreshLocationBtn}
                    onPress={() => void fetchCurrentLocation()}
                    disabled={locating || submitting}
                  >
                    {locating ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <>
                        <Ionicons
                          name="locate"
                          size={16}
                          color={COLORS.primary}
                        />
                        <Text style={styles.refreshLocationText}>
                          Perbarui lokasi
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Wilayah DIY</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.districtRow}
                >
                  {DISTRICT_LIST.map((item) => {
                    const active = item === district
                    return (
                      <Pressable
                        key={item}
                        style={[
                          styles.districtChip,
                          active && styles.districtChipActive,
                        ]}
                        onPress={() => setDistrict(item)}
                      >
                        <Text
                          style={[
                            styles.districtChipText,
                            active && styles.districtChipTextActive,
                          ]}
                        >
                          {item}
                        </Text>
                      </Pressable>
                    )
                  })}
                </ScrollView>
              </View>

              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Foto kondisi pohon</Text>
                <View style={styles.photoBox}>
                  {photoDataUri ? (
                    <View style={styles.previewWrap}>
                      <Image
                        source={{ uri: photoDataUri }}
                        style={styles.previewImage}
                        resizeMode="cover"
                      />
                      <Pressable
                        style={styles.removePhotoBtn}
                        onPress={() => {
                          setPhotoDataUri(null)
                          setPhotoChanged(true)
                        }}
                      >
                        <Ionicons
                          name="close"
                          size={16}
                          color={COLORS.surface}
                        />
                      </Pressable>
                    </View>
                  ) : (
                    <Text style={styles.photoHint}>
                      Belum ada foto. Pastikan batang, akar, dan jalan di
                      sekitarnya terlihat.
                    </Text>
                  )}

                  <View style={styles.photoButtonRow}>
                    <Pressable
                      style={[
                        styles.photoPrimaryBtn,
                        pickingPhoto && styles.disabled,
                      ]}
                      onPress={() => void handlePickPhoto('camera')}
                      disabled={pickingPhoto || submitting}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={17}
                        color={COLORS.surface}
                      />
                      <Text style={styles.photoPrimaryBtnText}>Kamera</Text>
                    </Pressable>

                    <Pressable
                      style={[
                        styles.photoSecondaryBtn,
                        pickingPhoto && styles.disabled,
                      ]}
                      onPress={() => void handlePickPhoto('library')}
                      disabled={pickingPhoto || submitting}
                    >
                      <Ionicons
                        name="image-outline"
                        size={17}
                        color={COLORS.primary}
                      />
                      <Text style={styles.photoSecondaryBtnText}>Galeri</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Judul laporan</Text>
                <TextInput
                  style={styles.input}
                  placeholder="mis. Pohon beringin miring dekat jalan"
                  placeholderTextColor={COLORS.textMuted}
                  value={title}
                  onChangeText={setTitle}
                  editable={!submitting}
                />
              </View>

              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Kategori</Text>
                <View style={styles.categoryRow}>
                  {(['preventif', 'kejadian'] as ReportCategory[]).map(
                    (item) => {
                      const active = category === item
                      return (
                        <Pressable
                          key={item}
                          style={[
                            styles.categoryCard,
                            active && styles.categoryCardActive,
                          ]}
                          onPress={() => setCategory(item)}
                        >
                          <Text
                            style={[
                              styles.categoryTitle,
                              active && styles.categoryTitleActive,
                            ]}
                          >
                            {CATEGORY_LABELS[item]}
                          </Text>
                          <Text
                            style={[
                              styles.categoryDesc,
                              active && styles.categoryDescActive,
                            ]}
                          >
                            {item === 'preventif'
                              ? 'Miring atau lapuk'
                              : 'Sudah tumbang'}
                          </Text>
                        </Pressable>
                      )
                    }
                  )}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Tingkat urgensi</Text>
                <View style={styles.urgencyRow}>
                  {URGENCY_OPTIONS.map((item) => {
                    const active = urgency === item
                    const barCount = item === 'rendah' ? 1 : item === 'sedang' ? 2 : 3
                    const activeBg =
                      item === 'darurat'
                        ? '#A61B23'
                        : item === 'sedang'
                          ? '#FDF3D0'
                          : '#E3F5EA'
                    const activeBorder =
                      item === 'darurat'
                        ? '#A61B23'
                        : item === 'sedang'
                          ? '#D99E00'
                          : '#1E6B45'
                    const activeText =
                      item === 'darurat'
                        ? COLORS.surface
                        : item === 'sedang'
                          ? '#8A5A00'
                          : '#1E6B45'

                    return (
                      <Pressable
                        key={item}
                        style={[
                          styles.urgencyBtn,
                          active && {
                            backgroundColor: activeBg,
                            borderColor: activeBorder,
                          },
                        ]}
                        onPress={() => setUrgency(item)}
                      >
                        <View style={styles.signalWrap}>
                          {[5, 8, 11].map((h, idx) => (
                            <View
                              key={h}
                              style={[
                                styles.signalBar,
                                {
                                  height: h,
                                  backgroundColor:
                                    idx < barCount
                                      ? active
                                        ? activeText
                                        : COLORS.textSecondary
                                      : active
                                        ? item === 'darurat'
                                          ? 'rgba(255,255,255,0.35)'
                                          : 'rgba(0,0,0,0.16)'
                                        : COLORS.border,
                                },
                              ]}
                            />
                          ))}
                        </View>
                        <Text
                          style={[
                            styles.urgencyLabel,
                            active && { color: activeText },
                          ]}
                        >
                          {URGENCY_LABELS[item]}
                        </Text>
                        {active && item === 'darurat' ? (
                          <Ionicons
                            name="checkmark"
                            size={13}
                            color={COLORS.surface}
                          />
                        ) : null}
                      </Pressable>
                    )
                  })}
                </View>
              </View>

              <View style={styles.section}>
                <Text style={styles.fieldLabel}>Deskripsi</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Apa yang Anda lihat? Misalnya akar terangkat, batang retak, atau dahan menggantung."
                  placeholderTextColor={COLORS.textMuted}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  textAlignVertical="top"
                  editable={!submitting}
                />
              </View>

              <Pressable
                style={[styles.submitButton, submitting && styles.disabled]}
                onPress={() => void handleSubmit()}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.submitButtonText}>
                    {isEditMode ? 'Simpan Perubahan' : 'Kirim Laporan'}
                  </Text>
                )}
              </Pressable>

              <Text style={styles.footerNote}>
                {isEditMode
                  ? 'Perubahan langsung diperbarui di peta dan antrean operator.'
                  : 'Laporan masuk berstatus Menunggu. Anda masih bisa mengubah atau menghapusnya sampai petugas mulai memproses.'}
              </Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingTop: 12,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  headerTextWrap: {
    flex: 1,
  },
  pageTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    color: COLORS.primary,
  },
  pageSubtitle: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  cancelEditButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  cancelEditText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  loadingWrap: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  locationCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 16,
  },
  mapFrame: {
    height: 124,
    backgroundColor: '#E5EFE7',
  },
  gpsBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  gpsDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  gpsText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 10.5,
    color: COLORS.textPrimary,
  },
  locationBody: {
    padding: 12,
    gap: 4,
  },
  addressText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  coordText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  refreshLocationBtn: {
    minHeight: LAYOUT.minTouchSize,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  refreshLocationText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.primary,
  },
  section: {
    marginBottom: 15,
  },
  fieldLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    marginBottom: 7,
  },
  districtRow: {
    gap: 8,
    paddingRight: 8,
  },
  districtChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  districtChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  districtChipText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    color: COLORS.textPrimary,
  },
  districtChipTextActive: {
    color: COLORS.surface,
  },
  photoBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#98A6A0',
    borderRadius: 14,
    padding: 12,
    backgroundColor: COLORS.surface,
    gap: 10,
  },
  photoHint: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 6,
  },
  previewWrap: {
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 170,
    backgroundColor: '#E3ECE4',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(33, 37, 41, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  photoPrimaryBtn: {
    flex: 1,
    minHeight: LAYOUT.minTouchSize,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoPrimaryBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.surface,
  },
  photoSecondaryBtn: {
    flex: 1,
    minHeight: LAYOUT.minTouchSize,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoSecondaryBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.primary,
  },
  input: {
    minHeight: LAYOUT.inputHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  textArea: {
    minHeight: 96,
    paddingTop: 11,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  categoryCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  categoryCardActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  categoryTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  categoryTitleActive: {
    color: COLORS.surface,
  },
  categoryDesc: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  categoryDescActive: {
    color: '#D8E2DC',
  },
  urgencyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  urgencyBtn: {
    flex: 1,
    minHeight: LAYOUT.minTouchSize,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
  },
  signalWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 1.5,
    height: 11,
  },
  signalBar: {
    width: 2.5,
    borderRadius: 1,
  },
  urgencyLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11.5,
    color: COLORS.textPrimary,
  },
  submitButton: {
    minHeight: LAYOUT.buttonHeight,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitButtonText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    color: COLORS.surface,
  },
  footerNote: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 10,
    paddingHorizontal: 8,
  },
  disabled: {
    opacity: 0.65,
  },
})