import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { medicalHistoryAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import FormInput from '../../components/FormInput'
import { formatDate } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiFolder,
  FiPlus,
  FiFilter,
  FiActivity,
  FiCalendar,
  FiFileText,
} from 'react-icons/fi'

export const MedicalHistory = () => {
  const { user } = useAuth()
  const [historyList, setHistoryList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')

  // Add Modal
  const [showAddModal, setShowAddModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    condition: '',
    diagnosis_date: '',
    status: 'active',
    notes: '',
  })

  const fetchHistory = async () => {
    setLoading(true)
    setError(null)
    try {
      const patientId = user?.patient_id || user?.id
      const data = await medicalHistoryAPI.getForPatient(patientId)
      const list = Array.isArray(data) ? data : data.history || data.items || []
      setHistoryList(list)
    } catch (err) {
      console.error('Failed to load patient medical history:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve your medical history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [user])

  const handleAddCondition = async (e) => {
    e.preventDefault()
    if (!formData.condition.trim()) {
      toast.error('Please enter the condition name')
      return
    }

    setIsSubmitting(true)
    try {
      const patientId = user?.patient_id || user?.id
      await medicalHistoryAPI.create({
        patient_id: Number(patientId),
        condition_name: formData.condition.trim(),
        condition: formData.condition.trim(),
        diagnosis_date: formData.diagnosis_date || new Date().toISOString().split('T')[0],
        status: formData.status,
        notes: formData.notes,
      })
      toast.success('Medical history entry added')
      setShowAddModal(false)
      setFormData({ condition: '', diagnosis_date: '', status: 'active', notes: '' })
      fetchHistory()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add medical history.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const filteredHistory = historyList.filter((item) => {
    if (statusFilter === 'all') return true
    return (item.status || '').toLowerCase() === statusFilter.toLowerCase()
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Medical History</h1>
          <p className="text-sm text-slate-500">
            Document pre-existing conditions, chronic illnesses, and medical timelines
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all self-start sm:self-auto"
        >
          <FiPlus className="w-4 h-4" />
          Add Condition
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2 bg-white p-2 rounded-xl border border-slate-200 shadow-sm w-fit">
        <FiFilter className="w-4 h-4 text-slate-400 ml-1" />
        {['all', 'active', 'chronic', 'resolved'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
              statusFilter === st
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Retrieving your medical history..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchHistory} />
      ) : filteredHistory.length === 0 ? (
        <EmptyState
          icon={FiFolder}
          title="No records found"
          description={
            statusFilter !== 'all'
              ? `No conditions found with status "${statusFilter}".`
              : 'Add any known pre-existing medical conditions or allergies to help doctors in their clinical assessments.'
          }
          actionLabel="Add Medical Condition"
          onAction={() => setShowAddModal(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredHistory.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-sm">
                      <FiActivity className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{item.condition_name || item.condition}</h3>
                      <p className="text-xs text-slate-500">
                        Diagnosed: {formatDate(item.diagnosis_date || item.created_at)}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      item.status === 'active'
                        ? 'danger'
                        : item.status === 'chronic'
                        ? 'warning'
                        : 'success'
                    }
                  >
                    {item.status || 'active'}
                  </Badge>
                </div>

                {item.notes && (
                  <p className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs text-slate-600 leading-relaxed">
                    {item.notes}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Add Condition */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Document Medical Condition"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="clinical-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddCondition}
              disabled={isSubmitting}
              className="clinical-btn-primary"
            >
              {isSubmitting ? 'Saving...' : 'Save Condition'}
            </button>
          </>
        }
      >
        <form onSubmit={handleAddCondition} className="space-y-4">
          <FormInput
            label="Condition / Illness Name"
            name="condition"
            placeholder="e.g. Asthma, Hypertension, Penicillin Allergy"
            value={formData.condition}
            onChange={(e) => setFormData((prev) => ({ ...prev, condition: e.target.value }))}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Date of Diagnosis (Approx.)"
              name="diagnosis_date"
              type="date"
              value={formData.diagnosis_date}
              onChange={(e) => setFormData((prev) => ({ ...prev, diagnosis_date: e.target.value }))}
            />

            <FormInput
              label="Condition Status"
              name="status"
              type="select"
              value={formData.status}
              onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
              options={[
                { value: 'active', label: 'Active (Ongoing)' },
                { value: 'chronic', label: 'Chronic (Long-term)' },
                { value: 'resolved', label: 'Resolved (Past)' },
              ]}
            />
          </div>

          <FormInput
            label="Notes / Management Strategy"
            name="notes"
            type="textarea"
            rows={3}
            placeholder="e.g. Inhaler as needed, regular cardio workouts, avoid triggers..."
            value={formData.notes}
            onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  )
}

export default MedicalHistory
