import { onValue, ref } from 'firebase/database'
import { useEffect, useState } from 'react'
import { db } from './firebase'
import type { TreeReport } from '../types/database'

export interface ReportItem extends TreeReport {
  id: string
}

export function useReports() {
  const [reports, setReports] = useState<ReportItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const reportsRef = ref(db, 'reports')

    const unsubscribe = onValue(
      reportsRef,
      (snapshot) => {
        const raw = snapshot.val() as Record<string, TreeReport> | null
        if (!raw) {
          setReports([])
          setLoading(false)
          setError('')
          return
        }

        const list = Object.entries(raw)
          .filter(([, value]) => Boolean(value))
          .map(([id, value]) => ({
            ...value,
            id,
          }))
          .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))

        setReports(list)
        setLoading(false)
        setError('')
      },
      () => {
        setError('Gagal memuat data laporan dari database.')
        setLoading(false)
      }
    )

    return () => {
      unsubscribe()
    }
  }, [])

  return { reports, loading, error }
}