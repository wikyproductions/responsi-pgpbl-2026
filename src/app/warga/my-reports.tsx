import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { get, ref, update } from 'firebase/database'
import { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBadge, UrgencyBadge } from '../../components/ReportBadges'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth, db } from '../../lib/firebase'
import {
  CATEGORY_LABELS,
  formatShortDate,
  STATUS_LABELS,
} from '../../lib/format'
import { type ReportItem, useReports } from '../../lib/useReports'
import type { ReportStatus, UserProfile } from '../../types/database'

type FilterKey = 'semua' | ReportStatus

const FILTER_KEYS: FilterKey[] = [
  'semua',
  'menunggu',
  'diproses',
  'selesai',
  'ditolak',
]

const ICON_BOX_CONFIG: Record<
  ReportStatus,
  {
    bg: string
    color: string
    icon: 'alert' | 'ellipsis-horizontal' | 'checkmark' | 'close'
  }
> = {
  menunggu: { bg: '#FDECEC', color: COLORS.statusMenunggu, icon: 'alert' },
  diproses: {
    bg: '#FEF1E2',
    color: '#A15C18',
    icon: 'ellipsis-horizontal',
  },
  selesai: { bg: '#E3F6F3', color: '#166B61', icon: 'checkmark' },
  ditolak: { bg: '#EEF0F2', color: COLORS.textPrimary, icon: 'close' },
}

