import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Upload, CheckCircle2, Search, ArrowLeft, Sparkles, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../lib/api';

const DISTRICTS = [
  'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli',
  'Erode', 'Vellore', 'Thanjavur', 'Tiruppur', 'Chengalpattu', 'Kanchipuram',
  'Kanniyakumari', 'Thoothukudi', 'Dindigul', 'Namakkal', 'Cuddalore', 'Tiruvallur',
];

const CATEGORIES = [
  'Fake Investment / Trading Scam',
  'Part-Time Task / Job Fraud',
  'UPI / Payment Link / QR Phishing',
  'Digital Arrest / Impersonation Fraud',
  'Loan App / Extortion Harassment',
  'Online Shopping / Social Media Marketplace Fraud',
  'APK / Malware / Remote Access Fraud',
];

const PAYMENT_MODES = [
  'UPI / UPI QR',
  'Bank Transfer (IMPS/NEFT/RTGS)',
  'Cryptocurrency',
  'Debit / Credit Card',
  'Payment Link / Gateway',
  'Net Banking',
  'Digital Wallets',
  'Gift Cards / Vouchers',
  'International Payments',
  'Other',
];

const LABELS: Record<string, Record<string, string>> = {
  English: {
    title: 'Citizen Cybercrime Complaint Intake',
    subtitle: 'Submit details in English, Tamil, or Tanglish. All submissions are analysed and routed to the VIGIL Police Investigation Queue.',
    submit: 'Submit Complaint & Generate Acknowledgement',
    track: 'Track Existing Complaint Status',
  },
  Tamil: {
    title: 'பொதுமக்கள் இணைய குற்றப் புகார் பதிவு',
    subtitle: 'தமிழ், ஆங்கிலம் அல்லது தங்கிலிஷ் மொழியில் புகார் அளிக்கலாம். உங்கள் புகார் உடனடியாக VIGIL காவல்துறை விசாரணைப் பிரிவிற்கு அனுப்பப்படும்.',
    submit: 'புகாரை பதிவு செய்து ஒப்புகை எண் பெறுக',
    track: 'புகார் நிலையை அறிய (Acknowledgement Tracking)',
  },
  Tanglish: {
    title: 'Citizen Cybercrime Complaint Register (Tanglish)',
    subtitle: 'Unga complaint-a English, Tamil illana Tanglish-la clear-a ezhuthunga. Instant acknowledgement number kidaikkum.',
    submit: 'Complaint Submit Panni Ack Number Peruga',
    track: 'Complaint Status Track Pannunga',
  },
};

