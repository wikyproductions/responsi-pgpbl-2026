import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { Redirect, type Href } from 'expo-router'
import { onAuthStateChanged } from 'firebase/auth'
import { get, ref } from 'firebase/database'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { auth, db } from '../lib/firebase'
import type { UserProfile } from '../types/database'

const COLORS = {
  primary: '#1B4332',
  secondary: '#2D6A4F',
  accent: '#E9C46A',
  surfaceLight: 'rgba(255, 255, 255, 0.14)',
  textLight: '#F8F9FA',
  textMuted: '#D8E2DC',
}

// Semua path memakai nama folder asli di dalam src/app/ tanpa tanda kurung
const ROUTES = {
  login: '/auth/login',
  warga: '/warga',
  operator: '/operator',
} as const

type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]

const MIN_SPLASH_MS = 1800

export default function SplashScreenPage() {
  const [statusText, setStatusText] = useState('Menyiapkan aplikasi...')
  const [redirectTo, setRedirectTo] = useState<Href | null>(null)

  const fadeAnim = useRef(new Animated.Value(0)).current
  const scaleAnim = useRef(new Animated.Value(0.86)).current
  const slideAnim = useRef(new Animated.Value(18)).current
  const progressAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    let isMounted = true
    let hasRedirected = false
    let redirectTimer: ReturnType<typeof setTimeout> | null = null
    let unsubscribe: (() => void) | null = null
    const startedAt = Date.now()

    const stopAuthListener = () => {
      if (unsubscribe) {
        unsubscribe()
        unsubscribe = null
      }
    }

    const startIntroAnimation = () => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 45,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 650,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start()

      Animated.timing(progressAnim, {
        toValue: 1,
        duration: MIN_SPLASH_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }).start()
    }

    const scheduleRedirect = (message: string, targetRoute: AppRoute) => {
      if (!isMounted || hasRedirected) return
      hasRedirected = true
      stopAuthListener()

      if (redirectTimer) {
        clearTimeout(redirectTimer)
      }

      const elapsed = Date.now() - startedAt
      const remaining = Math.max(0, MIN_SPLASH_MS - elapsed)

      setStatusText(message)

      redirectTimer = setTimeout(() => {
        if (!isMounted) return
        setRedirectTo(targetRoute as Href)
      }, remaining)
    }

    startIntroAnimation()

    unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted || hasRedirected) return

      try {
        if (!user) {
          scheduleRedirect('Mengarahkan ke halaman Masuk...', ROUTES.login)
          return
        }

        setStatusText('Memeriksa peran akun...')

        const snapshot = await get(ref(db, `users/${user.uid}`))
        if (!isMounted || hasRedirected) return

        const profile = snapshot.val() as UserProfile | null

        if (profile?.role === 'operator') {
          scheduleRedirect('Masuk ke halaman Operator...', ROUTES.operator)
          return
        }

        if (profile?.role === 'warga') {
          scheduleRedirect('Masuk ke halaman Warga...', ROUTES.warga)
          return
        }

        console.warn('Peran pengguna tidak ditemukan atau tidak valid:', user.uid)
        scheduleRedirect('Mengarahkan ke halaman Masuk...', ROUTES.login)
      } catch (error) {
        console.error('Gagal membaca profil di SplashScreen:', error)
        scheduleRedirect('Mengarahkan ke halaman Masuk...', ROUTES.login)
      }
    })

    if (hasRedirected) {
      stopAuthListener()
    }

    return () => {
      isMounted = false
      stopAuthListener()
      if (redirectTimer) {
        clearTimeout(redirectTimer)
      }
    }
  }, [fadeAnim, progressAnim, scaleAnim, slideAnim])

  if (redirectTo) {
    return <Redirect href={redirectTo} />
  }

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['12%', '100%'],
  })

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.bgCircleTop} />
      <View style={styles.bgCircleBottom} />

      <Animated.View
        style={[
          styles.brandWrapper,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <View style={styles.logoOuterRing}>
          <View style={styles.logoInnerCircle}>
            <MaterialCommunityIcons
              name="tree"
              size={48}
              color={COLORS.textLight}
            />
          </View>
          <View style={styles.shieldBadge}>
            <Ionicons
              name="shield-checkmark"
              size={18}
              color={COLORS.primary}
            />
          </View>
        </View>

        <Animated.View
          style={[
            styles.textGroup,
            { transform: [{ translateY: slideAnim }] },
          ]}
        >
          <Text style={styles.appName}>AyomJogja</Text>
          <View style={styles.accentDivider} />
          <Text style={styles.tagline}>
            Biar Tetap Teduh, Bukan Bikin Waswas.
          </Text>
          <View style={styles.regionPill}>
            <Ionicons
              name="location-sharp"
              size={12}
              color={COLORS.accent}
            />
            <Text style={styles.regionText}>Daerah Istimewa Yogyakarta</Text>
          </View>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.footer, { opacity: fadeAnim }]}>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[styles.progressFill, { width: progressWidth }]}
          />
        </View>
        <Text style={styles.statusText}>{statusText}</Text>
        <Text style={styles.versionText}>Pelaporan & Mitigasi Pohon Rawan</Text>
      </Animated.View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  bgCircleTop: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: COLORS.secondary,
    opacity: 0.45,
  },
  bgCircleBottom: {
    position: 'absolute',
    bottom: -100,
    left: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: COLORS.secondary,
    opacity: 0.35,
  },
  brandWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoOuterRing: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  logoInnerCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textGroup: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textLight,
    letterSpacing: 0.6,
  },
  accentDivider: {
    width: 44,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.accent,
    marginTop: 8,
    marginBottom: 10,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  regionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceLight,
  },
  regionText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textLight,
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 24,
    gap: 8,
  },
  progressTrack: {
    width: '68%',
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.surfaceLight,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: COLORS.accent,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.accent,
    textAlign: 'center',
  },
  versionText: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
})