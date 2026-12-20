import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Badge from '../components/Badge'
import LoadingSpinner from '../components/LoadingSpinner'
import EmptyState from '../components/EmptyState'
import MyAppointments from '../pages/patient/MyAppointments'
import SymptomChecker from '../pages/patient/SymptomChecker'
import LoginPage from '../pages/LoginPage'
import KnowledgeBase from '../pages/doctor/KnowledgeBase'
import { AuthProvider } from '../contexts/AuthContext'
import { doctorsAPI, appointmentsAPI, patientsAPI, knowledgeAPI } from '../services/api'

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    doctorsAPI: {
      ...actual.doctorsAPI,
      getDoctors: vi.fn(),
    },
    appointmentsAPI: {
      ...actual.appointmentsAPI,
      list: vi.fn(),
      create: vi.fn(),
      cancel: vi.fn(),
    },
    patientsAPI: {
      ...actual.patientsAPI,
      submitSymptoms: vi.fn(),
    },
    knowledgeAPI: {
      ...actual.knowledgeAPI,
      list: vi.fn(),
      search: vi.fn(),
      upload: vi.fn(),
      process: vi.fn(),
    },
  }
})

describe('UI Component Unit Tests', () => {
  it('renders Badge with correct text and variant', () => {
    render(<Badge variant="success">Active Status</Badge>)
    const badge = screen.getByText('Active Status')
    expect(badge).toBeInTheDocument()
  })

  it('renders LoadingSpinner with custom text message', () => {
    render(<LoadingSpinner text="Connecting to clinical database..." />)
    expect(screen.getByText('Connecting to clinical database...')).toBeInTheDocument()
  })

  it('renders EmptyState with title and description', () => {
    render(
      <EmptyState
        title="No Consultation Records"
        description="Patient has no past consultations."
      />
    )
    expect(screen.getByText('No Consultation Records')).toBeInTheDocument()
    expect(screen.getByText('Patient has no past consultations.')).toBeInTheDocument()
  })

  it('renders dynamically fetched registered doctors in MyAppointments dropdown', async () => {
    appointmentsAPI.list.mockResolvedValue([])
    doctorsAPI.getDoctors.mockResolvedValue([
      {
        id: 7,
        user_id: 12,
        full_name: 'Dr. Priya Sharma',
        specialization: 'Cardiology',
        user: { full_name: 'Dr. Priya Sharma', is_active: true },
      },
    ])

    render(<MyAppointments />)

    const bookBtn = await screen.findByRole('button', { name: /book your first appointment/i })
    fireEvent.click(bookBtn)

    await waitFor(() => {
      expect(screen.getByText('Dr. Priya Sharma (Cardiology)')).toBeInTheDocument()
    })
  })

  it('renders structured clinical guidance sections in SymptomChecker without raw dict output', async () => {
    patientsAPI.submitSymptoms.mockResolvedValue({
      id: 101,
      symptoms: 'Mild sore throat and dry cough',
      analysis: {
        patient_info: {
          name: 'John Doe',
          gender: 'male',
          blood_group: 'O+',
          allergies: 'None recorded',
          medical_history: [],
        },
        reported_symptoms: 'Mild sore throat and dry cough',
        extracted_symptoms: ['Mild sore throat and dry cough'],
        duration: '1-3 days',
        patient_reported_severity: 'mild',
        system_assessed_severity: 'mild',
        triage_level: 'standard',
        red_flags: [],
        escalation_guidance: 'Standard clinical priority. Routine consultation recommended.',
        preliminary_considerations: 'Possible mild upper respiratory viral irritation.',
        recommended_next_steps: ['Schedule an appointment with a certified clinician.'],
        evidence_chunks: [],
        evidence_sources: [],
        has_evidence: false,
        llm_used: false,
        llm_status: 'offline_fallback',
        disclaimer: 'Not a medical diagnosis.',
      },
    })

    render(
      <MemoryRouter>
        <SymptomChecker />
      </MemoryRouter>
    )

    const textarea = screen.getByPlaceholderText(/Describe what you feel/i)
    fireEvent.change(textarea, { target: { value: 'Mild sore throat and dry cough' } })

    const submitBtn = screen.getByRole('button', { name: /analyze symptoms/i })
    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(screen.getByText('1. Patient Information')).toBeInTheDocument()
      expect(screen.getByText('2. Reported Symptoms')).toBeInTheDocument()
      expect(screen.getByText('3. Duration and Severity Assessment')).toBeInTheDocument()
      expect(screen.getByText('4. Safety & Triage Assessment')).toBeInTheDocument()
      expect(screen.getByText('5. Preliminary Clinical Considerations')).toBeInTheDocument()
      expect(screen.getByText('6. Recommended Next Steps')).toBeInTheDocument()
      expect(screen.getByText('7. Relevant RAG Evidence and Sources')).toBeInTheDocument()
      expect(screen.getByText('No supporting documents were retrieved from the medical knowledge repository.')).toBeInTheDocument()
      expect(screen.getByText(/8\. Mandatory Medical Disclaimer/i)).toBeInTheDocument()
      expect(screen.getByText('Matches report')).toBeInTheDocument()
    })
  })

  it('opens and closes Help Desk modal on LoginPage', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    )

    const helpBtn = screen.getByRole('button', { name: /help desk/i })
    fireEvent.click(helpBtn)

    expect(screen.getByText('Clinical CDSS Help Desk & Support')).toBeInTheDocument()
    expect(screen.getByText('support-demo@clinical-cdss.local')).toBeInTheDocument()

    // Submit support issue form
    fireEvent.change(screen.getByPlaceholderText('Your email address'), {
      target: { value: 'user@cdss.local' },
    })
    fireEvent.change(screen.getByPlaceholderText('Describe the error message or issue...'), {
      target: { value: 'Unable to sign in after resetting password.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /submit support request/i }))
    expect(screen.getByText(/Support Request Recorded/i)).toBeInTheDocument()

    const closeBtn = screen.getByRole('button', { name: /^close$/i })
    fireEvent.click(closeBtn)

    await waitFor(() => {
      expect(screen.queryByText('Clinical CDSS Help Desk & Support')).not.toBeInTheDocument()
    })
  })

  it('renders indexed documents and semantic search results in Doctor KnowledgeBase', async () => {
    knowledgeAPI.list.mockResolvedValue([
      {
        id: 1,
        filename: 'abc_CDC_Hypertension_Treatment_Protocol.pdf',
        original_filename: 'CDC_Hypertension_Treatment_Protocol.pdf',
        description: 'US CDC Hypertension Protocol',
        file_size: 102400,
        chunk_count: 14,
        status: 'processed',
        processed_date: '2026-12-10T05:00:00Z',
      },
    ])
    knowledgeAPI.search.mockResolvedValue({
      query: 'hypertension',
      has_results: true,
      total_results: 1,
      chunks: [
        {
          text: 'Blood pressure target < 140/90 mmHg for most adults.',
          source_document: 'CDC_Hypertension_Treatment_Protocol.pdf',
          page_number: 1,
          chunk_index: 0,
          relevance_score: 0.892,
        },
      ],
      sources: ['CDC_Hypertension_Treatment_Protocol.pdf'],
    })

    render(<KnowledgeBase />)

    expect(await screen.findByText('CDC_Hypertension_Treatment_Protocol.pdf')).toBeInTheDocument()

    const input = screen.getByPlaceholderText(/Search clinical guidelines/i)
    fireEvent.change(input, { target: { value: 'hypertension' } })
    fireEvent.click(screen.getByRole('button', { name: /search evidence/i }))

    await waitFor(() => {
      expect(screen.getByText(/Source: CDC_Hypertension_Treatment_Protocol\.pdf/i)).toBeInTheDocument()
      expect(screen.getByText(/Blood pressure target < 140\/90 mmHg/i)).toBeInTheDocument()
    })

    // Open Upload Clinical Document modal
    fireEvent.click(screen.getByRole('button', { name: /upload clinical document/i }))
    expect(screen.getByText(/Select PDF Document/i)).toBeInTheDocument()
    expect(screen.getByText(/Clinical Category/i)).toBeInTheDocument()
    expect(screen.getByText(/Source \/ Reference Information/i)).toBeInTheDocument()
  })
})
