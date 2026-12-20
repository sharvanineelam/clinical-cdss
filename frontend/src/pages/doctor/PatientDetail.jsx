import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  patientsAPI,
  medicalHistoryAPI,
  prescriptionsAPI,
  consultationsAPI,
  reportsAPI,
} from '../../services/api'
import LoadingSpinner from '../../components/LoadingSpinner'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import Badge from '../../components/Badge'
import Modal from '../../components/Modal'
import FormInput from '../../components/FormInput'
import { formatDate, formatDateTime, formatFileSize } from '../../utils/helpers'
import { toast } from 'react-hot-toast'
import {
  FiArrowLeft,
  FiUser,
  FiCalendar,
  FiFolder,
  FiFileText,
  FiCheckCircle,
  FiActivity,
  FiPlus,
  FiDownload,
  FiClock,
  FiAlertCircle,
} from 'react-icons/fi'

export const PatientDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [patient, setPatient] = useState(null)
  const [activeTab, setActiveTab] = useState('history') // history | reports | prescriptions | consultations

  // Sub-resources
  const [historyList, setHistoryList] = useState([])
  const [reportsList, setReportsList] = useState([])
  const [prescriptionsList, setPrescriptionsList] = useState([])
  const [consultationsList, setConsultationsList] = useState([])

  // Modal states
  const [showConsultationModal, setShowConsultationModal] = useState(false)
  const [consultationForm, setConsultationForm] = useState({
    symptoms: '',
    notes: '',
  })
  const [submittingConsultation, setSubmittingConsultation] = useState(false)

  const [showHistoryModal, setShowHistoryModal] = useState(false)
  const [historyForm, setHistoryForm] = useState({
    condition: '',
    diagnosis_date: '',
    status: 'active',
    notes: '',
  })
  const [submittingHistory, setSubmittingHistory] = useState(false)

  const fetchPatientData = async () => {
    setLoading(true)
    setError(null)
    try {
      const pData = await patientsAPI.getPatient(id)
      setPatient(pData)

      // Fetch related data in parallel
      const [histRes, repRes, prescRes, consRes] = await Promise.allSettled([
        medicalHistoryAPI.getForPatient(id),
        reportsAPI.list({ patient_id: id }),
        prescriptionsAPI.getForPatient(id),
        consultationsAPI.list({ patient_id: id }),
      ])

      if (histRes.status === 'fulfilled') {
        const hData = histRes.value
        setHistoryList(Array.isArray(hData) ? hData : hData.items || [])
      }
      if (repRes.status === 'fulfilled') {
        const rData = repRes.value
        setReportsList(Array.isArray(rData) ? rData : rData.items || [])
      }
      if (prescRes.status === 'fulfilled') {
        const prData = prescRes.value
        setPrescriptionsList(Array.isArray(prData) ? prData : prData.items || [])
      }
      if (consRes.status === 'fulfilled') {
        const cData = consRes.value
        setConsultationsList(Array.isArray(cData) ? cData : cData.items || [])
      }
    } catch (err) {
      console.error('Failed to load patient profile:', err)
      setError(err.response?.data?.detail || 'Unable to retrieve complete patient clinical records.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (id) fetchPatientData()
  }, [id])

  const handleCreateConsultation = async (e) => {
    e.preventDefault()
    if (!consultationForm.symptoms.trim()) {
      toast.error('Please describe patient symptoms')
      return
    }

    setSubmittingConsultation(true)
    try {
      const payload = {
        patient_id: Number(id),
        symptoms: consultationForm.symptoms,
        notes: consultationForm.notes,
        status: 'in_progress',
      }
      const newConsultation = await consultationsAPI.create(payload)
      toast.success('Consultation session initialized')
      setShowConsultationModal(false)
      setConsultationForm({ symptoms: '', notes: '' })
      if (newConsultation?.id) {
        navigate(`/doctor/consultations/${newConsultation.id}`)
      } else {
        fetchPatientData()
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to initialize consultation session.')
    } finally {
      setSubmittingConsultation(false)
    }
  }

  const handleAddMedicalHistory = async (e) => {
    e.preventDefault()
    if (!historyForm.condition.trim()) {
      toast.error('Condition name is required')
      return
    }

    setSubmittingHistory(true)
    try {
      await medicalHistoryAPI.create({
        patient_id: Number(id),
        condition: historyForm.condition,
        diagnosis_date: historyForm.diagnosis_date || new Date().toISOString().split('T')[0],
        status: historyForm.status,
        notes: historyForm.notes,
      })
      toast.success('Medical history entry added')
      setShowHistoryModal(false)
      setHistoryForm({ condition: '', diagnosis_date: '', status: 'active', notes: '' })
      // Refresh history
      const histData = await medicalHistoryAPI.getForPatient(id)
      setHistoryList(Array.isArray(histData) ? histData : histData.items || [])
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to add medical history record.')
    } finally {
      setSubmittingHistory(false)
    }
  }

  const handleDownloadReport = async (reportId, filename) => {
    try {
      const blob = await reportsAPI.download(reportId)
      const url = window.URL.createObjectURL(new Blob([blob]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename || `report-${reportId}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      toast.success('Report download started')
    } catch (err) {
      toast.error('Could not download diagnostic file.')
    }
  }

  if (loading) {
    return <LoadingSpinner text="Retrieving comprehensive patient record..." size="lg" />
  }

  if (error || !patient) {
    return <ErrorState message={error || 'Patient record could not be found.'} onRetry={fetchPatientData} />
  }

  return (
    <div className="space-y-6">
      {/* Back button and page title */}
      <div className="flex items-center space-x-3">
        <button
          type="button"
          onClick={() => navigate('/doctor/patients')}
          className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Patient Clinical Chart</h1>
          <p className="text-xs text-slate-500">ID #{patient.id} • Medical Record</p>
        </div>
      </div>

      {/* Patient Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-start sm:items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center font-bold text-2xl flex-shrink-0">
              {(patient.full_name || patient.name || 'P').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900">
                  {patient.full_name || patient.name || 'Unnamed Patient'}
                </h2>
                {patient.blood_group && (
                  <Badge variant="primary" size="sm">
                    Blood: {patient.blood_group}
                  </Badge>
                )}
                <Badge variant={patient.is_active !== false ? 'success' : 'neutral'} size="sm">
                  {patient.is_active !== false ? 'Active' : 'Inactive'}
                </Badge>
              </div>

              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
                <span>DOB: {patient.date_of_birth ? formatDate(patient.date_of_birth) : 'Not recorded'}</span>
                <span>Gender: {patient.gender || 'Not specified'}</span>
                <span>Email: {patient.email || 'N/A'}</span>
                <span>Phone: {patient.phone || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowConsultationModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-sm transition-all"
            >
              <FiPlus className="w-4 h-4" />
              New Consultation
            </button>
            <button
              type="button"
              onClick={() => navigate(`/doctor/prescriptions?patient_id=${id}`)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-sm transition-colors"
            >
              <FiCheckCircle className="w-4 h-4 text-emerald-600" />
              Issue Prescription
            </button>
            <button
              type="button"
              onClick={() => navigate(`/doctor/cdss?patient_id=${id}`)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors"
            >
              <FiActivity className="w-4 h-4 text-teal-600" />
              Run CDSS Analysis
            </button>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-8">
          {[
            { id: 'history', label: 'Medical History', icon: FiFolder, count: historyList.length },
            { id: 'reports', label: 'Diagnostic Reports', icon: FiFileText, count: reportsList.length },
            { id: 'prescriptions', label: 'Prescriptions', icon: FiCheckCircle, count: prescriptionsList.length },
            { id: 'consultations', label: 'Consultations', icon: FiClock, count: consultationsList.length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3.5 px-1 border-b-2 font-medium text-sm inline-flex items-center gap-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-teal-600 text-teal-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                activeTab === tab.id ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Panels */}
      <div>
        {/* Tab 1: Medical History */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-800">Longitudinal Medical History</h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors"
              >
                <FiPlus className="w-3.5 h-3.5" />
                Add Entry
              </button>
            </div>

            {historyList.length === 0 ? (
              <EmptyState
                icon={FiFolder}
                title="No medical history entries"
                description="No pre-existing conditions or medical history documented for this patient."
                actionLabel="Add Medical Condition"
                onAction={() => setShowHistoryModal(true)}
              />
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-sm overflow-hidden">
                {historyList.map((entry) => (
                  <div key={entry.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h4 className="font-semibold text-slate-900">{entry.condition}</h4>
                        <Badge variant={entry.status === 'active' ? 'danger' : entry.status === 'chronic' ? 'warning' : 'success'}>
                          {entry.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Diagnosed: {formatDate(entry.diagnosis_date || entry.created_at)}
                      </p>
                      {entry.notes && (
                        <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Diagnostic Reports */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-800">Diagnostic & Lab Reports</h3>
            {reportsList.length === 0 ? (
              <EmptyState
                icon={FiFileText}
                title="No reports available"
                description="No diagnostic PDF lab results or imaging reports have been uploaded for this patient."
              />
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-sm overflow-hidden">
                {reportsList.map((rep) => (
                  <div key={rep.id} className="p-4 sm:p-5 flex items-center justify-between">
                    <div className="flex items-center space-x-3.5">
                      <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-xs border border-rose-100">
                        PDF
                      </div>
                      <div>
                        <h4 className="font-semibold text-slate-900 text-sm">
                          {rep.filename || rep.title || `Report #${rep.id}`}
                        </h4>
                        <p className="text-xs text-slate-500">
                          Uploaded: {formatDate(rep.created_at || rep.upload_date)} • {formatFileSize(rep.file_size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadReport(rep.id, rep.filename)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-sm transition-colors"
                    >
                      <FiDownload className="w-3.5 h-3.5 text-teal-600" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Prescriptions */}
        {activeTab === 'prescriptions' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-800">Medication & Prescriptions</h3>
              <button
                type="button"
                onClick={() => navigate(`/doctor/prescriptions?patient_id=${id}`)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors"
              >
                <FiPlus className="w-3.5 h-3.5" />
                Write Prescription
              </button>
            </div>

            {prescriptionsList.length === 0 ? (
              <EmptyState
                icon={FiCheckCircle}
                title="No active prescriptions"
                description="No medications have been prescribed to this patient yet."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptionsList.map((presc) => (
                  <div key={presc.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-teal-600">Prescription #{presc.id}</span>
                      <span className="text-xs text-slate-500">{formatDate(presc.created_at || presc.date)}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Diagnosis: {presc.diagnosis || 'General prescription'}</h4>
                      {presc.notes && <p className="text-xs text-slate-500 mt-1">{presc.notes}</p>}
                    </div>

                    {/* Medications list */}
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700">Prescribed Medications:</p>
                      {(presc.medications || []).map((med, idx) => (
                        <div key={idx} className="text-xs bg-slate-50 p-2 rounded-lg border border-slate-100 flex justify-between">
                          <span className="font-medium text-slate-800">{med.name} {med.dosage}</span>
                          <span className="text-slate-500">{med.frequency} • {med.duration}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Consultations */}
        {activeTab === 'consultations' && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-slate-800">Consultation History</h3>
            {consultationsList.length === 0 ? (
              <EmptyState
                icon={FiClock}
                title="No consultations recorded"
                description="Start a consultation to document clinical observations and review CDSS analysis."
                actionLabel="Begin Consultation"
                onAction={() => setShowConsultationModal(true)}
              />
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-sm overflow-hidden">
                {consultationsList.map((cons) => (
                  <div
                    key={cons.id}
                    onClick={() => navigate(`/doctor/consultations/${cons.id}`)}
                    className="p-4 sm:p-5 flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">Consultation #{cons.id}</span>
                        <Badge variant={cons.status === 'completed' ? 'success' : 'warning'}>
                          {cons.status || 'Active'}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 max-w-lg truncate">
                        Symptoms: {cons.symptoms || 'General clinical visit'}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Recorded on {formatDateTime(cons.created_at || cons.date)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-teal-600">Open Session →</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: New Consultation */}
      <Modal
        isOpen={showConsultationModal}
        onClose={() => setShowConsultationModal(false)}
        title="Start New Clinical Consultation"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowConsultationModal(false)}
              className="clinical-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateConsultation}
              disabled={submittingConsultation}
              className="clinical-btn-primary"
            >
              {submittingConsultation ? 'Initializing...' : 'Start Consultation Session'}
            </button>
          </>
        }
      >
        <form onSubmit={handleCreateConsultation} className="space-y-4">
          <p className="text-xs text-slate-500">
            Document patient chief complaint and initial observations. You can run automated CDSS diagnostic analysis right after starting.
          </p>
          <FormInput
            label="Chief Complaints / Symptoms"
            name="symptoms"
            type="textarea"
            rows={4}
            placeholder="e.g. Sharp chest pain radiating to left arm for 2 hours, shortness of breath, mild diaphoresis..."
            value={consultationForm.symptoms}
            onChange={(e) => setConsultationForm((prev) => ({ ...prev, symptoms: e.target.value }))}
            required
          />
          <FormInput
            label="Initial Clinical Notes (Optional)"
            name="notes"
            type="textarea"
            rows={2}
            placeholder="Preliminary observations, vital signs check, or patient history context..."
            value={consultationForm.notes}
            onChange={(e) => setConsultationForm((prev) => ({ ...prev, notes: e.target.value }))}
          />
        </form>
      </Modal>

      {/* Modal: Add Medical History */}
      <Modal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Add Pre-existing Condition"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowHistoryModal(false)}
              className="clinical-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddMedicalHistory}
              disabled={submittingHistory}
              className="clinical-btn-primary"
            >
              {submittingHistory ? 'Saving...' : 'Save Condition'}
            </button>
          </>
        }
      >
        <form onSubmit={handleAddMedicalHistory} className="space-y-4">
          <FormInput
            label="Medical Condition / Disease"
            name="condition"
            placeholder="e.g. Type 2 Diabetes Mellitus, Hypertension"
            value={historyForm.condition}
            onChange={(e) => setHistoryForm((prev) => ({ ...prev, condition: e.target.value }))}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <FormInput
              label="Diagnosis Date"
              name="diagnosis_date"
              type="date"
              value={historyForm.diagnosis_date}
              onChange={(e) => setHistoryForm((prev) => ({ ...prev, diagnosis_date: e.target.value }))}
            />
            <FormInput
              label="Status"
              name="status"
              type="select"
              value={historyForm.status}
              onChange={(e) => setHistoryForm((prev) => ({ ...prev, status: e.target.value }))}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'chronic', label: 'Chronic' },
                { value: 'resolved', label: 'Resolved' },
              ]}
            />
          </div>
          <FormInput
            label="Clinical Notes / Treatment History"
            name="notes"
            type="textarea"
            rows={3}
            placeholder="e.g. Managed on Metformin 500mg BID, regular HbA1c monitoring..."
            value={historyForm.notes}
            onChange={(e) => setHistoryForm((prev) => ({ ...prev, notes: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  )
}

export default PatientDetail
