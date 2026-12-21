import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { get, onValue, ref, serverTimestamp, update } from 'firebase/database'
import { useEffect, useState } from 'react'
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
import MapView, { Marker } from 'react-native-maps'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MapPinMarker } from '../../components/MapPinMarker'
import { StatusBadge, UrgencyBadge } from '../../components/ReportBadges'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth, db } from '../../lib/firebase'
import {
  CATEGORY_LABELS,
  formatCoord,
  formatFullDateTime,
} from '../../lib/format'
import { pickAndCompressImage } from '../../lib/imageHelper'
import type { TreeReport, UserProfile, UserRole } from '../../types/database'

export default function ReportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const reportId = typeof id === 'string' ? id : ''

  const [role, setRole] = useState<UserRole>('warga')
  const [userName, setUserName] = useState('Pengguna')
  const [report, setReport] = useState<TreeReport | null>(null)
  const [photoBefore, setPhotoBefore] = useState<string | null>(null)
  const [photoAfter, setPhotoAfter] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [actionNote, setActionNote] = useState('')
  const [afterDraftUri, setAfterDraftUri] = useState<string | null>(null)
  const [showRejectBox, setShowRejectBox] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [pickingPhoto, setPickingPhoto] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [tracksChanges, setTracksChanges] = useState(true)

  const currentUser = auth.currentUser
  const isOperator = role === 'operator'
  const isOwner = Boolean(report && currentUser && report.userId === currentUser.uid)

  useEffect(() => {
    if (!currentUser) return
    void get(ref(db, `users/${currentUser.uid}`)).then((snap) => {
      const profile = snap.val() as UserProfile | null
      if (profile?.role) setRole(profile.role)
      if (profile?.fullName) setUserName(profile.fullName)
      else if (currentUser.email) setUserName(currentUser.email)
    })
  }, [currentUser])

  useEffect(() => {
    if (!reportId) {
      setLoading(false)
      return
    }

    const reportRef = ref(db, `reports/${reportId}`)
    const unsubscribe = onValue(
      reportRef,
      (snapshot) => {
        const data = snapshot.val() as TreeReport | null
        setReport(data)
        setLoading(false)
      },
      () => {
        setLoading(false)
      }
    )

    return () => {
      unsubscribe()
    }
  }, [reportId])

  useEffect(() => {
    if (!reportId || !report?.hasPhotoBefore) {
      setPhotoBefore(null)
      return
    }

    let active = true
    void get(ref(db, `reportPhotos/${reportId}/before`)).then((snap) => {
      if (active) setPhotoBefore((snap.val() as string | null) ?? null)
    })
    return () => {
      active = false
    }
  }, [reportId, report?.hasPhotoBefore, report?.updatedAt])

  useEffect(() => {
    if (!reportId || !report?.hasPhotoAfter) {
      setPhotoAfter(null)
      return
    }

    let active = true
    void get(ref(db, `reportPhotos/${reportId}/after`)).then((snap) => {
      if (active) setPhotoAfter((snap.val() as string | null) ?? null)
    })
    return () => {
      active = false
    }
  }, [reportId, report?.hasPhotoAfter, report?.updatedAt])

  useEffect(() => {
    setTracksChanges(true)
    const timer = setTimeout(() => setTracksChanges(false), 500)
    return () => clearTimeout(timer)
  }, [report?.status, report?.latitude, report?.longitude])

  const handlePickAfterPhoto = async (source: 'camera' | 'library') => {
    setPickingPhoto(true)
    const result = await pickAndCompressImage(source)
    setPickingPhoto(false)

    if (result.error) {
      Alert.alert('Foto belum diambil', result.error)
      return
    }
    if (result.dataUri) {
      setAfterDraftUri(result.dataUri)
    }
  }

  const handleClaim = async () => {
    if (!currentUser || !reportId) return
    setProcessing(true)
    try {
      const statusSnap = await get(ref(db, `reports/${reportId}/status`))
      if (statusSnap.val() !== 'menunggu') {
        Alert.alert('Sudah diproses', 'Status tiket ini baru saja berubah.')
        return
      }

      await update(ref(db), {
        [`reports/${reportId}/status`]: 'diproses',
        [`reports/${reportId}/operatorId`]: currentUser.uid,
        [`reports/${reportId}/operatorName`]: userName,
        [`reports/${reportId}/updatedAt`]: serverTimestamp(),
      })
    } catch {
      Alert.alert('Gagal mengambil tugas', 'Periksa koneksi Anda.')
    } finally {
      setProcessing(false)
    }
  }

  const handleComplete = async () => {
    if (!currentUser || !reportId) return
    const cleanNote = actionNote.trim()
    if (!cleanNote) {
      Alert.alert(
        'Catatan wajib diisi',
        'Tuliskan tindakan penanganan yang sudah dilakukan.'
      )
      return
    }
    if (!afterDraftUri) {
      Alert.alert(
        'Foto bukti wajib diunggah',
        'Ambil foto kondisi sesudah penanganan melalui Kamera atau Galeri.'
      )
      return
    }

    setProcessing(true)
    try {
      await update(ref(db), {
        [`reports/${reportId}/status`]: 'selesai',
        [`reports/${reportId}/operatorId`]: currentUser.uid,
        [`reports/${reportId}/operatorName`]: userName,
        [`reports/${reportId}/actionNote`]: cleanNote,
        [`reports/${reportId}/hasPhotoAfter`]: true,
        [`reports/${reportId}/resolvedAt`]: serverTimestamp(),
        [`reports/${reportId}/updatedAt`]: serverTimestamp(),
        [`reportPhotos/${reportId}/after`]: afterDraftUri,
      })
      setShowRejectBox(false)
      Alert.alert(
        'Laporan selesai',
        'Bukti penanganan telah disimpan dan pin peta berubah menjadi hijau.'
      )
    } catch {
      Alert.alert('Gagal menyelesaikan tiket', 'Periksa koneksi Anda.')
    } finally {
      setProcessing(false)
    }
  }

  const handleReject = async () => {
    if (!currentUser || !reportId) return
    const cleanReason = rejectReason.trim()
    if (!cleanReason) {
      Alert.alert(
        'Alasan wajib diisi',
        'Tuliskan alasan penolakan laporan ini.'
      )
      return
    }

    setProcessing(true)
    try {
      await update(ref(db), {
        [`reports/${reportId}/status`]: 'ditolak',
        [`reports/${reportId}/operatorId`]: currentUser.uid,
        [`reports/${reportId}/operatorName`]: userName,
        [`reports/${reportId}/actionNote`]: cleanReason,
        [`reports/${reportId}/resolvedAt`]: serverTimestamp(),
        [`reports/${reportId}/updatedAt`]: serverTimestamp(),
      })
      setShowRejectBox(false)
      Alert.alert('Laporan ditolak', 'Alasan penolakan telah disimpan.')
    } catch {
      Alert.alert('Gagal menolak laporan', 'Periksa koneksi Anda.')
    } finally {
      setProcessing(false)
    }
  }

  const handleDeleteWarga = () => {
    if (!reportId) return
    Alert.alert(
      'Hapus laporan ini?',
      'Laporan beserta foto awalnya akan dihapus permanen.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setProcessing(true)
              try {
                const statusSnap = await get(
                  ref(db, `reports/${reportId}/status`)
                )
                if (statusSnap.val() !== 'menunggu') {
                  Alert.alert(
                    'Tidak dapat dihapus',
                    'Laporan sudah ditangani petugas.'
                  )
                  return
                }
                await update(ref(db), {
                  [`reports/${reportId}`]: null,
                  [`reportPhotos/${reportId}`]: null,
                })
                router.back()
              } catch {
                Alert.alert('Gagal menghapus', 'Coba beberapa saat lagi.')
              } finally {
                setProcessing(false)
              }
            })()
          },
        },
      ]
    )
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    )
  }

  if (!report) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityLabel="Kembali"
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.primary} />
          </Pressable>
          <Text style={styles.headerTitle}>
            {isOperator ? 'Tiket Laporan' : 'Detail Laporan'}
          </Text>
        </View>
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>
            Laporan tidak ditemukan atau sudah dihapus.
          </Text>
        </View>
      </SafeAreaView>
    )
  }

  const isProcessedOrDone =
    report.status === 'diproses' || report.status === 'selesai'
  const isFinished = report.status === 'selesai'
  const isRejected = report.status === 'ditolak'

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.primary} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {isOperator ? 'Tiket Laporan' : 'Detail Laporan'}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.photoFrame}>
            {photoBefore ? (
              <Image
                source={{ uri: photoBefore }}
                style={styles.photoImage}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.photoPlaceholderText}>
                {report.hasPhotoBefore
                  ? 'Memuat foto kondisi awal...'
                  : 'Foto kondisi awal belum diunggah'}
              </Text>
            )}
          </View>

          <View style={styles.badgeRow}>
            <StatusBadge status={report.status} />
            <UrgencyBadge urgency={report.urgency} />
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>
                {CATEGORY_LABELS[report.category]}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{report.title}</Text>
          <Text style={styles.metaText}>
            {isOperator ? 'Pelapor: ' : 'Dilaporkan oleh '}
            {report.userName} · {formatFullDateTime(report.createdAt)}
          </Text>

          <View style={styles.locationCard}>
            {!isOperator ? (
              <View style={styles.miniMapWrap}>
                <MapView
                  style={StyleSheet.absoluteFill}
                  initialRegion={{
                    latitude: report.latitude,
                    longitude: report.longitude,
                    latitudeDelta: 0.008,
                    longitudeDelta: 0.008,
                  }}
                  scrollEnabled={false}
                  zoomEnabled={false}
                  pitchEnabled={false}
                  rotateEnabled={false}
                >
                  <Marker
                    coordinate={{
                      latitude: report.latitude,
                      longitude: report.longitude,
                    }}
                    anchor={{ x: 0.5, y: 0.92 }}
                    tracksViewChanges={tracksChanges}
                  >
                    <MapPinMarker status={report.status} selected />
                  </Marker>
                </MapView>
              </View>
            ) : null}

            <View style={styles.locationRow}>
              <Ionicons
                name="location-outline"
                size={18}
                color={COLORS.primary}
              />
              <View style={styles.locationTextWrap}>
                <Text style={styles.addressText}>{report.address}</Text>
                <Text style={styles.coordText}>
                  {formatCoord(report.latitude)}, {formatCoord(report.longitude)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.descSection}>
            <Text style={styles.sectionLabel}>
              {isOperator ? 'Deskripsi pelapor' : 'Deskripsi'}
            </Text>
            <Text style={styles.descText}>{report.description}</Text>
          </View>

          {!isOperator ? (
            <>
              <View style={styles.timelineSection}>
                <Text style={styles.sectionLabel}>Linimasa penanganan</Text>

                <View style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={styles.dotDone}>
                      <Ionicons
                        name="checkmark"
                        size={12}
                        color={COLORS.surface}
                      />
                    </View>
                    <View style={styles.railLine} />
                  </View>
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineTitle}>Laporan diterima</Text>
                    <Text style={styles.timelineDesc}>
                      {formatFullDateTime(report.createdAt)}
                    </Text>
                  </View>
                </View>

                <View style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View
                      style={
                        isRejected
                          ? styles.dotRejected
                          : isProcessedOrDone
                            ? styles.dotDone
                            : styles.dotEmpty
                      }
                    >
                      {isRejected ? (
                        <Ionicons
                          name="close"
                          size={12}
                          color={COLORS.surface}
                        />
                      ) : isProcessedOrDone ? (
                        <Ionicons
                          name="checkmark"
                          size={12}
                          color={COLORS.surface}
                        />
                      ) : null}
                    </View>
                    <View style={styles.railLine} />
                  </View>
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineTitle}>Diproses petugas</Text>
                    <Text style={styles.timelineDesc}>
                      {isRejected
                        ? `Ditolak oleh ${report.operatorName || 'Petugas'}`
                        : isProcessedOrDone
                          ? `Ditangani oleh ${report.operatorName || 'Petugas BPBD/DLH'}`
                          : 'Menunggu petugas BPBD atau DLH mengambil laporan'}
                    </Text>
                  </View>
                </View>

                <View style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View
                      style={
                        isFinished
                          ? styles.dotFinished
                          : isRejected
                            ? styles.dotRejected
                            : styles.dotEmpty
                      }
                    >
                      {isFinished ? (
                        <Ionicons
                          name="checkmark"
                          size={12}
                          color={COLORS.surface}
                        />
                      ) : isRejected ? (
                        <Ionicons
                          name="close"
                          size={12}
                          color={COLORS.surface}
                        />
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineTitle}>Selesai ditangani</Text>
                    <Text style={styles.timelineDesc}>
                      {isFinished
                        ? formatFullDateTime(report.resolvedAt)
                        : isRejected
                          ? report.actionNote || 'Laporan tidak dapat diproses.'
                          : 'Foto bukti dan catatan tindakan akan muncul di sini'}
                    </Text>
                  </View>
                </View>
              </View>

              {isFinished ? (
                <View style={styles.resultCard}>
                  <Text style={styles.resultTitle}>Hasil penanganan</Text>
                  {report.actionNote ? (
                    <Text style={styles.descText}>{report.actionNote}</Text>
                  ) : null}
                  {photoAfter ? (
                    <Image
                      source={{ uri: photoAfter }}
                      style={styles.resultImage}
                      resizeMode="cover"
                    />
                  ) : null}
                </View>
              ) : null}

              {isOwner && report.status === 'menunggu' ? (
                <View style={styles.wargaActions}>
                  <Pressable
                    style={styles.primaryBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/warga/create',
                        params: { editId: reportId },
                      })
                    }
                    disabled={processing}
                  >
                    <Ionicons
                      name="create-outline"
                      size={17}
                      color={COLORS.surface}
                    />
                    <Text style={styles.primaryBtnText}>Edit Laporan</Text>
                  </Pressable>

                  <Pressable
                    style={[styles.dangerOutlineBtn, processing && styles.disabled]}
                    onPress={handleDeleteWarga}
                    disabled={processing}
                  >
                    {processing ? (
                      <ActivityIndicator size="small" color={COLORS.danger} />
                    ) : (
                      <>
                        <Ionicons
                          name="trash-outline"
                          size={17}
                          color={COLORS.danger}
                        />
                        <Text style={styles.dangerOutlineBtnText}>
                          Hapus Laporan
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Text style={styles.helperCaption}>
                    Edit dan hapus hanya tersedia selama status Menunggu.
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.operatorCard}>
              {report.status === 'menunggu' ? (
                <>
                  <Text style={styles.cardHeading}>Tindak lanjut</Text>
                  <Text style={styles.operatorHint}>
                    Ambil tiket ini untuk mengunci laporan dan mulai menangani
                    di lapangan.
                  </Text>

                  <Pressable
                    style={[styles.primaryBtn, processing && styles.disabled]}
                    onPress={() => void handleClaim()}
                    disabled={processing}
                  >
                    {processing ? (
                      <ActivityIndicator color={COLORS.surface} />
                    ) : (
                      <Text style={styles.primaryBtnText}>Ambil Tugas</Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.dangerOutlineBtn}
                    onPress={() => setShowRejectBox((prev) => !prev)}
                    disabled={processing}
                  >
                    <Text style={styles.dangerOutlineBtnText}>
                      Tolak Laporan
                    </Text>
                  </Pressable>
                </>
              ) : report.status === 'diproses' ? (
                <>
                  <Text style={styles.cardHeading}>Tindak lanjut</Text>
                  <Text style={styles.operatorHint}>
                    Anda sedang menangani laporan ini. Catatan dan foto bukti
                    wajib diisi sebelum menandai selesai.
                  </Text>

                  <Text style={styles.inputLabel}>
                    Catatan tindakan <Text style={styles.requiredMark}>*</Text>
                  </Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="mis. Pemangkasan dahan dan evakuasi batang tumbang"
                    placeholderTextColor={COLORS.textMuted}
                    value={actionNote}
                    onChangeText={setActionNote}
                    multiline
                    textAlignVertical="top"
                    editable={!processing}
                  />

                  <Text style={styles.inputLabel}>
                    Foto bukti sesudah <Text style={styles.requiredMark}>*</Text>
                  </Text>
                  <View style={styles.dashedPhotoBox}>
                    {afterDraftUri ? (
                      <View style={styles.previewWrap}>
                        <Image
                          source={{ uri: afterDraftUri }}
                          style={styles.afterPreviewImage}
                          resizeMode="cover"
                        />
                        <Pressable
                          style={styles.removePhotoBtn}
                          onPress={() => setAfterDraftUri(null)}
                        >
                          <Ionicons
                            name="close"
                            size={16}
                            color={COLORS.surface}
                          />
                        </Pressable>
                      </View>
                    ) : null}

                    <View style={styles.photoBtnRow}>
                      <Pressable
                        style={[
                          styles.photoPrimaryBtn,
                          pickingPhoto && styles.disabled,
                        ]}
                        onPress={() => void handlePickAfterPhoto('camera')}
                        disabled={pickingPhoto || processing}
                      >
                        <Ionicons
                          name="camera-outline"
                          size={16}
                          color={COLORS.surface}
                        />
                        <Text style={styles.photoPrimaryText}>Kamera</Text>
                      </Pressable>

                      <Pressable
                        style={[
                          styles.photoSecondaryBtn,
                          pickingPhoto && styles.disabled,
                        ]}
                        onPress={() => void handlePickAfterPhoto('library')}
                        disabled={pickingPhoto || processing}
                      >
                        <Ionicons
                          name="image-outline"
                          size={16}
                          color={COLORS.primary}
                        />
                        <Text style={styles.photoSecondaryText}>Galeri</Text>
                      </Pressable>
                    </View>
                  </View>

                  <Pressable
                    style={[styles.primaryBtn, processing && styles.disabled]}
                    onPress={() => void handleComplete()}
                    disabled={processing}
                  >
                    {processing ? (
                      <ActivityIndicator color={COLORS.surface} />
                    ) : (
                      <>
                        <Ionicons
                          name="checkmark"
                          size={18}
                          color={COLORS.surface}
                        />
                        <Text style={styles.primaryBtnText}>
                          Tandai Selesai
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.dangerOutlineBtn}
                    onPress={() => setShowRejectBox((prev) => !prev)}
                    disabled={processing}
                  >
                    <Text style={styles.dangerOutlineBtnText}>
                      Tolak Laporan
                    </Text>
                  </Pressable>
                </>
              ) : report.status === 'selesai' ? (
                <>
                  <Text style={styles.cardHeading}>Hasil penanganan</Text>
                  <Text style={styles.operatorHint}>
                    Diselesaikan oleh {report.operatorName || 'Petugas'} ·{' '}
                    {formatFullDateTime(report.resolvedAt)}
                  </Text>
                  {report.actionNote ? (
                    <Text style={styles.descText}>{report.actionNote}</Text>
                  ) : null}
                  {photoAfter ? (
                    <Image
                      source={{ uri: photoAfter }}
                      style={styles.resultImage}
                      resizeMode="cover"
                    />
                  ) : null}
                </>
              ) : (
                <>
                  <Text style={styles.cardHeading}>Laporan ditolak</Text>
                  <Text style={styles.operatorHint}>
                    Oleh {report.operatorName || 'Petugas'} ·{' '}
                    {formatFullDateTime(report.resolvedAt)}
                  </Text>
                  <Text style={styles.descText}>
                    {report.actionNote || 'Laporan tidak dapat diproses.'}
                  </Text>
                </>
              )}

              {showRejectBox &&
              (report.status === 'menunggu' || report.status === 'diproses') ? (
                <View style={styles.rejectBox}>
                  <Text style={styles.inputLabel}>Alasan penolakan *</Text>
                  <TextInput
                    style={[styles.input, styles.rejectInput]}
                    placeholder="mis. Laporan ganda dengan tiket lain"
                    placeholderTextColor={COLORS.textMuted}
                    value={rejectReason}
                    onChangeText={setRejectReason}
                    multiline
                    textAlignVertical="top"
                    editable={!processing}
                  />
                  <Pressable
                    style={[styles.rejectConfirmBtn, processing && styles.disabled]}
                    onPress={() => void handleReject()}
                    disabled={processing}
                  >
                    {processing ? (
                      <ActivityIndicator color={COLORS.surface} />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        Konfirmasi Penolakan
                      </Text>
                    )}
                  </Pressable>
                </View>
              ) : null}
            </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  backButton: {
    width: LAYOUT.minTouchSize,
    height: LAYOUT.minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    marginLeft: -8,
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    color: COLORS.primary,
  },
  scrollContent: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 12,
  },
  photoFrame: {
    height: 175,
    borderRadius: 16,
    backgroundColor: '#E3ECE4',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholderText: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12.5,
    color: COLORS.secondary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#EEF1F2',
  },
  categoryPillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    color: '#495057',
    lineHeight: 14,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    color: COLORS.textPrimary,
    lineHeight: 25,
  },
  metaText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: -6,
  },
  locationCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
  },
  miniMapWrap: {
    height: 112,
    backgroundColor: '#E5EFE7',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  locationTextWrap: {
    flex: 1,
  },
  addressText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  coordText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  descSection: {
    gap: 4,
  },
  sectionLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.primary,
  },
  descText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  timelineSection: {
    marginTop: 4,
    gap: 8,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timelineRail: {
    width: 22,
    alignItems: 'center',
  },
  dotDone: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotFinished: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.statusSelesai,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotRejected: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.statusDitolak,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotEmpty: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#9AA4AC',
    backgroundColor: COLORS.surface,
  },
  railLine: {
    width: 2,
    flex: 1,
    minHeight: 22,
    backgroundColor: '#DDE2E5',
    marginTop: 2,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 8,
  },
  timelineTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  timelineDesc: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginTop: 1,
  },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 13,
    gap: 8,
  },
  resultTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.primary,
  },
  resultImage: {
    width: '100%',
    height: 170,
    borderRadius: 10,
    backgroundColor: '#E3ECE4',
  },
  wargaActions: {
    gap: 10,
    marginTop: 6,
  },
  helperCaption: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  operatorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    padding: 14,
    gap: 10,
  },
  cardHeading: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
    color: COLORS.primary,
  },
  operatorHint: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  inputLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  requiredMark: {
    color: COLORS.danger,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  textArea: {
    minHeight: 82,
  },
  dashedPhotoBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#98A6A0',
    borderRadius: 14,
    padding: 10,
    gap: 10,
  },
  previewWrap: {
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
  },
  afterPreviewImage: {
    width: '100%',
    height: 155,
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
  photoBtnRow: {
    flexDirection: 'row',
    gap: 8,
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
  photoPrimaryText: {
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
  photoSecondaryText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.primary,
  },
  primaryBtn: {
    minHeight: LAYOUT.buttonHeight,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.surface,
  },
  dangerOutlineBtn: {
    minHeight: LAYOUT.buttonHeight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C83E3B',
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  dangerOutlineBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.danger,
  },
  rejectBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: 10,
    gap: 8,
  },
  rejectInput: {
    minHeight: 68,
  },
  rejectConfirmBtn: {
    minHeight: LAYOUT.minTouchSize,
    borderRadius: 11,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.65,
  },
})