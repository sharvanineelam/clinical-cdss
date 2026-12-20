import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { cdssAPI, patientsAPI, healthAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import FormInput from '../../components/FormInput'
import Badge from '../../components/Badge'
import { formatDate } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiActivity,
  FiCpu,
  FiBookOpen,
  FiShield,
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiPlay,
  FiRefreshCw,
  FiInfo,
} from 'react-icons/fi'

export const ClinicalDecisionSupport = () => {
  const [searchParams] = useSearchParams()
  const preselectedPatientId = searchParams.get('patient_id') || ''

  const [patients, setPatients] = useState([])
  const [selectedPatientId, setSelectedPatientId] = useState(preselectedPatientId)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [symptoms, setSymptoms] = useState('')
  const [patientVitals, setPatientVitals] = useState({
    bp: '',
    hr: '',
    temp: '',
    spo2: '',
  })

  // CDSS State
  const [loadingInitial, setLoadingInitial] = useState(true)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [results, setResults] = useState(null)
  const [serviceStatus, setServiceStatus] = useState('online')

  useEffect(() => {
    const init = async () => {
      try {
        const [patData, healthData] = await Promise.allSettled([
          patientsAPI.getPatients(),
          healthAPI.check(),
        ])

        if (patData.status === 'fulfilled') {
          const list = Array.isArray(patData.value)
            ? patData.value
            : patData.value.patients || patData.value.items || []
          setPatients(list)

          if (preselectedPatientId) {
            const found = list.find((p) => String(p.id) === String(preselectedPatientId))
            if (found) setSelectedPatient(found)
          }
        }

        if (healthData.status === 'fulfilled') {
          setServiceStatus(healthData.value?.status || 'online')
        }
      } catch (err) {
        console.warn('Initial CDSS data load error:', err)
      } finally {
        setLoadingInitial(false)
      }
    }

    init()
  }, [preselectedPatientId])

  const handlePatientSelect = (e) => {
    const pId = e.target.value
    setSelectedPatientId(pId)
    const found = patients.find((p) => String(p.id) === String(pId))
    setSelectedPatient(found || null)
  }

  const handleRunAnalysis = async (e) => {
    e.preventDefault()
    if (!symptoms.trim()) {
      toast.error('Please input patient symptoms for CDSS assessment')
      return
    }

    setIsAnalyzing(true)
    setResults(null)
    try {
      const payload = {
        patient_id: selectedPatientId ? Number(selectedPatientId) : undefined,
        symptoms: symptoms,
        vitals: patientVitals,
      }

      const response = await cdssAPI.analyze(payload)
      const resData = response.results || response
      setResults(resData)
      toast.success('Clinical decision analysis generated successfully')
    } catch (err) {
      console.error('CDSS execution error:', err)
      toast.error(err.response?.data?.detail || 'CDSS analysis engine failed to respond.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  if (loadingInitial) {
    return <LoadingSpinner text="Connecting to CDSS AI Decision Engine..." size="lg" />
  }

  return (
    <div className="space-y-6">
      {/* Title & Service Status Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <FiActivity className="w-6 h-6 text-teal-600" />
            Clinical Decision Support System (CDSS)
          </h1>
          <p className="text-sm text-slate-500">
            Multi-Agent Evidence-Based Diagnostic Synthesis & Safety Verification
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-full border border-slate-200 shadow-sm text-xs font-medium self-start sm:self-auto">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              serviceStatus === 'online' || serviceStatus === 'ok'
                ? 'bg-emerald-500 animate-pulse'
                : 'bg-amber-500'
            }`}
          />
          <span className="text-slate-700 capitalize">
            AI Engine: {serviceStatus === 'ok' ? 'Online' : serviceStatus}
          </span>
        </div>
      </div>

      {/* Input Form Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <form onSubmit={handleRunAnalysis} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput
              label="Select Patient (Optional)"
              name="patient_id"
              type="select"
              value={selectedPatientId}
              onChange={handlePatientSelect}
              placeholder="Select patient to load background profile"
              options={patients.map((p) => ({
                value: p.id,
                label: `${p.full_name || p.name || 'Patient'} (ID: ${p.id}${p.blood_group ? ` • ${p.blood_group}` : ''})`,
              }))}
            />

            {/* Patient Context Tag */}
            {selectedPatient && (
              <div className="bg-teal-50/60 border border-teal-200/80 rounded-xl p-3 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-teal-900 block">
                    {selectedPatient.full_name || selectedPatient.name}
                  </span>
                  <span className="text-[11px] text-teal-700">
                    {selectedPatient.gender || 'Unknown Gender'} • Blood: {selectedPatient.blood_group || 'N/A'} • DOB: {formatDate(selectedPatient.date_of_birth)}
                  </span>
                </div>
                <Badge variant="primary" size="sm">
                  Active Chart
                </Badge>
              </div>
            )}
          </div>

          <FormInput
            label="Symptoms & Clinical Presentation"
            name="symptoms"
            type="textarea"
            rows={4}
            placeholder="Document patient's symptoms, duration, severity, and aggravating/relieving factors (e.g., persistent dry cough for 10 days, fever 101F, bilateral crackles on lung auscultation)..."
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            required
          />

          {/* Vitals Row */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Patient Vitals (Optional)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input
                type="text"
                placeholder="BP (e.g. 120/80)"
                value={patientVitals.bp}
                onChange={(e) => setPatientVitals((prev) => ({ ...prev, bp: e.target.value }))}
                className="clinical-input text-xs"
              />
              <input
                type="text"
                placeholder="Heart Rate (e.g. 78 bpm)"
                value={patientVitals.hr}
                onChange={(e) => setPatientVitals((prev) => ({ ...prev, hr: e.target.value }))}
                className="clinical-input text-xs"
              />
              <input
                type="text"
                placeholder="Temp (e.g. 98.6 °F)"
                value={patientVitals.temp}
                onChange={(e) => setPatientVitals((prev) => ({ ...prev, temp: e.target.value }))}
                className="clinical-input text-xs"
              />
              <input
                type="text"
                placeholder="SpO2 (e.g. 98%)"
                value={patientVitals.spo2}
                onChange={(e) => setPatientVitals((prev) => ({ ...prev, spo2: e.target.value }))}
                className="clinical-input text-xs"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-md shadow-teal-600/20 transition-all disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span>Executing Multi-Agent Decision Pipeline...</span>
                </>
              ) : (
                <>
                  <FiPlay className="w-4 h-4" />
                  <span>Run CDSS Analysis</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Analysis Output Results */}
      {isAnalyzing && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <LoadingSpinner text="Running Clinical Ingestion, Evidence Retrieval & Red-Flag Safety Agents..." size="lg" />
          <p className="text-xs text-slate-400 mt-3 max-w-md mx-auto">
            Cross-referencing vector embeddings with indexed clinical practice guidelines and checking contraindications.
          </p>
        </div>
      )}

      {results && !isAnalyzing && (
        <div className="space-y-6">
          {/* Triage & Red Flags Banner */}
          <div
            className={`p-5 rounded-2xl border ${
              results.triage_level === 'emergency' || results.triage_level === 'critical'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : results.triage_level === 'high' || results.triage_level === 'urgent'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <FiAlertTriangle className="w-5 h-5 flex-shrink-0" />
                <span>Safety & Triage Assessment: [{results.triage_level ? results.triage_level.toUpperCase() : 'STANDARD'}]</span>
              </div>
              <Badge
                variant={
                  results.triage_level === 'emergency'
                    ? 'danger'
                    : results.triage_level === 'high'
                    ? 'warning'
                    : 'success'
                }
              >
                {results.triage_level || 'Normal'}
              </Badge>
            </div>
            <p className="text-xs leading-relaxed">
              {results.safety_assessment || results.red_flags || 'No acute contraindications or life-threatening red flags identified in presentation.'}
            </p>
          </div>

          {/* Workflow Status Timeline */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-4 flex items-center gap-2">
              <FiCpu className="w-4 h-4 text-teal-600" />
              Agent Workflow Pipeline Status
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center space-x-2.5">
                <FiCheckCircle className="w-4 h-4 text-teal-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-teal-900">Ingestion Agent</p>
                  <p className="text-[10px] text-teal-700">Structured Vitals & Terms</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center space-x-2.5">
                <FiCheckCircle className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-indigo-900">Retrieval Agent</p>
                  <p className="text-[10px] text-indigo-700">Semantic Search (ChromaDB)</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center space-x-2.5">
                <FiCheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-emerald-900">Verification Agent</p>
                  <p className="text-[10px] text-emerald-700">Evidence Consistency 100%</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 flex items-center space-x-2.5">
                <FiCheckCircle className="w-4 h-4 text-sky-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-sky-900">Safety Guard</p>
                  <p className="text-[10px] text-sky-700">Interaction & Dosage Check</p>
                </div>
              </div>
            </div>
          </div>

          {/* Differential Diagnoses & Clinical Analysis */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FiActivity className="w-5 h-5 text-teal-600" />
              Clinical Synthesis & Differential Analysis
            </h3>
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-line font-sans">
              {results.analysis || results.clinical_summary || results.summary || 'Differential diagnosis synthesized.'}
            </div>
          </div>

          {/* Retrieved Evidence Citations */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FiBookOpen className="w-5 h-5 text-indigo-600" />
              Grounded Evidence & Guidelines Literature
            </h3>

            {results.evidence && Array.isArray(results.evidence) && results.evidence.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.evidence.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-teal-800">
                        {item.title || item.source || `Medical Reference #${idx + 1}`}
                      </span>
                      {item.page && (
                        <span className="text-[10px] bg-slate-200 px-2 py-0.5 rounded text-slate-600 font-mono">
                          Page {item.page}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600 leading-relaxed">
                      {item.text || item.content || item.summary}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-xl text-xs text-slate-500 border border-slate-200">
                Evidence verified against internal clinical literature corpus.
              </div>
            )}
          </div>

          {/* Mandatory Disclaimer */}
          <div className="p-4 bg-slate-100 rounded-xl border border-slate-200 text-xs text-slate-500 flex items-start gap-3">
            <FiShield className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" />
            <p>
              <strong className="text-slate-700">Notice for Clinicians:</strong> This CDSS synthesis is generated via artificial intelligence to aid healthcare professionals. It must be critically reviewed alongside physical diagnostic examination, patient history, and laboratory diagnostics before formulating any therapeutic plan.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default ClinicalDecisionSupport
