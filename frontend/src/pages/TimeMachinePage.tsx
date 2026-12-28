import React, { useEffect, useState } from 'react';
import { History, Database, Search } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';

export const TimeMachinePage: React.FC = () => {
  const [events, setEvents] = useState<any[]>([]);
  const [sliderIdx, setSliderIdx] = useState(0);
  const [memory, setMemory] = useState<any[]>([]);
  const [memSearch, setMemSearch] = useState('');
  const [remarkDraft, setRemarkDraft] = useState<Record<string, string>>({});

  const loadAll = async () => {
    const [tRes, mRes] = await Promise.all([
      apiRequest('/api/graph/timeline'),
      apiRequest(`/api/graph/memory?search=${encodeURIComponent(memSearch)}`),
    ]);
    const evs = tRes.events || [];
    setEvents(evs);
    setSliderIdx(Math.max(0, evs.length - 1));
    setMemory(mRes.records || []);
  };

  useEffect(() => { loadAll(); }, []);

  const saveRemark = async (memoryId: string) => {
    const txt = remarkDraft[memoryId];
    if (!txt) return;
    await apiRequest(`/api/graph/memory/${memoryId}/remark`, { method: 'POST', body: { remarks: txt } });
    setRemarkDraft((p) => ({ ...p, [memoryId]: '' }));
    loadAll();
  };

  const current = events[sliderIdx];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
          <History className="w-5 h-5 text-teal-700" /> Investigation Time Machine & Persistent Fraud Memory
        </h1>
        <p className="text-xs text-slate-500">Modules 20 & 21 · Replay historical snapshots, risk changes & counter-evidence discoveries; inspect persistent indicator memory</p>
      </div>

      {/* Module 20: Time Machine Slider */}
      <div className="vigil-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-navy-900">Module 20 · Interactive Historical Replay Slider</h2>
          <span className="font-mono text-xs bg-navy-900 text-teal-300 px-3 py-1 rounded-full">
            Snapshot {sliderIdx + 1} of {events.length}
          </span>
        </div>

        {events.length > 0 && (
          <>
            <input
              type="range"
              min={0}
              max={Math.max(0, events.length - 1)}
              value={sliderIdx}
              onChange={(e) => setSliderIdx(Number(e.target.value))}
              className="w-full accent-teal-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500 font-mono">
              {events.map((e, idx) => (
                <button
                  key={e.eventId}
                  onClick={() => setSliderIdx(idx)}
                  className={`truncate max-w-[140px] ${idx === sliderIdx ? 'text-teal-800 font-bold' : ''}`}
                >
                  {e.batchLabel || `Step ${idx + 1}`}
                </button>
              ))}
            </div>
          </>
        )}

        {current && (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-teal-800">{current.timestamp} · {current.batchLabel}</div>
                <h3 className="text-base font-bold text-navy-900 mt-0.5">{current.title}</h3>
              </div>
              <div className="flex gap-3 text-xs font-mono">
                <div className="px-3 py-1.5 rounded bg-white border">Risk: <strong className="text-red-700">{current.riskScore}/100</strong></div>
                <div className="px-3 py-1.5 rounded bg-white border">Confidence: <strong className="text-teal-800">{current.confidenceScore}%</strong></div>
                <div className="px-3 py-1.5 rounded bg-white border">Loss Pool: <strong>{formatINR(current.totalLoss)}</strong></div>
              </div>
            </div>
            <div className="grid md:grid-cols-3 gap-3 text-xs">
              <div className="bg-white p-3 rounded-lg border">
                <div className="font-bold text-navy-900 mb-1">AI Recommendation at This Time</div>
                <p className="text-slate-700">{current.aiRecommendation}</p>
              </div>
              <div className="bg-white p-3 rounded-lg border">
                <div className="font-bold text-amber-900 mb-1">Counter-Evidence / Change Context</div>
                <p className="text-slate-700">{current.counterEvidenceNote}</p>
              </div>
              <div className="bg-white p-3 rounded-lg border">
                <div className="font-bold text-teal-900 mb-1">Officer Decision Logged</div>
                <p className="text-slate-700">{current.officerDecision}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Module 21: Persistent Fraud Memory */}
      <div className="vigil-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-700" /> Module 21 · Persistent Fraud Memory (Recurring Identifiers & Verified Benign Locks)
          </h2>
          <div className="flex gap-2">
            <input className="vigil-input text-xs w-60" value={memSearch} onChange={(e) => setMemSearch(e.target.value)} placeholder="Search UPI, wallet, domain..." />
            <button onClick={loadAll} className="vigil-btn-navy text-xs"><Search className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {memory.map((m) => (
            <div key={m.memoryId} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 text-xs space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono font-bold text-navy-900 break-all">{m.indicator}</div>
                  <div className="text-[11px] text-slate-500">
                    Type: {m.indicatorType} · First Reported: {m.firstReported} · Last: {m.lastReported}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-navy-900 text-teal-300 font-mono text-[10px] shrink-0">{m.memoryId}</span>
              </div>
              <div className="font-semibold text-teal-900">Current Assessment: {m.currentAssessment}</div>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                {(m.historicalObservations || []).map((obs: string, i: number) => <li key={i}>{obs}</li>)}
              </ul>
              <div className="p-2 rounded bg-white border text-[11px] text-slate-700">
                <strong>Officer Remarks:</strong> {m.officerRemarks || 'None'}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  className="vigil-input text-xs py-1"
                  value={remarkDraft[m.memoryId] || ''}
                  onChange={(e) => setRemarkDraft((p) => ({ ...p, [m.memoryId]: e.target.value }))}
                  placeholder="Append officer remark to persistent memory..."
                />
                <button onClick={() => saveRemark(m.memoryId)} className="vigil-btn-outline text-xs py-1 shrink-0">Save</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
