import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, FilePlus2, Lock, ArrowRight, CheckCircle2, Radar, Coins, Scale } from 'lucide-react';
import { motion } from 'framer-motion';

export const LandingPortalChoice: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-navy-900 text-white border-b border-navy-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600/20 border border-teal-500/40 flex items-center justify-center text-teal-400">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-wide">PROJECT VIGIL</h1>
              <p className="text-xs text-slate-300">Tamil Nadu Police Hackathon 2026–2027 · PS2</p>
            </div>
          </div>
          <span className="text-xs px-3 py-1 rounded-full bg-teal-900/60 border border-teal-500/40 text-teal-200">
            Demonstration Environment — Fictional Data Only
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-6 py-12 w-full">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-semibold mb-4">
            Agentic AI for Cyber Patrolling & Digital Intelligence
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight mb-3">
            One Complaint. Connected Intelligence. Smarter Investigations.
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            VIGIL coordinates specialized AI agents under authorized Tamil Nadu Police supervision to analyze multilingual complaints,
            conduct passive cyber patrolling, trace UPI and EXPLOITX cryptocurrency flows, challenge false positives with counter-evidence,
            and preserve SHA-256 verifiable digital evidence.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6 mb-10">
          {/* Portal A */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="vigil-card p-6 flex flex-col justify-between hover:border-teal-500/60 transition"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center mb-4">
                <FilePlus2 className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1">Portal A</div>
              <h3 className="text-xl font-bold text-navy-900 mb-2">Citizen Complaint Intake & Tracker</h3>
              <p className="text-sm text-slate-600 mb-4">
                Submit a cybercrime report in English, Tamil (தமிழ்), or Tanglish with payment references, website URLs,
                crypto wallets, and supporting screenshots. Receive an instant acknowledgement number and live status tracker.
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 mb-5">
                Supplementary intake & hackathon demonstration interface only — not an official government portal or replacement for NCRP (cybercrime.gov.in / 1930).
              </div>
            </div>
            <button onClick={() => navigate('/citizen')} className="vigil-btn-primary w-full py-2.5">
              Open Citizen Complaint Portal <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>

          {/* Portal B */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="vigil-card p-6 flex flex-col justify-between bg-navy-900 text-white border-navy-800"
          >
            <div>
              <div className="w-11 h-11 rounded-xl bg-teal-600/20 text-teal-400 border border-teal-500/40 flex items-center justify-center mb-4">
                <Lock className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-1">Portal B</div>
              <h3 className="text-xl font-bold text-white mb-2">Police Intelligence Command Centre</h3>
              <p className="text-sm text-slate-300 mb-4">
                Authorized cybercrime investigation workspace featuring NCRP CSV/XLSX ingestion, One-Click Autonomous Evidence Tracing,
                Live Cyber Patrolling, UPI/Banking & EXPLOITX Crypto Intelligence, Interactive Evidence Stress Testing, and Draft Section 79(3)(b) Notices.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 mb-5">
                <div className="flex items-center gap-1.5"><Radar className="w-3.5 h-3.5 text-teal-400" /> Live Cyber Patrol</div>
                <div className="flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-teal-400" /> EXPLOITX Multi-Hop</div>
                <div className="flex items-center gap-1.5"><Scale className="w-3.5 h-3.5 text-teal-400" /> Counter-Evidence AI</div>
                <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-teal-400" /> Human Verification</div>
              </div>
            </div>
            <button
              onClick={() => navigate('/police/login')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition"
            >
              Sign In to Police Workspace <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        </div>

        <div className="vigil-card p-5 grid sm:grid-cols-3 gap-4 text-xs text-slate-600">
          <div>
            <div className="font-semibold text-navy-900 mb-1">1,000 Multilingual Synthetic Records</div>
            Pre-loaded with Tamil, English, and Tanglish complaints, duplicate groups, 6 fraud campaigns, and historical reincarnations.
          </div>
          <div>
            <div className="font-semibold text-navy-900 mb-1">Zero Hallucinations & Uncertainty-Aware</div>
            Every AI finding cites verbatim complaint spans; missing evidence is separated from guilt; shared CDN IPs never trigger false attribution.
          </div>
          <div>
            <div className="font-semibold text-navy-900 mb-1">Mandatory Human Control</div>
            Officers verify classifications, test evidence sensitivity, and approve all reports and draft Section 79(3)(b) notices.
          </div>
        </div>
      </main>
    </div>
  );
};
