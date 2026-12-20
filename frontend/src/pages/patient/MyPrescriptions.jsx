import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { prescriptionsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import Badge from '../../components/Badge'
import { formatDate, formatDateTime } from '../../utils/helpers'
import {
  FiCheckCircle,
  FiCalendar,
  FiUser,
  FiEye,
  FiSearch,
  FiInfo,
} from 'react-icons/fi'

export const MyPrescriptions = () => {
  const { user } = useAuth()
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedPrescription, setSelectedPrescription] = useState(null)

  const fetchPrescriptions = async () => {
    setLoading(true)
    setError(null)
    try {
      const patientId = user?.patient_id || user?.id
      let data
      try {
        data = await prescriptionsAPI.getForPatient(patientId)
      } catch {
        data = await prescriptionsAPI.list()
      }
      const list = Array.isArray(data) ? data : data.prescriptions || data.items || []
      setPrescriptions(list)
    } catch (err) {
      console.error('Failed to load patient prescriptions:', err)
      setError(err.response?.data?.detail || 'Unable to load prescriptions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPrescriptions()
  }, [user])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Prescriptions</h1>
        <p className="text-sm text-slate-500">
          Review digital prescriptions, medication schedules, and physician instructions
        </p>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Retrieving your prescription history..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchPrescriptions} />
      ) : prescriptions.length === 0 ? (
        <EmptyState
          icon={FiCheckCircle}
          title="No prescriptions issued"
          description="Your doctors will issue digital prescriptions following your consultations."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {prescriptions.map((presc) => (
            <div
              key={presc.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
                    Prescription #{presc.id}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDate(presc.created_at || presc.date)}
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-sm">
                  {presc.diagnosis || 'Clinical Prescription'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Issued by: Dr. {presc.doctor_name || 'Attending Physician'}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-700 block mb-2">
                    Medications ({presc.medications?.length || 0}):
                  </span>
                  <div className="space-y-1.5">
                    {(presc.medications || []).map((m, idx) => (
                      <div
                        key={idx}
                        className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 text-xs"
                      >
                        <p className="font-semibold text-slate-800">{m.name} {m.dosage}</p>
                        <p className="text-slate-500 text-[11px] mt-0.5">{m.frequency} • {m.duration}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedPrescription(presc)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 hover:text-teal-700"
                >
                  <FiEye className="w-3.5 h-3.5" />
                  View Instructions
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: View Details */}
      <Modal
        isOpen={!!selectedPrescription}
        onClose={() => setSelectedPrescription(null)}
        title={`Prescription Details #${selectedPrescription?.id}`}
        footer={
          <button
            type="button"
            onClick={() => setSelectedPrescription(null)}
            className="clinical-btn-secondary"
          >
            Close
          </button>
        }
      >
        {selectedPrescription && (
          <div className="space-y-4">
            <div className="p-4 bg-teal-50/60 rounded-xl border border-teal-100 text-xs text-teal-900">
              <p className="font-bold text-sm text-teal-950 mb-1">
                Diagnosis: {selectedPrescription.diagnosis}
              </p>
              <p>Prescribed by: Dr. {selectedPrescription.doctor_name || 'Physician'}</p>
              <p>Date: {formatDateTime(selectedPrescription.created_at || selectedPrescription.date)}</p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Medication List
              </h4>
              <div className="space-y-2">
                {(selectedPrescription.medications || []).map((m, idx) => (
                  <div key={idx} className="p-3 bg-white border border-slate-200 rounded-xl text-xs">
                    <p className="font-bold text-slate-900">{m.name} {m.dosage}</p>
                    <p className="text-slate-600 mt-1">
                      Schedule: Take {m.frequency} for a duration of {m.duration}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {selectedPrescription.notes && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                <span className="font-semibold block mb-0.5">Doctor Instructions:</span>
                {selectedPrescription.notes}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default MyPrescriptions
