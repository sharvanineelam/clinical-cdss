import React, { useState, useEffect } from 'react'
import { knowledgeAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import { formatDate, formatFileSize } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiBookOpen,
  FiSearch,
  FiLayers,
  FiFileText,
  FiClock,
  FiX,
  FiDatabase,
  FiUploadCloud,
  FiUser,
  FiTag,
  FiLink,
} from 'react-icons/fi'

const CLINICAL_CATEGORIES = [
  'General Medicine',
  'Cardiology',
  'Neurology',
  'Respiratory',
  'Endocrinology',
  'Infectious Disease',
  'Oncology',
  'Pediatrics',
  'Other',
]

export const KnowledgeBase = () => {
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [searchResults, setSearchResults] = useState(null)

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState(null)
  const [docTitle, setDocTitle] = useState('')
  const [docCategory, setDocCategory] = useState('General Medicine')
  const [docSource, setDocSource] = useState('')
  const [docDescription, setDocDescription] = useState('')
  const [uploadStage, setUploadStage] = useState('') // '', 'uploading', 'indexing'
  const [uploadError, setUploadError] = useState('')

  const fetchKnowledgeDocs = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await knowledgeAPI.list()
      const list = Array.isArray(data) ? data : data.documents || data.items || []
      setDocuments(list)
    } catch (err) {
      console.error('Failed to load knowledge documents:', err)
      setError(err.response?.data?.detail || 'Unable to load clinical knowledge repository.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchKnowledgeDocs()
  }, [])

  const handleSemanticSearch = async (e) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) {
      setSearchResults(null)
      setSearchError(null)
      return
    }
    setSearching(true)
    setSearchError(null)
    try {
      const res = await knowledgeAPI.search(q, 6)
      setSearchResults(res)
    } catch (err) {
      console.error('Knowledge search failed:', err)
      setSearchError(err.response?.data?.detail || 'Failed to query RAG vector repository.')
    } finally {
      setSearching(false)
    }
  }

  const clearSearch = () => {
    setSearchQuery('')
    setSearchResults(null)
    setSearchError(null)
  }

  const resetUploadModal = () => {
    setUploadFile(null)
    setDocTitle('')
    setDocCategory('General Medicine')
    setDocSource('')
    setDocDescription('')
    setUploadStage('')
    setUploadError('')
  }

  const closeUploadModal = () => {
    if (uploadStage) return
    setUploadModalOpen(false)
    resetUploadModal()
  }

  const handleUploadSubmit = async (e) => {
    e.preventDefault()
    setUploadError('')

    if (!uploadFile) {
      setUploadError('Please select a PDF clinical document to upload.')
      return
    }
    if (!uploadFile.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Only PDF (.pdf) documents are supported for clinical guideline upload.')
      return
    }
    if (uploadFile.size > 10 * 1024 * 1024) {
      setUploadError('PDF file exceeds the 10 MB maximum upload limit.')
      return
    }
    if (!docTitle.trim()) {
      setUploadError('Please enter a Document Title.')
      return
    }

    try {
      setUploadStage('uploading')
      const formData = new FormData()
      formData.append('file', uploadFile)
      formData.append('title', docTitle.trim())
      formData.append('category', docCategory)
      if (docSource.trim()) formData.append('source_reference', docSource.trim())
      if (docDescription.trim()) formData.append('description', docDescription.trim())

      const uploadedDoc = await knowledgeAPI.upload(formData)

      setUploadStage('indexing')
      const indexedDoc = await knowledgeAPI.process(uploadedDoc.id)

      setDocuments((prev) => [indexedDoc, ...prev.filter((d) => d.id !== indexedDoc.id)])
      toast.success(
        `Document uploaded & indexed! ${indexedDoc.chunk_count || 0} chunks stored in ChromaDB.`
      )
      setUploadModalOpen(false)
      resetUploadModal()
    } catch (err) {
      console.error('Doctor knowledge upload/index failed:', err)
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Failed to upload and index clinical document.'
      setUploadError(msg)
      toast.error(msg)
    } finally {
      setUploadStage('')
    }
  }

  const filteredDocs = documents.filter((doc) => {
    const q = searchQuery.toLowerCase()
    const name = (doc.title || doc.original_filename || doc.filename || '').toLowerCase()
    const desc = (doc.description || doc.summary || '').toLowerCase()
    const cat = (doc.category || '').toLowerCase()
    return name.includes(q) || desc.includes(q) || cat.includes(q)
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Clinical Knowledge Repository</h1>
          <p className="text-sm text-slate-500">
            Authoritative medical guidelines indexed with PyMuPDF, BGE embeddings, and ChromaDB for CDSS retrieval
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUploadModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          <FiUploadCloud className="w-4 h-4" />
          Upload Clinical Document
        </button>
      </div>

      {/* RAG Search Bar */}
      <form
        onSubmit={handleSemanticSearch}
        className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-3 flex-1 px-2">
          <FiSearch className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search clinical guidelines, hypertension thresholds, asthma protocols..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-sm bg-transparent border-none focus:outline-none text-slate-800 placeholder-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={clearSearch}
              className="text-slate-400 hover:text-slate-600 p-1"
              title="Clear search"
            >
              <FiX className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={searching}
          className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {searching ? 'Searching Vectors...' : 'Search Evidence'}
        </button>
      </form>

      {/* RAG Vector Retrieval Results */}
      {searchError && <ErrorState message={searchError} />}

      {searchResults && (
        <div className="bg-white rounded-xl border border-teal-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FiDatabase className="w-4 h-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Retrieved Evidence Chunks for "{searchResults.query}"
              </h2>
            </div>
            <Badge variant={searchResults.has_results ? 'success' : 'neutral'}>
              {searchResults.total_results || 0} Chunks Found
            </Badge>
          </div>

          {!searchResults.has_results || !searchResults.chunks?.length ? (
            <p className="text-xs text-slate-500">
              No supporting evidence chunks were retrieved from ChromaDB for this query.
            </p>
          ) : (
            <div className="space-y-3">
              {searchResults.chunks.map((chunk, idx) => (
                <div
                  key={`${chunk.source_document}-${chunk.chunk_index}-${idx}`}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-teal-800">
                      Source: {chunk.source_document}
                      {chunk.page_number ? ` (Page ${chunk.page_number})` : ''}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-semibold">
                      Relevance: {Number(chunk.relevance_score || 0).toFixed(3)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {chunk.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Indexed Documents Catalog */}
      {loading ? (
        <LoadingSpinner text="Querying indexed medical knowledge base..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchKnowledgeDocs} />
      ) : filteredDocs.length === 0 ? (
        <EmptyState
          icon={FiBookOpen}
          title="No knowledge documents found"
          description={
            searchQuery
              ? `No medical documents match "${searchQuery}".`
              : 'The knowledge repository has not yet had indexed clinical guideline documents added.'
          }
          actionLabel={!searchQuery ? 'Upload Clinical Document' : undefined}
          onAction={!searchQuery ? () => setUploadModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-xs border border-teal-100 flex-shrink-0">
                      {(doc.original_filename || doc.filename || '').toLowerCase().endsWith('.pdf') ? 'PDF' : 'DOC'}
                    </div>
                    {doc.category && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium">
                        <FiTag className="w-3 h-3 text-teal-600" />
                        {doc.category}
                      </span>
                    )}
                  </div>
                  <Badge
                    variant={
                      doc.status === 'processed'
                        ? 'success'
                        : doc.status === 'failed'
                        ? 'danger'
                        : doc.status === 'processing'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {doc.status || 'indexed'}
                  </Badge>
                </div>

                <h3
                  className="font-bold text-slate-900 text-sm mt-3 line-clamp-1"
                  title={doc.title || doc.original_filename || doc.filename}
                >
                  {doc.title || doc.original_filename || doc.filename || `Document #${doc.id}`}
                </h3>
                {doc.original_filename && doc.title && doc.title !== doc.original_filename && (
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{doc.original_filename}</p>
                )}
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                  {doc.description || 'Clinical reference literature indexed for vector search.'}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <FiUser className="w-3.5 h-3.5 text-teal-600" /> Uploaded by:
                    </span>
                    <span className="font-medium text-slate-800 truncate max-w-[160px]">
                      {doc.uploaded_by_name || 'System Admin'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <FiLayers className="w-3.5 h-3.5 text-indigo-500" /> Vector Chunks:
                    </span>
                    <span className="font-semibold text-slate-800">{doc.chunk_count ?? doc.chunks ?? 0}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <FiFileText className="w-3.5 h-3.5 text-slate-400" /> File Size:
                    </span>
                    <span className="text-slate-700">{formatFileSize(doc.file_size)}</span>
                  </div>
                  {doc.source_reference && (
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <span className="flex items-center gap-1 text-slate-500 flex-shrink-0">
                        <FiLink className="w-3 h-3 text-slate-400" /> Source:
                      </span>
                      <span className="text-[11px] text-slate-600 truncate max-w-[175px]" title={doc.source_reference}>
                        {doc.source_reference}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  <FiClock className="w-3 h-3" />
                  Uploaded: {formatDate(doc.upload_date || doc.created_at)}
                </span>
                <span className={doc.status === 'processed' ? 'text-teal-600 font-medium' : 'text-amber-600 font-medium'}>
                  {doc.status === 'processed' ? 'RAG Ready' : doc.status === 'failed' ? 'Index Failed' : 'Pending Index'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Clinical Document Modal */}
      <Modal
        isOpen={uploadModalOpen}
        onClose={closeUploadModal}
        title="Upload Clinical Document"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Upload a peer-reviewed clinical PDF guideline. Text will be extracted with PyMuPDF, embedded
            with BGE, and indexed into ChromaDB for shared CDSS retrieval.
          </p>

          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {uploadError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select PDF Document <span className="text-rose-500">*</span>
            </label>
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => {
                const f = e.target.files?.[0] || null
                setUploadFile(f)
                if (f && !docTitle.trim()) {
                  setDocTitle(f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '))
                }
                setUploadError('')
              }}
              disabled={!!uploadStage}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 border border-slate-200 rounded-xl cursor-pointer p-1"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Document Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g., WHO Hypertension Guideline"
                disabled={!!uploadStage}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clinical Category
              </label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value)}
                disabled={!!uploadStage}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
              >
                {CLINICAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Source / Reference Information
            </label>
            <input
              type="text"
              value={docSource}
              onChange={(e) => setDocSource(e.target.value)}
              placeholder="e.g., WHO / ICMR / CDC Guideline URL or Citation"
              disabled={!!uploadStage}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={docDescription}
              onChange={(e) => setDocDescription(e.target.value)}
              placeholder="Brief clinical summary of this guideline..."
              disabled={!!uploadStage}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          {uploadStage && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center gap-2.5">
              <span className="w-4 h-4 border-2 border-teal-600/30 border-t-teal-600 rounded-full animate-spin flex-shrink-0" />
              <span className="font-medium">
                {uploadStage === 'uploading'
                  ? 'Uploading PDF document...'
                  : 'Extracting text with PyMuPDF & indexing embeddings in ChromaDB...'}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={closeUploadModal}
              disabled={!!uploadStage}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!!uploadStage}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {uploadStage === 'uploading'
                ? 'Uploading...'
                : uploadStage === 'indexing'
                ? 'Indexing...'
                : 'Upload'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default KnowledgeBase
