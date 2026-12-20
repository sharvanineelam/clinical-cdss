import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { consultationsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import Badge from '../../components/Badge'
import { formatDateTime, formatDate } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiClock,
  FiFileText,
  FiEye,
  FiDownload,
  FiActivity,
  FiCalendar,
} from 'react-icons/fi'

export const ConsultationHistory = () => {
  const { user } = useAuth()
  const [consultations, setConsultations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedConsultation, setSelectedConsultation] = useState(null)

  const fetchConsultations = async () => {
    setLoading(true)
    setError(null)
    try {
      const patientId = user?.patient_id || user?.id
      const data = await consultationsAPI.list({ patient_id: patientId })
      const list = Array.isArray(data) ? data : data.consultations || data.items || []
      setConsultations(list)
    } catch (err) {
      console.error('Failed to load consultation history:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve your past consultations.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConsultations()
  }, [user])

  const handleDownloadSummary = async (cons) => {
    try {
      let summaryText = `Clinical Consultation Summary\nConsultation ID: #${cons.id}\nDate: ${formatDateTime(cons.created_at)}\nPhysician: Dr. ${cons.doctor_name || 'Attending Physician'}\n\nSymptoms Reported:\n${cons.symptoms || 'None recorded'}\n\nClinical Diagnosis:\n${cons.diagnosis || 'Pending'}\n\nDoctor Notes:\n${cons.notes || 'None recorded'}\n`
      
      try {
        const remoteSummary = await consultationsAPI.getSummary(cons.id)
        if (typeof remoteSummary === 'string') {
          summaryText = remoteSummary
        } else if (remoteSummary?.summary) {
          summaryText = remoteSummary.summary
        }
      } catch {
        // Fall back to structured local text
      }

      const element = document.createElement('a')
      const file = new Blob([summaryText], { type: 'text/plain' })
      element.href = URL.createObjectURL(file)
      element.download = `consultation-summary-${cons.id}.txt`
      document.body.appendChild(element)
      element.click()
      element.remove()
      toast.success('Clinical summary downloaded')
    } catch (err) {
      toast.error('Could not download consultation summary.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Consultation Records</h1>
        <p className="text-sm text-slate-500">
          Review past clinical doctor visits, notes, and discharge summaries
        </p>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Retrieving consultation records..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchConsultations} />
      ) : consultations.length === 0 ? (
        <EmptyState
          icon={FiClock}
          title="No consultations recorded"
          description="Your medical consultations and doctor visit notes will appear here once conducted."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {consultations.map((cons) => (
            <div
              key={cons.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  <FiActivity className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-slate-900 text-base">
                      Consultation #{cons.id}
                    </h3>
                    <Badge variant={cons.status === 'completed' ? 'success' : 'warning'}>
                      {cons.status || 'completed'}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-600 mt-1">
                    <span className="font-semibold text-slate-700">Diagnosis:</span> {cons.diagnosis || 'General Clinical Review'}
                  </p>

                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <FiClock className="w-3.5 h-3.5" />
                      {formatDateTime(cons.created_at || cons.date)}
                    </span>
                    <span>Physician: Dr. {cons.doctor_name || 'Attending Physician'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => setSelectedConsultation(cons)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                >
                  <FiEye className="w-3.5 h-3.5 text-slate-500" />
                  View Notes
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSummary(cons)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors"
                >
                  <FiDownload className="w-3.5 h-3.5" />
                  Summary
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: View Details */}
      <Modal
        isOpen={!!selectedConsultation}
        onClose={() => setSelectedConsultation(null)}
        title={`Consultation Summary #${selectedConsultation?.id}`}
        footer={
          <button
            type="button"
            onClick={() => setSelectedConsultation(null)}
            className="clinical-btn-secondary"
          >
            Close
          </button>
        }
      >
        {selectedConsultation && (
          <div className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <p><strong className="text-slate-800">Date:</strong> {formatDateTime(selectedConsultation.created_at)}</p>
              <p><strong className="text-slate-800">Physician:</strong> Dr. {selectedConsultation.doctor_name || 'Attending Physician'}</p>
              <p><strong className="text-slate-800">Diagnosis:</strong> {selectedConsultation.diagnosis || 'General assessment'}</p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Reported Symptoms
              </h4>
              <p className="p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed">
                {selectedConsultation.symptoms || 'None recorded'}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                Doctor's Clinical Notes & Recommendations
              </h4>
              <p className="p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedConsultation.notes || 'No additional notes recorded for this visit.'}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default ConsultationHistory
