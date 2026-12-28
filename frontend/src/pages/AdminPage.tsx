import React, { useEffect, useState } from 'react';
import { Settings, RotateCcw, BarChart3, ShieldCheck, Activity } from 'lucide-react';
import { apiRequest } from '../lib/api';

export const AdminPage: React.FC = () => {
  const [status, setStatus] = useState<any>(null);
  const [benchmark, setBenchmark] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [weights, setWeights] = useState<any>(null);
  const [msg, setMsg] = useState('');

  const loadAll = async () => {
    const [st, bm, al] = await Promise.all([
      apiRequest('/api/admin/status'),
      apiRequest('/api/admin/evaluation/patrol-benchmark'),
      apiRequest('/api/admin/audit-logs'),
    ]);
    setStatus(st);
    setWeights(st.settings?.priorityWeights || {});
    setBenchmark(bm);
    setLogs(al.logs || []);
  };

  useEffect(() => { loadAll(); }, []);

  const saveWeights = async () => {
    await apiRequest('/api/admin/settings', { method: 'PUT', body: { priorityWeights: weights } });
    setMsg('Priority weights saved and logged to audit trail.');
    loadAll();
  };

  const resetDemo = async () => {
    if (!confirm('Reset the demonstration dataset back to the deterministic 1,000-complaint baseline?')) return;
    const res = await apiRequest('/api/admin/reset-dataset', { method: 'POST' });
    setMsg(`Dataset reset cleanly: ${res.complaints} complaints, ${res.campaigns} campaigns restored.`);
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-teal-700" /> System Administration, Integration Status & Patrol Evaluation
          </h1>
          <p className="text-xs text-slate-500">Transparent service connectivity, configurable priority weights, repeatable dataset reset & experimental validation results</p>
        </div>
        <button onClick={resetDemo} className="vigil-btn-outline text-xs border-red-300 text-red-700 hover:bg-red-50">
          <RotateCcw className="w-3.5 h-3.5" /> Reset 1,000-Record Demo Dataset
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">{msg}</div>}

      {/* Explicit Integration Status Matrix */}
      {status && (
        <div className="vigil-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" /> Live External Service & Integration Status (Honest Limitation Disclosure)
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {status.integrations.map((intg: any) => (
              <div key={intg.name} className="p-3.5 rounded-lg border bg-slate-50/70 space-y-1">
                <div className="font-bold text-navy-900">{intg.name}</div>
                <div className="font-mono text-[11px] text-teal-800">{intg.status}</div>
                {intg.limitation && <div className="text-[11px] text-slate-500">{intg.limitation}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Experimental Benchmark: Fixed Monitoring vs Evidence-Aware Patrol Scheduling (Module 35) */}
      {benchmark && (
        <div className="vigil-card p-5 space-y-4 border-teal-200">
          <div>
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-700" /> Experimental Validation: Fixed Monitoring vs. Evidence-Aware Patrol Scheduling
            </h2>
            <p className="text-xs text-slate-500">
              {benchmark.experiment_type} · {benchmark.dataset_size} labelled test sites · {benchmark.simulated_duration_hours}h window · Strictly equal check budget ({benchmark.equal_check_budget} checks)
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border">
              <div className="text-slate-500">Fixed Periodic Mean Detection Delay</div>
              <div className="text-2xl font-bold text-slate-800 font-mono mt-1">{benchmark.fixed_periodic_monitoring.mean_detection_delay_minutes} min</div>
              <div className="text-[11px] text-slate-500">Max: {benchmark.fixed_periodic_monitoring.max_detection_delay_minutes} min</div>
            </div>
            <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200">
              <div className="text-teal-800 font-medium">VIGIL Evidence-Aware Mean Delay</div>
              <div className="text-2xl font-bold text-teal-900 font-mono mt-1">{benchmark.evidence_aware_patrol_scheduling.mean_detection_delay_minutes} min</div>
              <div className="text-[11px] text-teal-800 font-semibold">
                {benchmark.evidence_aware_patrol_scheduling.detection_latency_reduction_pct}% faster under equal budget
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-emerald-900 font-medium">Shared-CDN False Positives</div>
              <div className="text-2xl font-bold text-emerald-800 font-mono mt-1">
                {benchmark.false_positive_relationship_control.vigil_counter_evidence_false_positives} / {benchmark.false_positive_relationship_control.benign_shared_cdn_cases}
              </div>
              <div className="text-[11px] text-slate-600">
                vs. {benchmark.false_positive_relationship_control.naive_shared_infra_false_positives} naive false links
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border">
              <div className="text-slate-500">Evidence Traceability & Duplicate Safety</div>
              <div className="text-2xl font-bold text-navy-900 font-mono mt-1">{benchmark.duplicate_and_traceability.evidence_traceability_rate_pct}%</div>
              <div className="text-[11px] text-slate-500">
                {benchmark.duplicate_and_traceability.duplicate_flagged_cases_preserved} duplicate groups preserved
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Configurable Priority Weights + Audit Log */}
      <div className="grid lg:grid-cols-2 gap-5">
        {weights && (
          <div className="vigil-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-navy-900">Configurable AI Priority Engine Weights</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {Object.entries(weights).map(([k, v]) => (
                <div key={k}>
                  <label className="block text-slate-600 capitalize mb-1">{k.replace(/_/g, ' ')}</label>
                  <input
                    type="number"
                    step="0.02"
                    min="0"
                    max="1"
                    className="vigil-input font-mono text-xs"
                    value={String(v)}
                    onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
            <button onClick={saveWeights} className="vigil-btn-primary text-xs">Save Priority Weights</button>
          </div>
        )}

        <div className="vigil-card p-5 space-y-3">
          <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-700" /> Recent Security & Investigation Audit Logs
          </h2>
          <div className="space-y-1.5 max-h-72 overflow-y-auto text-xs font-mono">
            {logs.slice(0, 25).map((l) => (
              <div key={l.auditId} className="p-2 rounded bg-slate-50 border flex justify-between gap-2">
                <span className="text-navy-900 font-semibold">{l.action}</span>
                <span className="text-slate-500">{l.actor} · {l.targetId} · {l.timestamp?.slice(11, 19)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
