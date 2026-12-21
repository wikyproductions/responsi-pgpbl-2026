import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { get, ref } from 'firebase/database'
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
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { auth, db } from '../../lib/firebase'
import { useReports } from '../../lib/useReports'
import type { UserProfile } from '../../types/database'

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

function formatJoinDate(timestamp?: number): string {
  if (!timestamp) return 'Tidak tersedia'
  const date = new Date(timestamp)
  const day = date.getDate()
  const month = MONTHS_SHORT[date.getMonth()] ?? ''
  const year = date.getFullYear()
  return `${day} ${month} ${year}`
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'W'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function WargaProfileScreen() {
  const router = useRouter()
  const { reports, loading: loadingReports } = useReports()

  const [uid, setUid] = useState<string>(auth.currentUser?.uid ?? '')
  const [fallbackEmail, setFallbackEmail] = useState<string>(
    auth.currentUser?.email ?? ''
  )
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? '')
      setFallbackEmail(user?.email ?? '')
    })
    return () => {
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!uid) {
      setProfile(null)
      setLoadingProfile(false)
      return
    }

    let isMounted = true
    setLoadingProfile(true)

    void get(ref(db, `users/${uid}`))
      .then((snapshot) => {
        if (!isMounted) return
        setProfile((snapshot.val() as UserProfile | null) ?? null)
      })
      .catch(() => {
        if (!isMounted) return
        setProfile(null)
      })
      .finally(() => {
        if (!isMounted) return
        setLoadingProfile(false)
      })

    return () => {
      isMounted = false
    }
  }, [uid])

  const stats = useMemo(() => {
    const mine = reports.filter((item) => item.userId === uid)
    return {
      total: mine.length,
      menunggu: mine.filter((item) => item.status === 'menunggu').length,
      diproses: mine.filter((item) => item.status === 'diproses').length,
      selesai: mine.filter((item) => item.status === 'selesai').length,
    }
  }, [reports, uid])

  const displayName = profile?.fullName?.trim() || 'Warga AyomJogja'
  const displayEmail = profile?.email || fallbackEmail || 'Tidak tersedia'
  const joinedAt =
    typeof profile?.createdAt === 'number' ? profile.createdAt : undefined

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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Profil</Text>
          <Text style={styles.pageSubtitle}>Informasi akun warga Anda</Text>
        </View>

        <View style={styles.profileCard}>
          {loadingProfile ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.loadingText}>Memuat profil...</Text>
            </View>
          ) : (
            <>
              <View style={styles.identityRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {getInitials(displayName)}
                  </Text>
                </View>
                <View style={styles.identityText}>
                  <Text style={styles.nameText} numberOfLines={2}>
                    {displayName}
                  </Text>
                  <View style={styles.roleBadge}>
                    <Ionicons
                      name="person-outline"
                      size={12}
                      color={COLORS.primary}
                    />
                    <Text style={styles.roleBadgeText}>Warga</Text>
                  </View>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.infoList}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email</Text>
                  <Text style={styles.infoValue} selectable>
                    {displayEmail}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>UID Akun</Text>
                  <Text style={styles.uidValue} selectable>
                    {uid || 'Tidak tersedia'}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Bergabung</Text>
                  <Text style={styles.infoValue}>
                    {formatJoinDate(joinedAt)}
                  </Text>
                </View>
              </View>
            </>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Ringkasan laporan saya</Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={[styles.statNumber, { color: COLORS.primary }]}>
                {loadingReports ? '-' : stats.total}
              </Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>

            <View style={styles.statBox}>
              <Text
                style={[styles.statNumber, { color: COLORS.statusMenunggu }]}
              >
                {loadingReports ? '-' : stats.menunggu}
              </Text>
              <Text style={styles.statLabel}>Menunggu</Text>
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
                style={[styles.statNumber, { color: COLORS.statusSelesai }]}
              >
                {loadingReports ? '-' : stats.selesai}
              </Text>
              <Text style={styles.statLabel}>Selesai</Text>
            </View>
          </View>

          <Pressable
            style={styles.secondaryButton}
            onPress={() => router.push('/warga/my-reports')}
          >
            <Ionicons name="time-outline" size={17} color={COLORS.primary} />
            <Text style={styles.secondaryButtonText}>
              Lihat Riwayat Laporan
            </Text>
          </Pressable>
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
  loadingWrap: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: COLORS.textSecondary,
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
  avatarText: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    color: COLORS.accent,
  },
  identityText: {
    flex: 1,
    gap: 6,
  },
  nameText: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
    color: COLORS.textPrimary,
    lineHeight: 23,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  infoList: {
    gap: 10,
  },
  infoRow: {
    gap: 2,
  },
  infoLabel: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  infoValue: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  uidValue: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13.5,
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
  secondaryButton: {
    minHeight: LAYOUT.minTouchSize,
    borderRadius: LAYOUT.radiusMd,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryButtonText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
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