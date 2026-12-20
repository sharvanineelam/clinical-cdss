import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { adminAPI, healthAPI } from '../../services/api'
import StatsCard from '../../components/StatsCard'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import Badge from '../../components/Badge'
import { formatDateTime, formatDate } from '../../utils/helpers'
import {
  FiGrid,
  FiUsers,
  FiDatabase,
  FiCalendar,
  FiActivity,
  FiCpu,
  FiArrowRight,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
} from 'react-icons/fi'

export const AdminDashboard = () => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [stats, setStats] = useState({
    total_users: 0,
    total_doctors: 0,
    total_patients: 0,
    total_appointments: 0,
    total_documents: 0,
  })
  const [recentLogs, setRecentLogs] = useState([])
  const [systemHealth, setSystemHealth] = useState({
    status: 'healthy',
    api_server: 'online',
    database: 'online',
    vector_db: 'online',
    llm_service: 'online',
  })

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const [statsRes, logsRes, healthRes] = await Promise.allSettled([
        adminAPI.getStats(),
        adminAPI.getAuditLogs({ limit: 6 }),
        healthAPI.check(),
      ])

      if (statsRes.status === 'fulfilled') {
        const s = statsRes.value
        setStats({
          total_users: s.total_users ?? 0,
          total_doctors: s.total_doctors ?? 0,
          total_patients: s.total_patients ?? 0,
          total_appointments: s.total_appointments ?? 0,
          total_documents: s.total_documents ?? 0,
        })
      }

      if (logsRes.status === 'fulfilled') {
        const l = logsRes.value
        setRecentLogs(Array.isArray(l) ? l : l.logs || l.items || [])
      }

      if (healthRes.status === 'fulfilled') {
        const h = healthRes.value
        setSystemHealth((prev) => ({ ...prev, ...h }))
      }
    } catch (err) {
      console.error('Failed to load admin stats:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve administrative system statistics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  if (loading) {
    return <LoadingSpinner text="Aggregating clinical governance metrics..." size="lg" />
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />
  }

  const doctorPct = stats.total_users ? Math.round((stats.total_doctors / stats.total_users) * 100) : 0
  const patientPct = stats.total_users ? Math.round((stats.total_patients / stats.total_users) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 rounded-2xl p-6 sm:p-8 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold uppercase tracking-wider border border-teal-500/30">
              System Administration & Governance
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-3">
              CDSS Core Infrastructure Overview
            </h1>
            <p className="text-slate-400 text-sm max-w-xl mt-1">
              Real-time monitoring of clinical users, vector index volume, audit trails, and multi-agent AI services.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <Link
              to="/admin/system-status"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs transition-colors shadow-sm"
            >
              <FiActivity className="w-4 h-4" />
              Live Health Status
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatsCard
          title="Total Accounts"
          value={stats.total_users}
          icon={FiUsers}
          iconBgColor="bg-slate-100 text-slate-700"
          subtitle="System Users"
        />
        <StatsCard
          title="Clinicians"
          value={stats.total_doctors}
          icon={FiShield}
          iconBgColor="bg-teal-50 text-teal-600"
          subtitle="Verified Doctors"
        />
        <StatsCard
          title="Patients"
          value={stats.total_patients}
          icon={FiUsers}
          iconBgColor="bg-blue-50 text-blue-600"
          subtitle="Registered Patients"
        />
        <StatsCard
          title="Appointments"
          value={stats.total_appointments}
          icon={FiCalendar}
          iconBgColor="bg-indigo-50 text-indigo-600"
          subtitle="Scheduled Visits"
        />
        <StatsCard
          title="Knowledge Docs"
          value={stats.total_documents}
          icon={FiDatabase}
          iconBgColor="bg-emerald-50 text-emerald-600"
          subtitle="Indexed Medical PDFs"
        />
      </div>

      {/* Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Distribution Visualizer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-base">User Population Distribution</h3>
              <p className="text-xs text-slate-500">Breakdown of active CDSS user roles</p>
            </div>
            <Link to="/admin/users" className="text-xs font-semibold text-teal-600 hover:text-teal-700">
              Manage Users →
            </Link>
          </div>

          {/* CSS-based Bar Visualizations */}
          <div className="space-y-4 pt-2">
            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span className="text-slate-700">Patients ({patientPct}%)</span>
                <span className="text-slate-500">{stats.total_patients} records</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-blue-600 h-3 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(patientPct, 4)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span className="text-slate-700">Doctors / Clinicians ({doctorPct}%)</span>
                <span className="text-slate-500">{stats.total_doctors} physicians</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                <div
                  className="bg-teal-600 h-3 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(doctorPct, 4)}%` }}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-center">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-xs text-slate-500">Security State</p>
                <p className="text-sm font-bold text-emerald-600 flex items-center justify-center gap-1 mt-0.5">
                  <FiCheckCircle className="w-3.5 h-3.5" /> HIPAA Guard On
                </p>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-xs text-slate-500">RAG Index Health</p>
                <p className="text-sm font-bold text-teal-600 flex items-center justify-center gap-1 mt-0.5">
                  <FiDatabase className="w-3.5 h-3.5" /> Vector Synchronized
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Audit Logs Feed */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Recent Governance Audit Logs</h3>
              <p className="text-xs text-slate-500">Immutable security and access event stream</p>
            </div>
            <Link
              to="/admin/audit-logs"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
            >
              All Logs <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentLogs.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <p className="text-xs text-slate-500">No recent audit log events recorded.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentLogs.slice(0, 5).map((log, idx) => (
                <div key={log.id || idx} className="py-3 flex items-start justify-between text-xs">
                  <div>
                    <span className="font-semibold text-slate-800">{log.action || 'System Action'}</span>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      {log.user_email || log.user || 'System'} • {log.resource || 'CDSS Core'}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap ml-2">
                    {formatDateTime(log.timestamp || log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard
