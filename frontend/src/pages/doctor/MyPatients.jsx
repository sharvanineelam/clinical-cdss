import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { doctorsAPI, patientsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import { formatDate } from '../../utils/helpers'
import {
  FiUsers,
  FiSearch,
  FiUserCheck,
  FiArrowRight,
  FiActivity,
  FiPhone,
  FiMail,
} from 'react-icons/fi'

export const MyPatients = () => {
  const navigate = useNavigate()
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchPatients = async () => {
    setLoading(true)
    setError(null)
    try {
      // Try doctorsAPI.getAssignedPatients first, fallback to patientsAPI.getPatients
      let data
      try {
        data = await doctorsAPI.getAssignedPatients()
      } catch {
        data = await patientsAPI.getPatients()
      }
      const list = Array.isArray(data) ? data : data.patients || data.items || []
      setPatients(list)
    } catch (err) {
      console.error('Failed to load patients:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve assigned patient registry.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPatients()
  }, [])

  const filteredPatients = patients.filter((p) => {
    const q = searchQuery.toLowerCase()
    const name = (p.full_name || p.name || '').toLowerCase()
    const email = (p.email || '').toLowerCase()
    const blood = (p.blood_group || '').toLowerCase()
    return name.includes(q) || email.includes(q) || blood.includes(q)
  })

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Patient Registry</h1>
          <p className="text-sm text-slate-500">
            Manage assigned patients, medical histories, reports, and diagnostic records
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex items-center gap-3">
        <FiSearch className="w-5 h-5 text-slate-400 flex-shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search patients by name, email, or blood group..."
          className="w-full text-sm bg-transparent border-none focus:outline-none text-slate-800 placeholder-slate-400"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs text-slate-400 hover:text-slate-600 font-medium"
          >
            Clear
          </button>
        )}
      </div>

      {/* Content States */}
      {loading ? (
        <LoadingSpinner text="Loading patient records..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchPatients} />
      ) : filteredPatients.length === 0 ? (
        <EmptyState
          icon={FiUsers}
          title={searchQuery ? 'No matching patients' : 'No patients assigned yet'}
          description={
            searchQuery
              ? `No patient records found matching "${searchQuery}".`
              : 'As patients schedule consultations or get admitted, they will appear in your clinical list.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPatients.map((patient) => {
            const patientId = patient.id || patient.patient_id || patient.user_id
            return (
              <div
                key={patientId}
                onClick={() => navigate(`/doctor/patients/${patientId}`)}
                className="bg-white rounded-xl border border-slate-200/90 hover:border-teal-500 shadow-sm hover:shadow-md transition-all p-5 cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 font-bold text-base flex items-center justify-center border border-teal-100 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                        {(patient.full_name || patient.name || 'P').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                          {patient.full_name || patient.name || `Patient #${patientId}`}
                        </h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          {patient.gender ? `${patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)}` : 'Patient'}
                          {patient.age ? ` • ${patient.age} yrs` : ''}
                        </p>
                      </div>
                    </div>
                    {patient.blood_group && (
                      <Badge variant="primary" size="sm">
                        {patient.blood_group}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    {patient.email && (
                      <div className="flex items-center gap-2 truncate">
                        <FiMail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{patient.email}</span>
                      </div>
                    )}
                    {patient.phone && (
                      <div className="flex items-center gap-2">
                        <FiPhone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span>{patient.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-slate-500">
                      <FiActivity className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span>Last Registered: {formatDate(patient.created_at || patient.date)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-teal-600 group-hover:text-teal-700">
                  <span>Open Clinical Chart</span>
                  <FiArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default MyPatients
