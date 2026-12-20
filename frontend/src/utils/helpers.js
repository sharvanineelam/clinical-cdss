import { format, parseISO, isValid } from 'date-fns'

/**
 * Format a date string or Date object into readable format (e.g., "Oct 19, 2026")
 */
export function formatDate(date) {
  if (!date) return 'N/A'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (!isValid(d)) return String(date)
    return format(d, 'MMM d, yyyy')
  } catch {
    return String(date)
  }
}

/**
 * Format a date string or Date object into date + time (e.g., "Oct 19, 2026 14:30")
 */
export function formatDateTime(date) {
  if (!date) return 'N/A'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    if (!isValid(d)) return String(date)
    return format(d, 'MMM d, yyyy h:mm a')
  } catch {
    return String(date)
  }
}

/**
 * Truncate long text with ellipsis
 */
export function truncateText(text, maxLength = 100) {
  if (!text) return ''
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}

/**
 * Get status color classes (badge / pill styling)
 */
export function getStatusColor(status) {
  const normalized = (status || '').toLowerCase().trim()
  switch (normalized) {
    case 'active':
    case 'completed':
    case 'processed':
    case 'resolved':
    case 'approved':
    case 'verified':
    case 'healthy':
    case 'online':
    case 'normal':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'

    case 'pending':
    case 'scheduled':
    case 'processing':
    case 'in_progress':
    case 'chronic':
    case 'review_needed':
    case 'moderate':
    case 'warning':
      return 'bg-amber-50 text-amber-700 border-amber-200'

    case 'cancelled':
    case 'inactive':
    case 'failed':
    case 'deactivated':
    case 'error':
    case 'critical':
    case 'emergency':
    case 'high':
      return 'bg-rose-50 text-rose-700 border-rose-200'

    case 'draft':
    case 'uploaded':
    case 'info':
    case 'low':
      return 'bg-sky-50 text-sky-700 border-sky-200'

    default:
      return 'bg-slate-100 text-slate-700 border-slate-200'
  }
}

/**
 * Map role identifier to user-friendly label
 */
export function getRoleLabel(role) {
  switch ((role || '').toLowerCase()) {
    case 'doctor':
      return 'Medical Practitioner / Doctor'
    case 'patient':
      return 'Patient'
    case 'admin':
      return 'System Administrator'
    default:
      return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Unknown'
  }
}

/**
 * Helper to conditionally join CSS class names
 */
export function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

/**
 * Format bytes to readable size string
 */
export function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}
