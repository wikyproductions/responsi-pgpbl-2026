import type {
  DiyDistrict,
  ReportCategory,
  ReportStatus,
  ReportUrgency,
} from '../types/database'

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

export const DIY_DEFAULT_REGION = {
  latitude: -7.83,
  longitude: 110.37,
  latitudeDelta: 0.36,
  longitudeDelta: 0.36,
}

export const DISTRICT_LIST: DiyDistrict[] = [
  'Kota Yogyakarta',
  'Sleman',
  'Bantul',
  'Kulon Progo',
  'Gunungkidul',
]

export const DISTRICT_OPTIONS: Array<'Semua wilayah' | DiyDistrict> = [
  'Semua wilayah',
  ...DISTRICT_LIST,
]

export const DISTRICT_CENTERS: Record<
  DiyDistrict,
  { latitude: number; longitude: number }
> = {
  'Kota Yogyakarta': { latitude: -7.801389, longitude: 110.364722 },
  Sleman: { latitude: -7.7156, longitude: 110.3556 },
  Bantul: { latitude: -7.8881, longitude: 110.3289 },
  'Kulon Progo': { latitude: -7.81256, longitude: 110.15133 },
  Gunungkidul: { latitude: -7.96662, longitude: 110.6026 },
}

export const STATUS_LABELS: Record<ReportStatus, string> = {
  menunggu: 'Menunggu',
  diproses: 'Diproses',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
}

export const URGENCY_LABELS: Record<ReportUrgency, string> = {
  rendah: 'Rendah',
  sedang: 'Sedang',
  darurat: 'Darurat',
}

export const URGENCY_ORDER: Record<ReportUrgency, number> = {
  darurat: 0,
  sedang: 1,
  rendah: 2,
}

export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  preventif: 'Preventif',
  kejadian: 'Kejadian',
}

export function formatShortDate(timestamp?: number): string {
  if (!timestamp) return 'Baru saja'
  const date = new Date(timestamp)
  const day = date.getDate()
  const month = MONTHS_SHORT[date.getMonth()] ?? ''
  return `${day} ${month}`
}

export function formatFullDateTime(timestamp?: number): string {
  if (!timestamp) return 'Baru saja'
  const date = new Date(timestamp)
  const day = date.getDate()
  const month = MONTHS_SHORT[date.getMonth()] ?? ''
  const year = date.getFullYear()
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${day} ${month} ${year}, ${hours}.${minutes}`
}

export function formatCoord(value: number): string {
  return value.toFixed(6)
}

export function detectDistrict(
  addressText: string,
  latitude: number,
  longitude: number
): DiyDistrict {
  const lower = addressText.toLowerCase()

  if (
    lower.includes('gunungkidul') ||
    lower.includes('gunung kidul') ||
    lower.includes('wonosari')
  ) {
    return 'Gunungkidul'
  }
  if (
    lower.includes('kulon progo') ||
    lower.includes('kulonprogo') ||
    lower.includes('wates')
  ) {
    return 'Kulon Progo'
  }
  if (lower.includes('bantul')) {
    return 'Bantul'
  }
  if (lower.includes('sleman')) {
    return 'Sleman'
  }
  if (lower.includes('kota yogyakarta') || lower.includes('yogyakarta')) {
    return 'Kota Yogyakarta'
  }

  let closest: DiyDistrict = 'Kota Yogyakarta'
  let minDistance = Number.POSITIVE_INFINITY

  for (const name of DISTRICT_LIST) {
    const center = DISTRICT_CENTERS[name]
    const dLat = latitude - center.latitude
    const dLng = longitude - center.longitude
    const distance = dLat * dLat + dLng * dLng
    if (distance < minDistance) {
      minDistance = distance
      closest = name
    }
  }

  return closest
}