import React, { useState, useEffect } from 'react'
import { reportsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Modal from '../../components/Modal'
import { formatDate, formatDateTime, formatFileSize } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiFileText,
  FiUploadCloud,
  FiDownload,
  FiTrash2,
  FiEye,
  FiCheckCircle,
  FiAlertCircle,
} from 'react-icons/fi'

export const MyReports = () => {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Upload modal & states
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [reportTitle, setReportTitle] = useState('')
  const [uploading, setUploading] = useState(false)
  const [isDragOver, setIsDragOver] = useState(false)

  // View Modal
  const [viewingReport, setViewingReport] = useState(null)

  const fetchReports = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await reportsAPI.list()
      const list = Array.isArray(data) ? data : data.reports || data.items || []
      setReports(list)
    } catch (err) {
      console.error('Failed to load patient reports:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve your uploaded reports.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReports()
  }, [])

  const handleFileSelect = (file) => {
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Only PDF documents are accepted for diagnostic reports')
      return
    }
    setSelectedFile(file)
    if (!reportTitle) {
      setReportTitle(file.name.replace(/\.[^/.]+$/, ''))
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!selectedFile) {
      toast.error('Please select a PDF report to upload')
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      if (reportTitle) {
        formData.append('title', reportTitle)
      }

      await reportsAPI.upload(formData)
      toast.success('Medical report uploaded successfully!')
      setShowUploadModal(false)
      setSelectedFile(null)
      setReportTitle('')
      fetchReports()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to upload diagnostic report.')
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (report) => {
    try {
      const blob = await reportsAPI.download(report.id)
      const url = window.URL.createObjectURL(new Blob([blob]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', report.filename || `report-${report.id}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      toast.success('Download started')
    } catch (err) {
      toast.error('Could not download report file.')
    }
  }

  const handleDelete = async (reportId) => {
    if (!window.confirm('Are you sure you want to delete this medical report?')) return
    try {
      await reportsAPI.delete(reportId)
      toast.success('Report deleted successfully')
      fetchReports()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to delete report.')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Diagnostic & Lab Reports</h1>
          <p className="text-sm text-slate-500">
            Upload and view PDF blood tests, scans, and specialist lab results
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUploadModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all self-start sm:self-auto"
        >
          <FiUploadCloud className="w-4 h-4" />
          Upload New Report
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner text="Retrieving your diagnostic reports..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchReports} />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FiFileText}
          title="No diagnostic reports uploaded"
          description="Upload your laboratory test results, pathology reports, or doctor summaries in PDF format."
          actionLabel="Upload PDF Report"
          onAction={() => setShowUploadModal(true)}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {reports.map((report) => (
            <div
              key={report.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs flex-shrink-0">
                  PDF
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {report.title || report.filename || `Report #${report.id}`}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>Uploaded: {formatDate(report.created_at || report.upload_date)}</span>
                    <span>• Size: {formatFileSize(report.file_size)}</span>
                    {report.extracted_text && (
                      <span className="text-teal-600 font-medium flex items-center gap-1">
                        <FiCheckCircle className="w-3.5 h-3.5" /> AI Ingested
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                {report.extracted_text && (
                  <button
                    type="button"
                    onClick={() => setViewingReport(report)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <FiEye className="w-3.5 h-3.5 text-slate-500" />
                    View Details
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDownload(report)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors"
                >
                  <FiDownload className="w-3.5 h-3.5" />
                  Download
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(report.id)}
                  className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  title="Delete report"
                >
                  <FiTrash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Upload Report */}
      <Modal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        title="Upload Diagnostic Report"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowUploadModal(false)}
              className="clinical-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || !selectedFile}
              className="clinical-btn-primary"
            >
              {uploading ? 'Uploading & Processing...' : 'Upload Report'}
            </button>
          </>
        }
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Report Title / Description
            </label>
            <input
              type="text"
              placeholder="e.g. Complete Blood Count (CBC) - Oct 2026"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="clinical-input"
            />
          </div>

          {/* Drag & Drop Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragOver(true)
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragOver(false)
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFileSelect(e.dataTransfer.files[0])
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors ${
              isDragOver
                ? 'border-teal-500 bg-teal-50/50'
                : selectedFile
                ? 'border-emerald-400 bg-emerald-50/30'
                : 'border-slate-300 hover:border-slate-400 bg-slate-50'
            }`}
            onClick={() => document.getElementById('report-file-input').click()}
          >
            <input
              id="report-file-input"
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelect(e.target.files[0])
                }
              }}
            />

            <FiUploadCloud className="w-10 h-10 text-teal-600 mx-auto mb-2" />

            {selectedFile ? (
              <div>
                <p className="text-sm font-bold text-emerald-800">{selectedFile.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{formatFileSize(selectedFile.size)}</p>
                <p className="text-xs text-teal-600 mt-2 font-medium">Click to select a different file</p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Drag and drop your PDF report here, or <span className="text-teal-600">browse</span>
                </p>
                <p className="text-xs text-slate-400 mt-1">Supported format: PDF documents up to 25MB</p>
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Modal: View Extracted Text */}
      <Modal
        isOpen={!!viewingReport}
        onClose={() => setViewingReport(null)}
        title={`Extracted Clinical Text: ${viewingReport?.title || viewingReport?.filename}`}
        maxWidth="max-w-2xl"
        footer={
          <button
            type="button"
            onClick={() => setViewingReport(null)}
            className="clinical-btn-secondary"
          >
            Close
          </button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            Below is the structured text extracted from your PDF diagnostic file for automated physician review.
          </p>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-800 whitespace-pre-line font-mono max-h-96 overflow-y-auto">
            {viewingReport?.extracted_text || 'No text extracted from this document.'}
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default MyReports