export default function MyReportsScreen() {
  const router = useRouter()
  const { reports, loading } = useReports()
  const [filter, setFilter] = useState<FilterKey>('semua')
  const [reporterName, setReporterName] = useState('Anda')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const currentUid = auth.currentUser?.uid

  useEffect(() => {
    if (!currentUid) return
    void get(ref(db, `users/${currentUid}`)).then((snap) => {
      const profile = snap.val() as UserProfile | null
      if (profile?.fullName) {
        setReporterName(profile.fullName)
      } else if (auth.currentUser?.email) {
        setReporterName(auth.currentUser.email)
      }
    })
  }, [currentUid])

  const myReports = useMemo(
    () => reports.filter((item) => item.userId === currentUid),
    [reports, currentUid]
  )

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      semua: myReports.length,
      menunggu: 0,
      diproses: 0,
      selesai: 0,
      ditolak: 0,
    }
    for (const item of myReports) {
      map[item.status] += 1
    }
    return map
  }, [myReports])

  const filteredReports = useMemo(() => {
    if (filter === 'semua') return myReports
    return myReports.filter((item) => item.status === filter)
  }, [myReports, filter])

  const handleDelete = (item: ReportItem) => {
    Alert.alert(
      'Hapus laporan ini?',
      'Laporan beserta fotonya akan dihapus permanen dari sistem.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeletingId(item.id)
              try {
                const statusSnap = await get(
                  ref(db, `reports/${item.id}/status`)
                )
                if (statusSnap.val() !== 'menunggu') {
                  Alert.alert(
                    'Tidak dapat dihapus',
                    'Laporan sudah ditangani petugas.'
                  )
                  return
                }

                await update(ref(db), {
                  [`reports/${item.id}`]: null,
                  [`reportPhotos/${item.id}`]: null,
                })
              } catch {
                Alert.alert('Gagal menghapus', 'Coba beberapa saat lagi.')
              } finally {
                setDeletingId(null)
              }
            })()
          },
        },
      ]
    )
  }

  const renderItem = ({ item }: { item: ReportItem }) => {
    const iconCfg = ICON_BOX_CONFIG[item.status]
    const isDeleting = deletingId === item.id

    return (
      <Pressable
        style={styles.card}
        onPress={() =>
          router.push({ pathname: '/report/[id]', params: { id: item.id } })
        }
      >
        <View style={styles.cardTop}>
          <View style={[styles.iconBox, { backgroundColor: iconCfg.bg }]}>
            <Ionicons name={iconCfg.icon} size={20} color={iconCfg.color} />
          </View>
          <View style={styles.cardHeaderText}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.cardMeta} numberOfLines={1}>
              {item.address} · {formatShortDate(item.createdAt)}
            </Text>
          </View>
        </View>

        <View style={styles.badgeRow}>
          <StatusBadge status={item.status} />
          <UrgencyBadge urgency={item.urgency} />
          <View style={styles.categoryPill}>
            <Text style={styles.categoryPillText}>
              {CATEGORY_LABELS[item.category]}
            </Text>
          </View>
        </View>

        {item.status === 'menunggu' ? (
          <View style={styles.actionRow}>
            <Pressable
              style={styles.editBtn}
              onPress={() =>
                router.push({
                  pathname: '/warga/create',
                  params: { editId: item.id },
                })
              }
              disabled={isDeleting}
            >
              <Ionicons
                name="create-outline"
                size={15}
                color={COLORS.primary}
              />
              <Text style={styles.editBtnText}>Edit</Text>
            </Pressable>

            <Pressable
              style={[styles.deleteBtn, isDeleting && styles.disabled]}
              onPress={() => handleDelete(item)}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <ActivityIndicator size="small" color={COLORS.danger} />
              ) : (
                <>
                  <Ionicons
                    name="trash-outline"
                    size={15}
                    color={COLORS.danger}
                  />
                  <Text style={styles.deleteBtnText}>Hapus</Text>
                </>
              )}
            </Pressable>
          </View>
        ) : item.status === 'diproses' ? (
          <View style={styles.infoBox}>
            <Ionicons
              name="lock-closed-outline"
              size={14}
              color={COLORS.textSecondary}
            />
            <Text style={styles.infoBoxText}>
              Sedang ditangani petugas, jadi tidak bisa diubah atau dihapus.
            </Text>
          </View>
        ) : item.status === 'selesai' ? (
          <View style={styles.infoBox}>
            <Ionicons
              name="checkmark"
              size={15}
              color={COLORS.textSecondary}
            />
            <Text style={styles.infoBoxText}>
              Selesai {formatShortDate(item.resolvedAt)}. Foto bukti penanganan
              ada di halaman detail.
            </Text>
          </View>
        ) : (
          <View style={styles.infoBox}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={COLORS.textSecondary}
            />
            <Text style={styles.infoBoxText}>
              Ditolak: {item.actionNote || 'Laporan tidak dapat diproses.'}
            </Text>
          </View>
        )}
      </Pressable>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Riwayat Laporan</Text>
        <Text style={styles.pageSubtitle}>
          {myReports.length} laporan dari {reporterName}
        </Text>
      </View>

      <View style={styles.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTER_KEYS.map((key) => {
            const active = filter === key
            const label = key === 'semua' ? 'Semua' : STATUS_LABELS[key]
            return (
              <Pressable
                key={key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilter(key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {label} {counts[key]}
                </Text>
              </Pressable>
            )
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredReports}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="document-text-outline"
                size={34}
                color={COLORS.textMuted}
              />
              <Text style={styles.emptyTitle}>Belum ada laporan</Text>
              <Text style={styles.emptyText}>
                {filter === 'semua'
                  ? 'Laporan pohon yang Anda kirim akan muncul di halaman ini.'
                  : 'Tidak ada laporan dengan status tersebut.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingTop: 12,
    paddingBottom: 10,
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
  },
  filterWrap: {
    marginBottom: 8,
  },
  filterScroll: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    gap: 8,
    paddingVertical: 4,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  filterChipTextActive: {
    color: COLORS.surface,
  },
  listContent: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
    color: COLORS.textPrimary,
  },
  cardMeta: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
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
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editBtn: {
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
  editBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.primary,
  },
  deleteBtn: {
    flex: 1,
    minHeight: LAYOUT.minTouchSize,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#C83E3B',
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.danger,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F1F3F4',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  infoBoxText: {
    flex: 1,
    fontFamily: FONTS.bodyRegular,
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    paddingVertical: 56,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  emptyText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  disabled: {
    opacity: 0.65,
  },
})