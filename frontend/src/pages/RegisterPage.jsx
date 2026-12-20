import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import FormInput from '../components/FormInput'
import { FiUser, FiMail, FiLock, FiPhone, FiAward, FiCheck, FiArrowRight } from 'react-icons/fi'

export const RegisterPage = () => {
  const { register, loading } = useAuth()
  const navigate = useNavigate()

  const [role, setRole] = useState('doctor')
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
    phone: '',
    // Doctor specific
    specialization: '',
    license_number: '',
    // Patient specific
    date_of_birth: '',
    gender: 'other',
    blood_group: 'O+',
  })

  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
    setSubmitError('')
  }

  const validate = () => {
    const errs = {}
    if (!formData.full_name.trim()) {
      errs.full_name = 'Full name is required'
    }

    if (!formData.email) {
      errs.email = 'Email address is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      errs.email = 'Please provide a valid email address'
    }

    if (!formData.password) {
      errs.password = 'Password is required'
    } else if (formData.password.length < 6) {
      errs.password = 'Password must be at least 6 characters'
    }

    if (formData.password !== formData.confirm_password) {
      errs.confirm_password = 'Passwords do not match'
    }

    if (role === 'doctor') {
      if (!formData.specialization.trim()) {
        errs.specialization = 'Medical specialization is required'
      }
      if (!formData.license_number.trim()) {
        errs.license_number = 'Medical license number is required'
      }
    }

    if (role === 'patient') {
      if (!formData.date_of_birth) {
        errs.date_of_birth = 'Date of birth is required'
      }
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    try {
      setSubmitError('')
      const payload = {
        full_name: formData.full_name,
        email: formData.email,
        password: formData.password,
        role: role,
        phone: formData.phone || undefined,
      }

      if (role === 'doctor') {
        payload.specialization = formData.specialization
        payload.license_number = formData.license_number
      } else if (role === 'patient') {
        payload.date_of_birth = formData.date_of_birth
        payload.gender = formData.gender
        payload.blood_group = formData.blood_group
      }

      await register(payload)
      navigate('/login')
    } catch (err) {
      if (!err?.response) {
        setSubmitError(
          'Cannot connect to the backend server. Please ensure the FastAPI backend is running on port 8000.'
        )
      } else {
        const detail = err.response?.data?.detail
        if (typeof detail === 'string' && detail.trim()) {
          setSubmitError(detail)
        } else if (Array.isArray(detail) && detail.length > 0) {
          setSubmitError(
            detail
              .map((item) => {
                const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : ''
                return field && field !== 'body' ? `${field}: ${item.msg}` : item.msg
              })
              .join('; ')
          )
        } else {
          setSubmitError(
            err.response?.data?.message ||
            'Registration failed due to a server error. Please check your details and try again.'
          )
        }
      }
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-xl text-center">
        <Link to="/" className="inline-flex items-center space-x-2">
          <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-2xl shadow-md">
            +
          </div>
          <span className="text-2xl font-bold text-slate-900 tracking-tight">Clinical CDSS</span>
        </Link>
        <h2 className="mt-3 text-2xl font-bold text-slate-900">
          Create Your Clinical Account
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose your role to get access to custom decision intelligence tools
        </p>
      </div>

      {/* Role Selection Tabs */}
      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-200/70 rounded-xl mb-3">
          <button
            type="button"
            onClick={() => setRole('doctor')}
            className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-all ${
              role === 'doctor'
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Doctor / Clinician
          </button>
          <button
            type="button"
            onClick={() => setRole('patient')}
            className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-all ${
              role === 'patient'
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Patient
          </button>
        </div>

        <div className="mb-6 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center justify-between">
          <span>Need Administrator access?</span>
          <span className="font-medium text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
            Provisioned via CLI: <code className="text-teal-900 font-mono">create_admin.py</code>
          </span>
        </div>

        {/* Card */}
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
          {submitError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {submitError}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput
                label="Full Name"
                name="full_name"
                placeholder={role === 'doctor' ? 'Dr. Jane Smith' : 'Jane Smith'}
                value={formData.full_name}
                onChange={handleChange}
                error={errors.full_name}
                leftIcon={FiUser}
                required
              />

              <FormInput
                label="Email Address"
                name="email"
                type="email"
                placeholder="name@organization.com"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
                leftIcon={FiMail}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormInput
                label="Password"
                name="password"
                type="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                leftIcon={FiLock}
                required
              />

              <FormInput
                label="Confirm Password"
                name="confirm_password"
                type="password"
                placeholder="••••••••"
                value={formData.confirm_password}
                onChange={handleChange}
                error={errors.confirm_password}
                leftIcon={FiLock}
                required
              />
            </div>

            <FormInput
              label="Contact Phone"
              name="phone"
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={formData.phone}
              onChange={handleChange}
              leftIcon={FiPhone}
            />

            {/* Doctor specific fields */}
            {role === 'doctor' && (
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput
                  label="Medical Specialization"
                  name="specialization"
                  placeholder="e.g. Cardiology, Internal Medicine"
                  value={formData.specialization}
                  onChange={handleChange}
                  error={errors.specialization}
                  leftIcon={FiAward}
                  required
                />

                <FormInput
                  label="Medical License Number"
                  name="license_number"
                  placeholder="e.g. MD-882319"
                  value={formData.license_number}
                  onChange={handleChange}
                  error={errors.license_number}
                  required
                />
              </div>
            )}

            {/* Patient specific fields */}
            {role === 'patient' && (
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormInput
                  label="Date of Birth"
                  name="date_of_birth"
                  type="date"
                  value={formData.date_of_birth}
                  onChange={handleChange}
                  error={errors.date_of_birth}
                  required
                />

                <FormInput
                  label="Gender"
                  name="gender"
                  type="select"
                  value={formData.gender}
                  onChange={handleChange}
                  options={[
                    { value: 'male', label: 'Male' },
                    { value: 'female', label: 'Female' },
                    { value: 'other', label: 'Other / Prefer not to say' },
                  ]}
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
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 shadow-sm transition-all disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Complete Registration</span>
                    <FiArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-600">
              Already registered?{' '}
              <Link to="/login" className="font-semibold text-teal-600 hover:text-teal-700">
                Sign in here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default RegisterPage
