export function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : ''

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Email atau kata sandi tidak sesuai.'
    case 'auth/invalid-email':
      return 'Format alamat email belum valid.'
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan langsung masuk.'
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.'
    case 'auth/user-disabled':
      return 'Akun ini sedang dinonaktifkan.'
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.'
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan emulator Anda.'
    case 'auth/operation-not-allowed':
      return 'Metode Email/Password belum diaktifkan di Firebase Console.'
    default:
      return 'Terjadi kendala saat autentikasi. Silakan coba lagi.'
  }
}
