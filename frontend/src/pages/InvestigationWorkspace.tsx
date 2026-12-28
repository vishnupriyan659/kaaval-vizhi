import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Radar, CheckCircle2, AlertTriangle, ShieldAlert, ArrowRight, Clock, Cpu, Globe, Landmark, Coins } from 'lucide-react';
import { apiRequest, formatINR, getSocket } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const InvestigationWorkspace: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [caseId, setCaseId] = useState(params.get('case') || 'CMP-2026-DEMO-001');
  const [complaintDetail, setComplaintDetail] = useState<any>(null);
  const [investigation, setInvestigation] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [liveFeed, setLiveFeed] = useState<any[]>([]);
  const [error, setError] = useState('');

  const loadCase = async (id: string) => {
    setError('');
    try {
      const res = await apiRequest(`/api/complaints/${id}`);
      setComplaintDetail(res);
      setInvestigation(res.investigations?.[0] || null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadCase(caseId);
    const socket = getSocket();
    const onProgress = (evt: any) => {
      if (evt.complaintId === caseId) {
        setLiveFeed((prev) => [...prev, evt]);
      }
    };
    socket.on('investigation:progress', onProgress);
    return () => { socket.off('investigation:progress', onProgress); };
  }, [caseId]);

  const runOneClickTrace = async () => {
    setRunning(true);
    setLiveFeed([]);
    setError('');
    try {
      const res = await apiRequest(`/api/investigations/trace/${caseId}`, { method: 'POST' });
      setInvestigation(res.investigation);
      await loadCase(caseId);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Signature One-Click Button */}
      <div className="vigil-card p-5 bg-navy-900 text-white border-navy-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-1">
            Module 6 · Central Agentic AI Orchestrator
          </div>
          <h1 className="text-xl font-bold">One-Click Autonomous Investigation Workspace</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            Inspects extracted indicators and dynamically routes Complaint, Duplicate, Cyber Patrol, Domain, UPI, EXPLOITX, Reincarnation, Counter-Evidence & Gap agents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            className="rounded-lg bg-navy-800 border border-navy-700 px-3 py-2 text-xs font-mono text-white w-48"
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
          />
          <button onClick={() => loadCase(caseId)} className="px-3 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-xs font-medium border border-navy-700">
            Load Case
          </button>
          <button
            onClick={runOneClickTrace}
            disabled={running}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50"
          >
            <Radar className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Tracing All Available Evidence...' : 'Trace All Available Evidence'}
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      {/* Case Context Strip */}
      {complaintDetail && (
        <div className="vigil-card p-4 grid sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Case / District</span>
            <strong className="font-mono text-navy-900">{complaintDetail.complaint.complaintId}</strong> · {complaintDetail.complaint.district}
          </div>
          <div>
            <span className="text-slate-500 block">Classification & Language</span>
            <strong>{complaintDetail.complaint.category}</strong> ({complaintDetail.complaint.language})
          </div>
          <div>
            <span className="text-slate-500 block">Reported Financial Loss</span>
            <strong className="font-mono text-navy-900 text-sm">{formatINR(complaintDetail.complaint.reportedLoss)}</strong>
          </div>
          <div>
            <span className="text-slate-500 block">Verification Status</span>
            <StatusBadge label={complaintDetail.complaint.verificationStatus || 'Pending Officer Review'} />
          </div>
        </div>
      )}

      {/* Real-time Socket.IO Agent Progress */}
      {(running || liveFeed.length > 0) && (
        <div className="vigil-card p-4 bg-slate-900 text-slate-100 border-slate-800">
          <div className="text-xs font-semibold text-teal-400 mb-2 flex items-center gap-2">
            <Cpu className="w-4 h-4" /> Live Agentic Execution Telemetry (Real Backend / FastAPI Orchestrator Events)
          </div>
          <div className="space-y-1.5 font-mono text-[11px] max-h-44 overflow-y-auto">
            {liveFeed.map((e, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-slate-500">[{e.timestamp?.slice(11, 19)}]</span>
                <span className="text-teal-300 font-semibold">{e.step}:</span>
                <span className="text-slate-200">{e.detail}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Investigation Output */}
      {!investigation ? (
        <div className="vigil-card p-10 text-center space-y-3">
          <Radar className="w-10 h-10 text-teal-700 mx-auto opacity-80" />
          <h2 className="text-base font-bold text-navy-900">Ready to Orchestrate Multi-Agent Evidence Trace</h2>
          <p className="text-xs text-slate-600 max-w-lg mx-auto">
            Click <strong>Trace All Available Evidence</strong> above to inspect all digital indicators on <span className="font-mono">{caseId}</span> and dynamically dispatch authorized Cyber Patrol, UPI Intelligence, EXPLOITX Crypto Tracing, Recurrence Detection, Counter-Evidence Challenge, and Evidence-Gap Analysis.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Agent Workflow Execution Cards */}
          <div className="vigil-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-navy-900">
                  Investigation {investigation.investigationId} — Dynamic Agent Routing
                </h2>
                <p className="text-xs text-slate-500">
                  Routed: {(investigation.routed_workflows || []).length} agents · Skipped: {(investigation.skipped_workflows || []).length} · Human review strictly required.
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => navigate('/police/verification')} className="vigil-btn-primary text-xs">
                  Verify in Human Centre <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => navigate('/police/reports')} className="vigil-btn-outline text-xs">
                  Generate Case Report
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(investigation.agent_steps || []).map((st: any, idx: number) => (
                <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900">{st.agent_name}</span>
                    <StatusBadge label={st.status} />
                  </div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">{st.summary}</p>
                  <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {st.duration_ms} ms
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3-Column Findings Summary: Patrol / Financial / EXPLOITX */}
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="vigil-card p-4 space-y-2">
              <div className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-teal-700" /> Cyber Patrol Findings
              </div>
              {(investigation.patrol_results || []).length === 0 ? (
                <p className="text-xs text-slate-500">No URLs patrolled in this trace.</p>
              ) : (
                investigation.patrol_results.map((p: any, i: number) => (
                  <div key={i} className="text-xs space-y-1 bg-slate-50 p-2.5 rounded border">
                    <div className="font-mono text-[11px] break-all font-semibold">{p.final_url || p.original_url}</div>
                    <div>Status: <StatusBadge label={p.availability} /> (HTTP {p.http_status || 'N/A'})</div>
                    <div>Website Risk: <strong>{p.risk_assessment?.website_risk_score ?? '--'}</strong> · Payment Risk: <strong>{p.risk_assessment?.payment_risk_score ?? '--'}</strong></div>
                    <div className="font-mono text-[10px] text-slate-500 truncate">SHA-256: {p.screenshot_sha256}</div>
                  </div>
                ))
              )}
              <button onClick={() => navigate('/police/patrol')} className="text-xs text-teal-700 font-semibold hover:underline">
                Open Live Cyber Patrol & Test-Site Mutator →
              </button>
            </div>

            <div className="vigil-card p-4 space-y-2">
              <div className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-indigo-700" /> UPI & Banking Correlation
              </div>
              <div className="text-xs space-y-1 bg-slate-50 p-2.5 rounded border">
                <div>Matched Synthetic Records: <strong>{investigation.payment_intelligence?.matched_upi_count || 0}</strong></div>
                <div>Linked Complaints: <strong>{investigation.payment_intelligence?.total_linked_complaints || 1}</strong></div>
                <div>Aggregated Pool Loss: <strong className="font-mono">{formatINR(investigation.payment_intelligence?.total_reported_loss)}</strong></div>
              </div>
              <button onClick={() => navigate('/police/financial')} className="text-xs text-teal-700 font-semibold hover:underline">
                Inspect Fund-Flow Graph →
              </button>
            </div>

            <div className="vigil-card p-4 space-y-2">
              <div className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-teal-700" /> EXPLOITX Crypto Intelligence
              </div>
              <div className="text-xs space-y-1 bg-slate-50 p-2.5 rounded border">
                <div>Documented Hops Traced: <strong>{investigation.exploitx_intelligence?.hop_count || 0}</strong></div>
                <div>Golden Window Urgency: <strong className="text-red-700">{investigation.exploitx_intelligence?.golden_window_urgency || 0}/100</strong></div>
                <div>Evidence Window VASP: <strong>{investigation.exploitx_intelligence?.evidence_window?.service_provider || 'N/A'}</strong></div>
              </div>
              <button onClick={() => navigate('/police/exploitx')} className="text-xs text-teal-700 font-semibold hover:underline">
                Open EXPLOITX Multi-Hop Explorer →
              </button>
            </div>
          </div>

          {/* Counter-Evidence & Evidence-Gap Intelligence (Modules 15 & 17) */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="vigil-card p-5 space-y-3 border-amber-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" /> Counter-Evidence AI Agent Review
                </h3>
                <StatusBadge label={investigation.counter_evidence?.recommendation_status || 'Reviewed'} />
              </div>
              <p className="text-xs text-slate-700">{investigation.counter_evidence?.summary}</p>
              <div className="space-y-2">
                {(investigation.counter_evidence?.challenges || []).map((ch: any) => (
                  <div key={ch.challenge_id} className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs">
                    <div className="font-semibold text-amber-950">{ch.category} (-{ch.confidence_penalty} pts)</div>
                    <div className="text-slate-700 mt-0.5">{ch.finding}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5"><em>Alternative explanation:</em> {ch.alternative_explanation}</div>
                  </div>
                ))}
              </div>
              <button onClick={() => navigate('/police/campaigns')} className="text-xs text-teal-700 font-semibold hover:underline">
                Run Interactive Evidence Stress Test →
              </button>
            </div>

            <div className="vigil-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-teal-700" /> Module 17 · Evidence-Gap Intelligence
              </h3>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200">
                  <div className="font-bold text-emerald-900 mb-1 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Confirmed Observations</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {(investigation.evidence_gaps?.confirmed_observations || []).slice(0, 4).map((x: string, i: number) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-red-50/50 border border-red-200">
                  <div className="font-bold text-red-900 mb-1">Missing Critical Records</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {(investigation.evidence_gaps?.missing_records || []).map((x: string, i: number) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border text-xs">
                <div className="font-bold text-navy-900 mb-1">Unverified Assumptions & Associated Service Providers</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600 mb-2">
                  {(investigation.evidence_gaps?.unverified_assumptions || []).map((x: string, i: number) => <li key={i}>{x}</li>)}
                </ul>
                <div className="text-[11px] font-medium text-teal-800">
                  Service Providers: {(investigation.evidence_gaps?.associated_service_providers || []).join(' · ') || 'None identified yet'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
