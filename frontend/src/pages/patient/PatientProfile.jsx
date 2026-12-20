import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { patientsAPI, authAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import FormInput from '../../components/FormInput'
import { toast } from 'react-hot-toast'
import {
  FiUser,
  FiMail,
  FiPhone,
  FiSave,
  FiMapPin,
  FiAlertCircle,
  FiShield,
} from 'react-icons/fi'

export const PatientProfile = () => {
  const { user, setUser } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    gender: '',
    blood_group: '',
    address: '',
    emergency_contact: '',
    allergies: '',
  })

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true)
      try {
        const profile = await patientsAPI.getProfile()
        setFormData({
          full_name: profile.user?.full_name || user?.full_name || '',
          email: profile.user?.email || user?.email || '',
          phone: profile.phone || '',
          date_of_birth: profile.date_of_birth || '',
          gender: profile.gender || '',
          blood_group: profile.blood_group || '',
          address: profile.address || '',
          emergency_contact: profile.emergency_contact || '',
          allergies: profile.allergies || '',
        })
      } catch (err) {
        console.error('Failed to load patient profile, falling back to auth:', err)
        try {
          const current = await authAPI.getMe()
          setFormData((prev) => ({
            ...prev,
            full_name: current.full_name || '',
            email: current.email || '',
          }))
        } catch {}
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        full_name: formData.full_name,
        phone: formData.phone,
        date_of_birth: formData.date_of_birth || null,
        gender: formData.gender || null,
        blood_group: formData.blood_group || null,
        address: formData.address || null,
        emergency_contact: formData.emergency_contact || null,
        allergies: formData.allergies || null,
      }
      const updated = await patientsAPI.updateProfile(payload)
      setFormData({
        full_name: updated.user?.full_name || formData.full_name,
        email: updated.user?.email || formData.email,
        phone: updated.phone || '',
        date_of_birth: updated.date_of_birth || '',
        gender: updated.gender || '',
        blood_group: updated.blood_group || '',
        address: updated.address || '',
        emergency_contact: updated.emergency_contact || '',
        allergies: updated.allergies || '',
      })
      if (setUser) {
        setUser((prev) => ({
          ...prev,
          full_name: updated.user?.full_name || formData.full_name,
        }))
        const storedUser = localStorage.getItem('user')
        if (storedUser) {
          try {
            const parsed = JSON.parse(storedUser)
            parsed.full_name = updated.user?.full_name || formData.full_name
            localStorage.setItem('user', JSON.stringify(parsed))
          } catch {}
        }
      }
      toast.success('Patient profile updated successfully!')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <LoadingSpinner text="Loading patient profile..." size="lg" />
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Patient Profile & Settings</h1>
        <p className="text-sm text-slate-500">
          Manage your personal details, emergency contacts, and vital medical tags
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        {/* Profile Card Summary */}
        <div className="flex items-center space-x-4 pb-6 border-b border-slate-200">
          <div className="w-16 h-16 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-bold text-2xl shadow-sm">
            {(formData.full_name || 'P').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{formData.full_name || 'Patient'}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Blood Group: <span className="font-semibold text-teal-700">{formData.blood_group || 'Not recorded'}</span> • Gender: {formData.gender || 'N/A'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormInput
              label="Full Legal Name"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              leftIcon={FiUser}
              required
            />

            <FormInput
              label="Email Address"
              name="email"
              type="email"
              value={formData.email}
              disabled
              leftIcon={FiMail}
              helperText="Verified identity email"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <FormInput
              label="Phone Number"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              leftIcon={FiPhone}
              placeholder="+1 (555) 000-0000"
            />

            <FormInput
              label="Date of Birth"
              name="date_of_birth"
              type="date"
              value={formData.date_of_birth}
              onChange={handleChange}
            />

            <FormInput
              label="Blood Group"
              name="blood_group"
              type="select"
              value={formData.blood_group}
              onChange={handleChange}
              options={[
                { value: 'A+', label: 'A+' },
                { value: 'A-', label: 'A-' },
                { value: 'B+', label: 'B+' },
                { value: 'B-', label: 'B-' },
                { value: 'AB+', label: 'AB+' },
                { value: 'AB-', label: 'AB-' },
                { value: 'O+', label: 'O+' },
                { value: 'O-', label: 'O-' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormInput
              label="Residential Address"
              name="address"
              value={formData.address}
              onChange={handleChange}
              leftIcon={FiMapPin}
              placeholder="123 Main St, City, State"
            />

            <FormInput
              label="Emergency Contact (Name & Phone)"
              name="emergency_contact"
              value={formData.emergency_contact}
              onChange={handleChange}
              leftIcon={FiAlertCircle}
              placeholder="e.g. John Doe (+1 555-123-4567)"
            />
          </div>

          <FormInput
            label="Known Drug Allergies & Medical Warnings"
            name="allergies"
            type="textarea"
            rows={3}
            value={formData.allergies}
            onChange={handleChange}
            placeholder="e.g. Severe allergy to Penicillin, Sulfa drugs, Latex..."
          />

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all disabled:opacity-50"
            >
              <FiSave className="w-4 h-4" />
              {saving ? 'Updating...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default PatientProfile
