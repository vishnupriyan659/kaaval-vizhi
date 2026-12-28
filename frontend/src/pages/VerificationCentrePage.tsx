import React, { useEffect, useState } from 'react';
import { CheckSquare, ShieldCheck } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

const ACTIONS = [
  'Accept Classification',
  'Modify Classification',
  'Requires Further Examination',
  'Reject Classification',
  'Mark Benign / False Positive',
];

export const VerificationCentrePage: React.FC = () => {
  const [queue, setQueue] = useState<any>({ pendingCases: [], recentDecisions: [], pendingCount: 0 });
  const [selected, setSelected] = useState<any>(null);
  const [action, setAction] = useState(ACTIONS[0]);
  const [newClassification, setNewClassification] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState('');

  const load = async () => {
    const res = await apiRequest('/api/verification/queue');
    setQueue(res);
    if (!selected && res.pendingCases?.length) {
      setSelected(res.pendingCases[0]);
      setNewClassification(res.pendingCases[0].category);
    }
  };

  useEffect(() => { load(); }, []);

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setBanner('');
    try {
      const res = await apiRequest('/api/verification/decision', {
        method: 'POST',
        body: {
          caseId: selected.complaintId,
          action,
          newClassification,
          remarks,
        },
      });
      setBanner(`Decision "${action}" logged by ${res.decision.officerFullName} (${res.decision.badgeNo}) and archived in SHA-256 Evidence Vault.`);
      setRemarks('');
      await load();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-teal-700" /> Human Verification Centre (Mandatory Officer Sign-Off)
          </h1>
          <p className="text-xs text-slate-500">Module 22 · Every AI classification and enforcement draft requires explicit officer verification. Zero auto-blocking or auto-notices.</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-semibold">
          {queue.pendingCount} Pending Reviews
        </span>
      </div>

      {banner && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">{banner}</div>}

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="vigil-card lg:col-span-5 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b text-xs font-bold text-navy-900">Pending Review Queue (Priority Sorted)</div>
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {queue.pendingCases.map((c: any) => (
              <button
                key={c.complaintId}
                onClick={() => { setSelected(c); setNewClassification(c.category); }}
                className={`w-full text-left p-3.5 hover:bg-teal-50/40 transition ${selected?.complaintId === c.complaintId ? 'bg-teal-50/70' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-navy-900">{c.complaintId}</span>
                  <StatusBadge label={c.priority?.tier || 'Medium'} />
                </div>
                <div className="text-xs text-slate-800 font-medium mt-0.5">{c.category}</div>
                <div className="text-[11px] text-slate-500 flex justify-between mt-0.5">
                  <span>{c.district} · {c.language}</span>
                  <span className="font-mono font-semibold">{formatINR(c.reportedLoss)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="vigil-card p-5 lg:col-span-7 space-y-4">
          {selected ? (
            <form onSubmit={submitDecision} className="space-y-4">
              <div className="pb-3 border-b flex items-start justify-between">
                <div>
                  <div className="font-mono text-base font-bold text-navy-900">{selected.complaintId}</div>
                  <div className="text-xs text-slate-500">{selected.district} · Reported Loss: {formatINR(selected.reportedLoss)}</div>
                </div>
                <StatusBadge label={selected.verificationStatus || 'Pending'} />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border text-xs text-slate-700 leading-relaxed">
                <strong className="block text-navy-900 mb-1">AI Grounded Summary:</strong>
                {selected.aiAnalysis?.short_summary || selected.description}
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Officer Verification Action *</label>
                  <select className="vigil-input" value={action} onChange={(e) => setAction(e.target.value)}>
                    {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Confirmed / Modified Category</label>
                  <input className="vigil-input" value={newClassification} onChange={(e) => setNewClassification(e.target.value)} />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-semibold text-slate-700 mb-1">Officer Verification Remarks & Evidentiary Notes *</label>
                <textarea
                  rows={3}
                  required
                  className="vigil-input"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Document verified indicators, red-flag confirmations, or reasons for benign/rejection override..."
                />
              </div>

              <button type="submit" disabled={submitting} className="vigil-btn-primary w-full py-2.5">
                <ShieldCheck className="w-4 h-4" /> {submitting ? 'Logging Decision...' : 'Record Signed Officer Verification Decision'}
              </button>
            </form>
          ) : (
            <div className="text-xs text-slate-500 py-8 text-center">Select a case from the pending queue.</div>
          )}

          <div className="pt-4 border-t">
            <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">Recent Audited Officer Decisions</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {queue.recentDecisions.length === 0 ? (
                <p className="text-slate-400">No officer decisions recorded yet in this session.</p>
              ) : (
                queue.recentDecisions.map((d: any) => (
                  <div key={d.verificationId} className="p-2.5 rounded bg-slate-50 border">
                    <div className="flex justify-between font-semibold text-navy-900">
                      <span>{d.caseId} — {d.action}</span>
                      <span className="font-mono text-[11px] text-teal-800">{d.officerUsername}</span>
                    </div>
                    <div className="text-slate-600 mt-0.5">{d.remarks}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
