import React from 'react'
import LoadingSpinner from './LoadingSpinner'
import EmptyState from './EmptyState'
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi'

export const DataTable = ({
  columns = [],
  data = [],
  keyField = 'id',
  loading = false,
  emptyMessage = 'No records found',
  emptyTitle = 'No Data Available',
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  className = '',
}) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8">
        <LoadingSpinner text="Loading records..." />
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <EmptyState title={emptyTitle} description={emptyMessage} />
      </div>
    )
  }

  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider font-semibold text-slate-500">
            <tr>
              {columns.map((col, index) => (
                <th
                  key={col.key || index}
                  scope="col"
                  className={`px-6 py-3.5 ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, rowIndex) => (
              <tr
                key={row[keyField] ?? rowIndex}
                className="hover:bg-slate-50/70 transition-colors"
              >
                {columns.map((col, colIndex) => (
                  <td
                    key={`${row[keyField] ?? rowIndex}-${col.key || colIndex}`}
                    className={`px-6 py-4 whitespace-nowrap ${col.className || ''}`}
                  >
                    {col.render ? col.render(row, rowIndex) : (row[col.key] ?? '-')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-3">
          <div className="text-xs text-slate-500">
            Page <span className="font-medium text-slate-800">{currentPage}</span> of{' '}
            <span className="font-medium text-slate-800">{totalPages}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => onPageChange && onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="inline-flex items-center px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <FiChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => onPageChange && onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="inline-flex items-center px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next
              <FiChevronRight className="w-4 h-4 ml-1" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default DataTable
