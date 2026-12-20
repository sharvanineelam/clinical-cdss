import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { prescriptionsAPI, patientsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import FormInput from '../../components/FormInput'
import { formatDate, formatDateTime } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiCheckCircle,
  FiPlus,
  FiTrash2,
  FiSearch,
  FiEye,
  FiFileText,
  FiCalendar,
  FiUser,
} from 'react-icons/fi'

export const Prescriptions = () => {
  const [searchParams] = useSearchParams()
  const initialPatientId = searchParams.get('patient_id') || ''

  const [prescriptions, setPrescriptions] = useState([])
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formPatientId, setFormPatientId] = useState(initialPatientId)
  const [diagnosis, setDiagnosis] = useState('')
  const [notes, setNotes] = useState('')
  const [medications, setMedications] = useState([
    { name: '', dosage: '', frequency: 'Once daily', duration: '7 days' },
  ])

  // View Modal
  const [selectedPrescription, setSelectedPrescription] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [prescRes, patRes] = await Promise.allSettled([
        prescriptionsAPI.list(),
        patientsAPI.getPatients(),
      ])

      if (prescRes.status === 'fulfilled') {
        const list = Array.isArray(prescRes.value) ? prescRes.value : prescRes.value.items || []
        setPrescriptions(list)
      }

      if (patRes.status === 'fulfilled') {
        const pList = Array.isArray(patRes.value) ? patRes.value : patRes.value.patients || patRes.value.items || []
        setPatients(pList)
      }
    } catch (err) {
      console.error('Failed to load prescriptions:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve prescriptions register.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    if (initialPatientId) {
      setShowCreateModal(true)
    }
  }, [initialPatientId])

  const handleAddMedication = () => {
    setMedications((prev) => [
      ...prev,
      { name: '', dosage: '', frequency: 'Once daily', duration: '7 days' },
    ])
  }

  const handleRemoveMedication = (index) => {
    if (medications.length === 1) return
    setMedications((prev) => prev.filter((_, i) => i !== index))
  }

  const handleMedicationChange = (index, field, value) => {
    setMedications((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const handleCreatePrescription = async (e) => {
    e.preventDefault()
    if (!formPatientId) {
      toast.error('Please select a patient')
      return
    }

    const validMeds = medications.filter((m) => m.name.trim())
    if (validMeds.length === 0) {
      toast.error('Please add at least one medication with a valid name')
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        patient_id: Number(formPatientId),
        diagnosis: diagnosis || 'General Clinical Treatment',
        medications: validMeds,
        notes: notes,
      }
      await prescriptionsAPI.create(payload)
      toast.success('Prescription generated successfully!')
      setShowCreateModal(false)
      // Reset form
      setDiagnosis('')
      setNotes('')
      setMedications([{ name: '', dosage: '', frequency: 'Once daily', duration: '7 days' }])
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to issue prescription.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredPrescriptions = prescriptions.filter((p) => {
    const q = searchQuery.toLowerCase()
    return (
      (p.patient_name || '').toLowerCase().includes(q) ||
      (p.diagnosis || '').toLowerCase().includes(q) ||
      String(p.id).includes(q)
    )
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Prescriptions Management</h1>
          <p className="text-sm text-slate-500">
            Issue verified digital prescriptions and review active medication regimens
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all self-start sm:self-auto"
        >
          <FiPlus className="w-4 h-4" />
          Write Prescription
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex items-center gap-3">
        <FiSearch className="w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder="Search prescriptions by patient name, diagnosis, or prescription ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full text-sm bg-transparent border-none focus:outline-none text-slate-800 placeholder-slate-400"
        />
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Loading prescriptions record..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchData} />
      ) : filteredPrescriptions.length === 0 ? (
        <EmptyState
          icon={FiCheckCircle}
          title="No prescriptions found"
          description="Click 'Write Prescription' to prescribe medications to your patients."
          actionLabel="Write New Prescription"
          onAction={() => setShowCreateModal(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPrescriptions.map((presc) => (
            <div
              key={presc.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
                      Rx #{presc.id}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm mt-0.5">
                      {presc.patient_name || `Patient #${presc.patient_id}`}
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    {formatDate(presc.created_at || presc.date)}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">Diagnosis:</span>{' '}
                    <span className="text-slate-600">{presc.diagnosis || 'Clinical evaluation'}</span>
                  </div>

                  <div className="pt-2">
                    <span className="font-semibold text-slate-700 block mb-1">
                      Medications ({presc.medications?.length || 0}):
                    </span>
                    <div className="space-y-1">
                      {(presc.medications || []).slice(0, 3).map((m, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100 text-slate-700 flex justify-between"
                        >
                          <span className="font-medium truncate">{m.name}</span>
                          <span className="text-slate-500 flex-shrink-0">{m.dosage}</span>
                        </div>
                      ))}
                      {(presc.medications?.length || 0) > 3 && (
                        <p className="text-[11px] text-teal-600 font-medium">
                          +{presc.medications.length - 3} more medications
                        </p>
                      )}
                    </div>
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
                  View Full Rx
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Create Prescription */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Issue New Prescription"
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="clinical-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreatePrescription}
              disabled={isSubmitting}
              className="clinical-btn-primary"
            >
              {isSubmitting ? 'Issuing Rx...' : 'Issue Prescription'}
            </button>
          </>
        }
      >
        <form onSubmit={handleCreatePrescription} className="space-y-4">
          <FormInput
            label="Select Patient"
            name="patient_id"
            type="select"
            value={formPatientId}
            onChange={(e) => setFormPatientId(e.target.value)}
            required
            placeholder="Select a registered patient"
            options={patients.map((p) => ({
              value: p.id,
              label: `${p.full_name || p.name || 'Patient'} (ID: ${p.id}${p.blood_group ? ` • ${p.blood_group}` : ''})`,
            }))}
          />

          <FormInput
            label="Clinical Diagnosis"
            name="diagnosis"
            placeholder="e.g. Acute Pharyngitis, Type 2 Diabetes Mellitus"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            required
          />

          {/* Dynamic Medications List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-slate-700">
                Prescribed Medications <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleAddMedication}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700"
              >
                <FiPlus className="w-3.5 h-3.5" /> Add Drug
              </button>
            </div>

            <div className="space-y-3">
              {medications.map((med, index) => (
                <div
                  key={index}
                  className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 relative group"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="Medication Name"
                      value={med.name}
                      onChange={(e) => handleMedicationChange(index, 'name', e.target.value)}
                      required
                      className="sm:col-span-2 text-xs bg-white border border-slate-300 rounded-lg p-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <input
                      type="text"
                      placeholder="Dosage (e.g. 500mg)"
                      value={med.dosage}
                      onChange={(e) => handleMedicationChange(index, 'dosage', e.target.value)}
                      className="text-xs bg-white border border-slate-300 rounded-lg p-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <input
                      type="text"
                      placeholder="Frequency (e.g. BID)"
                      value={med.frequency}
                      onChange={(e) => handleMedicationChange(index, 'frequency', e.target.value)}
                      className="text-xs bg-white border border-slate-300 rounded-lg p-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <input
                      type="text"
                      placeholder="Duration (e.g. 7 days)"
                      value={med.duration}
                      onChange={(e) => handleMedicationChange(index, 'duration', e.target.value)}
                      className="w-1/2 text-xs bg-white border border-slate-300 rounded-lg p-2 focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />

                    {medications.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMedication(index)}
                        className="text-rose-500 hover:text-rose-700 p-1 rounded-md"
                        title="Remove medication"
                      >
                        <FiTrash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <FormInput
            label="Instructions & Notes"
            name="notes"
            type="textarea"
            rows={2}
            placeholder="e.g. Take after meals with plenty of water. Avoid alcohol."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: View Prescription Detail */}
      <Modal
        isOpen={!!selectedPrescription}
        onClose={() => setSelectedPrescription(null)}
        title={`Prescription #${selectedPrescription?.id}`}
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
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex justify-between items-center mb-2">
                <span className="font-bold text-slate-800 text-sm">
                  Patient: {selectedPrescription.patient_name || `ID #${selectedPrescription.patient_id}`}
                </span>
                <span className="text-xs text-slate-500">
                  {formatDateTime(selectedPrescription.created_at || selectedPrescription.date)}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Diagnosis:</span> {selectedPrescription.diagnosis}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Medication Regimen
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {(selectedPrescription.medications || []).map((m, idx) => (
                  <div key={idx} className="p-3 bg-white flex justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{m.name} {m.dosage}</p>
                      <p className="text-slate-500">{m.frequency} for {m.duration}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selectedPrescription.notes && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                <span className="font-semibold block mb-0.5">Physician Instructions:</span>
                {selectedPrescription.notes}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Prescriptions
