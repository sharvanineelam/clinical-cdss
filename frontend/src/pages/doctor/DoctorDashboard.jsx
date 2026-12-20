import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { doctorsAPI } from '../../services/api'
import StatsCard from '../../components/StatsCard'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import Badge from '../../components/Badge'
import { formatDate, formatDateTime, getStatusColor } from '../../utils/helpers'
import {
  FiUsers,
  FiCalendar,
  FiFileText,
  FiCheckCircle,
  FiActivity,
  FiArrowRight,
  FiPlus,
  FiClock,
  FiUserCheck,
} from 'react-icons/fi'

export const DoctorDashboard = () => {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [dashboardData, setDashboardData] = useState({
    stats: {
      total_patients: 0,
      today_appointments: 0,
      pending_consultations: 0,
      active_prescriptions: 0,
    },
    recent_appointments: [],
    recent_consultations: [],
  })

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await doctorsAPI.getDashboard()
      setDashboardData({
        stats: {
          total_patients: data.total_patients ?? data.stats?.total_patients ?? 0,
          today_appointments: data.today_appointments ?? data.stats?.today_appointments ?? 0,
          pending_consultations: data.pending_consultations ?? data.stats?.pending_consultations ?? 0,
          active_prescriptions: data.active_prescriptions ?? data.stats?.active_prescriptions ?? 0,
        },
        recent_appointments: data.recent_appointments || data.appointments || [],
        recent_consultations: data.recent_consultations || data.consultations || [],
      })
    } catch (err) {
      console.error('Failed to load doctor dashboard:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve clinical dashboard metrics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  if (loading) {
    return <LoadingSpinner text="Loading clinician dashboard metrics..." size="lg" />
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />
  }

  const { stats, recent_appointments, recent_consultations } = dashboardData

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-cyan-700 rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10">
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
            Clinical Practice Overview
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-3">
            Welcome back, {user?.full_name || 'Doctor'}
          </h1>
          <p className="text-teal-100 text-sm max-w-xl mt-1">
            Real-time decision support pipeline and diagnostic verification ready for patient consultations.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/doctor/cdss"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-teal-800 font-semibold text-sm hover:bg-teal-50 transition-colors shadow-sm"
            >
              <FiActivity className="w-4 h-4 text-teal-600" />
              Launch CDSS Analysis
            </Link>
            <Link
              to="/doctor/patients"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-800/80 text-white font-medium text-sm hover:bg-teal-800 border border-teal-500/30 transition-colors"
            >
              <FiUsers className="w-4 h-4" />
              View Assigned Patients
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatsCard
          title="Assigned Patients"
          value={stats.total_patients}
          icon={FiUsers}
          iconBgColor="bg-blue-50 text-blue-600"
          subtitle="Registered under care"
        />
        <StatsCard
          title="Today's Appointments"
          value={stats.today_appointments}
          icon={FiCalendar}
          iconBgColor="bg-teal-50 text-teal-600"
          subtitle="Scheduled for today"
        />
        <StatsCard
          title="Pending Consultations"
          value={stats.pending_consultations}
          icon={FiClock}
          iconBgColor="bg-amber-50 text-amber-600"
          subtitle="Awaiting physician review"
        />
        <StatsCard
          title="Active Prescriptions"
          value={stats.active_prescriptions}
          icon={FiCheckCircle}
          iconBgColor="bg-emerald-50 text-emerald-600"
          subtitle="Active treatment regimens"
        />
      </div>

      {/* Two Column Grid: Appointments & Consultations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Appointments */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-base">Recent & Upcoming Appointments</h3>
              <p className="text-xs text-slate-500">Patient consultations scheduled</p>
            </div>
            <Link
              to="/doctor/appointments"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
            >
              View All <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recent_appointments.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <FiCalendar className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No appointments scheduled today</p>
              <p className="text-xs text-slate-500 mt-1">New appointments will appear here automatically.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent_appointments.slice(0, 5).map((apt) => (
                <div
                  key={apt.id}
                  onClick={() => navigate(`/doctor/appointments`)}
                  className="py-3.5 flex items-center justify-between hover:bg-slate-50/80 px-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-xs">
                      {apt.patient_name ? apt.patient_name.charAt(0) : 'P'}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {apt.patient_name || `Patient #${apt.patient_id}`}
                      </p>
                      <p className="text-xs text-slate-500">
                        {apt.appointment_date ? formatDateTime(apt.appointment_date) : 'Today'} • {apt.reason || 'General Follow-up'}
                      </p>
                    </div>
                  </div>
                  <Badge variant={apt.status === 'scheduled' ? 'warning' : apt.status === 'completed' ? 'success' : 'neutral'}>
                    {apt.status || 'Scheduled'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Consultations */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-base">Active Consultations</h3>
              <p className="text-xs text-slate-500">Clinical notes and diagnostic review</p>
            </div>
            <Link
              to="/doctor/consultations"
              className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
            >
              View All <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recent_consultations.length === 0 ? (
            <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <FiFileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">No active consultations recorded</p>
              <p className="text-xs text-slate-500 mt-1">Start a new consultation from the patients list.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recent_consultations.slice(0, 5).map((cons) => (
                <div
                  key={cons.id}
                  onClick={() => navigate(`/doctor/consultations/${cons.id}`)}
                  className="py-3.5 flex items-center justify-between hover:bg-slate-50/80 px-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-xs">
                      <FiActivity className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {cons.patient_name || `Patient #${cons.patient_id}`}
                      </p>
                      <p className="text-xs text-slate-500 truncate max-w-xs">
                        {cons.symptoms || cons.diagnosis || 'Clinical consultation'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant={cons.status === 'completed' ? 'success' : 'warning'}>
                      {cons.status || 'Pending'}
                    </Badge>
                    <span className="block text-[11px] text-slate-400 mt-0.5">
                      {formatDate(cons.created_at || cons.date)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default DoctorDashboard
