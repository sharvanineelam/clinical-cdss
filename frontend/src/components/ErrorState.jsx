import React from 'react'
import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi'

export const ErrorState = ({
  title = 'Failed to load data',
  message = 'An error occurred while fetching clinical data. Please try again.',
  onRetry,
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center p-8 sm:p-10 text-center bg-rose-50/50 border border-rose-200 rounded-xl my-4 ${className}`}>
      <div className="w-12 h-12 mb-3 rounded-full bg-rose-100 flex items-center justify-center text-rose-600">
        <FiAlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-rose-900 mb-1">{title}</h3>
      <p className="text-sm text-rose-700 max-w-md mb-5">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg text-rose-700 bg-white border border-rose-300 hover:bg-rose-50 shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-rose-500 transition-colors"
        >
          <FiRefreshCw className="w-4 h-4" />
          Retry Request
        </button>
      )}
    </div>
  )
}

export default ErrorState
