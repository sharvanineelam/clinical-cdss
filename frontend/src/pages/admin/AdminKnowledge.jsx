import React, { useState, useEffect } from 'react'
import { knowledgeAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import { formatDate, formatDateTime } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiDatabase,
  FiUploadCloud,
  FiRefreshCw,
  FiTrash2,
  FiFileText,
  FiCpu,
  FiSearch,
  FiCheckCircle,
  FiAlertTriangle,
} from 'react-icons/fi'

export const AdminKnowledge = () => {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [processingId, setProcessingId] = useState(null)
  const [uploadModalOpen, setUploadModalOpen] = useState(false)

  // Upload form state
  const [file, setFile] = useState(null)
  const [description, setDescription] = useState('')
  const [uploading, setUploading] = useState(false)

  const fetchDocuments = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await knowledgeAPI.list()
      setDocuments(Array.isArray(data) ? data : data.items || [])
    } catch (err) {
      console.error('Failed to load knowledge documents:', err)
      setError(err.response?.data?.detail || 'Unable to load clinical knowledge repository.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
  }, [])

  const handleProcess = async (id) => {
    setProcessingId(id)
    try {
      const updated = await knowledgeAPI.process(id)
      toast.success(`Document ingested! ${updated.chunk_count || 0} chunks added to vector store.`)
      setDocuments((prev) => prev.map((d) => (d.id === id ? updated : d)))
    } catch (err) {
      console.error('Processing failed:', err)
      toast.error(err.response?.data?.detail || 'Failed to process and vectorize document.')
    } finally {
      setProcessingId(null)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this clinical reference document?')) {
      return
    }
    try {
      await knowledgeAPI.delete(id)
      toast.success('Document deleted from knowledge repository.')
      setDocuments((prev) => prev.filter((d) => d.id !== id))
    } catch (err) {
      console.error('Failed to delete document:', err)
      toast.error(err.response?.data?.detail || 'Failed to delete knowledge document.')
    }
  }

  const handleUploadSubmit = async (e) => {
    e.preventDefault()
    if (!file) {
      toast.error('Please choose a PDF, TXT, or MD document.')
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      if (description) formData.append('description', description)

      const newDoc = await knowledgeAPI.upload(formData)
      toast.success('Document uploaded successfully! You can now trigger vector indexing.')
      setDocuments((prev) => [newDoc, ...prev])
      setUploadModalOpen(false)
      setFile(null)
      setDescription('')
    } catch (err) {
      console.error('Upload failed:', err)
      toast.error(err.response?.data?.detail || 'Document upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const filteredDocs = documents.filter((d) => {
    const q = searchQuery.toLowerCase()
    const name = (d.original_filename || d.filename || '').toLowerCase()
    const desc = (d.description || '').toLowerCase()
    return name.includes(q) || desc.includes(q)
  })

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold uppercase tracking-wider border border-emerald-100">
            RAG Knowledge Repository
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-2">Clinical Reference Documents</h1>
          <p className="text-slate-500 text-xs mt-1">
            Manage evidence guidelines, ingest medical documents, and index vectors for CDSS retrieval.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={fetchDocuments}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
          >
            <FiRefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            <FiUploadCloud className="w-4 h-4" /> Upload Document
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="relative">
          <FiSearch className="absolute left-3.5 top-3.5 text-slate-400 w-4 h-4" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search guidelines by title or medical description..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Document List */}
      {loading ? (
        <LoadingSpinner text="Querying clinical vector knowledge base..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchDocuments} />
      ) : filteredDocs.length === 0 ? (
        <EmptyState
          icon={FiDatabase}
          title="No clinical guidelines uploaded"
          description="Upload medical protocols or guidelines to power evidence-based CDSS recommendations."
          actionText="Upload First Guideline"
          onAction={() => setUploadModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDocs.map((doc) => {
            const isProcessing = processingId === doc.id
            const isProcessed = doc.status === 'processed'
            const isFailed = doc.status === 'failed'

            return (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
                      <FiFileText className="w-5 h-5" />
                    </div>
                    <Badge
                      variant={isProcessed ? 'teal' : isFailed ? 'rose' : 'amber'}
                    >
                      {doc.status ? doc.status.toUpperCase() : 'UPLOADED'}
                    </Badge>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm line-clamp-1 mb-1" title={doc.original_filename}>
                    {doc.original_filename || doc.filename}
                  </h3>
                  <p className="text-slate-500 text-xs line-clamp-2 min-h-[32px] mb-4">
                    {doc.description || 'Clinical reference protocol for evidence-backed retrieval.'}
                  </p>

                  <div className="bg-slate-50 rounded-xl p-3 space-y-2 border border-slate-100 text-[11px] text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">File Size:</span>
                      <span className="font-medium">{doc.file_size ? `${Math.round(doc.file_size / 1024)} KB` : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Indexed Chunks:</span>
                      <span className="font-bold text-teal-700">{doc.chunk_count ?? 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Uploaded:</span>
                      <span>{formatDate(doc.upload_date)}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleProcess(doc.id)}
                    disabled={isProcessing}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    <FiCpu className="w-3.5 h-3.5" />
                    {isProcessing ? 'Vectorizing...' : isProcessed ? 'Re-index' : 'Ingest to Chroma'}
                  </button>
                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete Document"
                  >
                    <FiTrash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Modal */}
      {uploadModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setUploadModalOpen(false)}
          title="Upload Clinical Knowledge Document"
        >
          <form onSubmit={handleUploadSubmit} className="space-y-4">
            <p className="text-xs text-slate-500">
              Supported formats: PDF, TXT, MD. The document will be tokenized, split into chunks, and embedded into ChromaDB for multi-agent evidence retrieval.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Document File (PDF / TXT / MD)
              </label>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                onChange={(e) => setFile(e.target.files[0])}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 border border-slate-200 rounded-xl cursor-pointer p-1"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinical Context / Description (Optional)
              </label>
              <textarea
                rows="3"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., ACC/AHA 2023 Guidelines for the Management of Heart Failure..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {uploading ? 'Uploading...' : 'Upload & Register'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

export default AdminKnowledge
