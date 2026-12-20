import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { patientsAPI } from '../../services/api'
import FormInput from '../../components/FormInput'
import Badge from '../../components/Badge'
import LoadingSpinner from '../../components/LoadingSpinner'
import { toast } from 'react-hot-toast'
import {
  FiActivity,
  FiAlertTriangle,
  FiShield,
  FiCalendar,
  FiCheckCircle,
  FiInfo,
  FiClock,
  FiFileText,
  FiUser,
  FiBookOpen,
  FiCpu,
  FiArrowRight,
} from 'react-icons/fi'

/**
 * Cleanly sanitize raw strings, Python dict string representations, or escaped newlines.
 */
const sanitizeClinicalText = (text) => {
  if (!text) return ''
  if (typeof text !== 'string') {
    if (typeof text === 'object') {
      return text.narrative || text.summary || text.analysis_text || text.recommendations || ''
    }
    return String(text)
  }

  let cleaned = text.trim()

  // If it looks like a serialized Python dict string "{'patient_id': ..., 'narrative': '...'}"
  if (cleaned.startsWith('{') && (cleaned.includes("'narrative'") || cleaned.includes('"narrative"'))) {
    const match = cleaned.match(/['"]narrative['"]\s*:\s*['"]([\s\S]*?)['"]\s*,\s*['"][a-zA-Z_]+['"]\s*:/) ||
                  cleaned.match(/['"]narrative['"]\s*:\s*['"]([\s\S]*?)['"]\s*}/)
    if (match && match[1]) {
      cleaned = match[1]
    }
  }

  // Unescape escaped newline and tab sequences
  cleaned = cleaned.replace(/\\n/g, '\n').replace(/\\r/g, '').replace(/\\t/g, ' ')

  return cleaned.trim()
}

/**
 * Normalize and parse backend API response into structured clinical sections.
 */
const parseSymptomResponse = (response, inputData) => {
  if (!response) return null

  const analysis = response.analysis || response.cdss_result || response

  // Patient Info
  const patientInfo = analysis.patient_info || {}
  const patientName = patientInfo.name || 'Patient'
  const patientGender = patientInfo.gender || 'Unspecified'
  const patientBlood = patientInfo.blood_group || 'Unknown'
  const patientAllergies = patientInfo.allergies || 'None recorded'
  const medicalHistory = Array.isArray(patientInfo.medical_history)
    ? patientInfo.medical_history
    : []

  // Symptoms & Extraction
  const reportedSymptoms = inputData.symptoms || analysis.reported_symptoms || response.symptoms || ''
  let extractedSymptoms = []
  if (Array.isArray(analysis.extracted_symptoms) && analysis.extracted_symptoms.length > 0) {
    extractedSymptoms = analysis.extracted_symptoms
  } else if (reportedSymptoms) {
    // Fallback extraction
    extractedSymptoms = reportedSymptoms
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 1)
  }

  // Deduplicate symptoms from extracted findings
  extractedSymptoms = Array.from(new Set(extractedSymptoms.map((s) => s.toLowerCase()))).map(
    (low) => extractedSymptoms.find((s) => s.toLowerCase() === low) || low
  )

  // Duration & Severity
  const duration = inputData.duration || analysis.duration || '1-3 days'
  const patientReportedSeverity = (inputData.severity || analysis.patient_reported_severity || 'moderate').toLowerCase()
  const systemAssessedSeverity = (analysis.system_assessed_severity || analysis.estimated_severity || patientReportedSeverity).toLowerCase()

  // Safety & Triage
  const safety = analysis.safety_assessment || {}
  const triageLevel = (analysis.triage_level || safety.triage_level || 'standard').toLowerCase()
  let redFlags = []
  if (Array.isArray(analysis.red_flags)) {
    redFlags = analysis.red_flags
  } else if (typeof analysis.red_flags === 'string' && analysis.red_flags.trim()) {
    redFlags = analysis.red_flags.split(';').map((s) => s.trim()).filter(Boolean)
  } else if (Array.isArray(safety.red_flags)) {
    redFlags = safety.red_flags
  }

  const escalationGuidance =
    analysis.escalation_guidance ||
    safety.escalation_guidance ||
    (triageLevel === 'emergency'
      ? 'Emergency red flags detected. Immediate emergency department evaluation or 911/112 activation required.'
      : 'Standard clinical priority. Routine consultation and diagnostic evaluation recommended.')

  // Preliminary Considerations
  let preliminaryConsiderations = sanitizeClinicalText(
    analysis.preliminary_considerations ||
    analysis.clinical_analysis?.analysis_text ||
    analysis.summary ||
    response.ai_recommendation ||
    ''
  )

  // Filter out redundant narrative header blocks from considerations if already present
  if (preliminaryConsiderations.includes('CLINICAL DECISION SUPPORT SUMMARY') || preliminaryConsiderations.includes('CLINICAL GUIDANCE ASSESSMENT SUMMARY')) {
    const parts = preliminaryConsiderations.split(/3\.\s*PRELIMINARY CLINICAL CONSIDERATIONS:?/i)
    if (parts.length > 1) {
      preliminaryConsiderations = parts[1].split(/4\.\s*RELEVANT EVIDENCE GROUNDING:?/i)[0].trim()
    }
  }

  // Recommended Next Steps
  let nextSteps = []
  if (Array.isArray(analysis.recommended_next_steps) && analysis.recommended_next_steps.length > 0) {
    nextSteps = analysis.recommended_next_steps
  } else if (triageLevel === 'emergency') {
    nextSteps = [
      'Seek IMMEDIATE emergency medical care at the nearest emergency department or call 911 / 112.',
      'Do NOT drive yourself if experiencing chest pain, severe shortness of breath, or dizziness.',
      'Notify attending medical providers of your symptoms, current medications, and known allergies.',
    ]
  } else {
    nextSteps = [
      'Schedule a formal consultation with a certified doctor to evaluate these symptoms.',
      'Monitor your symptoms closely; seek immediate medical attention if warning signs worsen.',
      'Stay well-hydrated, rest, and keep a log of symptom onset and temperature changes.',
    ]
  }

  // RAG Evidence & Sources
  const evidenceData = analysis.evidence || {}
  const rawChunks = analysis.evidence_chunks || evidenceData.chunks || []
  const chunks = Array.isArray(rawChunks) ? rawChunks : []
  const rawSources = analysis.evidence_sources || evidenceData.sources || []
  const sources = Array.isArray(rawSources) ? rawSources : []
  const hasEvidence = chunks.length > 0

  // LLM Status
  const llmUsed = Boolean(analysis.llm_used)
  const llmStatus = analysis.llm_status || (llmUsed ? 'online' : 'offline_fallback')

  // Disclaimer
  const disclaimer =
    analysis.disclaimer ||
    'This AI-assisted tool is for general health guidance and education only. It does NOT provide a medical diagnosis or treatment plan. If you are experiencing an emergency, please call your local emergency services (911 / 112) immediately.'

  return {
    patientName,
    patientGender,
    patientBlood,
    patientAllergies,
    medicalHistory,
    reportedSymptoms,
    extractedSymptoms,
    duration,
    patientReportedSeverity,
    systemAssessedSeverity,
    triageLevel,
    redFlags,
    escalationGuidance,
    preliminaryConsiderations,
    nextSteps,
    chunks,
    sources,
    hasEvidence,
    llmUsed,
    llmStatus,
    disclaimer,
  }
}

export const SymptomChecker = () => {
  const [symptoms, setSymptoms] = useState('')
  const [duration, setDuration] = useState('1-3 days')
  const [severity, setSeverity] = useState('mild')
  const [loading, setLoading] = useState(false)
  const [parsedResult, setParsedResult] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!symptoms.trim()) {
      toast.error('Please describe the symptoms you are experiencing')
      return
    }

    setLoading(true)
    setParsedResult(null)

    const payload = {
      symptoms: symptoms.trim(),
      severity: severity,
      duration: duration,
    }

    try {
      const response = await patientsAPI.submitSymptoms(payload)
      const parsed = parseSymptomResponse(response, payload)
      setParsedResult(parsed)
      toast.success('Clinical guidance generated successfully')
    } catch (err) {
      console.error('Failed to submit symptoms:', err)
      toast.error(err.response?.data?.detail || 'Unable to process symptom assessment.')
    } finally {
      setLoading(false)
    }
  }

  const getSeverityBadgeVariant = (sev) => {
    switch (sev) {
      case 'severe':
        return 'danger'
      case 'moderate':
        return 'warning'
      case 'mild':
      default:
        return 'success'
    }
  }

  const getTriageBadgeVariant = (lvl) => {
    switch (lvl) {
      case 'emergency':
        return 'danger'
      case 'urgent':
      case 'high':
        return 'warning'
      case 'standard':
      case 'routine':
      default:
        return 'success'
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <FiActivity className="w-6 h-6 text-teal-600" />
          AI Symptom Checker & Clinical Guidance
        </h1>
        <p className="text-sm text-slate-500">
          Evidence-based clinical decision support powered by multi-agent RAG workflow
        </p>
      </div>

      {/* Prominent Medical Disclaimer Banner */}
      <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-xl shadow-sm">
        <div className="flex items-start space-x-3">
          <FiAlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <span className="font-bold block mb-0.5 text-amber-950 uppercase tracking-wide">
              Medical Notice & Non-Diagnostic Disclaimer
            </span>
            This AI-assisted tool is for general health guidance and clinician decision support only.
            It does NOT provide a definitive diagnosis or medical prescription. If you are experiencing
            chest pain, severe shortness of breath, sudden weakness, or any acute emergency, please call
            emergency services (911 / 112) immediately.
          </div>
        </div>
      </div>

      {/* Input Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormInput
            label="What symptoms are you experiencing?"
            name="symptoms"
            type="textarea"
            rows={4}
            placeholder="Describe what you feel (e.g. Mild headache, dry cough, slight nasal congestion, feeling tired)..."
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="How long have you had these symptoms?"
              name="duration"
              type="select"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              options={[
                { value: 'Less than 24 hours', label: 'Less than 24 hours' },
                { value: '1-3 days', label: '1 - 3 days' },
                { value: '4-7 days', label: '4 - 7 days' },
                { value: '1-2 weeks', label: '1 - 2 weeks' },
                { value: 'More than 2 weeks', label: 'More than 2 weeks' },
              ]}
            />

            <FormInput
              label="Patient-Reported Severity"
              name="severity"
              type="select"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              options={[
                { value: 'mild', label: 'Mild (Noticeable but does not disrupt daily life)' },
                { value: 'moderate', label: 'Moderate (Interferes with normal routine)' },
                { value: 'severe', label: 'Severe (Significant distress or limitation)' },
              ]}
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  <span>Evaluating Symptoms with Multi-Agent CDSS...</span>
                </>
              ) : (
                <>
                  <FiActivity className="w-4 h-4" />
                  <span>Analyze Symptoms</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Structured Clinical Guidance Results */}
      {parsedResult && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden divide-y divide-slate-100">
          {/* Result Header & Status Banner */}
          <div className="p-6 bg-gradient-to-r from-teal-50/70 via-white to-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold">
                  <FiCheckCircle className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Clinical Assessment & Guidance Report
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Generated via LangGraph Multi-Agent CDSS Pipeline & Evidence Verification
              </p>
            </div>

            {/* AI Engine Status Pill */}
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                <FiCpu className="w-3.5 h-3.5 text-teal-600" />
                {parsedResult.llmUsed
                  ? 'AI Engine: LLaMA-3 (Online)'
                  : 'AI Engine: Deterministic Clinical Rules (Fallback Active)'}
              </span>
            </div>
          </div>

          {/* Section 1: Patient Information */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiUser className="w-4 h-4 text-teal-600" />
              1. Patient Information
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">Patient Name</span>
                <span className="font-semibold text-slate-900">{parsedResult.patientName}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Gender</span>
                <span className="font-semibold text-slate-900 capitalize">{parsedResult.patientGender}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Blood Group</span>
                <span className="font-semibold text-slate-900">{parsedResult.patientBlood}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Known Allergies</span>
                <span className="font-semibold text-slate-900">{parsedResult.patientAllergies}</span>
              </div>
              {parsedResult.medicalHistory.length > 0 && (
                <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200">
                  <span className="text-slate-500 block mb-1">Recorded Medical History:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {parsedResult.medicalHistory.map((h, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-xs"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Reported Symptoms */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiFileText className="w-4 h-4 text-teal-600" />
              2. Reported Symptoms
            </h3>
            <div className="p-4 bg-teal-50/40 rounded-xl border border-teal-100 text-sm text-slate-800">
              <p className="font-medium text-slate-900 leading-relaxed italic">
                "{parsedResult.reportedSymptoms}"
              </p>
              {parsedResult.extractedSymptoms.length > 0 && (
                <div className="mt-3 pt-3 border-t border-teal-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-teal-900">Extracted Clinical Findings:</span>
                  {parsedResult.extractedSymptoms.map((symp, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-teal-800 border border-teal-200 shadow-2xs"
                    >
                      {symp}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Duration and Severity */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiClock className="w-4 h-4 text-teal-600" />
              3. Duration and Severity Assessment
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block mb-1">Symptom Duration</span>
                <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <FiClock className="w-4 h-4 text-teal-600" />
                  {parsedResult.duration}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block mb-1">Patient-Reported Severity</span>
                <div className="mt-1">
                  <Badge variant={getSeverityBadgeVariant(parsedResult.patientReportedSeverity)}>
                    {parsedResult.patientReportedSeverity.toUpperCase()}
                  </Badge>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block mb-1">System-Assessed Severity</span>
                <div className="mt-1 flex items-center gap-2">
                  <Badge variant={getSeverityBadgeVariant(parsedResult.systemAssessedSeverity)}>
                    {parsedResult.systemAssessedSeverity.toUpperCase()}
                  </Badge>
                  {parsedResult.systemAssessedSeverity === parsedResult.patientReportedSeverity ? (
                    <span className="text-xs text-emerald-700 font-medium">Matches report</span>
                  ) : (
                    <span className="text-xs text-amber-700 font-medium">Heuristic adjusted</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Safety / Triage Assessment */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiShield className="w-4 h-4 text-teal-600" />
              4. Safety & Triage Assessment
            </h3>

            <div
              className={`p-4 rounded-xl border ${
                parsedResult.triageLevel === 'emergency'
                  ? 'bg-rose-50 border-rose-300 text-rose-950'
                  : parsedResult.triageLevel === 'urgent'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-current/20">
                <span className="font-bold flex items-center gap-2 text-sm">
                  <FiAlertTriangle className="w-4 h-4" />
                  Triage Priority: {parsedResult.triageLevel.toUpperCase()}
                </span>
                <Badge variant={getTriageBadgeVariant(parsedResult.triageLevel)}>
                  {parsedResult.triageLevel.toUpperCase()} PRIORITY
                </Badge>
              </div>

              {parsedResult.redFlags.length > 0 ? (
                <div className="space-y-1 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider block text-rose-900">
                    Warning Signs / Red Flags Detected:
                  </span>
                  <ul className="list-disc list-inside text-xs font-semibold text-rose-900 space-y-0.5">
                    {parsedResult.redFlags.map((flag, idx) => (
                      <li key={idx}>{flag}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-emerald-800 font-medium mb-1">
                  ✓ No emergency red flag symptoms detected in initial rule-based screening.
                </p>
              )}

              <p className="text-xs leading-relaxed font-medium mt-1">
                <span className="font-bold">Guidance: </span>
                {parsedResult.escalationGuidance}
              </p>
            </div>
          </div>

          {/* Section 5: Preliminary Clinical Considerations */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiActivity className="w-4 h-4 text-teal-600" />
              5. Preliminary Clinical Considerations
            </h3>
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-line font-sans">
              {parsedResult.preliminaryConsiderations ||
                'CDSS assessment completed. No abnormal acute considerations identified. Scheduled consultation with treating physician recommended.'}
            </div>
          </div>

          {/* Section 6: Recommended Next Steps */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiCheckCircle className="w-4 h-4 text-teal-600" />
              6. Recommended Next Steps
            </h3>
            <div className="bg-teal-50/50 p-5 rounded-xl border border-teal-100 space-y-3">
              <ul className="space-y-2">
                {parsedResult.nextSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-800 leading-normal">
                    <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-2xs flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="font-medium">{step}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-3 border-t border-teal-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-teal-900 font-medium">
                  Ready to consult with a certified medical practitioner?
                </span>
                <Link
                  to="/patient/appointments"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all whitespace-nowrap self-start sm:self-auto"
                >
                  <FiCalendar className="w-3.5 h-3.5" />
                  Schedule Doctor Appointment
                </Link>
              </div>
            </div>
          </div>

          {/* Section 7: Relevant RAG Evidence and Sources */}
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 uppercase tracking-wide text-xs text-teal-800">
              <FiBookOpen className="w-4 h-4 text-teal-600" />
              7. Relevant RAG Evidence and Sources
            </h3>

            {parsedResult.hasEvidence ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Retrieved <strong>{parsedResult.chunks.length}</strong> evidence chunk(s) from{' '}
                  <strong>{parsedResult.sources.length}</strong> institutional guideline document(s):
                </p>
                <div className="space-y-2">
                  {parsedResult.chunks.map((chunk, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1 hover:border-teal-200 transition-colors"
                    >
                      <div className="flex items-center justify-between text-teal-800 font-bold">
                        <span>Doc: {chunk.source_document || `Guideline #${idx + 1}`}</span>
                        {chunk.score !== undefined && (
                          <span className="text-2xs px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                            Score: {Number(chunk.score).toFixed(3)}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-700 italic leading-relaxed">
                        "{chunk.text || chunk.content}"
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-1">
                <div className="flex items-center gap-2 text-slate-800 font-semibold">
                  <FiInfo className="w-4 h-4 text-slate-500" />
                  No supporting documents were retrieved from the medical knowledge repository.
                </div>
                <p className="text-slate-500 text-xs">
                  The local clinical vector repository currently contains no indexed literature matching these specific symptom keywords. Guidance has fallen back to verified deterministic safety guidelines.
                </p>
              </div>
            )}
          </div>

          {/* Section 8: Medical Disclaimer */}
          <div className="p-6 bg-slate-50/70 text-xs text-slate-500 leading-relaxed border-t border-slate-100">
            <span className="font-bold text-slate-700 block mb-1">
              8. Mandatory Medical Disclaimer & Compliance Notice:
            </span>
            <p>{parsedResult.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default SymptomChecker
