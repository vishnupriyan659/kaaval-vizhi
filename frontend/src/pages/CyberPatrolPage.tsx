import React, { useEffect, useState } from 'react';
import { Globe, Play, RefreshCw, ShieldCheck, AlertOctagon, Zap } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const CyberPatrolPage: React.FC = () => {
  const [targetUrl, setTargetUrl] = useState('http://127.0.0.1:4050/sites/finvest-vip');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [testSites, setTestSites] = useState<Record<string, any>>({});
  const [blacklist, setBlacklist] = useState<any[]>([]);
  const [mutationBanner, setMutationBanner] = useState('');
  const [changeAlert, setChangeAlert] = useState('');

  const loadAll = async () => {
    const [s, ts, bl] = await Promise.all([
      apiRequest('/api/patrol/schedules'),
      apiRequest('/api/patrol/test-sites'),
      apiRequest('/api/patrol/blacklist'),
    ]);
    setSchedules(s.schedules || []);
    setTestSites(ts.sites || {});
    setBlacklist(bl.entries || []);
  };

  useEffect(() => { loadAll(); }, []);

  const runScan = async (urlToScan?: string) => {
    setScanning(true);
    setChangeAlert('');
    try {
      const res = await apiRequest('/api/patrol/scan', {
        method: 'POST',
        body: { url: urlToScan || targetUrl, caseId: 'CMP-2026-DEMO-001' },
      });
      setScanResult(res.patrol);
      if (res.changeDetected) setChangeAlert(res.changeSummary);
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setScanning(false);
    }
  };

  const runScheduledCheck = async (scheduleId: string) => {
    setScanning(true);
    setChangeAlert('');
    try {
      const res = await apiRequest(`/api/patrol/schedules/${scheduleId}/run`, { method: 'POST', body: {} });
      setScanResult(res.patrol);
      if (res.changeDetected) setChangeAlert(res.changeSummary);
      await loadAll();
    } finally {
      setScanning(false);
    }
  };

  const mutateDemoSite = async () => {
    const res = await apiRequest('/api/patrol/test-sites/finvest-vip/mutate', {
      method: 'POST',
      body: { newUpiId: 'nova.settlement99@demobank' },
    });
    setMutationBanner(res.message);
    await loadAll();
  };

  const resetDemoSites = async () => {
    await apiRequest('/api/patrol/test-sites/reset', { method: 'POST' });
    setMutationBanner('Controlled test sites reset to baseline UPI (apex.wealthpool@demobank).');
    await loadAll();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Autonomous Cyber Patrolling & Intelligent Scheduler</h1>
          <p className="text-xs text-slate-500">Modules 7–10 & 18 · Allowlisted passive monitoring, SHA-256 capture, 3-axis Website/Payment risk & live change detection</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium">
          <ShieldCheck className="w-3.5 h-3.5" /> Passive Read-Only · Allowlist Enforced · Never Submits Credentials
        </span>
      </div>

      {/* Hackathon Demo Step 13 & 14 Live Controlled Test-Site Simulator */}
      <div className="vigil-card p-4 bg-navy-900 text-white border-navy-800 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="text-xs font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" /> Controlled Live Test-Site Payment Rotation Simulator (Demo Steps 13–14)
          </div>
          <p className="text-xs text-slate-300">
            Active UPI displayed on <span className="font-mono text-white">http://127.0.0.1:4050/sites/finvest-vip</span>:{' '}
            <strong className="font-mono text-teal-300">{testSites['finvest-vip']?.upiId || 'apex.wealthpool@demobank'}</strong> (v{testSites['finvest-vip']?.version || 1})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={mutateDemoSite} className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold">
            1. Mutate Test-Site UPI → nova.settlement99@demobank
          </button>
          <button onClick={() => runScheduledCheck('PAT-SCHED-01')} disabled={scanning} className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold">
            2. Run Intelligent Patrol Check Now
          </button>
          <button onClick={resetDemoSites} className="px-3 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 text-xs border border-navy-700">
            Reset Site
          </button>
        </div>
      </div>

      {mutationBanner && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 font-medium">{mutationBanner}</div>
      )}
      {changeAlert && (
        <div className="p-4 rounded-xl bg-red-50 border-2 border-red-300 text-sm text-red-900 font-semibold flex items-start gap-2.5">
          <AlertOctagon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <div>{changeAlert}</div>
            <div className="text-xs font-normal text-red-700 mt-1">
              Previous capture preserved in Evidence Vault & Persistent Fraud Memory; timeline snapshot updated automatically.
            </div>
          </div>
        </div>
      )}

      {/* Manual Allowlisted URL Patrol */}
      <div className="vigil-card p-4 space-y-3">
        <div className="text-xs font-bold text-navy-900">On-Demand Passive Website Patrol & 3-Axis Risk Assessment</div>
        <div className="flex flex-wrap gap-2">
          <input className="vigil-input flex-1 font-mono text-xs" value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} />
          <button onClick={() => runScan()} disabled={scanning} className="vigil-btn-primary">
            <Globe className="w-4 h-4" /> {scanning ? 'Patrolling...' : 'Execute Passive Patrol'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px]">
          {[
            'http://127.0.0.1:4050/sites/finvest-vip',
            'http://127.0.0.1:4050/sites/job-task-vip',
            'http://127.0.0.1:4050/sites/tn-powerbill-pay',
            'http://127.0.0.1:4050/sites/kovai-textiles-legit',
            'https://blocked-unlisted-site.org/test',
          ].map((u) => (
            <button key={u} onClick={() => setTargetUrl(u)} className="px-2 py-1 rounded bg-slate-100 hover:bg-teal-50 text-slate-700 font-mono">
              {u.replace('http://127.0.0.1:4050', 'test-server:4050')}
            </button>
          ))}
        </div>
      </div>

      {/* Scan Result Panel (3-Axis Risk + SHA-256 + Indicators) */}
      {scanResult && (
        <div className="vigil-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b">
            <div>
              <div className="text-sm font-bold text-navy-900">{scanResult.page_title || scanResult.original_url}</div>
              <div className="font-mono text-xs text-slate-500">Original: {scanResult.original_url} → Final: {scanResult.final_url}</div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge label={scanResult.availability} />
              {scanResult.http_status && <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded">HTTP {scanResult.http_status}</span>}
            </div>
          </div>

          {scanResult.error && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Access / Patrol Limitation:</strong> {scanResult.error}
            </div>
          )}

          {scanResult.risk_assessment && (
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border">
                <div className="text-xs text-slate-500">1. Website Risk Assessment</div>
                <div className="text-2xl font-bold text-navy-900 mt-1">{scanResult.risk_assessment.website_risk_score}/100</div>
                <StatusBadge label={scanResult.risk_assessment.website_risk_level} className="mt-1" />
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border">
                <div className="text-xs text-slate-500">2. Payment Risk Assessment</div>
                <div className="text-2xl font-bold text-navy-900 mt-1">{scanResult.risk_assessment.payment_risk_score}/100</div>
                <StatusBadge label={scanResult.risk_assessment.payment_risk_level} className="mt-1" />
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border">
                <div className="text-xs text-slate-500">3. Evidence Confidence</div>
                <div className="text-2xl font-bold text-teal-800 mt-1">{Math.round((scanResult.risk_assessment.evidence_confidence || 0) * 100)}%</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Red Flags: {scanResult.risk_assessment.red_flag_count} ({scanResult.risk_assessment.red_flag_percentage}%)
                </div>
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-bold text-navy-900">Detected Red Flags & Claims</div>
              {[...(scanResult.risk_assessment?.website_red_flags || []), ...(scanResult.risk_assessment?.payment_red_flags || [])].map((f: any, idx: number) => (
                <div key={idx} className="p-2 rounded bg-red-50/60 border border-red-200">
                  <strong className="text-red-900">{f.rule}</strong> (+{f.weight}): {f.evidence}
                </div>
              ))}
              {(scanResult.risk_assessment?.unavailable_evidence || []).map((u: string, i: number) => (
                <div key={i} className="p-2 rounded bg-slate-100 text-slate-600">Unavailable Evidence (Not Proof of Fraud): {u}</div>
              ))}
            </div>
            <div className="space-y-1.5">
              <div className="font-bold text-navy-900">Captured Forensic Metadata & Extracted Indicators</div>
              <div className="p-2.5 rounded bg-slate-50 border font-mono text-[11px] space-y-1">
                <div>Timestamp: {scanResult.capture_timestamp}</div>
                <div className="break-all">Screenshot SHA-256: {scanResult.screenshot_sha256}</div>
                <div>Payment Modes: {(scanResult.payment_mechanisms_detected || []).join(', ')}</div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(scanResult.extracted_indicators || []).map((ind: any, i: number) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-teal-50 border border-teal-200 font-mono text-[11px] text-teal-900">
                    {ind.type}: {ind.normalized_value}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Intelligent Patrol Scheduler Table */}
      <div className="vigil-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-navy-900">Module 18 · Evidence-Aware Intelligent Patrol Scheduler</h2>
            <p className="text-xs text-slate-500">Dynamically prioritizes volatile payment endpoints and surging campaigns over fixed periodic checks</p>
          </div>
          <button onClick={loadAll} className="vigil-btn-outline text-xs"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="px-3 py-2">Target URL & Campaign</th>
                <th className="px-3 py-2">Priority / Interval</th>
                <th className="px-3 py-2">Last Observed UPI</th>
                <th className="px-3 py-2">Scheduling Rationale</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schedules.map((s) => (
                <tr key={s.scheduleId}>
                  <td className="px-3 py-2.5">
                    <div className="font-mono font-semibold text-navy-900">{s.url}</div>
                    <div className="text-[11px] text-slate-500">{s.domain} · {s.campaignId || 'Benign Comparison'}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="font-mono font-bold text-teal-800">{s.priorityScore}/100</span>
                    <div className="text-[11px] text-slate-500">Every {s.intervalMinutes} min</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs">
                    {s.lastObservedUpi}
                    {s.changeAlertsCount > 0 && <div className="text-[10px] font-bold text-red-600">{s.changeAlertsCount} change alert(s)</div>}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 max-w-xs">{s.reason}</td>
                  <td className="px-3 py-2.5">
                    <button onClick={() => runScheduledCheck(s.scheduleId)} className="vigil-btn-outline text-xs py-1 px-2.5">
                      <Play className="w-3 h-3" /> Check Now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Blacklist & Historical Adapter */}
      <div className="vigil-card p-5">
        <h2 className="text-sm font-bold text-navy-900 mb-3">Module 9 · Blacklist & Historical Intelligence Adapter</h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {blacklist.map((b) => (
            <div key={b.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-navy-900 truncate">{b.indicator}</span>
                <StatusBadge label={b.status} />
              </div>
              <div className="text-[11px] text-slate-600">{b.reason}</div>
              <div className="text-[10px] text-slate-400">Source: {b.source} · Reliability: {Math.round(b.reliability * 100)}%</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
