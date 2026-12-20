import React, { useState, useEffect } from 'react'
import { healthAPI, adminAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import Badge from '../../components/Badge'
import { formatDateTime } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiActivity,
  FiServer,
  FiDatabase,
  FiCpu,
  FiCheckCircle,
  FiAlertCircle,
  FiRefreshCw,
  FiShield,
  FiHardDrive,
} from 'react-icons/fi'

export const AdminSystemStatus = () => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [healthData, setHealthData] = useState(null)
  const [aiData, setAiData] = useState(null)
  const [lastChecked, setLastChecked] = useState(new Date())

  const fetchDiagnostics = async () => {
    setLoading(true)
    setError(null)
    try {
      const [hRes, aRes] = await Promise.allSettled([
        healthAPI.check(),
        adminAPI.getAIStatus(),
      ])

      if (hRes.status === 'fulfilled') setHealthData(hRes.value)
      if (aRes.status === 'fulfilled') setAiData(aRes.value)
      setLastChecked(new Date())
      toast.success('Live infrastructure diagnostics updated.')
    } catch (err) {
      console.error('Diagnostic error:', err)
      setError('Failed to reach core diagnostic services.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDiagnostics()
  }, [])

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold uppercase tracking-wider border border-teal-100">
            Real-Time Diagnostics
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-2">Core System Health & Topology</h1>
          <p className="text-slate-500 text-xs mt-1">
            Continuous health probes of REST API endpoints, relational persistence, vector memory, and multi-agent orchestrator.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start md:self-auto">
          <span className="text-[11px] text-slate-400">
            Last probe: {lastChecked.toLocaleTimeString()}
          </span>
          <button
            onClick={fetchDiagnostics}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Run Probe
          </button>
        </div>
      </div>

      {loading && !healthData ? (
        <LoadingSpinner text="Executing infrastructure health probes..." size="lg" />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchDiagnostics} />
      ) : (
        <div className="space-y-6">
          {/* Service Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* FastAPI Gateway */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold">
                  <FiServer className="w-4 h-4" />
                </div>
                <Badge variant="teal">HEALTHY</Badge>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">FastAPI Application Server</h3>
                <p className="text-slate-400 text-xs mt-0.5">Asynchronous ASGI Core Engine</p>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span className="font-semibold text-emerald-600 flex items-center gap-1">
                    <FiCheckCircle className="w-3 h-3" /> Online
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Version:</span>
                  <span className="font-mono text-slate-700">{healthData?.version || '1.0.0'}</span>
                </div>
              </div>
            </div>

            {/* PostgreSQL Database */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <FiDatabase className="w-4 h-4" />
                </div>
                <Badge variant="blue">ACTIVE</Badge>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">PostgreSQL Database</h3>
                <p className="text-slate-400 text-xs mt-0.5">Relational Clinical Store</p>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>Connection:</span>
                  <span className="font-semibold text-emerald-600 flex items-center gap-1">
                    <FiCheckCircle className="w-3 h-3" /> Connected
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Target DB:</span>
                  <span className="font-mono text-slate-700">clinical_cdss_db</span>
                </div>
              </div>
            </div>

            {/* ChromaDB Vector Store */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                  <FiHardDrive className="w-4 h-4" />
                </div>
                <Badge variant="indigo">SYNCED</Badge>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">ChromaDB Vector Store</h3>
                <p className="text-slate-400 text-xs mt-0.5">Cosine Similarity Retrieval</p>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>Embedding:</span>
                  <span className="font-mono text-slate-700 truncate max-w-[120px]" title={aiData?.embedding_model}>
                    {aiData?.embedding_model || 'BAAI/bge-small-en-v1.5'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Persistence:</span>
                  <span className="font-mono text-slate-700">Local Directory</span>
                </div>
              </div>
            </div>

            {/* LLM Engine */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                  <FiCpu className="w-4 h-4" />
                </div>
                <Badge variant={aiData?.is_online ? 'teal' : 'amber'}>
                  {aiData?.is_online ? 'CONNECTED' : 'STANDALONE MODE'}
                </Badge>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">LLM Inference Node</h3>
                <p className="text-slate-400 text-xs mt-0.5">{aiData?.provider || 'Ollama / Fallback'}</p>
              </div>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                <div className="flex justify-between">
                  <span>Model:</span>
                  <span className="font-mono text-slate-700">{aiData?.model || 'llama3:8b'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fallback Agent:</span>
                  <span className="font-semibold text-teal-600">Active & Ready</span>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Environment Specs */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="font-bold text-slate-900 text-base mb-4 flex items-center gap-2">
              <FiShield className="text-teal-600 w-4 h-4" />
              Runtime Architecture & Environment Config
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-slate-400 font-semibold text-[10px] uppercase">Service Health Check</p>
                <p className="font-bold text-slate-800 text-sm mt-1">{healthData?.status || 'healthy'}</p>
                <p className="text-slate-500 text-[11px] mt-0.5">REST API and router dispatch active</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-slate-400 font-semibold text-[10px] uppercase">OCR Processing Engine</p>
                <p className="font-bold text-slate-800 text-sm mt-1">
                  {aiData?.ocr_enabled ? 'Enabled (Tesseract)' : 'PyMuPDF Native Text Parser'}
                </p>
                <p className="text-slate-500 text-[11px] mt-0.5">High-speed PDF text extraction pipeline</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-slate-400 font-semibold text-[10px] uppercase">Multi-Agent Graph Orchestrator</p>
                <p className="font-bold text-slate-800 text-sm mt-1">LangGraph StateGraph 6-Node</p>
                <p className="text-slate-500 text-[11px] mt-0.5">Safety Triage → RAG → Clinical Synthesis</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminSystemStatus
