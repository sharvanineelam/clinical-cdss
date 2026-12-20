import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { consultationsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import { formatDateTime, formatDate, truncateText } from '../../utils/helpers'
import {
  FiFileText,
  FiSearch,
  FiFilter,
  FiArrowRight,
  FiActivity,
  FiClock,
  FiAlertTriangle,
} from 'react-icons/fi'

export const Consultations = () => {
  const navigate = useNavigate()
  const [consultations, setConsultations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const fetchConsultations = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await consultationsAPI.list()
      const list = Array.isArray(data) ? data : data.consultations || data.items || []
      setConsultations(list)
    } catch (err) {
      console.error('Failed to load consultations:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve clinical consultations.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConsultations()
  }, [])

  const filteredConsultations = consultations.filter((cons) => {
    const matchesStatus =
      statusFilter === 'all' || (cons.status || '').toLowerCase() === statusFilter.toLowerCase()
    const matchesSearch =
      (cons.patient_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (cons.symptoms || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (cons.diagnosis || '').toLowerCase().includes(searchQuery.toLowerCase())
    return matchesStatus && matchesSearch
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Clinical Consultations</h1>
        <p className="text-sm text-slate-500">
          Documented consultations, active clinical sessions, and AI diagnostic recommendations
        </p>
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <FiSearch className="w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search symptoms, diagnosis, patient..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-sm bg-transparent border-none focus:outline-none w-full sm:w-72 text-slate-800"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
          <FiFilter className="w-4 h-4 text-slate-400" />
          <div className="flex bg-slate-100 p-1 rounded-lg">
            {['all', 'in_progress', 'completed'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-colors ${
                  statusFilter === status
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <LoadingSpinner text="Retrieving clinical consultations..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchConsultations} />
      ) : filteredConsultations.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title="No consultations found"
          description={
            statusFilter !== 'all'
              ? `No consultations found with status "${statusFilter}".`
              : 'Start a consultation from any patient chart to begin diagnostic assessment.'
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredConsultations.map((cons) => (
              <div
                key={cons.id}
                onClick={() => navigate(`/doctor/consultations/${cons.id}`)}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer group"
              >
                <div className="flex items-start space-x-4">
                  <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm flex-shrink-0 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                    <FiActivity className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-3">
                      <h3 className="font-bold text-slate-900 text-base group-hover:text-teal-700 transition-colors">
                        {cons.patient_name || `Patient Record #${cons.patient_id}`}
                      </h3>
                      <Badge variant={cons.status === 'completed' ? 'success' : 'warning'}>
                        {cons.status || 'in_progress'}
                      </Badge>
                      {cons.ai_analyzed && (
                        <Badge variant="primary" size="sm">
                          CDSS Analyzed
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 mt-1 max-w-xl line-clamp-2">
                      <span className="font-semibold text-slate-700">Symptoms:</span>{' '}
                      {truncateText(cons.symptoms || 'Clinical examination notes', 140)}
                    </p>

                    <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <FiClock className="w-3.5 h-3.5" />
                        {cons.created_at ? formatDateTime(cons.created_at) : 'Recent'}
                      </span>
                      {cons.diagnosis && (
                        <span className="font-medium text-slate-700">
                          Diagnosis: {cons.diagnosis}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-center text-xs font-semibold text-teal-600 group-hover:text-teal-700">
                  <span>View Details & CDSS</span>
                  <FiArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default Consultations