export const CitizenPortal: React.FC = () => {
  const navigate = useNavigate();
  const [lang, setLang] = useState<'English' | 'Tamil' | 'Tanglish'>('English');
  const [tab, setTab] = useState<'submit' | 'track'>('submit');

  const [form, setForm] = useState({
    complainantName: '',
    category: CATEGORIES[0],
    district: 'Chennai',
    incidentDate: '2026-12-27',
    reportedLoss: '',
    paymentMethod: PAYMENT_MODES[0],
    description: '',
    upiRefs: '',
    bankRefs: '',
    cryptoWallets: '',
    txHashes: '',
    websiteUrls: '',
    socialHandles: '',
  });
  const [files, setFiles] = useState<FileList | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [error, setError] = useState('');

  // Status Tracker state
  const [trackInput, setTrackInput] = useState('VIGIL-TN-2026-000101');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [trackError, setTrackError] = useState('');

  const fillDemoScenario = () => {
    setLang('Tanglish');
    setForm({
      complainantName: 'Prakash Natarajan (Demo Citizen)',
      category: 'Fake Investment / Trading Scam',
      district: 'Chennai',
      incidentDate: '2026-12-27',
      reportedLoss: '375000',
      paymentMethod: 'UPI / UPI QR',
      description:
        'Enaku Telegram @apex_finvest_vip group-la SEBI approved daily 200% laabam varum nu solli http://127.0.0.1:4050/sites/finvest-vip (finvest-demo.test) portal-la invest panna sonnanga. Rs 3,75,000 panam apex.wealthpool@demobank UPI-ku UTR20261227554433 moolam anupinen. Apram USDT wallet 0x71c9a2e4b8f01234567890abcdef12345678a402 ku withdrawal tax ketanga.',
      upiRefs: 'apex.wealthpool@demobank',
      bankRefs: 'UTR20261227554433',
      cryptoWallets: '0x71c9a2e4b8f01234567890abcdef12345678a402',
      txHashes: '0x99a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789af710',
      websiteUrls: 'http://127.0.0.1:4050/sites/finvest-vip',
      socialHandles: '@apex_finvest_vip',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append('language', lang);
      if (files) {
        Array.from(files).forEach((f) => fd.append('attachments', f));
      }
      const res = await apiRequest('/api/citizen/complaints', { method: 'POST', body: fd, isFormData: true });
      setReceipt(res);
      setTrackInput(res.acknowledgementNo);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    try {
      const res = await apiRequest(`/api/citizen/track/${encodeURIComponent(trackInput.trim())}`);
      setTrackResult(res);
    } catch (err: any) {
      setTrackError(err.message);
    }
  };

  const t = LABELS[lang];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-navy-900 text-white border-b border-navy-800">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="p-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-teal-400" />
              <span className="font-bold tracking-wide text-sm">VIGIL — Portal A (Citizen Intake)</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(['English', 'Tamil', 'Tanglish'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                  lang === l ? 'bg-teal-600 text-white' : 'bg-navy-800 text-slate-300 hover:bg-navy-700'
                }`}
              >
                {l === 'Tamil' ? 'தமிழ்' : l}
              </button>
            ))}
            <button
              onClick={() => navigate('/police/login')}
              className="ml-2 px-3 py-1 rounded text-xs font-medium bg-white/10 hover:bg-white/20 text-teal-200 border border-teal-500/30"
            >
              Police Workspace →
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Supplementary Intake & Demonstration Notice:</strong> This portal is a supplementary cybercrime intake and hackathon demonstration interface for Project VIGIL. It is <strong>not</strong> an official government portal or replacement for the National Cyber Crime Reporting Portal (NCRP — cybercrime.gov.in / Helpline 1930). Use fictional test data only in demonstration mode.
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">{t.title}</h1>
            <p className="text-sm text-slate-600 mt-0.5">{t.subtitle}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setTab('submit')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'submit' ? 'bg-navy-900 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}
            >
              Register Complaint
            </button>
            <button
              onClick={() => setTab('track')}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === 'track' ? 'bg-navy-900 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}
            >
              Track Status
            </button>
          </div>
        </div>

        {tab === 'submit' ? (
          receipt ? (
            <div className="vigil-card p-6 border-emerald-200 bg-emerald-50/40">
              <div className="flex items-center gap-3 mb-4">
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                <div>
                  <h2 className="text-lg font-bold text-navy-900">Complaint Registered & Routed to Police Intelligence</h2>
                  <p className="text-xs text-slate-600">{receipt.portalNotice}</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4 mb-5">
                <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500">Acknowledgement Number</div>
                  <div className="font-mono font-bold text-teal-800 text-base mt-0.5">{receipt.acknowledgementNo}</div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500">Case Reference ID</div>
                  <div className="font-mono font-bold text-navy-900 text-base mt-0.5">{receipt.complaintId}</div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                  <div className="text-xs text-slate-500">AI Intake & Priority Queue</div>
                  <div className="font-semibold text-navy-900 text-sm mt-0.5">
                    {receipt.detectedLanguage} · {receipt.priorityTier} Priority ({receipt.extractedIndicatorCount} indicators)
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => { setTab('track'); setReceipt(null); }} className="vigil-btn-primary">
                  Track This Acknowledgement
                </button>
                <button onClick={() => navigate('/police/login')} className="vigil-btn-navy">
                  Inspect in Police Workspace →
                </button>
                <button onClick={() => setReceipt(null)} className="vigil-btn-outline">
                  Submit Another Complaint
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="vigil-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <span className="text-sm font-semibold text-navy-900">Incident & Digital Evidence Details</span>
                <button type="button" onClick={fillDemoScenario} className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100">
                  <Sparkles className="w-3.5 h-3.5" /> Auto-Fill Demo Investment Scam Scenario (Tanglish)
                </button>
              </div>

              {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Complainant Name (Fictional for Demo)</label>
                  <input className="vigil-input" value={form.complainantName} onChange={(e) => setForm({ ...form, complainantName: e.target.value })} placeholder="e.g., Karthikeyan S" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tamil Nadu District *</label>
                  <select className="vigil-input" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}>
                    {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Incident Date *</label>
                  <input type="date" className="vigil-input" value={form.incidentDate} onChange={(e) => setForm({ ...form, incidentDate: e.target.value })} />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Complaint Category *</label>
                  <select className="vigil-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Reported Financial Loss (INR)</label>
                  <input type="number" min="0" className="vigil-input" value={form.reportedLoss} onChange={(e) => setForm({ ...form, reportedLoss: e.target.value })} placeholder="e.g., 485000" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Primary Payment Method</label>
                  <select className="vigil-input" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                    {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Detailed Complaint Description (English / தமிழ் / Tanglish) *
                </label>
                <textarea
                  rows={4}
                  required
                  className="vigil-input"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe what happened, how you were contacted, promises made, websites visited, and transfers sent..."
                />
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Suspect UPI ID(s)</label>
                  <input className="vigil-input font-mono text-xs" value={form.upiRefs} onChange={(e) => setForm({ ...form, upiRefs: e.target.value })} placeholder="e.g., apex.wealthpool@demobank" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Bank UTR / IMPS / NEFT Ref</label>
                  <input className="vigil-input font-mono text-xs" value={form.bankRefs} onChange={(e) => setForm({ ...form, bankRefs: e.target.value })} placeholder="e.g., UTR20261227554433" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Website / Phishing URL(s)</label>
                  <input className="vigil-input font-mono text-xs" value={form.websiteUrls} onChange={(e) => setForm({ ...form, websiteUrls: e.target.value })} placeholder="https://finvest-demo.test" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cryptocurrency Wallet Address</label>
                  <input className="vigil-input font-mono text-xs" value={form.cryptoWallets} onChange={(e) => setForm({ ...form, cryptoWallets: e.target.value })} placeholder="0x71c9... or T..." />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Blockchain Transaction Hash</label>
                  <input className="vigil-input font-mono text-xs" value={form.txHashes} onChange={(e) => setForm({ ...form, txHashes: e.target.value })} placeholder="0x99a1..." />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Social Media Handles (Telegram / IG / WA)</label>
                  <input className="vigil-input font-mono text-xs" value={form.socialHandles} onChange={(e) => setForm({ ...form, socialHandles: e.target.value })} placeholder="@apex_finvest_vip" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Supporting Screenshots / Payment Receipts / QR Images</label>
                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-lg p-4 text-xs text-slate-600 cursor-pointer hover:border-teal-500 bg-slate-50">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span>{files && files.length ? `${files.length} file(s) selected — SHA-256 will be computed on upload` : 'Click to attach screenshots, PDFs, or QR code images (archived with SHA-256)'}</span>
                  <input type="file" multiple className="hidden" onChange={(e) => setFiles(e.target.files)} />
                </label>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={submitting} className="vigil-btn-primary px-6 py-2.5">
                  {submitting ? 'Analysing & Archiving Evidence...' : t.submit}
                </button>
              </div>
            </form>
          )
        ) : (
          <div className="vigil-card p-6 space-y-5">
            <h2 className="text-base font-bold text-navy-900">{t.track}</h2>
            <form onSubmit={handleTrack} className="flex gap-2">
              <input
                className="vigil-input font-mono"
                value={trackInput}
                onChange={(e) => setTrackInput(e.target.value)}
                placeholder="Enter Acknowledgement No (e.g., VIGIL-TN-2026-000101) or Case ID"
              />
              <button type="submit" className="vigil-btn-primary shrink-0">
                <Search className="w-4 h-4" /> Check Status
              </button>
            </form>
            {trackError && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs">{trackError}</div>}
            {trackResult && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="grid sm:grid-cols-4 gap-3 text-xs">
                  <div><span className="text-slate-500 block">Acknowledgement</span><strong className="font-mono text-teal-800">{trackResult.acknowledgementNo}</strong></div>
                  <div><span className="text-slate-500 block">Case ID</span><strong className="font-mono">{trackResult.complaintId}</strong></div>
                  <div><span className="text-slate-500 block">District & Category</span><strong>{trackResult.district} · {trackResult.category}</strong></div>
                  <div><span className="text-slate-500 block">Current Status</span><strong className="text-navy-900">{trackResult.status}</strong></div>
                </div>
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  {trackResult.steps.map((s: any, i: number) => (
                    <div key={i} className="flex items-center gap-2.5 text-sm">
                      <CheckCircle2 className={`w-4 h-4 ${s.done ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <span className={s.done ? 'text-slate-900 font-medium' : 'text-slate-400'}>{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
