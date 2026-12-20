import React from 'react'
import { FiTrendingUp, FiTrendingDown } from 'react-icons/fi'

export const StatsCard = ({
  title,
  value,
  icon: Icon,
  trend,
  trendType = 'up', // 'up' | 'down' | 'neutral'
  subtitle,
  iconBgColor = 'bg-teal-50 text-teal-600',
  className = '',
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-slate-800 tracking-tight">{value ?? 0}</h3>
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${iconBgColor}`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>

      {(trend || subtitle) && (
        <div className="mt-4 flex items-center text-xs text-slate-500 gap-1.5">
          {trend && (
            <span
              className={`inline-flex items-center font-medium gap-0.5 ${
                trendType === 'up'
                  ? 'text-emerald-600'
                  : trendType === 'down'
                  ? 'text-rose-600'
                  : 'text-slate-600'
              }`}
            >
              {trendType === 'up' && <FiTrendingUp className="w-3.5 h-3.5" />}
              {trendType === 'down' && <FiTrendingDown className="w-3.5 h-3.5" />}
              {trend}
            </span>
          )}
          {subtitle && <span>{subtitle}</span>}
        </div>
      )}
    </div>
  )
}

export default StatsCard
