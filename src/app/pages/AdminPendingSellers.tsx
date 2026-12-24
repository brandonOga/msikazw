import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { callApi } from '../../lib/api'
import { isSupabaseConfigured } from '../../lib/supabase'
import * as adminDb from '../../lib/db/admin'

type PendingSeller = {
  id: string
  business_name: string
  reference_no: string
  created_at: string
  notify_attempts?: number
  email?: string | null
}

export function AdminPendingSellers() {
  const [sellers, setSellers] = useState<PendingSeller[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    // Without Supabase the server endpoints aren't there: use the sample data
    if (!isSupabaseConfigured) {
      const apps = await adminDb.fetchSellerApplications()
      setSellers(apps.filter(a => a.status === 'pending').map(a => ({
        id: a.id, business_name: a.businessName, reference_no: a.id, created_at: a.submittedIso || '', email: a.email,
      })))
      setLoading(false)
      return
    }
    try {
      const res = await callApi('/api/admin/list-pending-sellers')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setSellers(json.sellers || [])
    } catch (e) {
      toast.error('Failed to load pending sellers')
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const reNotify = async (s: PendingSeller) => {
    try {
      const res = await callApi('/api/notify-admins-new-seller', { sellerId: s.id })
      const j = await res.json()
      if (res.ok) {
        toast.success('Re-notified admins')
        load()
      } else {
        toast.error(j.error || 'Failed to re-notify')
      }
    } catch (e) {
      toast.error('Failed to re-notify')
    }
  }

  const approve = async (s: PendingSeller) => {
    if (!isSupabaseConfigured) {
      await adminDb.updateSellerApplicationStatus(s.id, 'approved')
      toast.success('Seller approved')
      return load()
    }
    try {
      const res = await callApi('/api/admin/approve-seller', { sellerId: s.id })
      const j = await res.json()
      if (res.ok) {
        toast.success('Seller approved')
        load()
      } else {
        toast.error(j.error || 'Failed to approve')
      }
    } catch (e) {
      toast.error('Failed to approve')
    }
  }

  const reject = async (s: PendingSeller) => {
    const reason = window.prompt('Optional rejection reason') || ''
    if (!isSupabaseConfigured) {
      await adminDb.updateSellerApplicationStatus(s.id, 'rejected', reason || undefined)
      toast('Seller rejected')
      return load()
    }
    try {
      const res = await callApi('/api/admin/reject-seller', { sellerId: s.id, reason })
      const j = await res.json()
      if (res.ok) {
        toast('Seller rejected')
        load()
      } else {
        toast.error(j.error || 'Failed to reject')
      }
    } catch (e) {
      toast.error('Failed to reject')
    }
  }

  return (
    <div className="p-4 md:p-8">
      <h2 className="pg-h2 mb-6">Pending Seller Applications</h2>
      {loading ? <p>Loading…</p> : sellers.length === 0 ? (
        <p className="pg-card p-8 text-gray-600">No applications are waiting.</p>
      ) : (
        <div className="pg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left">
            <tr>
              <th className="px-5 py-4">Business</th>
              <th className="px-5 py-4">Reference</th>
              <th className="px-5 py-4">Email</th>
              <th className="px-5 py-4">Submitted</th>
              <th className="px-5 py-4">Notified</th>
              <th className="px-5 py-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sellers.map(s => (
              <tr key={s.id} className="border-t border-gray-100">
                <td className="px-5 py-4">{s.business_name}</td>
                <td className="px-5 py-4">{s.reference_no}</td>
                <td className="px-5 py-4">{s.email || 'Not given'}</td>
                <td className="px-5 py-4">{new Date(s.created_at).toLocaleString()}</td>
                <td className="px-5 py-4">{s.notify_attempts || 0}</td>
                <td className="px-5 py-4 flex gap-2">
                  <button onClick={() => reNotify(s)} className="pg-btn pg-btn-line pg-btn-sm">Re-notify</button>
                  <button onClick={() => approve(s)} className="pg-btn pg-btn-green pg-btn-sm">Approve</button>
                  <button onClick={() => reject(s)} className="pg-btn pg-btn-line pg-btn-sm">Reject</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </div>
  )
}
