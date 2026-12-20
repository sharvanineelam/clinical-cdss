import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import LoadingSpinner from './LoadingSpinner'

export const ProtectedRoute = ({ children, allowedRoles = [] }) => {
  const { user, isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" text="Authenticating secure clinical session..." />
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  const userRole = (user.role || '').toLowerCase()

  if (allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    // Redirect to the user's appropriate default dashboard
    if (userRole === 'doctor') {
      return <Navigate to="/doctor" replace />
    } else if (userRole === 'patient') {
      return <Navigate to="/patient" replace />
    } else if (userRole === 'admin') {
      return <Navigate to="/admin" replace />
    }
    return <Navigate to="/" replace />
  }

  return children
}

export default ProtectedRoute
