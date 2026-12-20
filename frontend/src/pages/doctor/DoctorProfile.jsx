import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { doctorsAPI, authAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import FormInput from '../../components/FormInput'
import { toast } from 'react-hot-toast'
import {
  FiUser,
  FiMail,
  FiPhone,
  FiAward,
  FiSave,
  FiShield,
  FiBriefcase,
} from 'react-icons/fi'

export const DoctorProfile = () => {
  const { user, setUser } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    specialization: '',
    license_number: '',
    experience_years: '',
    bio: '',
  })

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true)
      try {
        const profile = await doctorsAPI.getProfile()
        setFormData({
          full_name: profile.user?.full_name || user?.full_name || '',
          email: profile.user?.email || user?.email || '',
          phone: profile.phone || '',
          specialization: profile.specialization || '',
          license_number: profile.license_number || '',
          experience_years: profile.years_of_experience ?? profile.experience_years ?? '',
          bio: profile.bio || '',
        })
      } catch (err) {
        console.error('Failed to fetch doctor profile, falling back to auth:', err)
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
        specialization: formData.specialization,
        license_number: formData.license_number,
        years_of_experience: formData.experience_years ? parseInt(formData.experience_years, 10) : 0,
        experience_years: formData.experience_years ? parseInt(formData.experience_years, 10) : 0,
        bio: formData.bio,
      }
      const updated = await doctorsAPI.updateProfile(payload)
      setFormData({
        full_name: updated.user?.full_name || formData.full_name,
        email: updated.user?.email || formData.email,
        phone: updated.phone || '',
        specialization: updated.specialization || '',
        license_number: updated.license_number || '',
        experience_years: updated.years_of_experience ?? updated.experience_years ?? '',
        bio: updated.bio || '',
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
      toast.success('Doctor profile updated successfully!')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <LoadingSpinner text="Loading physician profile..." size="lg" />
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Physician Profile</h1>
        <p className="text-sm text-slate-500">
          Manage clinical credentials, specialization, and practice contact information
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        {/* Profile Card Summary */}
        <div className="flex items-center space-x-4 pb-6 border-b border-slate-200">
          <div className="w-16 h-16 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-bold text-2xl shadow-sm">
            {(formData.full_name || 'Dr').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{formData.full_name || 'Doctor'}</h2>
            <p className="text-xs text-teal-700 font-semibold flex items-center gap-1.5 mt-0.5">
              <FiShield className="w-3.5 h-3.5" />
              Verified Medical Clinician • License: {formData.license_number || 'N/A'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormInput
              label="Full Practitioner Name"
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
              helperText="Contact system admin to change authenticated email"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormInput
              label="Specialization"
              name="specialization"
              placeholder="e.g. Cardiology, Internal Medicine"
              value={formData.specialization}
              onChange={handleChange}
              leftIcon={FiAward}
              required
            />

            <FormInput
              label="Medical License Number"
              name="license_number"
              value={formData.license_number}
              onChange={handleChange}
              placeholder="e.g. MD-789012"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormInput
              label="Phone Contact"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              leftIcon={FiPhone}
              placeholder="+1 (555) 000-0000"
            />

            <FormInput
              label="Years of Clinical Experience"
              name="experience_years"
              type="number"
              value={formData.experience_years}
              onChange={handleChange}
              leftIcon={FiBriefcase}
              placeholder="e.g. 12"
            />
          </div>

          <FormInput
            label="Professional Bio & Clinical Focus"
            name="bio"
            type="textarea"
            rows={4}
            value={formData.bio}
            onChange={handleChange}
            placeholder="Describe clinical experience, hospital affiliations, research interests..."
          />

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all disabled:opacity-50"
            >
              <FiSave className="w-4 h-4" />
              {saving ? 'Updating Profile...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default DoctorProfile
