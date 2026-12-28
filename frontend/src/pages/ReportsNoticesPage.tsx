import React, { useEffect, useState } from 'react';
import { FileText, Download, ShieldAlert, Scale } from 'lucide-react';
import { apiRequest, downloadWithAuth, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const ReportsNoticesPage: React.FC = () => {
  const [caseId, setCaseId] = useState('CMP-2026-DEMO-001');
  const [report, setReport] = useState<any>(null);
  const [notices, setNotices] = useState<any[]>([]);
  const [intermediary, setIntermediary] = useState('DemoReg Internet Services / Intermediary Nodal Officer');
  const [customNotes, setCustomNotes] = useState('');
  const [noticeErr, setNoticeErr] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const loadReport = async (id: string) => {
    try {
      const [rRes, nRes] = await Promise.all([
        apiRequest(`/api/reports/case/${id}`),
        apiRequest('/api/reports/notices'),
      ]);
      setReport(rRes.report);
      setNotices(nRes.notices || []);
    } catch (err: any) {
      alert(err.message);
    }
  };

  useEffect(() => { loadReport(caseId); }, []);

  const createDraftNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoticeErr('');
    setNoticeMsg('');
    try {
      const res = await apiRequest('/api/reports/notices/section79', {
        method: 'POST',
        body: { caseId, intermediaryName: intermediary, customNotes },
      });
      setNoticeMsg(`Draft Section 79(3)(b) notice ${res.notice.noticeId} generated (DRAFT ONLY — NOT auto-transmitted).`);
      setCustomNotes('');
      await loadReport(caseId);
    } catch (err: any) {
      setNoticeErr(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-700" /> Investigation Reports & Draft Section 79(3)(b) Notices
          </h1>
          <p className="text-xs text-slate-500">Module 24 · Evidence-linked exports (PDF, XLSX, CSV, JSON) & officer-gated draft intermediary notices (DOCX, PDF)</p>
        </div>
        <div className="flex gap-2">
          <input className="vigil-input w-48 font-mono text-xs" value={caseId} onChange={(e) => setCaseId(e.target.value)} />
          <button onClick={() => loadReport(caseId)} className="vigil-btn-navy text-xs">Load Case Report</button>
        </div>
      </div>

      {report && (
        <div className="vigil-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b">
            <div>
              <div className="font-mono font-bold text-base text-navy-900">
                Case Report: {report.sourceComplaintId} ({report.district})
              </div>
              <div className="text-xs text-slate-500">
                Ack: {report.acknowledgementNo} · Verification: <StatusBadge label={report.verificationStatus} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => downloadWithAuth(`/api/reports/case/${caseId}?format=pdf`, `VIGIL_Report_${caseId}.pdf`)} className="vigil-btn-primary text-xs">
                <Download className="w-3.5 h-3.5" /> Export PDF
              </button>
              <button onClick={() => downloadWithAuth(`/api/reports/case/${caseId}?format=xlsx`, `VIGIL_Report_${caseId}.xlsx`)} className="vigil-btn-outline text-xs">
                <Download className="w-3.5 h-3.5" /> Export XLSX
              </button>
              <button onClick={() => downloadWithAuth(`/api/reports/case/${caseId}?format=csv`, `VIGIL_Report_${caseId}.csv`)} className="vigil-btn-outline text-xs">
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border">
              <span className="text-slate-500 block">Classification</span>
              <strong className="text-navy-900">{report.classification}</strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border">
              <span className="text-slate-500 block">Reported Loss</span>
              <strong className="font-mono text-navy-900">{formatINR(report.reportedLossINR)}</strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border">
              <span className="text-slate-500 block">Website / Payment Risk</span>
              <strong className="font-mono">{report.websiteRisk} / {report.paymentRisk}</strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border">
              <span className="text-slate-500 block">Evidence Vault Artifacts</span>
              <strong className="font-mono">{report.evidenceVaultHashes.length} SHA-256 item(s)</strong>
            </div>
          </div>

          <div className="text-xs bg-slate-50 p-3.5 rounded-lg border text-slate-700 leading-relaxed">
            <strong className="text-navy-900 block mb-1">Grounded Case Summary:</strong>
            {report.complaintSummary}
          </div>
        </div>
      )}

      {/* Section 79(3)(b) Draft Notice Builder */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="vigil-card p-5 lg:col-span-6 space-y-3 border-amber-200">
          <div className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <Scale className="w-4 h-4 text-teal-700" /> Generate Draft Section 79(3)(b) IT Act Notice
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Mandatory Safeguard:</strong> Case must have Officer Verification status <strong>"Verified"</strong> and supporting evidence before a draft notice can be generated. Notices are strictly marked <strong>DRAFT</strong> and never auto-transmitted.
            </span>
          </div>

          {noticeErr && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{noticeErr}</div>}
          {noticeMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{noticeMsg}</div>}

          <form onSubmit={createDraftNotice} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Addressed Intermediary / Registrar / Platform</label>
              <input className="vigil-input" value={intermediary} onChange={(e) => setIntermediary(e.target.value)} required />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Additional Legal / Officer Remarks</label>
              <textarea rows={2} className="vigil-input" value={customNotes} onChange={(e) => setCustomNotes(e.target.value)} placeholder="Include specific unlawful URL / SHA-256 reference notes..." />
            </div>
            <button type="submit" className="vigil-btn-navy w-full py-2.5">
              Generate Draft Section 79(3)(b) Notice
            </button>
          </form>
        </div>

        <div className="vigil-card p-5 lg:col-span-6 space-y-3">
          <h2 className="text-sm font-bold text-navy-900">Generated Draft Notices ({notices.length})</h2>
          {notices.length === 0 ? (
            <p className="text-xs text-slate-500">
              No draft notices created yet. Verify <span className="font-mono">{caseId}</span> in the Officer Verification Centre, then generate a draft notice here.
            </p>
          ) : (
            <div className="space-y-3">
              {notices.map((n) => (
                <div key={n.noticeId} className="p-3.5 rounded-lg border bg-slate-50 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-navy-900">{n.noticeId}</span>
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">DRAFT — NOT SENT</span>
                  </div>
                  <div className="text-slate-700">Case: <strong>{n.caseId}</strong> · To: {n.intermediaryName}</div>
                  <div className="font-mono text-[11px] text-slate-500">Resource: {n.targetUrl}</div>
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => downloadWithAuth(`/api/reports/notices/${n.noticeId}/export/pdf`, `${n.noticeId}_DRAFT.pdf`)} className="vigil-btn-outline text-xs py-1">
                      <Download className="w-3.5 h-3.5" /> Download Draft PDF
                    </button>
                    <button onClick={() => downloadWithAuth(`/api/reports/notices/${n.noticeId}/export/docx`, `${n.noticeId}_DRAFT.docx`)} className="vigil-btn-outline text-xs py-1">
                      <Download className="w-3.5 h-3.5" /> Download Draft DOCX
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
