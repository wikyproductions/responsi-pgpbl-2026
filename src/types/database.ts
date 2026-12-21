export type UserRole = 'warga' | 'operator'

export type ReportCategory = 'preventif' | 'kejadian'

export type ReportUrgency = 'rendah' | 'sedang' | 'darurat'

export type ReportStatus = 'menunggu' | 'diproses' | 'selesai' | 'ditolak'

export type DiyDistrict =
  | 'Kota Yogyakarta'
  | 'Sleman'
  | 'Bantul'
  | 'Kulon Progo'
  | 'Gunungkidul'

export interface UserProfile {
  uid: string
  fullName: string
  email: string
  role: UserRole
  createdAt: number
}

export interface TreeReport {
  userId: string
  userName: string
  title: string
  description: string
  category: ReportCategory
  urgency: ReportUrgency
  status: ReportStatus
  latitude: number
  longitude: number
  address: string
  district: DiyDistrict
  hasPhotoBefore: boolean
  hasPhotoAfter: boolean
  operatorId?: string
  operatorName?: string
  actionNote?: string
  resolvedAt?: number
  createdAt: number
  updatedAt: number
}

export interface ReportPhotos {
  before?: string
  after?: string
}