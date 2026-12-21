import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { get, ref } from 'firebase/database'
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
import type { UserProfile, UserRole } from '../../types/database'

const DEMO_ACCOUNTS: Record<UserRole, { email?: string; password?: string }> = {
    warga: {
        email: process.env.EXPO_PUBLIC_DEMO_WARGA_EMAIL,
        password: process.env.EXPO_PUBLIC_DEMO_WARGA_PASSWORD,
    },
    operator: {
        email: process.env.EXPO_PUBLIC_DEMO_OPERATOR_EMAIL,
        password: process.env.EXPO_PUBLIC_DEMO_OPERATOR_PASSWORD,
    },
}

const RING_SIZES = [92, 148, 206, 266, 328]

export default function LoginScreen() {
    const router = useRouter()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loadingMode, setLoadingMode] = useState<'none' | 'form' | UserRole>('none')
    const [errorMessage, setErrorMessage] = useState('')

    const isBusy = loadingMode !== 'none'

    const performLogin = async (
        targetEmail: string,
        targetPassword: string,
        mode: 'form' | UserRole,
        expectedRole?: UserRole
    ) => {
        setErrorMessage('')
        setLoadingMode(mode)

        try {
            const credential = await signInWithEmailAndPassword(
                auth,
                targetEmail.trim().toLowerCase(),
                targetPassword
            )

            const snapshot = await get(ref(db, `users/${credential.user.uid}`))
            const profile = snapshot.val() as UserProfile | null

            if (!profile) {
                await signOut(auth)
                setErrorMessage(
                    'Profil akun belum ditemukan di node users database. Tambahkan profilnya terlebih dahulu.'
                )
                return
            }

            if (expectedRole && profile.role !== expectedRole) {
                await signOut(auth)
                setErrorMessage(
                    `Akun demo ini memiliki peran ${profile.role}, bukan ${expectedRole}.`
                )
                return
            }

            if (profile.role === 'operator') {
                router.replace('/operator')
                return
            }

            router.replace('/warga')
            return
        } catch (error) {
            setErrorMessage(getAuthErrorMessage(error))
        } finally {
            setLoadingMode('none')
        }
    }

    const handleSubmit = () => {
        const cleanEmail = email.trim()
        if (!cleanEmail || !password) {
            setErrorMessage('Email dan kata sandi wajib diisi.')
            return
        }
        if (password.length < 6) {
            setErrorMessage('Kata sandi minimal 6 karakter.')
            return
        }
        void performLogin(cleanEmail, password, 'form')
    }

    const handleDemoLogin = (role: UserRole) => {
        const demo = DEMO_ACCOUNTS[role]
        if (!demo.email || !demo.password) {
            setErrorMessage(
                `Isi variabel akun demo ${role} di file .env lalu restart Expo dengan npx expo start -c.`
            )
            return
        }
        setEmail(demo.email)
        setPassword(demo.password)
        void performLogin(demo.email, demo.password, role, role)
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
                    <View style={styles.heroBanner}>
                        <View pointerEvents="none" style={styles.ringsAnchor}>
                            {RING_SIZES.map((size) => (
                                <View
                                    key={size}
                                    style={[
                                        styles.ring,
                                        {
                                            width: size,
                                            height: size,
                                            borderRadius: size / 2,
                                            top: -size / 2,
                                            left: -size / 2,
                                        },
                                    ]}
                                />
                            ))}
                        </View>

                        <View style={styles.pinBadge}>
                            <Ionicons name="location" size={44} color={COLORS.accent} />
                            <View style={styles.pinTreeWrap}>
                                <MaterialCommunityIcons
                                    name="tree"
                                    size={17}
                                    color={COLORS.primary}
                                />
                            </View>
                        </View>

                        <Text style={styles.brandTitle}>AyomJogja</Text>
                        <Text style={styles.brandTagline}>
                            Biar Tetap Teduh, Bukan Bikin Waswas.
                        </Text>
                    </View>

                    <View style={styles.formSection}>
                        <Text style={styles.pageTitle}>Masuk</Text>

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
                                editable={!isBusy}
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
                                    editable={!isBusy}
                                    onSubmitEditing={handleSubmit}
                                />
                                <Pressable
                                    onPress={() => setShowPassword((prev) => !prev)}
                                    style={styles.eyeButton}
                                    hitSlop={8}
                                    accessibilityLabel={
                                        showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                                    }
                                >
                                    <Ionicons
                                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                                        size={20}
                                        color={COLORS.textSecondary}
                                    />
                                </Pressable>
                            </View>
                        </View>

                        <Pressable
                            style={[styles.primaryButton, isBusy && styles.buttonDisabled]}
                            onPress={handleSubmit}
                            disabled={isBusy}
                        >
                            {loadingMode === 'form' ? (
                                <ActivityIndicator color={COLORS.surface} />
                            ) : (
                                <Text style={styles.primaryButtonText}>Masuk</Text>
                            )}
                        </Pressable>

                        <View style={styles.dividerRow}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>Akun demo</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        <View style={styles.demoRow}>
                            <Pressable
                                style={[styles.demoButton, isBusy && styles.buttonDisabled]}
                                onPress={() => handleDemoLogin('warga')}
                                disabled={isBusy}
                            >
                                {loadingMode === 'warga' ? (
                                    <ActivityIndicator size="small" color={COLORS.primary} />
                                ) : (
                                    <>
                                        <Ionicons
                                            name="person-outline"
                                            size={16}
                                            color={COLORS.primary}
                                        />
                                        <Text style={styles.demoButtonText}>Masuk sbg Warga</Text>
                                    </>
                                )}
                            </Pressable>

                            <Pressable
                                style={[styles.demoButton, isBusy && styles.buttonDisabled]}
                                onPress={() => handleDemoLogin('operator')}
                                disabled={isBusy}
                            >
                                {loadingMode === 'operator' ? (
                                    <ActivityIndicator size="small" color={COLORS.primary} />
                                ) : (
                                    <>
                                        <Ionicons
                                            name="shield-checkmark-outline"
                                            size={16}
                                            color={COLORS.primary}
                                        />
                                        <Text style={styles.demoButtonText}>Masuk sbg Operator</Text>
                                    </>
                                )}
                            </Pressable>
                        </View>

                        <View style={styles.footerRow}>
                            <Text style={styles.footerText}>Belum punya akun? </Text>
                            <Pressable
                                onPress={() => router.push('/auth/register')}
                                disabled={isBusy}
                                hitSlop={8}
                            >
                                <Text style={styles.footerLink}>Daftar sebagai warga</Text>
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
    heroBanner: {
        backgroundColor: COLORS.primary,
        paddingHorizontal: LAYOUT.screenPaddingX,
        paddingTop: 42,
        paddingBottom: 24,
        overflow: 'hidden',
    },
    ringsAnchor: {
        position: 'absolute',
        top: 28,
        right: 68,
        width: 1,
        height: 1,
    },
    ring: {
        position: 'absolute',
        borderWidth: 2,
        borderColor: 'rgba(64, 145, 108, 0.32)',
    },
    pinBadge: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    pinTreeWrap: {
        position: 'absolute',
        top: 7,
    },
    brandTitle: {
        fontFamily: FONTS.displayBold,
        fontSize: 28,
        color: COLORS.surface,
        letterSpacing: -0.3,
    },
    brandTagline: {
        fontFamily: FONTS.bodyRegular,
        fontSize: 13,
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
    pageTitle: {
        fontFamily: FONTS.displayBold,
        fontSize: 22,
        color: COLORS.primary,
        marginBottom: 14,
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
    dividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginVertical: 18,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: COLORS.borderLight,
    },
    dividerText: {
        fontFamily: FONTS.bodyMedium,
        fontSize: 11,
        color: COLORS.textSecondary,
    },
    demoRow: {
        flexDirection: 'row',
        gap: 10,
    },
    demoButton: {
        flex: 1,
        minHeight: LAYOUT.minTouchSize,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderRadius: LAYOUT.radiusMd,
        backgroundColor: COLORS.accentSoft,
        borderWidth: 1,
        borderColor: COLORS.accentBorder,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    demoButtonText: {
        fontFamily: FONTS.bodySemiBold,
        fontSize: 11.5,
        color: COLORS.primary,
        flexShrink: 1,
    },
    footerRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 22,
        flexWrap: 'wrap',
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