import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { useEffect, useMemo, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBadge, UrgencyBadge } from '../../components/ReportBadges'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth } from '../../lib/firebase'
import { CATEGORY_LABELS, formatShortDate } from '../../lib/format'
import { useReports } from '../../lib/useReports'

type CaseFilter = 'selesai' | 'diproses' | 'ditolak'

const INITIAL_VISIBLE_CASES = 5

function formatDuration(totalMs: number): string {
  const totalMinutes = Math.max(1, Math.round(totalMs / 60000))
  if (totalMinutes < 60) {
    return `${totalMinutes} mnt`
  }
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours < 24) {
    return minutes > 0 ? `${hours} jam ${minutes} mnt` : `${hours} jam`
  }
  const days = Math.floor(hours / 24)
  const remainHours = hours % 24
  return remainHours > 0 ? `${days} hari ${remainHours} jam` : `${days} hari`
}

export default function OperatorProfileScreen() {
  const router = useRouter()
  const { reports, loading: loadingReports } = useReports()

  const [uid, setUid] = useState<string>(auth.currentUser?.uid ?? '')
  const [caseFilter, setCaseFilter] = useState<CaseFilter>('selesai')
  const [showAllCases, setShowAllCases] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? '')
    })
    return () => {
      unsubscribe()
    }
  }, [])

  const myCases = useMemo(() => {
    if (!uid) return []
    return reports
      .filter((item) => item.operatorId === uid)
      .sort((a, b) => {
        const timeA = a.resolvedAt ?? a.updatedAt ?? a.createdAt ?? 0
        const timeB = b.resolvedAt ?? b.updatedAt ?? b.createdAt ?? 0
        return timeB - timeA
      })
  }, [reports, uid])

  const stats = useMemo(() => {
    let diproses = 0
    let selesai = 0
    let ditolak = 0
    let preventifSelesai = 0
    let kejadianSelesai = 0
    let daruratSelesai = 0
    let sedangSelesai = 0
    let rendahSelesai = 0
    let durationSum = 0
    let durationCount = 0

    for (const item of myCases) {
      if (item.status === 'diproses') {
        diproses += 1
      } else if (item.status === 'ditolak') {
        ditolak += 1
      } else if (item.status === 'selesai') {
        selesai += 1
        if (item.category === 'preventif') preventifSelesai += 1
        if (item.category === 'kejadian') kejadianSelesai += 1
        if (item.urgency === 'darurat') daruratSelesai += 1
        if (item.urgency === 'sedang') sedangSelesai += 1
        if (item.urgency === 'rendah') rendahSelesai += 1

        if (
          typeof item.resolvedAt === 'number' &&
          typeof item.createdAt === 'number' &&
          item.resolvedAt > item.createdAt
        ) {
          durationSum += item.resolvedAt - item.createdAt
          durationCount += 1
        }
      }
    }

    const total = diproses + selesai + ditolak
    const completionRate = total > 0 ? Math.round((selesai / total) * 100) : 0
    const avgDurationMs =
      durationCount > 0 ? Math.round(durationSum / durationCount) : null

    return {
      total,
      diproses,
      selesai,
      ditolak,
      completionRate,
      avgDurationMs,
      preventifSelesai,
      kejadianSelesai,
      daruratSelesai,
      sedangSelesai,
      rendahSelesai,
    }
  }, [myCases])

  const filteredCases = useMemo(
    () => myCases.filter((item) => item.status === caseFilter),
    [myCases, caseFilter]
  )

  const visibleCases = useMemo(
    () =>
      showAllCases
        ? filteredCases
        : filteredCases.slice(0, INITIAL_VISIBLE_CASES),
    [filteredCases, showAllCases]
  )

  const handleSelectFilter = (next: CaseFilter) => {
    setCaseFilter(next)
    setShowAllCases(false)
  }

  const handleLogout = () => {
    Alert.alert('Keluar dari akun?', 'Anda akan kembali ke halaman Masuk.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setLoggingOut(true)
            try {
              await signOut(auth)
              router.replace('/auth/login')
            } catch {
              Alert.alert('Gagal keluar', 'Periksa koneksi lalu coba lagi.')
            } finally {
              setLoggingOut(false)
            }
          })()
        },
      },
    ])
  }

  const filterTabs: Array<{ key: CaseFilter; label: string; count: number }> = [
    { key: 'selesai', label: 'Selesai', count: stats.selesai },
    { key: 'diproses', label: 'Diproses', count: stats.diproses },
    { key: 'ditolak', label: 'Ditolak', count: stats.ditolak },
  ]

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Profil</Text>
          <Text style={styles.pageSubtitle}>
            Identitas sesi dan statistik penanganan Anda
          </Text>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Ionicons
                name="shield-checkmark"
                size={26}
                color={COLORS.accent}
              />
            </View>
            <View style={styles.identityText}>
              <Text style={styles.nameText}>Operator</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleBadgeText}>Petugas Lapangan</Text>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.uidBlock}>
            <Text style={styles.infoLabel}>UID Akun</Text>
            <View style={styles.uidBox}>
              <Text style={styles.uidValue} selectable>
                {uid || 'Tidak tersedia'}
              </Text>
            </View>
            <Text style={styles.uidHint}>
              Tekan dan tahan UID di atas untuk menyalin.
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Statistik Penanganan</Text>
            {stats.avgDurationMs !== null ? (
              <View style={styles.avgPill}>
                <Ionicons
                  name="timer-outline"
                  size={12}
                  color={COLORS.primary}
                />
                <Text style={styles.avgPillText}>
                  Rata-rata {formatDuration(stats.avgDurationMs)}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: COLORS.primary }]}>
                {loadingReports ? '-' : stats.total}
              </Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>

            <View style={styles.statBox}>
              <Text
                style={[styles.statNumber, { color: COLORS.statusSelesai }]}
              >
                {loadingReports ? '-' : stats.selesai}
              </Text>
              <Text style={styles.statLabel}>Selesai</Text>
            </View>

            <View style={styles.statBox}>
              <Text
                style={[styles.statNumber, { color: COLORS.statusDiproses }]}
              >
                {loadingReports ? '-' : stats.diproses}
              </Text>
              <Text style={styles.statLabel}>Diproses</Text>
            </View>

            <View style={styles.statBox}>
              <Text
                style={[styles.statNumber, { color: COLORS.statusDitolak }]}
              >
                {loadingReports ? '-' : stats.ditolak}
              </Text>
              <Text style={styles.statLabel}>Ditolak</Text>
            </View>
          </View>

          <View style={styles.progressSection}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Tingkat penyelesaian</Text>
              <Text style={styles.progressValue}>
                {loadingReports ? '-' : `${stats.completionRate}%`}
              </Text>
            </View>

            <View style={styles.progressTrack}>
              {stats.total > 0 ? (
                <>
                  {stats.selesai > 0 ? (
                    <View
                      style={{
                        flex: stats.selesai,
                        backgroundColor: COLORS.statusSelesai,
                      }}
                    />
                  ) : null}
                  {stats.diproses > 0 ? (
                    <View
                      style={{
                        flex: stats.diproses,
                        backgroundColor: COLORS.statusDiproses,
                      }}
                    />
                  ) : null}
                  {stats.ditolak > 0 ? (
                    <View
                      style={{
                        flex: stats.ditolak,
                        backgroundColor: COLORS.statusDitolak,
                      }}
                    />
                  ) : null}
                </>
              ) : null}
            </View>

            <Text style={styles.progressCaption}>
              {loadingReports
                ? 'Menghitung data laporan...'
                : `${stats.selesai} dari ${stats.total} kasus telah tuntas`}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.breakdownBlock}>
            <Text style={styles.breakdownTitle}>
              Sebaran kasus selesai (kategori & urgensi)
            </Text>

            <View style={styles.chipWrap}>
              <View style={styles.metricChip}>
                <Text style={styles.metricChipLabel}>Preventif</Text>
                <Text style={styles.metricChipCount}>
                  {stats.preventifSelesai}
                </Text>
              </View>
              <View style={styles.metricChip}>
                <Text style={styles.metricChipLabel}>Kejadian</Text>
                <Text style={styles.metricChipCount}>
                  {stats.kejadianSelesai}
                </Text>
              </View>
              <View style={[styles.metricChip, styles.metricChipUrgent]}>
                <Text
                  style={[styles.metricChipLabel, styles.metricTextUrgent]}
                >
                  Darurat
                </Text>
                <Text
                  style={[styles.metricChipCount, styles.metricTextUrgent]}
                >
                  {stats.daruratSelesai}
                </Text>
              </View>
              <View style={styles.metricChip}>
                <Text style={styles.metricChipLabel}>Sedang</Text>
                <Text style={styles.metricChipCount}>
                  {stats.sedangSelesai}
                </Text>
              </View>
              <View style={styles.metricChip}>
                <Text style={styles.metricChipLabel}>Rendah</Text>
                <Text style={styles.metricChipCount}>
                  {stats.rendahSelesai}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Riwayat Kasus Ditangani</Text>

          <View style={styles.segmentContainer}>
            {filterTabs.map((tab) => {
              const active = caseFilter === tab.key
              return (
                <Pressable
                  key={tab.key}
                  style={[
                    styles.segmentItem,
                    active && styles.segmentItemActive,
                  ]}
                  onPress={() => handleSelectFilter(tab.key)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {tab.label} {tab.count}
                  </Text>
                </Pressable>
              )
            })}
          </View>

          {loadingReports ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.loadingText}>Memuat riwayat kasus...</Text>
            </View>
          ) : filteredCases.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons
                name="folder-open-outline"
                size={28}
                color={COLORS.textMuted}
              />
              <Text style={styles.emptyText}>
                Belum ada kasus berstatus {caseFilter} untuk akun ini.
              </Text>
            </View>
          ) : (
            <View style={styles.caseList}>
              {visibleCases.map((item) => {
                const timestamp =
                  item.resolvedAt ?? item.updatedAt ?? item.createdAt
                return (
                  <Pressable
                    key={item.id}
                    style={styles.caseItem}
                    onPress={() =>
                      router.push({
                        pathname: '/report/[id]',
                        params: { id: item.id },
                      })
                    }
                  >
                    <View style={styles.caseHeaderRow}>
                      <Text style={styles.caseTitle} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={COLORS.textMuted}
                      />
                    </View>

                    <Text style={styles.caseMeta} numberOfLines={1}>
                      {item.address} · {item.district} ·{' '}
                      {formatShortDate(timestamp)}
                    </Text>

                    <View style={styles.caseBadgeRow}>
                      <StatusBadge status={item.status} />
                      <UrgencyBadge urgency={item.urgency} />
                      <View style={styles.categoryPill}>
                        <Text style={styles.categoryPillText}>
                          {CATEGORY_LABELS[item.category]}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                )
              })}

              {filteredCases.length > INITIAL_VISIBLE_CASES ? (
                <Pressable
                  style={styles.toggleListBtn}
                  onPress={() => setShowAllCases((prev) => !prev)}
                >
                  <Text style={styles.toggleListText}>
                    {showAllCases
                      ? 'Tampilkan ringkas'
                      : `Tampilkan semua (${filteredCases.length})`}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </View>

        <Pressable
          style={[styles.logoutButton, loggingOut && styles.disabled]}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <ActivityIndicator size="small" color={COLORS.danger} />
          ) : (
            <>
              <Ionicons
                name="log-out-outline"
                size={18}
                color={COLORS.danger}
              />
              <Text style={styles.logoutButtonText}>Keluar dari Akun</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 14,
  },
  header: {
    gap: 2,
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
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    gap: 6,
  },
  nameText: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    color: COLORS.textPrimary,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  roleBadgeText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    color: COLORS.primary,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
  uidBlock: {
    gap: 6,
  },
  infoLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  uidBox: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: LAYOUT.radiusMd,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  uidValue: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  uidHint: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    color: COLORS.primary,
  },
  avgPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  avgPillText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 10.5,
    color: COLORS.primary,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 2,
  },
  statNumber: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
  },
  statLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  progressSection: {
    gap: 6,
  },
  progressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  progressValue: {
    fontFamily: FONTS.bodyBold,
    fontSize: 12.5,
    color: COLORS.primary,
  },
  progressTrack: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E9ECEF',
    overflow: 'hidden',
  },
  progressCaption: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  breakdownBlock: {
    gap: 8,
  },
  breakdownTitle: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  metricChipUrgent: {
    backgroundColor: '#FDECEC',
    borderColor: '#F5C2C2',
  },
  metricChipLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  metricChipCount: {
    fontFamily: FONTS.bodyBold,
    fontSize: 11.5,
    color: COLORS.primary,
  },
  metricTextUrgent: {
    color: '#A61B23',
  },
  segmentContainer: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    backgroundColor: '#E9ECEF',
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemActive: {
    backgroundColor: COLORS.surface,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  segmentText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.primary,
  },
  loadingWrap: {
    paddingVertical: 20,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  emptyBox: {
    paddingVertical: 22,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  emptyText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  caseList: {
    gap: 10,
  },
  caseItem: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 6,
  },
  caseHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  caseTitle: {
    flex: 1,
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  caseMeta: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  caseBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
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
  toggleListBtn: {
    minHeight: LAYOUT.minTouchSize,
    borderRadius: LAYOUT.radiusMd,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  toggleListText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.primary,
  },
  logoutButton: {
    minHeight: LAYOUT.buttonHeight,
    borderRadius: LAYOUT.radiusMd,
    borderWidth: 1,
    borderColor: '#C83E3B',
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 4,
  },
  logoutButtonText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
    color: COLORS.danger,
  },
  disabled: {
    opacity: 0.65,
  },
})