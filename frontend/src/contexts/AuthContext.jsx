import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI } from '../services/api'
import { toast } from 'react-hot-toast'

const AuthContext = createContext(null)

const extractApiError = (error, fallback = 'Request failed. Please try again.') => {
  if (!error?.response) {
    return 'Cannot connect to the backend server. Please verify the API server is running on port 8000.'
  }
  const detail = error.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : ''
        return field && field !== 'body' ? `${field}: ${item.msg}` : item.msg
      })
      .join('; ')
  }
  if (typeof error.response?.data?.message === 'string' && error.response.data.message.trim()) {
    return error.response.data.message
  }
  return fallback
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState(() => localStorage.getItem('token') || null)
  const [loading, setLoading] = useState(true)

  // Validate token on mount
  useEffect(() => {
    const initializeAuth = async () => {
      const storedToken = localStorage.getItem('token')
      if (storedToken) {
        try {
          const userData = await authAPI.getMe()
          setUser(userData)
          localStorage.setItem('user', JSON.stringify(userData))
          setToken(storedToken)
        } catch (error) {
          console.error('Session validation failed:', error)
          if (error.response && error.response.status === 401) {
            localStorage.removeItem('token')
            localStorage.removeItem('user')
            setUser(null)
            setToken(null)
          }
        }
      } else {
        setUser(null)
        setToken(null)
      }
      setLoading(false)
    }

    initializeAuth()
  }, [])

  const login = async (email, password) => {
    setLoading(true)
    try {
      const response = await authAPI.login(email, password)
      // Expect token or access_token and user object
      const accessToken = response.access_token || response.token
      const userData = response.user || (await authAPI.getMe().catch(() => null))

      if (accessToken) {
        localStorage.setItem('token', accessToken)
        setToken(accessToken)
      }

      if (userData) {
        localStorage.setItem('user', JSON.stringify(userData))
        setUser(userData)
      }

      toast.success(`Welcome back, ${userData?.full_name || 'User'}!`)
      return { success: true, user: userData }
    } catch (error) {
      const message = extractApiError(error, 'Login failed. Please check your credentials.')
      toast.error(message)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const register = async (formData) => {
    setLoading(true)
    try {
      const response = await authAPI.register(formData)
      toast.success('Registration successful! Please sign in.')
      return { success: true, data: response }
    } catch (error) {
      const message = extractApiError(error, 'Registration failed. Please verify your details and try again.')
      toast.error(message)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const logout = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setToken(null)
    setUser(null)
    toast.success('Signed out successfully.')
  }, [])

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!token && !!user,
    login,
    register,
    logout,
    setUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
