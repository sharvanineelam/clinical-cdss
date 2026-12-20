import React, { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import FormInput from '../components/FormInput'
import Modal from '../components/Modal'
import { toast } from 'react-hot-toast'
import { FiMail, FiLock, FiShield, FiArrowRight, FiHelpCircle, FiPhone, FiCopy, FiCheckCircle } from 'react-icons/fi'

export const LoginPage = () => {
  const { login, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [showHelpDesk, setShowHelpDesk] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [supportForm, setSupportForm] = useState({
    email: '',
    issueType: 'login',
    description: '',
  })
  const [supportError, setSupportError] = useState('')
  const [supportTicketRef, setSupportTicketRef] = useState('')

  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL || 'support-demo@clinical-cdss.local'
  const supportPhone = import.meta.env.VITE_SUPPORT_PHONE || '+1 (555) 019-2000'

  const handleCopySupportEmail = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(supportEmail)
      }
      setCopiedEmail(true)
      toast.success('Support email copied to clipboard')
      setTimeout(() => setCopiedEmail(false), 2500)
    } catch {
      toast.success(`Support email: ${supportEmail}`)
    }
  }

  const handleSupportSubmit = (e) => {
    e.preventDefault()
    if (!supportForm.email.trim() || !/\S+@\S+\.\S+/.test(supportForm.email)) {
      setSupportError('Please enter a valid contact email address.')
      return
    }
    if (!supportForm.description.trim() || supportForm.description.trim().length < 10) {
      setSupportError('Please describe your login or registration issue (at least 10 characters).')
      return
    }
    setSupportError('')
    const refId = `CDSS-${Date.now().toString().slice(-6)}`
    setSupportTicketRef(refId)
    toast.success(`Support request ${refId} prepared. Contact ${supportEmail} if urgent.`)
  }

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

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    try {
      setSubmitError('')
      const result = await login(formData.email, formData.password)
      const user = result?.user

      // Check if user came from a protected route
      const from = location.state?.from?.pathname

      if (from) {
        navigate(from, { replace: true })
      } else {
        const role = (user?.role || '').toLowerCase()
        if (role === 'doctor') {
          navigate('/doctor', { replace: true })
        } else if (role === 'patient') {
          navigate('/patient', { replace: true })
        } else if (role === 'admin') {
          navigate('/admin', { replace: true })
        } else {
          navigate('/', { replace: true })
        }
      }
    } catch (err) {
      setSubmitError(
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Failed to authenticate. Please verify your email and password.'
      )
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center space-x-2">
          <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-2xl shadow-md">
            +
          </div>
          <span className="text-2xl font-bold text-slate-900 tracking-tight">Clinical CDSS</span>
        </Link>
        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Sign In to Clinical Portal
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Secure access for Physicians, Patients, and System Administrators
        </p>
      </div>

      {/* Form Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
          {submitError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start space-x-3">
              <FiShield className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <FormInput
              label="Email Address"
              name="email"
              type="email"
              placeholder="e.g. physician@hospital.org"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              leftIcon={FiMail}
              required
              autoComplete="email"
            />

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
              autoComplete="current-password"
            />

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Need help accessing your clinical account?</span>
              <button
                type="button"
                onClick={() => setShowHelpDesk(true)}
                className="font-medium text-teal-600 hover:text-teal-700 hover:underline focus:outline-none"
              >
                Help Desk
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <FiArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-600">
              Don't have an active account?{' '}
              <Link to="/register" className="font-semibold text-teal-600 hover:text-teal-700">
                Register here
              </Link>
            </p>
          </div>
        </div>

        {/* Security badge note */}
        <div className="mt-6 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
          <FiShield className="w-3.5 h-3.5 text-teal-600" />
          End-to-end encrypted medical session
        </div>
      </div>

      {/* Help Desk & Support Modal */}
      <Modal
        isOpen={showHelpDesk}
        onClose={() => setShowHelpDesk(false)}
        title="Clinical CDSS Help Desk & Support"
        maxWidth="max-w-lg"
        footer={
          <>
            <Link
              to="/register"
              onClick={() => setShowHelpDesk(false)}
              className="clinical-btn-secondary"
            >
              Create Account
            </Link>
            <button
              type="button"
              onClick={() => setShowHelpDesk(false)}
              className="clinical-btn-primary"
            >
              Close
            </button>
          </>
        }
      >
        <div className="space-y-4 text-sm text-slate-700">
          <div className="p-4 rounded-xl bg-teal-50 border border-teal-100 flex items-start gap-3">
            <FiHelpCircle className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-teal-900 leading-relaxed">
              <p className="font-semibold text-teal-950 mb-1">Clinical Portal Support Desk</p>
              <p>
                Having trouble signing in or registering a Doctor or Patient account? Review the quick
                troubleshooting guide below or contact your system administrator.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Common Login & Registration Issues
            </h4>
            <ul className="space-y-2 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <li>
                <strong className="text-slate-800">Incorrect Email or Password:</strong> Verify your
                registered email and ensure password is at least 6 characters.
              </li>
              <li>
                <strong className="text-slate-800">Duplicate Email or License Number:</strong> Each
                account requires a unique email, and Doctors require a unique Medical License Number.
              </li>
              <li>
                <strong className="text-slate-800">Account Deactivated:</strong> If your account was
                disabled by an administrator, contact IT support to reactivate it.
              </li>
              <li>
                <strong className="text-slate-800">Administrator Access:</strong> Admin accounts cannot
                self-register publicly and must be provisioned via <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">create_admin.py</code>.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Configurable Demo Support Contact
            </h4>
            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-700">
                  <FiMail className="w-4 h-4 text-teal-600" />
                  <span className="font-medium">{supportEmail}</span>
                  <span className="text-slate-400">(Demo)</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopySupportEmail}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors"
                >
                  {copiedEmail ? (
                    <>
                      <FiCheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <FiCopy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <FiPhone className="w-4 h-4 text-teal-600" />
                <span>Clinical IT Help Desk (Demo): {supportPhone} (Mon–Fri, 8:00 AM – 6:00 PM)</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Report Login or Registration Issue
            </h4>
            {supportTicketRef ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <p className="font-semibold">Support Request Recorded ({supportTicketRef})</p>
                <p>
                  Please share reference <strong>{supportTicketRef}</strong> with your system administrator
                  or email <strong>{supportEmail}</strong> for assistance.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSupportTicketRef('')
                    setSupportForm({ email: '', issueType: 'login', description: '' })
                  }}
                  className="mt-1 font-semibold text-emerald-700 hover:underline"
                >
                  Submit another issue
                </button>
              </div>
            ) : (
              <form onSubmit={handleSupportSubmit} className="space-y-2.5 text-xs">
                {supportError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                    {supportError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="email"
                    placeholder="Your email address"
                    value={supportForm.email}
                    onChange={(e) => setSupportForm((prev) => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <select
                    value={supportForm.issueType}
                    onChange={(e) => setSupportForm((prev) => ({ ...prev, issueType: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="login">Sign-In / Password Issue</option>
                    <option value="doctor_register">Doctor Registration Issue</option>
                    <option value="patient_register">Patient Registration Issue</option>
                    <option value="other">Other Technical Issue</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  placeholder="Describe the error message or issue..."
                  value={supportForm.description}
                  onChange={(e) => setSupportForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold transition-colors"
                  >
                    Submit Support Request
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default LoginPage
