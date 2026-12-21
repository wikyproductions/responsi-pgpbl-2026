import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { ref, serverTimestamp, set } from 'firebase/database'
import { useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { COLORS, FONTS, LAYOUT } from '../../constants/theme'
import { getAuthErrorMessage } from '../../lib/authErrors'
import { auth, db } from '../../lib/firebase'

export default function RegisterScreen() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleRegister = async () => {
    const cleanName = fullName.trim()
    const cleanEmail = email.trim().toLowerCase()

    if (!cleanName) {
      setErrorMessage('Nama lengkap wajib diisi.')
      return
    }
    if (cleanName.length > 100) {
      setErrorMessage('Nama lengkap maksimal 100 karakter.')
      return
    }
    if (!cleanEmail) {
      setErrorMessage('Alamat email wajib diisi.')
      return
    }
    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal 6 karakter.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.')
      return
    }

    setErrorMessage('')
    setLoading(true)

    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      )
      const uid = credential.user.uid

      await set(ref(db, `users/${uid}`), {
        uid,
        fullName: cleanName,
        email: cleanEmail,
        role: 'warga',
        createdAt: serverTimestamp(),
      })

      router.replace('/warga')
      return
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerBanner}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
              hitSlop={8}
              accessibilityLabel="Kembali ke halaman masuk"
            >
              <Ionicons name="chevron-back" size={22} color={COLORS.surface} />
            </Pressable>
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle}>Daftar Akun Warga</Text>
              <Text style={styles.headerSubtitle}>
                Laporkan pohon rawan di sekitar DIY
              </Text>
            </View>
          </View>

          <View style={styles.formSection}>
            {errorMessage ? (
              <View style={styles.errorBox}>
                <Ionicons
                  name="alert-circle"
                  size={16}
                  color={COLORS.danger}
                />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nama lengkap</Text>
              <TextInput
                style={styles.input}
                placeholder="mis. Budi Santoso"
                placeholderTextColor={COLORS.textMuted}
                value={fullName}
                onChangeText={setFullName}
                maxLength={100}
                editable={!loading}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="nama@email.com"
                placeholderTextColor={COLORS.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                editable={!loading}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Kata sandi</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={COLORS.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  editable={!loading}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={styles.eyeButton}
                  hitSlop={8}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={COLORS.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Konfirmasi kata sandi</Text>
              <TextInput
                style={styles.input}
                placeholder="Ulangi kata sandi"
                placeholderTextColor={COLORS.textMuted}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
                onSubmitEditing={() => void handleRegister()}
              />
            </View>

            <Pressable
              style={[styles.primaryButton, loading && styles.buttonDisabled]}
              onPress={() => void handleRegister()}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.surface} />
              ) : (
                <Text style={styles.primaryButtonText}>Daftar Sekarang</Text>
              )}
            </Pressable>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Sudah punya akun? </Text>
              <Pressable
                onPress={() => router.replace('/auth/login')}
                disabled={loading}
                hitSlop={8}
              >
                <Text style={styles.footerLink}>Masuk di sini</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: COLORS.surface,
  },
  headerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingVertical: 18,
  },
  backButton: {
    width: LAYOUT.minTouchSize,
    height: LAYOUT.minTouchSize,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    color: COLORS.surface,
  },
  headerSubtitle: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12,
    color: '#D8E2DC',
    marginTop: 2,
  },
  formSection: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingHorizontal: LAYOUT.screenPaddingX,
    paddingTop: 20,
    paddingBottom: 28,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: LAYOUT.radiusMd,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontFamily: FONTS.bodyMedium,
    fontSize: 12,
    color: COLORS.danger,
    lineHeight: 17,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  input: {
    height: LAYOUT.inputHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: LAYOUT.radiusMd,
    paddingHorizontal: 14,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: LAYOUT.inputHeight,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: LAYOUT.radiusMd,
    backgroundColor: COLORS.surface,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingLeft: 14,
    paddingRight: 8,
    fontFamily: FONTS.bodyRegular,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  eyeButton: {
    width: LAYOUT.minTouchSize,
    height: LAYOUT.minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    height: LAYOUT.buttonHeight,
    backgroundColor: COLORS.primary,
    borderRadius: LAYOUT.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryButtonText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    color: COLORS.surface,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    fontFamily: FONTS.bodyRegular,
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  footerLink: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12.5,
    color: COLORS.secondary,
  },
})