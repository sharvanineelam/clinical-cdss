import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

// Public Pages
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import NotFoundPage from './pages/NotFoundPage'

// Doctor Layout & Pages
import DoctorLayout from './components/DoctorLayout'
import DoctorDashboard from './pages/doctor/DoctorDashboard'
import MyPatients from './pages/doctor/MyPatients'
import PatientDetail from './pages/doctor/PatientDetail'
import Appointments from './pages/doctor/Appointments'
import Consultations from './pages/doctor/Consultations'
import ConsultationDetail from './pages/doctor/ConsultationDetail'
import Prescriptions from './pages/doctor/Prescriptions'
import ClinicalDecisionSupport from './pages/doctor/ClinicalDecisionSupport'
import KnowledgeBase from './pages/doctor/KnowledgeBase'
import DoctorProfile from './pages/doctor/DoctorProfile'

// Patient Layout & Pages
import PatientLayout from './components/PatientLayout'
import PatientDashboard from './pages/patient/PatientDashboard'
import MyAppointments from './pages/patient/MyAppointments'
import MedicalHistory from './pages/patient/MedicalHistory'
import MyReports from './pages/patient/MyReports'
import MyPrescriptions from './pages/patient/MyPrescriptions'
import SymptomChecker from './pages/patient/SymptomChecker'
import ConsultationHistory from './pages/patient/ConsultationHistory'
import PatientProfile from './pages/patient/PatientProfile'

// Admin Layout & Pages
import AdminLayout from './components/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminUsers from './pages/admin/AdminUsers'
import AdminKnowledge from './pages/admin/AdminKnowledge'
import AdminAuditLogs from './pages/admin/AdminAuditLogs'
import AdminSystemStatus from './pages/admin/AdminSystemStatus'
import AdminAIServices from './pages/admin/AdminAIServices'

export const App = () => {
  return (
    <AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1e293b',
            color: '#f8fafc',
            fontSize: '13px',
            borderRadius: '12px',
          },
        }}
      />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Doctor Routes */}
        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRoles={['doctor', 'admin']}>
              <DoctorLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DoctorDashboard />} />
          <Route path="patients" element={<MyPatients />} />
          <Route path="patients/:id" element={<PatientDetail />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="consultations" element={<Consultations />} />
          <Route path="consultations/:id" element={<ConsultationDetail />} />
          <Route path="prescriptions" element={<Prescriptions />} />
          <Route path="cdss" element={<ClinicalDecisionSupport />} />
          <Route path="knowledge" element={<KnowledgeBase />} />
          <Route path="profile" element={<DoctorProfile />} />
        </Route>

        {/* Patient Routes */}
        <Route
          path="/patient"
          element={
            <ProtectedRoute allowedRoles={['patient', 'admin']}>
              <PatientLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<PatientDashboard />} />
          <Route path="appointments" element={<MyAppointments />} />
          <Route path="medical-history" element={<MedicalHistory />} />
          <Route path="reports" element={<MyReports />} />
          <Route path="prescriptions" element={<MyPrescriptions />} />
          <Route path="symptoms" element={<SymptomChecker />} />
          <Route path="consultations" element={<ConsultationHistory />} />
          <Route path="profile" element={<PatientProfile />} />
        </Route>

        {/* Admin Routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="knowledge" element={<AdminKnowledge />} />
          <Route path="audit-logs" element={<AdminAuditLogs />} />
          <Route path="system-status" element={<AdminSystemStatus />} />
          <Route path="ai-services" element={<AdminAIServices />} />
        </Route>

        {/* Fallback 404 Route */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
