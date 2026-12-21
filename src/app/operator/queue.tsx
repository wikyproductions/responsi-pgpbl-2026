import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { get, ref, serverTimestamp, update } from 'firebase/database'
import { useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBadge, UrgencyBadge } from '../../components/ReportBadges'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth, db } from '../../lib/firebase'
import { formatShortDate, URGENCY_ORDER } from '../../lib/format'
import { type ReportItem, useReports } from '../../lib/useReports'
import type { UserProfile } from '../../types/database'

type QueueTab = 'semua' | 'menunggu' | 'diproses'

export default function OperatorQueueScreen() {
  const router = useRouter()
  const { reports, loading } = useReports()
  const [activeTab, setActiveTab] = useState<QueueTab>('semua')
  const [claimingId, setClaimingId] = useState<string | null>(null)

  const activeQueue = useMemo(() => {
    return reports
      .filter(
        (item) => item.status === 'menunggu' || item.status === 'diproses'
      )
      .sort((a, b) => {
        const urgencyDiff = URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency]
        if (urgencyDiff !== 0) return urgencyDiff
        return (a.createdAt ?? 0) - (b.createdAt ?? 0)
      })
  }, [reports])

  const counts = useMemo(() => {
    let menunggu = 0
    let diproses = 0
    for (const item of activeQueue) {
      if (item.status === 'menunggu') menunggu += 1
      if (item.status === 'diproses') diproses += 1
    }
    return { semua: activeQueue.length, menunggu, diproses }
  }, [activeQueue])

  const visibleQueue = useMemo(() => {
    if (activeTab === 'semua') return activeQueue
    return activeQueue.filter((item) => item.status === activeTab)
  }, [activeQueue, activeTab])

  const handleClaimTask = async (item: ReportItem) => {
    const user = auth.currentUser
    if (!user) {
      Alert.alert('Sesi berakhir', 'Silakan masuk kembali ke akun operator.')
      router.replace('/auth/login')
      return
    }

    setClaimingId(item.id)
    try {
      const statusSnap = await get(ref(db, `reports/${item.id}/status`))
      if (statusSnap.val() !== 'menunggu') {
        Alert.alert(
          'Laporan sudah diambil',
          'Status tiket ini baru saja diperbarui.'
        )
        router.push({ pathname: '/report/[id]', params: { id: item.id } })
        return
      }

      const profileSnap = await get(ref(db, `users/${user.uid}`))
      const profile = profileSnap.val() as UserProfile | null
      const operatorName = profile?.fullName || user.email || 'Operator'

      await update(ref(db), {
        [`reports/${item.id}/status`]: 'diproses',
        [`reports/${item.id}/operatorId`]: user.uid,
        [`reports/${item.id}/operatorName`]: operatorName,
        [`reports/${item.id}/updatedAt`]: serverTimestamp(),
      })

      router.push({ pathname: '/report/[id]', params: { id: item.id } })
    } catch {
      Alert.alert('Gagal mengambil tugas', 'Periksa koneksi lalu coba lagi.')
    } finally {
      setClaimingId(null)
    }
  }

  const renderItem = ({ item }: { item: ReportItem }) => {
    const isClaiming = claimingId === item.id

    return (
      <Pressable
        style={styles.card}
        onPress={() =>
          router.push({ pathname: '/report/[id]', params: { id: item.id } })
        }
      >
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.cardLocation} numberOfLines={1}>
            {item.address} · {item.district}
          </Text>
          <Text style={styles.cardReporter} numberOfLines={1}>
            Dilaporkan {formatShortDate(item.createdAt)} oleh {item.userName}
          </Text>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.badgesWrap}>
            <StatusBadge status={item.status} />
            <UrgencyBadge urgency={item.urgency} />
          </View>

          {item.status === 'menunggu' ? (
            <Pressable
              style={[styles.claimBtn, isClaiming && styles.disabled]}
              onPress={() => void handleClaimTask(item)}
              disabled={isClaiming}
            >
              {isClaiming ? (
                <ActivityIndicator size="small" color={COLORS.surface} />
              ) : (
                <Text style={styles.claimBtnText}>Ambil Tugas</Text>
              )}
            </Pressable>
          ) : (
            <Pressable
              style={styles.continueBtn}
              onPress={() =>
                router.push({
                  pathname: '/report/[id]',
                  params: { id: item.id },
                })
              }
            >
              <Text style={styles.continueBtnText}>Lanjutkan</Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Antrean Tugas</Text>
        <Text style={styles.pageSubtitle}>
          Diurutkan dari yang paling mendesak
        </Text>
      </View>

      <View style={styles.segmentContainer}>
        {(
          [
            { key: 'semua', label: `Semua ${counts.semua}` },
            { key: 'menunggu', label: `Menunggu ${counts.menunggu}` },
            { key: 'diproses', label: `Diproses ${counts.diproses}` },
          ] as Array<{ key: QueueTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.key
          return (
            <Pressable
              key={tab.key}
              style={[styles.segmentItem, active && styles.segmentItemActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text
                style={[
                  styles.segmentText,
                  active && styles.segmentTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={visibleQueue}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="checkmark-done-circle-outline"
                size={36}
                color={COLORS.textMuted}
              />
              <Text style={styles.emptyTitle}>Antrean kosong</Text>
              <Text style={styles.emptyText}>
                Tidak ada tiket aktif pada filter ini saat ini.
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
  segmentContainer: {
    flexDirection: 'row',
    marginHorizontal: LAYOUT.screenPaddingX,
    marginBottom: 12,
    padding: 4,
    borderRadius: 999,
    backgroundColor: '#E9ECEF',
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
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
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.primary,
  },
  listContent: {
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  cardBody: {
    gap: 3,
  },
  cardTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14.5,
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  cardLocation: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  cardReporter: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  badgesWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  claimBtn: {
    minHeight: LAYOUT.minTouchSize,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  claimBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.surface,
  },
  continueBtn: {
    minHeight: LAYOUT.minTouchSize,
    paddingHorizontal: 16,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.primary,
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
  },
  disabled: {
    opacity: 0.65,
  },
})