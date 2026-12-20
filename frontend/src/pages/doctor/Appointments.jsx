import React, { useState, useEffect } from 'react'
import { appointmentsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import FormInput from '../../components/FormInput'
import { formatDateTime, formatDate, getStatusColor } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiCalendar,
  FiClock,
  FiUser,
  FiCheckCircle,
  FiXCircle,
  FiFilter,
  FiSearch,
} from 'react-icons/fi'

export const Appointments = () => {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Modal for completing/updating appointment
  const [selectedAppointment, setSelectedAppointment] = useState(null)
  const [actionModalType, setActionModalType] = useState(null) // 'complete' | 'cancel'
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)

  const fetchAppointments = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await appointmentsAPI.list()
      const list = Array.isArray(data) ? data : data.appointments || data.items || []
      setAppointments(list)
    } catch (err) {
      console.error('Failed to load appointments:', err)
      setError(err.response?.data?.detail || 'Could not fetch appointment schedule.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAppointments()
  }, [])

  const handleUpdateStatus = async () => {
    if (!selectedAppointment) return
    setIsUpdating(true)
    try {
      if (actionModalType === 'complete') {
        await appointmentsAPI.update(selectedAppointment.id, {
          status: 'completed',
          notes: clinicalNotes,
        })
        toast.success(`Appointment #${selectedAppointment.id} marked as completed`)
      } else if (actionModalType === 'cancel') {
        await appointmentsAPI.cancel(selectedAppointment.id)
        toast.success(`Appointment #${selectedAppointment.id} cancelled`)
      }
      setSelectedAppointment(null)
      setActionModalType(null)
      setClinicalNotes('')
      fetchAppointments()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update appointment.')
    } finally {
      setIsUpdating(false)
    }
  }

  const filteredAppointments = appointments.filter((apt) => {
    const matchesStatus =
      statusFilter === 'all' || (apt.status || '').toLowerCase() === statusFilter.toLowerCase()
    const matchesSearch =
      (apt.patient_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (apt.reason || '').toLowerCase().includes(searchQuery.toLowerCase())
    return matchesStatus && matchesSearch
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Appointments Schedule</h1>
        <p className="text-sm text-slate-500">
          Review patient appointments, consultations, and manage schedule availability
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <FiSearch className="w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by patient or reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="text-sm bg-transparent border-none focus:outline-none w-full sm:w-64 text-slate-800"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
          <FiFilter className="w-4 h-4 text-slate-400" />
          <div className="flex bg-slate-100 p-1 rounded-lg">
            {['all', 'scheduled', 'completed', 'cancelled'].map((status) => (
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
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Loading appointment schedule..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchAppointments} />
      ) : filteredAppointments.length === 0 ? (
        <EmptyState
          icon={FiCalendar}
          title="No appointments found"
          description={
            statusFilter !== 'all'
              ? `No appointments with status "${statusFilter}".`
              : 'You do not have any patient appointments recorded in this timeframe.'
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredAppointments.map((apt) => (
              <div
                key={apt.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start space-x-4">
                  <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                    <FiCalendar className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-3">
                      <h3 className="font-bold text-slate-900 text-base">
                        {apt.patient_name || `Patient #${apt.patient_id}`}
                      </h3>
                      <Badge variant={apt.status === 'completed' ? 'success' : apt.status === 'cancelled' ? 'danger' : 'warning'}>
                        {apt.status || 'scheduled'}
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-600 mt-1">
                      <span className="font-semibold text-slate-700">Reason:</span> {apt.reason || 'General Health Consultation'}
                    </p>

                    <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1 font-medium text-teal-700">
                        <FiClock className="w-3.5 h-3.5" />
                        {apt.appointment_date ? formatDateTime(apt.appointment_date) : 'Today'}
                      </span>
                      {apt.notes && <span>Notes: {apt.notes}</span>}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAppointment(apt)
                          setActionModalType('complete')
                          setClinicalNotes(apt.notes || '')
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors"
                      >
                        <FiCheckCircle className="w-3.5 h-3.5" />
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAppointment(apt)
                          setActionModalType('cancel')
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors"
                      >
                        <FiXCircle className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Complete / Cancel Appointment */}
      <Modal
        isOpen={!!actionModalType}
        onClose={() => {
          setSelectedAppointment(null)
          setActionModalType(null)
        }}
        title={
          actionModalType === 'complete'
            ? `Complete Appointment #${selectedAppointment?.id}`
            : `Cancel Appointment #${selectedAppointment?.id}`
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setSelectedAppointment(null)
                setActionModalType(null)
              }}
              className="clinical-btn-secondary"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleUpdateStatus}
              disabled={isUpdating}
              className={actionModalType === 'complete' ? 'clinical-btn-primary' : 'clinical-btn-danger'}
            >
              {isUpdating
                ? 'Updating...'
                : actionModalType === 'complete'
                ? 'Confirm Completion'
                : 'Confirm Cancellation'}
            </button>
          </>
        }
      >
        {actionModalType === 'complete' ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Provide concluding notes or follow-up instructions for {selectedAppointment?.patient_name || 'the patient'}.
            </p>
            <FormInput
              label="Doctor Concluding Notes"
              name="notes"
              type="textarea"
              rows={3}
              placeholder="e.g. Patient responded well to medication, advised blood test in 2 weeks..."
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
            />
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Are you sure you wish to cancel this scheduled appointment for {selectedAppointment?.patient_name || 'the patient'}? This action will notify the patient.
          </p>
        )}
      </Modal>
    </div>
  )
}

export default Appointments
