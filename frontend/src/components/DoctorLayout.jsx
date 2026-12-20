import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import {
  FiHome,
  FiUsers,
  FiCalendar,
  FiFileText,
  FiActivity,
  FiBookOpen,
  FiUser,
  FiLogOut,
  FiMenu,
  FiX,
  FiCheckCircle,
  FiShield,
  FiBell,
} from 'react-icons/fi'

export const DoctorLayout = () => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const navItems = [
    { name: 'Dashboard', path: '/doctor', icon: FiHome, end: true },
    { name: 'My Patients', path: '/doctor/patients', icon: FiUsers },
    { name: 'Appointments', path: '/doctor/appointments', icon: FiCalendar },
    { name: 'Consultations', path: '/doctor/consultations', icon: FiFileText },
    { name: 'Prescriptions', path: '/doctor/prescriptions', icon: FiCheckCircle },
    { name: 'Decision Support (CDSS)', path: '/doctor/cdss', icon: FiActivity },
    { name: 'Knowledge Base', path: '/doctor/knowledge', icon: FiBookOpen },
    { name: 'My Profile', path: '/doctor/profile', icon: FiUser },
  ]

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      {/* Mobile Header Bar */}
      <div className="md:hidden bg-slate-900 text-white flex items-center justify-between px-4 py-3 border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center text-white font-bold text-lg shadow-sm">
            +
          </div>
          <div>
            <span className="font-bold text-base tracking-wide text-white">Clinical CDSS</span>
            <span className="block text-[10px] text-teal-400 uppercase font-semibold">Clinician Portal</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus:outline-none"
        >
          {sidebarOpen ? <FiX className="w-6 h-6" /> : <FiMenu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 transform transition-transform duration-300 ease-in-out md:translate-x-0 md:static md:inset-auto flex flex-col border-r border-slate-800/80 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand / Logo */}
        <div className="hidden md:flex items-center space-x-3 px-6 py-5 border-b border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-teal-400 flex items-center justify-center text-white font-bold text-xl shadow-md">
            +
          </div>
          <div>
            <h1 className="font-bold text-lg text-white tracking-tight leading-none">Clinical CDSS</h1>
            <p className="text-[11px] font-semibold text-teal-400 uppercase tracking-wider mt-1">Clinician Portal</p>
          </div>
        </div>

        {/* Doctor Info Card */}
        <div className="px-5 py-4 mx-3 my-3 bg-slate-800/60 rounded-xl border border-slate-700/60 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-teal-600/30 text-teal-400 border border-teal-500/40 flex items-center justify-center font-bold text-sm">
            {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'Dr'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.full_name || 'Dr. Practitioner'}</p>
            <p className="text-xs text-teal-400/90 truncate flex items-center gap-1">
              <FiShield className="w-3 h-3 inline" /> Verified Physician
            </p>
          </div>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
                }`
              }
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        {/* Logout & Footer */}
        <div className="p-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
          >
            <FiLogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header */}
        <header className="hidden md:flex bg-white border-b border-slate-200 px-8 py-3.5 items-center justify-between sticky top-0 z-30 shadow-sm">
          <div className="flex items-center space-x-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-medium text-slate-500">Clinical Decision Engine Online & Ready</span>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right">
              <span className="text-xs font-semibold text-slate-700 block">{user?.email}</span>
              <span className="text-[11px] text-teal-600 font-medium">Doctor Account</span>
            </div>
          </div>
        </header>

        {/* Dynamic Nested Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default DoctorLayout
