import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { patientsAPI } from '../../services/api'
import StatsCard from '../../components/StatsCard'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import Badge from '../../components/Badge'
import { formatDate, formatDateTime } from '../../utils/helpers'
import {
  FiCalendar,
  FiFolder,
  FiCheckCircle,
  FiFileText,
  FiActivity,
  FiArrowRight,
  FiPlus,
  FiHeart,
  FiClock,
} from 'react-icons/fi'

export const PatientDashboard = () => {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [dashboardData, setDashboardData] = useState({
    upcoming_appointments: 0,
    medical_records_count: 0,
    active_prescriptions: 0,
    recent_appointments: [],
    recent_prescriptions: [],
  })

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await patientsAPI.getDashboard()
      setDashboardData({
        upcoming_appointments: data.upcoming_appointments ?? data.stats?.upcoming_appointments ?? 0,
        medical_records_count: data.medical_records_count ?? data.stats?.medical_records_count ?? 0,
        active_prescriptions: data.active_prescriptions ?? data.stats?.active_prescriptions ?? 0,
        recent_appointments: data.recent_appointments || data.appointments || [],
        recent_prescriptions: data.recent_prescriptions || data.prescriptions || [],
      })
    } catch (err) {
      console.error('Failed to load patient dashboard:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve your personal health records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  if (loading) {
    return <LoadingSpinner text="Retrieving health records..." size="lg" />
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />
  }

  const {
    upcoming_appointments,
    medical_records_count,
    active_prescriptions,
    recent_appointments,
    recent_prescriptions,
  } = dashboardData

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-teal-600 via-teal-700 to-cyan-800 rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10">
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
            Personal Health Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-3">
            Hello, {user?.full_name || 'Patient'}
          </h1>
          <p className="text-teal-100 text-sm max-w-xl mt-1">
            Access your doctor appointments, digital prescriptions, lab reports, and AI symptom assessment in one secure place.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/patient/symptoms"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-teal-800 font-semibold text-sm hover:bg-teal-50 transition-colors shadow-sm"
            >
              <FiActivity className="w-4 h-4 text-teal-600" />
              Check Symptoms (AI)
            </Link>
            <Link
              to="/patient/appointments"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-800/80 text-white font-medium text-sm hover:bg-teal-800 border border-teal-500/30 transition-colors"
            >
              <FiCalendar className="w-4 h-4" />
              Book Appointment
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StatsCard
          title="Upcoming Appointments"
          value={upcoming_appointments}
          icon={FiCalendar}
          iconBgColor="bg-blue-50 text-blue-600"
          subtitle="Scheduled with physicians"
          onClick={() => navigate('/patient/appointments')}
        />
        <StatsCard
          title="Active Prescriptions"
          value={active_prescriptions}
          icon={FiCheckCircle}
          iconBgColor="bg-emerald-50 text-emerald-600"
          subtitle="Medications under treatment"
          onClick={() => navigate('/patient/prescriptions')}
        />
        <StatsCard
          title="Medical Records"
          value={medical_records_count}
          icon={FiFolder}
          iconBgColor="bg-purple-50 text-purple-600"
          subtitle="Documented clinical history"
          onClick={() => navigate('/patient/medical-history')}
        />
      </div>

      {/* Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Appointments */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-base">Your Appointments</h3>
              <p className="text-xs text-slate-500">Upcoming and recent clinical visits</p>
            </div>
            <Link
              to="/patient/appointments"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
            >
              View All <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recent_appointments.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <FiCalendar className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No scheduled appointments</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">You have no upcoming physician visits.</p>
              <Link
                to="/patient/appointments"
                className="clinical-btn-primary text-xs"
              >
                Schedule an Appointment
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent_appointments.slice(0, 4).map((apt) => (
                <div
                  key={apt.id}
                  onClick={() => navigate('/patient/appointments')}
                  className="py-3.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-xs">
                      <FiCalendar className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Dr. {apt.doctor_name || 'Assigned Clinician'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {apt.appointment_date ? formatDateTime(apt.appointment_date) : 'Today'} • {apt.reason || 'General Checkup'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={apt.status === 'scheduled' ? 'warning' : 'success'}>
                    {apt.status || 'scheduled'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Prescriptions */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-base">Current Prescriptions</h3>
              <p className="text-xs text-slate-500">Active medications prescribed by your doctor</p>
            </div>
            <Link
              to="/patient/prescriptions"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
            >
              View All <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recent_prescriptions.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <FiCheckCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No active medications</p>
              <p className="text-xs text-slate-500 mt-1">Prescriptions issued by your doctor will appear here.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent_prescriptions.slice(0, 4).map((presc) => (
                <div
                  key={presc.id}
                  onClick={() => navigate('/patient/prescriptions')}
                  className="py-3.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {presc.diagnosis || `Prescription #${presc.id}`}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Prescribed on {formatDate(presc.created_at || presc.date)} • {presc.medications?.length || 0} medications
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-teal-600">View Rx →</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default PatientDashboard
