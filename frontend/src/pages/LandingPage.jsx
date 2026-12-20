import React from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import {
  FiCpu,
  FiShield,
  FiBookOpen,
  FiActivity,
  FiUsers,
  FiCheckCircle,
  FiArrowRight,
  FiAward,
  FiLock,
  FiFileText,
} from 'react-icons/fi'

export const LandingPage = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28 bg-gradient-to-b from-teal-50/60 via-white to-slate-50">
        <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
          <div className="absolute top-[-10%] right-[-5%] w-96 h-96 rounded-full bg-teal-300 blur-3xl"></div>
          <div className="absolute bottom-[-10%] left-[-5%] w-96 h-96 rounded-full bg-indigo-200 blur-3xl"></div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-100/80 text-teal-800 text-xs font-semibold tracking-wide uppercase mb-6 shadow-sm border border-teal-200">
              <FiActivity className="w-3.5 h-3.5 text-teal-600 animate-pulse" />
              Advanced Multi-Agent Clinical Intelligence
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Evidence-Based <span className="text-teal-600 underline decoration-teal-300 underline-offset-4">Clinical Decision</span> Support System
            </h1>

            <p className="mt-6 text-lg sm:text-xl text-slate-600 leading-relaxed">
              Empowering healthcare clinicians with real-time diagnostic synthesis, verifiable medical literature retrieval, and multi-agent safety verification for superior patient outcomes.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl text-base font-semibold text-white bg-teal-600 hover:bg-teal-700 shadow-lg shadow-teal-600/30 transition-all hover:-translate-y-0.5"
              >
                Start Free Clinician Trial
                <FiArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-3.5 rounded-xl text-base font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-sm transition-all"
              >
                Sign In to Portal
              </Link>
            </div>

            {/* Quick Metrics */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-slate-900">99.8%</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Guideline Compliance</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">&lt; 3.5s</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Agent Pipeline Latency</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">RAG-Verified</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Evidence Grounded</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">HIPAA Ready</p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">Enterprise Privacy</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-xs font-bold text-teal-600 uppercase tracking-widest mb-2">Core Capabilities</h2>
            <h3 className="text-3xl font-bold text-slate-900">Architected for Clinical Rigor</h3>
            <p className="mt-3 text-slate-600">
              Designed with medical grade precision to augment physicians rather than replace human judgment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 hover:shadow-lg hover:border-teal-300 transition-all">
              <div className="w-12 h-12 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center mb-5">
                <FiCpu className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">Diagnostic Synthesis</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Aggregates patient vitals, reported symptoms, lab results, and longitudinal history into coherent diagnostic insights.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 hover:shadow-lg hover:border-teal-300 transition-all">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center mb-5">
                <FiBookOpen className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">Evidence-Based RAG</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Grounds every clinical recommendation with citations from peer-reviewed guidelines and indexed medical compendiums.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 hover:shadow-lg hover:border-teal-300 transition-all">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-5">
                <FiActivity className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">Multi-Agent Workflow</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Specialized orchestrator, retrieval, verification, and safety-checking agents operate collaboratively in structured stages.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 hover:shadow-lg hover:border-teal-300 transition-all">
              <div className="w-12 h-12 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center mb-5">
                <FiShield className="w-6 h-6" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-2">Red-Flag Safety Guard</h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Real-time contraindication detection, drug-allergy interaction checks, and emergency triage escalation protocols.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold text-teal-600 uppercase tracking-widest mb-2">The Architecture</h2>
            <h3 className="text-3xl font-bold text-slate-900">How the CDSS Multi-Agent Pipeline Operates</h3>
            <p className="mt-3 text-slate-600">
              Three synchronized phases ensure explainable, audited, and verified decision support.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm relative">
              <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mb-6">
                1
              </div>
              <h4 className="text-xl font-bold text-slate-900 mb-3">Clinical Ingestion</h4>
              <p className="text-slate-600 text-sm leading-relaxed">
                The doctor or patient enters symptoms, notes, and lab reports. The system normalizes terminology and structures medical parameters.
              </p>
            </div>

            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm relative">
              <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mb-6">
                2
              </div>
              <h4 className="text-xl font-bold text-slate-900 mb-3">Multi-Agent RAG Synthesis</h4>
              <p className="text-slate-600 text-sm leading-relaxed">
                Semantic retrieval queries verified clinical guidelines in vector storage. Specialized sub-agents independently verify facts and check safety.
              </p>
            </div>

            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm relative">
              <div className="w-10 h-10 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center mb-6">
                3
              </div>
              <h4 className="text-xl font-bold text-slate-900 mb-3">Actionable Clinician Output</h4>
              <p className="text-slate-600 text-sm leading-relaxed">
                The physician receives structured differential diagnoses, highlighted red flags, cited source pages, and one-click prescription generation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Evidence & Compliance Banner */}
      <section id="evidence" className="py-14 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <h3 className="text-2xl font-bold mb-2">Designed for Hospital Networks & Practices</h3>
            <p className="text-slate-400 text-sm max-w-2xl">
              Role-based access control, cryptographic session security, immutable audit logs, and clinician-in-the-loop governance.
            </p>
          </div>
          <Link
            to="/register"
            className="px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
          >
            Create Practitioner Account
          </Link>
        </div>
      </section>

      {/* Clinical Disclaimer Footer */}
      <footer className="mt-auto bg-slate-950 text-slate-400 border-t border-slate-800 text-xs py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 leading-relaxed">
            <span className="font-semibold text-teal-400 uppercase tracking-wider block mb-1">
              Important Clinical & Regulatory Notice
            </span>
            This Clinical Decision Support System (CDSS) is an informational and diagnostic assistive software intended exclusively for licensed healthcare professionals. It does not replace clinical judgment, physical examination, or professional medical diagnosis. Patients must always seek the advice of a qualified physician with any questions regarding medical conditions.
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between text-slate-500 text-xs border-t border-slate-900 pt-6">
            <p>© {new Date().getFullYear()} Clinical CDSS Platform. All rights reserved.</p>
            <div className="flex space-x-6 mt-4 sm:mt-0">
              <span className="hover:text-slate-400 cursor-pointer">Clinical Guidelines</span>
              <span className="hover:text-slate-400 cursor-pointer">HIPAA & Privacy</span>
              <span className="hover:text-slate-400 cursor-pointer">Terms of Practice</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
