import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FiAlertCircle, FiArrowLeft, FiHome } from 'react-icons/fi'

export const NotFoundPage = () => {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600 mb-6 shadow-sm">
          <FiAlertCircle className="w-10 h-10" />
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">404</h1>
        <h2 className="mt-2 text-xl font-bold text-slate-800">Clinical Page Not Found</h2>
        <p className="mt-3 text-sm text-slate-500 leading-relaxed">
          The medical resource, patient record, or page you requested could not be located in the CDSS repository.
        </p>

        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-sm transition-colors"
          >
            <FiArrowLeft className="w-4 h-4" />
            Go Back
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors"
          >
            <FiHome className="w-4 h-4" />
            Return Home
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFoundPage
