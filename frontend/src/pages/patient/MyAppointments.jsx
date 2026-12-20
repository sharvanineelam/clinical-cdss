import React, { useState, useEffect } from 'react'
import { appointmentsAPI, doctorsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import FormInput from '../../components/FormInput'
import { formatDateTime, formatDate } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiCalendar,
  FiClock,
  FiPlus,
  FiXCircle,
  FiUser,
  FiCheckCircle,
} from 'react-icons/fi'

export const MyAppointments = () => {
  const [appointments, setAppointments] = useState([])
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Booking Modal
  const [showBookModal, setShowBookModal] = useState(false)
  const [isBooking, setIsBooking] = useState(false)
  const [bookingForm, setBookingForm] = useState({
    doctor_id: '',
    appointment_date: '',
    time: '10:00',
    reason: '',
  })

  // Cancellation Modal
  const [cancellingApt, setCancellingApt] = useState(null)
  const [isCancelling, setIsCancelling] = useState(false)

  const formatDoctorLabel = (name, fallback = 'Practitioner') => {
    const cleanName = (name || '').trim()
    if (!cleanName) return `Dr. ${fallback}`
    return /^dr\.?\s/i.test(cleanName) ? cleanName : `Dr. ${cleanName}`
  }

  const refreshDoctors = async () => {
    try {
      const docRes = await doctorsAPI.getDoctors()
      const dList = Array.isArray(docRes) ? docRes : docRes?.doctors || docRes?.items || []
      setDoctors(dList)
    } catch (err) {
      console.error('Failed to refresh doctors list:', err)
    }
  }

  const openBookModal = () => {
    setShowBookModal(true)
    refreshDoctors()
  }

  const fetchData = async () => {
    setLoading(true)
    setError(null)
    try {
      const [aptRes, docRes] = await Promise.allSettled([
        appointmentsAPI.list(),
        doctorsAPI.getDoctors(),
      ])

      if (aptRes.status === 'fulfilled') {
        const list = Array.isArray(aptRes.value) ? aptRes.value : aptRes.value.appointments || aptRes.value.items || []
        setAppointments(list)
      }

      if (docRes.status === 'fulfilled') {
        const dList = Array.isArray(docRes.value) ? docRes.value : docRes.value.doctors || docRes.value.items || []
        setDoctors(dList)
      }
    } catch (err) {
      console.error('Failed to load patient appointments:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve appointments.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleBookAppointment = async (e) => {
    e.preventDefault()
    if (!bookingForm.doctor_id) {
      toast.error('Please select a doctor')
      return
    }
    if (!bookingForm.appointment_date) {
      toast.error('Please select an appointment date')
      return
    }

    setIsBooking(true)
    try {
      // Combine date and time
      const dateTimeStr = `${bookingForm.appointment_date}T${bookingForm.time || '10:00'}:00`
      await appointmentsAPI.create({
        doctor_id: Number(bookingForm.doctor_id),
        appointment_date: dateTimeStr,
        reason: bookingForm.reason || 'General Health Consultation',
        status: 'scheduled',
      })
      toast.success('Appointment booked successfully!')
      setShowBookModal(false)
      setBookingForm({ doctor_id: '', appointment_date: '', time: '10:00', reason: '' })
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to book appointment.')
    } finally {
      setIsBooking(false)
    }
  }

  const handleCancelAppointment = async () => {
    if (!cancellingApt) return
    setIsCancelling(true)
    try {
      await appointmentsAPI.cancel(cancellingApt.id)
      toast.success('Appointment cancelled')
      setCancellingApt(null)
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to cancel appointment.')
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Appointments</h1>
          <p className="text-sm text-slate-500">
            Schedule doctor visits and track your upcoming clinical consultations
          </p>
        </div>
        <button
          type="button"
          onClick={openBookModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all self-start sm:self-auto"
        >
          <FiPlus className="w-4 h-4" />
          Book Appointment
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Retrieving your appointment schedule..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchData} />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={FiCalendar}
          title="No appointments scheduled"
          description="Book a consultation with a certified doctor to discuss symptoms or receive medical advice."
          actionLabel="Book Your First Appointment"
          onAction={openBookModal}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {appointments.map((apt) => (
            <div
              key={apt.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  <FiCalendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="font-bold text-slate-900 text-base">
                      {formatDoctorLabel(
                        apt.doctor_name || apt.doctor?.full_name || apt.doctor?.user?.full_name,
                        `Practitioner #${apt.doctor_id}`
                      )}
                    </h3>
                    <Badge variant={apt.status === 'completed' ? 'success' : apt.status === 'cancelled' ? 'danger' : 'warning'}>
                      {apt.status || 'scheduled'}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-600 mt-1">
                    <span className="font-semibold text-slate-700">Reason:</span> {apt.reason || 'General Clinical Consultation'}
                  </p>

                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1 font-medium text-teal-700">
                      <FiClock className="w-3.5 h-3.5" />
                      {apt.appointment_date ? formatDateTime(apt.appointment_date) : 'Today'}
                    </span>
                    {apt.notes && <span className="italic">Note: {apt.notes}</span>}
                  </div>
                </div>
              </div>

              {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => setCancellingApt(apt)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors self-end sm:self-center"
                >
                  <FiXCircle className="w-3.5 h-3.5" />
                  Cancel
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal: Book Appointment */}
      <Modal
        isOpen={showBookModal}
        onClose={() => setShowBookModal(false)}
        title="Schedule Doctor Appointment"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowBookModal(false)}
              className="clinical-btn-secondary"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleBookAppointment}
              disabled={isBooking}
              className="clinical-btn-primary"
            >
              {isBooking ? 'Booking...' : 'Confirm Appointment'}
            </button>
          </>
        }
      >
        <form onSubmit={handleBookAppointment} className="space-y-4">
          <FormInput
            label="Select Physician / Doctor"
            name="doctor_id"
            type="select"
            value={bookingForm.doctor_id}
            onChange={(e) => setBookingForm((prev) => ({ ...prev, doctor_id: e.target.value }))}
            required
            placeholder="Choose an available doctor"
            options={doctors.map((d) => ({
              value: d.id,
              label: `${formatDoctorLabel(d.full_name || d.user?.full_name || d.name)} (${d.specialization || 'General Medicine'})`,
            }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Appointment Date"
              name="appointment_date"
              type="date"
              value={bookingForm.appointment_date}
              onChange={(e) => setBookingForm((prev) => ({ ...prev, appointment_date: e.target.value }))}
              required
            />

            <FormInput
              label="Preferred Time"
              name="time"
              type="select"
              value={bookingForm.time}
              onChange={(e) => setBookingForm((prev) => ({ ...prev, time: e.target.value }))}
              options={[
                { value: '09:00', label: '09:00 AM' },
                { value: '10:00', label: '10:00 AM' },
                { value: '11:00', label: '11:00 AM' },
                { value: '14:00', label: '02:00 PM' },
                { value: '15:00', label: '03:00 PM' },
                { value: '16:00', label: '04:00 PM' },
              ]}
            />
          </div>

          <FormInput
            label="Reason for Visit / Symptoms"
            name="reason"
            type="textarea"
            rows={3}
            placeholder="e.g. Follow up on blood pressure medications, mild dizziness for 2 days..."
            value={bookingForm.reason}
            onChange={(e) => setBookingForm((prev) => ({ ...prev, reason: e.target.value }))}
            required
          />
        </form>
      </Modal>

      {/* Modal: Confirm Cancel */}
      <Modal
        isOpen={!!cancellingApt}
        onClose={() => setCancellingApt(null)}
        title="Cancel Appointment"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCancellingApt(null)}
              className="clinical-btn-secondary"
            >
              Keep Appointment
            </button>
            <button
              type="button"
              onClick={handleCancelAppointment}
              disabled={isCancelling}
              className="clinical-btn-danger"
            >
              {isCancelling ? 'Cancelling...' : 'Yes, Cancel Appointment'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to cancel your scheduled consultation with{' '}
          {formatDoctorLabel(
            cancellingApt?.doctor_name || cancellingApt?.doctor?.full_name || cancellingApt?.doctor?.user?.full_name,
            'your physician'
          )}{' '}
          on{' '}
          <strong>{cancellingApt?.appointment_date ? formatDateTime(cancellingApt.appointment_date) : 'this date'}</strong>?
        </p>
      </Modal>
    </div>
  )
}

export default MyAppointments
