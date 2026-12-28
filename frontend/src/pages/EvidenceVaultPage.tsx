import React, { useEffect, useState } from 'react';
import { Archive, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';

export const EvidenceVaultPage: React.FC = () => {
  const [vault, setVault] = useState<any>({ items: [], total: 0, originalCount: 0, aiDerivedCount: 0 });
  const [filter, setFilter] = useState<'all' | 'original' | 'ai'>('all');
  const [verifyRes, setVerifyRes] = useState<Record<string, any>>({});

  const load = async () => {
    const q = filter === 'original' ? '?originalOnly=true' : filter === 'ai' ? '?originalOnly=false' : '';
    const res = await apiRequest(`/api/evidence${q}`);
    setVault(res);
  };

  useEffect(() => { load(); }, [filter]);

  const verifyHash = async (evidenceId: string) => {
    const res = await apiRequest(`/api/evidence/${evidenceId}/verify`, { method: 'POST' });
    setVerifyRes((prev) => ({ ...prev, [evidenceId]: res }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <Archive className="w-5 h-5 text-teal-700" /> Digital Evidence Vault (SHA-256 Chain of Custody)
          </h1>
          <p className="text-xs text-slate-500">Module 23 · Strict separation of Original Evidence from AI-Generated Findings with live SHA-256 verification</p>
        </div>
        <div className="flex gap-1.5 text-xs">
          <button onClick={() => setFilter('all')} className={`px-3 py-1.5 rounded-lg border ${filter === 'all' ? 'bg-navy-900 text-white' : 'bg-white'}`}>All ({vault.total})</button>
          <button onClick={() => setFilter('original')} className={`px-3 py-1.5 rounded-lg border ${filter === 'original' ? 'bg-teal-700 text-white' : 'bg-white'}`}>Original Evidence ({vault.originalCount})</button>
          <button onClick={() => setFilter('ai')} className={`px-3 py-1.5 rounded-lg border ${filter === 'ai' ? 'bg-slate-700 text-white' : 'bg-white'}`}>AI Findings ({vault.aiDerivedCount})</button>
        </div>
      </div>

      <div className="space-y-3">
        {vault.items.map((item: any) => {
          const check = verifyRes[item.evidenceId];
          return (
            <div key={item.evidenceId} className="vigil-card p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-navy-900">{item.evidenceId}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${item.isOriginalEvidence ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-blue-50 text-blue-800 border-blue-200'}`}>
                    {item.isOriginalEvidence ? 'ORIGINAL EVIDENCE' : 'AI-GENERATED SUMMARY (SEPARATED)'}
                  </span>
                  <span className="text-[11px] text-slate-500 uppercase">{item.category} · Case {item.caseId}</span>
                </div>
                <div className="text-sm font-semibold text-navy-900">{item.title}</div>
                <div className="font-mono text-[11px] text-slate-600 break-all bg-slate-50 px-2.5 py-1 rounded border">
                  SHA-256: {item.sha256}
                </div>
                <div className="text-[11px] text-slate-500">
                  Captured by {item.capturedBy} at {item.capturedAt} {item.sourceUrl ? `· ${item.sourceUrl}` : ''}
                </div>
                {check && (
                  <div className={`text-xs font-semibold flex items-center gap-1.5 pt-1 ${check.integrityValid ? 'text-emerald-700' : 'text-red-700'}`}>
                    <CheckCircle2 className="w-4 h-4" />
                    {check.integrityValid ? `SHA-256 Integrity Verified (${check.sourceChecked}) at ${check.checkedAt}` : 'HASH MISMATCH DETECTED!'}
                  </div>
                )}
              </div>
              <button onClick={() => verifyHash(item.evidenceId)} className="vigil-btn-outline text-xs shrink-0">
                <ShieldCheck className="w-4 h-4 text-teal-700" /> Re-Verify SHA-256
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
