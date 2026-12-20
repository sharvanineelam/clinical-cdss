import React from 'react'
import { FiLoader } from 'react-icons/fi'

export const LoadingSpinner = ({ text = 'Loading clinical data...', size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4 text-xs',
    md: 'w-7 h-7 text-sm',
    lg: 'w-10 h-10 text-base',
    xl: 'w-14 h-14 text-lg',
  }

  const spinnerSize = {
    sm: 'w-4 h-4',
    md: 'w-7 h-7',
    lg: 'w-10 h-10',
    xl: 'w-14 h-14',
  }

  return (
    <div className={`flex flex-col items-center justify-center p-8 text-slate-500 ${className}`}>
      <div className="relative flex items-center justify-center">
        <FiLoader className={`${spinnerSize[size] || spinnerSize.md} text-teal-600 animate-spin`} />
      </div>
      {text && (
        <p className={`mt-3 font-medium text-slate-600 animate-pulse text-center ${sizeClasses[size]?.split(' ')[2] || 'text-sm'}`}>
          {text}
        </p>
      )}
    </div>
  )
}

export default LoadingSpinner
