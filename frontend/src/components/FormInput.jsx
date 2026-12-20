import React, { forwardRef } from 'react'

export const FormInput = forwardRef(({
  label,
  name,
  type = 'text',
  placeholder = '',
  value,
  onChange,
  error,
  helperText,
  required = false,
  disabled = false,
  options = [], // For select type: [{ value, label }]
  rows = 3, // For textarea type
  className = '',
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  onRightIconClick,
  ...rest
}, ref) => {
  const isSelect = type === 'select'
  const isTextarea = type === 'textarea'

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label htmlFor={name} className="block text-sm font-medium text-slate-700 mb-1.5">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative rounded-lg shadow-sm">
        {LeftIcon && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <LeftIcon className="w-5 h-5" />
          </div>
        )}

        {isSelect ? (
          <select
            ref={ref}
            id={name}
            name={name}
            value={value}
            onChange={onChange}
            disabled={disabled}
            required={required}
            className={`block w-full rounded-lg border text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 ${
              LeftIcon ? 'pl-10' : 'pl-3.5'
            } pr-10 py-2.5 ${
              error ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500' : 'border-slate-300'
            } ${disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
            {...rest}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : isTextarea ? (
          <textarea
            ref={ref}
            id={name}
            name={name}
            rows={rows}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            disabled={disabled}
            required={required}
            className={`block w-full rounded-lg border text-sm text-slate-900 placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 px-3.5 py-2.5 ${
              error ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500' : 'border-slate-300'
            } ${disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
            {...rest}
          />
        ) : (
          <input
            ref={ref}
            id={name}
            name={name}
            type={type}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            disabled={disabled}
            required={required}
            className={`block w-full rounded-lg border text-sm text-slate-900 placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 ${
              LeftIcon ? 'pl-10' : 'pl-3.5'
            } ${RightIcon ? 'pr-10' : 'pr-3.5'} py-2.5 ${
              error ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500' : 'border-slate-300'
            } ${disabled ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
            {...rest}
          />
        )}

        {RightIcon && (
          <div
            className={`absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 ${
              onRightIconClick ? 'cursor-pointer hover:text-slate-600' : 'pointer-events-none'
            }`}
            onClick={onRightIconClick}
          >
            <RightIcon className="w-5 h-5" />
          </div>
        )}
      </div>

      {error ? (
        <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-slate-500">{helperText}</p>
      ) : null}
    </div>
  )
})

FormInput.displayName = 'FormInput'

export default FormInput
