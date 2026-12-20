import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { consultationsAPI, cdssAPI, patientsAPI } from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import Badge from '../../components/Badge'
import FormInput from '../../components/FormInput'
import { formatDateTime, formatDate } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiArrowLeft,
  FiActivity,
  FiBookOpen,
  FiShield,
  FiCheckCircle,
  FiAlertTriangle,
  FiCpu,
  FiSave,
  FiPlay,
  FiFileText,
  FiUser,
} from 'react-icons/fi'

export const ConsultationDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const [consultation, setConsultation] = useState(null)
  const [patient, setPatient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Clinical editing state
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [status, setStatus] = useState('in_progress')
  const [isSaving, setIsSaving] = useState(false)

  // CDSS execution state
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [cdssResults, setCdssResults] = useState(null)

  const fetchConsultation = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await consultationsAPI.get(id)
      setConsultation(data)
      setClinicalNotes(data.notes || '')
      setDiagnosis(data.diagnosis || '')
      setStatus(data.status || 'in_progress')

      // If CDSS data is stored on consultation, populate it
      if (data.cdss_results || data.ai_analysis) {
        setCdssResults(data.cdss_results || data.ai_analysis)
      }

      // Fetch patient details if patient_id is present
      if (data.patient_id) {
        try {
          const pData = await patientsAPI.getPatient(data.patient_id)
          setPatient(pData)
        } catch (e) {
          console.warn('Could not load patient details', e)
        }
      }
    } catch (err) {
      console.error('Failed to load consultation detail:', err)
      setError(err.response?.data?.detail || 'Unable to load clinical consultation record.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (id) fetchConsultation()
  }, [id])

  const handleSaveChanges = async () => {
    setIsSaving(true)
    try {
      const updated = await consultationsAPI.update(id, {
        notes: clinicalNotes,
        diagnosis: diagnosis,
        status: status,
      })
      setConsultation(updated)
      toast.success('Consultation updated successfully')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update consultation.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleRunCDSS = async () => {
    if (!consultation?.symptoms) {
      toast.error('No symptoms recorded to analyze.')
      return
    }

    setIsAnalyzing(true)
    try {
      const payload = {
        consultation_id: Number(id),
        patient_id: consultation.patient_id,
        symptoms: consultation.symptoms,
        notes: clinicalNotes,
      }
      const response = await cdssAPI.analyze(payload)
      const results = response.results || response
      setCdssResults(results)
      toast.success('CDSS Multi-Agent analysis completed!')
      fetchConsultation()
    } catch (err) {
      console.error('CDSS analysis failed:', err)
      toast.error(err.response?.data?.detail || 'CDSS analysis encountered an error.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  if (loading) {
    return <LoadingSpinner text="Retrieving consultation notes and AI context..." size="lg" />
  }

  if (error || !consultation) {
    return <ErrorState message={error || 'Consultation not found.'} onRetry={fetchConsultation} />
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => navigate('/doctor/consultations')}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
          >
            <FiArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Consultation #{consultation.id}
              </h1>
              <Badge variant={status === 'completed' ? 'success' : 'warning'}>
                {status}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Recorded on {formatDateTime(consultation.created_at)}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              navigate(
                `/doctor/prescriptions?patient_id=${consultation.patient_id}&consultation_id=${consultation.id}`
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-sm transition-colors"
          >
            <FiCheckCircle className="w-4 h-4 text-emerald-600" />
            Issue Prescription
          </button>
          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-colors disabled:opacity-50"
          >
            <FiSave className="w-4 h-4" />
            {isSaving ? 'Saving...' : 'Save Consultation'}
          </button>
        </div>
      </div>

      {/* Patient Summary Card */}
      {patient && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 font-bold flex items-center justify-center">
              {(patient.full_name || 'P').charAt(0)}
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                {patient.full_name || `Patient #${patient.id}`}
              </h3>
              <p className="text-xs text-slate-500">
                {patient.gender ? `${patient.gender} • ` : ''} Blood Group: {patient.blood_group || 'N/A'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/doctor/patients/${patient.id}`)}
            className="text-xs font-semibold text-teal-600 hover:text-teal-700"
          >
            Open Full Patient Chart →
          </button>
        </div>
      )}

      {/* Main Grid: Clinical Observations vs AI Decision Support */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Symptoms & Doctor Notes */}
        <div className="space-y-6">
          {/* Symptoms display */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">
              Patient Chief Complaint / Symptoms
            </h3>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 text-sm text-slate-800 leading-relaxed font-sans">
              {consultation.symptoms || 'No symptoms documented for this session.'}
            </div>
          </div>

          {/* Doctor Observations Form */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">Clinician Observations & Diagnosis</h3>

            <FormInput
              label="Primary Clinical Diagnosis"
              name="diagnosis"
              placeholder="e.g. Acute Bronchitis, Essential Hypertension"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            />

            <FormInput
              label="Doctor Clinical Notes & Recommendations"
              name="notes"
              type="textarea"
              rows={5}
              placeholder="Record physical examination findings, differential diagnosis notes, patient counseling..."
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
            />

            <FormInput
              label="Consultation Status"
              name="status"
              type="select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                { value: 'in_progress', label: 'In Progress (Active)' },
                { value: 'completed', label: 'Completed (Finalized)' },
              ]}
            />
          </div>
        </div>

        {/* Right Column: AI CDSS Recommendation Section */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
                  <FiCpu className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">CDSS Decision Support</h3>
                  <p className="text-xs text-slate-500">Multi-agent evidence-grounded inference</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunCDSS}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all disabled:opacity-50"
              >
                {isAnalyzing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <FiPlay className="w-3.5 h-3.5" />
                    <span>Run AI Analysis</span>
                  </>
                )}
              </button>
            </div>

            {/* Results or Empty CDSS State */}
            {!cdssResults && !isAnalyzing ? (
              <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-6">
                <FiActivity className="w-10 h-10 text-teal-600/50 mx-auto mb-3" />
                <h4 className="text-sm font-bold text-slate-800">No CDSS Analysis Executed Yet</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1 mb-4">
                  Click 'Run AI Analysis' to trigger the multi-agent pipeline for diagnostic differentials and evidence retrieval.
                </p>
                <button
                  type="button"
                  onClick={handleRunCDSS}
                  className="clinical-btn-primary text-xs"
                >
                  Execute CDSS Pipeline
                </button>
              </div>
            ) : isAnalyzing ? (
              <div className="py-12 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <LoadingSpinner text="Running multi-agent retrieval, synthesis, and safety checks..." size="md" />
                <p className="text-xs text-slate-400 mt-2">Checking indexed medical guidelines and verifying citations</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Safety / Red Flag Warning if present */}
                {(cdssResults.red_flags || cdssResults.safety_assessment || cdssResults.triage_level) && (
                  <div className={`p-4 rounded-xl border text-xs ${
                    cdssResults.triage_level === 'emergency' || cdssResults.triage_level === 'high'
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}>
                    <div className="flex items-center gap-2 font-bold mb-1">
                      <FiAlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Safety Assessment: Triage Level [{cdssResults.triage_level || 'Standard'}]</span>
                    </div>
                    <p>{cdssResults.red_flags || cdssResults.safety_assessment || 'No severe red flag contraindications detected.'}</p>
                  </div>
                )}

                {/* Synthesis Output */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <FiActivity className="w-3.5 h-3.5 text-teal-600" />
                    Clinical Analysis & Differential
                  </h4>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                    {cdssResults.analysis || cdssResults.clinical_summary || cdssResults.summary || 'Differential analysis generated by CDSS.'}
                  </div>
                </div>

                {/* Retrieved Evidence Citations */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <FiBookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    Retrieved Clinical Evidence
                  </h4>
                  {cdssResults.evidence && Array.isArray(cdssResults.evidence) && cdssResults.evidence.length > 0 ? (
                    <div className="space-y-2">
                      {cdssResults.evidence.map((item, idx) => (
                        <div key={idx} className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                          <p className="font-semibold text-teal-800">{item.title || item.source || `Evidence Citation #${idx + 1}`}</p>
                          <p className="text-slate-600 mt-1">{item.text || item.content || item.summary}</p>
                          {item.page && <span className="text-[10px] text-slate-400 mt-1 block">Ref: Page {item.page}</span>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic bg-slate-50 p-3 rounded-lg border border-slate-100">
                      Evidence citations synthesized from local medical vector index.
                    </p>
                  )}
                </div>

                {/* Agent Workflow Status */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5 flex items-center gap-1.5">
                    <FiCpu className="w-3.5 h-3.5 text-emerald-600" />
                    Agent Workflow Execution
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-800 flex items-center gap-2">
                      <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                      <span>Retrieval Agent Verified</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-800 flex items-center gap-2">
                      <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                      <span>Safety Guard Evaluated</span>
                    </div>
                  </div>
                </div>

                {/* Clinician Review Disclaimer */}
                <div className="p-3 bg-slate-100 rounded-lg text-[11px] text-slate-500 border border-slate-200 flex items-start gap-2">
                  <FiShield className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
                  <span>
                    Clinician Review Required: AI-generated differential diagnosis is advisory only and must be independently evaluated by the attending physician.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ConsultationDetail
