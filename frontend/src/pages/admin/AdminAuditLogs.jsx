import React, { useState, useEffect } from 'react'
import { adminAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import { formatDateTime } from '../../utils/helpers'
import {
  FiFileText,
  FiSearch,
  FiFilter,
  FiRefreshCw,
  FiShield,
  FiClock,
  FiUser,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi'

export const AdminAuditLogs = () => {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(0)
  const [actionFilter, setActionFilter] = useState('all')
  const pageSize = 20

  const fetchLogs = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = {
        skip: page * pageSize,
        limit: pageSize,
      }
      if (actionFilter !== 'all') {
        params.action = actionFilter
      }
      const data = await adminAPI.getAuditLogs(params)
      setTotal(data.total ?? 0)
      setLogs(Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load audit trails:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve governance audit logs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
  }, [page, actionFilter])

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold uppercase tracking-wider">
            HIPAA & Regulatory Compliance
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-2">Governance Audit Trail</h1>
          <p className="text-slate-500 text-xs mt-1">
            Tamper-evident system activity log capturing authentication, clinical record access, and role changes.
          </p>
        </div>
        <button
          onClick={fetchLogs}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors self-start md:self-auto"
        >
          <FiRefreshCw className="w-3.5 h-3.5" /> Refresh Stream
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <FiFilter className="text-slate-400 w-4 h-4 ml-1" />
          <span className="text-xs font-semibold text-slate-700">Filter Event:</span>
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value)
              setPage(0)
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none text-slate-700"
          >
            <option value="all">All Audit Actions</option>
            <option value="USER_ACTIVATE">USER_ACTIVATE</option>
            <option value="USER_DEACTIVATE">USER_DEACTIVATE</option>
            <option value="USER_ROLE_CHANGE">USER_ROLE_CHANGE</option>
            <option value="CDSS_ANALYSIS">CDSS_ANALYSIS</option>
            <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
            <option value="LOGIN_FAILURE">LOGIN_FAILURE</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing {logs.length} of {total} registered audit entries
        </div>
      </div>

      {/* Audit Log Table */}
      {loading ? (
        <LoadingSpinner text="Retrieving secure immutable logs..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchLogs} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title="No audit entries found"
          description="There are currently no recorded events matching your filter criteria."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-6 py-3.5">Timestamp</th>
                  <th className="px-6 py-3.5">Action Code</th>
                  <th className="px-6 py-3.5">Actor / User</th>
                  <th className="px-6 py-3.5">Resource</th>
                  <th className="px-6 py-3.5">IP Address</th>
                  <th className="px-6 py-3.5">Audit Event Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-3 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp || log.created_at)}
                    </td>
                    <td className="px-6 py-3">
                      <span className="font-sans">
                        <Badge
                          variant={
                            log.action?.includes('DEACTIVATE') || log.action?.includes('FAILURE')
                              ? 'rose'
                              : log.action?.includes('ACTIVATE') || log.action?.includes('SUCCESS')
                              ? 'teal'
                              : 'blue'
                          }
                        >
                          {log.action}
                        </Badge>
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-800 font-sans">
                      {log.user_email || `User #${log.user_id || 'System'}`}
                    </td>
                    <td className="px-6 py-3 text-slate-600 font-sans">
                      {log.resource_type || 'System'} {log.resource_id ? `(#${log.resource_id})` : ''}
                    </td>
                    <td className="px-6 py-3 text-slate-400">
                      {log.ip_address || '127.0.0.1'}
                    </td>
                    <td className="px-6 py-3 text-slate-700 font-sans max-w-xs truncate" title={log.details}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination bar */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              <FiChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            <span className="text-xs text-slate-500">
              Page {page + 1} of {Math.max(1, Math.ceil(total / pageSize))}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={(page + 1) * pageSize >= total}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            >
              Next <FiChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminAuditLogs
