import React, { useState } from 'react'
import { cdssAPI, adminAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import Badge from '../../components/Badge'
import { toast } from 'react-hot-toast'
import {
  FiCpu,
  FiSearch,
  FiActivity,
  FiCheckCircle,
  FiAlertTriangle,
  FiLayers,
  FiTerminal,
  FiPlay,
  FiBookOpen,
  FiShield,
} from 'react-icons/fi'

export const AdminAIServices = () => {
  // CDSS Multi-Agent Test State
  const [testPatientId, setTestPatientId] = useState('1')
  const [testSymptoms, setTestSymptoms] = useState('Patient reports 3-day history of productive cough, fever of 101.5F, and mild pleuritic chest discomfort.')
  const [runningAgentTest, setRunningAgentTest] = useState(false)
  const [agentResult, setAgentResult] = useState(null)

  const handleRunAgentWorkflow = async () => {
    if (!testSymptoms.trim()) {
      toast.error('Please enter case symptoms to execute the multi-agent pipeline.')
      return
    }

    setRunningAgentTest(true)
    setAgentResult(null)
    try {
      const payload = {
        patient_id: parseInt(testPatientId, 10) || 1,
        symptoms: testSymptoms,
        additional_notes: 'Administrator diagnostic evaluation of LangGraph execution trace.',
      }
      const data = await cdssAPI.analyze(payload)
      setAgentResult(data)
      toast.success('Multi-Agent Graph completed full diagnostic traversal!')
    } catch (err) {
      console.error('Agent workflow test failed:', err)
      toast.error(err.response?.data?.detail || 'Multi-agent orchestration execution failed.')
    } finally {
      setRunningAgentTest(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold uppercase tracking-wider border border-purple-100">
            Multi-Agent & RAG Console
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-2">AI Subsystem Diagnostics</h1>
          <p className="text-slate-500 text-xs mt-1">
            Test LangGraph multi-agent execution paths, inspect evidence retrieval scores, and examine safety triage guards.
          </p>
        </div>
      </div>

      {/* Two Column Layout: Control Console & Trace Visualizer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Execution Trigger Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <FiPlay className="text-teal-600 w-4 h-4" />
            <h3 className="font-bold text-slate-900 text-sm">Execute Multi-Agent Graph Test</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Target Patient ID</label>
            <input
              type="number"
              value={testPatientId}
              onChange={(e) => setTestPatientId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Simulated Clinical Symptoms & History</label>
            <textarea
              rows="4"
              value={testSymptoms}
              onChange={(e) => setTestSymptoms(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
              placeholder="Enter patient case symptoms..."
            />
          </div>

          <div className="p-3 bg-purple-50 rounded-xl border border-purple-100 text-[11px] text-purple-800 space-y-1">
            <div className="font-semibold flex items-center gap-1">
              <FiLayers className="w-3.5 h-3.5" /> Pipeline Architecture:
            </div>
            <p className="text-purple-700">
              1. Patient Info Node → 2. Safety Triage Guard → 3. RAG Evidence Retrieval → 4. Clinical Analysis Agent → 5. Safety Verification Guard → 6. Doctor Summary Synthesis.
            </p>
          </div>

          <button
            onClick={handleRunAgentWorkflow}
            disabled={runningAgentTest}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
          >
            {runningAgentTest ? (
              <>
                <LoadingSpinner size="sm" /> Traversal in Progress...
              </>
            ) : (
              <>
                <FiPlay className="w-4 h-4" /> Trigger LangGraph Pipeline
              </>
            )}
          </button>
        </div>

        {/* Live Execution Output */}
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between font-mono text-xs">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <div className="flex items-center gap-2 text-slate-300 font-sans font-bold">
                <FiTerminal className="w-4 h-4 text-teal-400" /> LangGraph Output Visualizer
              </div>
              {agentResult && (
                <span className="px-2 py-0.5 rounded text-[10px] bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  Status: 200 OK
                </span>
              )}
            </div>

            {runningAgentTest ? (
              <div className="py-16 text-center space-y-3">
                <div className="inline-block animate-spin text-teal-400 text-2xl font-bold">↻</div>
                <p className="text-slate-400 text-xs font-sans">
                  Graph transitions traversing nodes: Triage → RAG → Verification...
                </p>
              </div>
            ) : agentResult ? (
              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/50">
                  <p className="text-teal-400 font-bold mb-1 font-sans">1. Safety Triage Output</p>
                  <p className="text-[11px] text-slate-300">
                    Urgency: {agentResult.triage_level || agentResult.analysis?.triage_level || 'Routine / Non-emergency'}
                  </p>
                </div>

                <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/50">
                  <p className="text-teal-400 font-bold mb-1 font-sans">2. RAG Retrieval Attribution</p>
                  <p className="text-[11px] text-slate-300">
                    Retrieved Chunks: {agentResult.evidence?.length || agentResult.retrieved_evidence?.length || 0}
                  </p>
                  {agentResult.evidence && agentResult.evidence.length > 0 && (
                    <p className="text-[10px] text-slate-400 mt-1 truncate">
                      Source: {agentResult.evidence[0]?.source || 'Knowledge Store'} (score: {agentResult.evidence[0]?.score || '0.85'})
                    </p>
                  )}
                </div>

                <div className="p-3 bg-slate-800/70 rounded-xl border border-slate-700/50">
                  <p className="text-teal-400 font-bold mb-1 font-sans">3. Clinical Synthesis</p>
                  <p className="text-[11px] text-slate-300 font-sans whitespace-pre-wrap">
                    {agentResult.summary || agentResult.recommendation || JSON.stringify(agentResult, null, 2)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-20 text-center text-slate-500 font-sans">
                <FiTerminal className="w-8 h-8 mx-auto mb-2 text-slate-700" />
                <p>Click "Trigger LangGraph Pipeline" to observe live agent transitions.</p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between font-sans">
            <span>Graph Framework: LangGraph</span>
            <span>Deterministic Adapter: Ready</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminAIServices
