import axios from 'axios'

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? '/api' : 'https://clinical-cdss-hjk1.onrender.com/api')

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach JWT bearer token if available
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Do not trigger session expiry redirect on login attempt failure
      const reqUrl = error.config?.url || ''
      if (reqUrl.includes('/auth/login')) {
        return Promise.reject(error)
      }

      const storedToken = localStorage.getItem('token')
      if (storedToken) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        const currentPath = window.location.pathname
        if (
          currentPath !== '/login' && 
          currentPath !== '/register' && 
          currentPath !== '/'
        ) {
          window.location.href = '/login?expired=true'
        }
      }
    }
    return Promise.reject(error)
  }
)

export const authAPI = {
  login: async (email, password) => {
    // Some backends accept form urlencoded, some JSON. Let's support both or JSON.
    const res = await api.post('/auth/login', { email, password })
    return res.data
  },
  register: async (userData) => {
    const res = await api.post('/auth/register', userData)
    return res.data
  },
  getMe: async () => {
    const res = await api.get('/auth/me')
    return res.data
  },
}

export const patientsAPI = {
  getPatients: async (params = {}) => {
    const res = await api.get('/patients', { params })
    return res.data
  },
  getPatient: async (id) => {
    const res = await api.get(`/patients/${id}`)
    return res.data
  },
  getProfile: async () => {
    const res = await api.get('/patients/profile')
    return res.data
  },
  updateProfile: async (data) => {
    const res = await api.put('/patients/profile', data)
    return res.data
  },
  submitSymptoms: async (data) => {
    const res = await api.post('/patients/symptoms', data)
    return res.data
  },
  getDashboard: async () => {
    const res = await api.get('/patients/dashboard')
    return res.data
  },
}

export const doctorsAPI = {
  getDoctors: async (params = {}) => {
    const res = await api.get('/doctors', { params })
    return res.data
  },
  getDoctor: async (id) => {
    const res = await api.get(`/doctors/${id}`)
    return res.data
  },
  getProfile: async () => {
    const res = await api.get('/doctors/profile')
    return res.data
  },
  updateProfile: async (data) => {
    const res = await api.put('/doctors/profile', data)
    return res.data
  },
  getAssignedPatients: async (params = {}) => {
    const res = await api.get('/doctors/patients', { params })
    return res.data
  },
  getDashboard: async () => {
    const res = await api.get('/doctors/dashboard')
    return res.data
  },
}

export const appointmentsAPI = {
  create: async (data) => {
    const res = await api.post('/appointments', data)
    return res.data
  },
  list: async (params = {}) => {
    const res = await api.get('/appointments', { params })
    return res.data
  },
  get: async (id) => {
    const res = await api.get(`/appointments/${id}`)
    return res.data
  },
  update: async (id, data) => {
    const res = await api.put(`/appointments/${id}`, data)
    return res.data
  },
  cancel: async (id) => {
    const res = await api.post(`/appointments/${id}/cancel`)
    return res.data
  },
}

export const medicalHistoryAPI = {
  create: async (data) => {
    const res = await api.post('/medical-history', data)
    return res.data
  },
  getForPatient: async (patientId) => {
    const res = await api.get(`/medical-history/patient/${patientId}`)
    return res.data
  },
  update: async (id, data) => {
    const res = await api.put(`/medical-history/${id}`, data)
    return res.data
  },
}

export const prescriptionsAPI = {
  create: async (data) => {
    const res = await api.post('/prescriptions', data)
    return res.data
  },
  list: async (params = {}) => {
    const res = await api.get('/prescriptions', { params })
    return res.data
  },
  get: async (id) => {
    const res = await api.get(`/prescriptions/${id}`)
    return res.data
  },
  getForPatient: async (patientId) => {
    const res = await api.get(`/prescriptions/patient/${patientId}`)
    return res.data
  },
}

export const consultationsAPI = {
  create: async (data) => {
    const res = await api.post('/consultations', data)
    return res.data
  },
  list: async (params = {}) => {
    const res = await api.get('/consultations', { params })
    return res.data
  },
  get: async (id) => {
    const res = await api.get(`/consultations/${id}`)
    return res.data
  },
  update: async (id, data) => {
    const res = await api.put(`/consultations/${id}`, data)
    return res.data
  },
  getSummary: async (id) => {
    const res = await api.get(`/consultations/${id}/summary`)
    return res.data
  },
}

export const reportsAPI = {
  upload: async (formData) => {
    const res = await api.post('/reports/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  },
  list: async (params = {}) => {
    const res = await api.get('/reports', { params })
    return res.data
  },
  get: async (id) => {
    const res = await api.get(`/reports/${id}`)
    return res.data
  },
  download: async (id) => {
    const res = await api.get(`/reports/${id}/download`, {
      responseType: 'blob',
    })
    return res.data
  },
  delete: async (id) => {
    const res = await api.delete(`/reports/${id}`)
    return res.data
  },
}

export const knowledgeAPI = {
  upload: async (formData) => {
    const res = await api.post('/knowledge/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data
  },
  list: async (params = {}) => {
    const res = await api.get('/knowledge', { params })
    return res.data
  },
  delete: async (id) => {
    const res = await api.delete(`/knowledge/${id}`)
    return res.data
  },
  process: async (id) => {
    const res = await api.post(`/knowledge/${id}/process`)
    return res.data
  },
  search: async (q, nResults = 5) => {
    const res = await api.get('/knowledge/search', { params: { q, n_results: nResults } })
    return res.data
  },
  stats: async () => {
    const res = await api.get('/knowledge/stats')
    return res.data
  },
}

export const cdssAPI = {
  analyze: async (payload) => {
    const res = await api.post('/cdss/analyze', payload)
    return res.data
  },
  getStatus: async (id) => {
    const res = await api.get(`/cdss/status/${id}`)
    return res.data
  },
  getResults: async (id) => {
    const res = await api.get(`/cdss/results/${id}`)
    return res.data
  },
}

export const adminAPI = {
  getStats: async () => {
    const res = await api.get('/admin/stats')
    return res.data
  },
  getUsers: async (params = {}) => {
    const res = await api.get('/admin/users', { params })
    return res.data
  },
  activateUser: async (id) => {
    const res = await api.put(`/admin/users/${id}/activate`)
    return res.data
  },
  deactivateUser: async (id) => {
    const res = await api.put(`/admin/users/${id}/deactivate`)
    return res.data
  },
  changeRole: async (id, role) => {
    const res = await api.put(`/admin/users/${id}/role`, { role })
    return res.data
  },
  getAuditLogs: async (params = {}) => {
    const res = await api.get('/admin/audit-logs', { params })
    return res.data
  },
  getAIStatus: async () => {
    const res = await api.get('/admin/ai-status')
    return res.data
  },
}

export const healthAPI = {
  check: async () => {
    const res = await api.get('/health')
    return res.data
  },
}

export default api
