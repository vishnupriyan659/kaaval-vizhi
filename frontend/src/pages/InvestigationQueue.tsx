import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Radar, SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const InvestigationQueue: React.FC = () => {
  const navigate = useNavigate();
  const [tier, setTier] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [overrideTier, setOverrideTier] = useState('High');
  const [overrideReason, setOverrideReason] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const params = new URLSearchParams({ priority: tier, sortBy: 'priority', limit: '40' });
    const res = await apiRequest(`/api/complaints?${params}`);
    setItems(res.items || []);
    if (!selected && res.items?.length) setSelected(res.items[0]);
  };

  useEffect(() => { load(); }, [tier]);

  const applyOverride = async () => {
    if (!selected) return;
    const res = await apiRequest(`/api/complaints/${selected.complaintId}/priority-override`, {
      method: 'POST',
      body: { tier: overrideTier, reason: overrideReason || 'Operational prioritization by officer' },
    });
    setSelected(res.complaint);
    setMsg(`Priority overridden to ${overrideTier} and logged to audit trail.`);
    setOverrideReason('');
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Explainable AI Priority Queue</h1>
          <p className="text-xs text-slate-500">Module 5 · Weighted triage with factor explanations, officer override, and rolling Low-priority review guarantee</p>
        </div>
        <div className="flex gap-1.5">
          {['', 'Critical', 'High', 'Medium', 'Low'].map((t) => (
            <button
              key={t || 'all'}
              onClick={() => setTier(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                tier === t ? 'bg-navy-900 text-white border-navy-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {t || 'All Tiers'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="vigil-card lg:col-span-7 overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">Case & District</th>
                <th className="px-3.5 py-2.5">Score</th>
                <th className="px-3.5 py-2.5">Tier</th>
                <th className="px-3.5 py-2.5">Loss</th>
                <th className="px-3.5 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((c) => (
                <tr
                  key={c.complaintId}
                  onClick={() => setSelected(c)}
                  className={`cursor-pointer hover:bg-teal-50/40 ${selected?.complaintId === c.complaintId ? 'bg-teal-50/70' : ''}`}
                >
                  <td className="px-3.5 py-2.5">
                    <div className="font-mono font-semibold text-navy-900">{c.complaintId}</div>
                    <div className="text-[11px] text-slate-500">{c.district} · {c.category}</div>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono font-bold text-navy-900">{c.priority?.score ?? '--'}</td>
                  <td className="px-3.5 py-2.5"><StatusBadge label={c.priority?.tier || 'Medium'} /></td>
                  <td className="px-3.5 py-2.5 font-mono">{formatINR(c.reportedLoss)}</td>
                  <td className="px-3.5 py-2.5">
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/police/investigate?case=${c.complaintId}`); }}
                      className="text-teal-700 font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <Radar className="w-3.5 h-3.5" /> Trace
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="vigil-card p-5 lg:col-span-5 space-y-4">
          {selected && (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono font-bold text-navy-900">{selected.complaintId}</div>
                  <div className="text-xs text-slate-500">Why this priority was assigned</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-navy-900">{selected.priority?.score ?? '--'}<span className="text-xs text-slate-400">/100</span></div>
                  <StatusBadge label={selected.priority?.tier || 'Medium'} />
                </div>
              </div>

              <div className="space-y-2.5">
                {(selected.priority?.factors || []).map((f: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex justify-between font-semibold text-navy-900">
                      <span>{f.factor}</span>
                      <span className="font-mono text-teal-800">+{f.contribution} pts</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{f.explanation}</div>
                  </div>
                ))}
              </div>

              {selected.priority?.overriddenBy && (
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                  <strong>Officer Override Active:</strong> Set by {selected.priority.overriddenBy} — {selected.priority.overrideReason}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <div className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700" /> Officer Priority Override
                </div>
                {msg && <div className="text-xs text-emerald-700 bg-emerald-50 p-2 rounded">{msg}</div>}
                <div className="flex gap-2">
                  <select className="vigil-input w-36" value={overrideTier} onChange={(e) => setOverrideTier(e.target.value)}>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                  <input className="vigil-input" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Justification for audit log..." />
                </div>
                <button onClick={applyOverride} className="vigil-btn-navy w-full text-xs">
                  <ArrowUpDown className="w-3.5 h-3.5" /> Apply Audited Priority Override
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
