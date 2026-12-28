import React, { useEffect, useState } from 'react';
import { Flame, FlaskConical, ShieldAlert, TrendingUp, Languages, RotateCcw } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { StatusBadge } from '../components/StatusBadge';

export const CampaignReincarnationPage: React.FC = () => {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [earlyWarning, setEarlyWarning] = useState<any>(null);
  const [clues, setClues] = useState<any[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [stressResult, setStressResult] = useState<any>(null);
  const [counterRes, setCounterRes] = useState<any>(null);
  const [advisory, setAdvisory] = useState<any>(null);

  const loadAll = async () => {
    const [cRes, ewRes] = await Promise.all([
      apiRequest('/api/graph/campaigns'),
      apiRequest('/api/graph/early-warning'),
    ]);
    setCampaigns(cRes.campaigns || []);
    setEarlyWarning(ewRes);
    const flagship = (cRes.campaigns || []).find((c: any) => c.campaignId === 'CAMP-FINVEST-2026');
    if (flagship?.stressTestClues) {
      setClues(flagship.stressTestClues);
      runStress(flagship.stressTestClues, []);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const runStress = async (activeClues: any[], excl: string[]) => {
    const res = await apiRequest('/api/verification/stress-test', {
      method: 'POST',
      body: { caseId: 'CMP-2026-DEMO-001', campaignId: 'CAMP-FINVEST-2026', clues: activeClues, excludedClueIds: excl },
    });
    setStressResult(res);
  };

  const toggleClue = (clueId: string) => {
    const next = excludedIds.includes(clueId)
      ? excludedIds.filter((x) => x !== clueId)
      : [...excludedIds, clueId];
    setExcludedIds(next);
    runStress(clues, next);
  };

  const runSharedCdnCounterTest = async () => {
    const res = await apiRequest('/api/verification/counter-evidence', {
      method: 'POST',
      body: {
        caseId: 'CMP-2026-BENIGN-003',
        proposedClaim: 'Link kovai-textiles.test to Apex FinVest VIP syndicate via shared CloudEdge CDN IP',
        proposedConfidence: 64,
        clues: [
          {
            clue_id: 'cdn-only',
            label: 'Shared CloudEdge-Demo-CDN IP (198.51.100.42)',
            clue_type: 'shared_infrastructure',
            weight: 0.35,
            reliability: 0.45,
            supports_link: true,
            is_shared_infrastructure_only: true,
          },
        ],
        knownBenignEntities: ['kovai-textiles.test'],
        sharedCdnDetected: true,
        duplicateRatio: 0.0,
      },
    });
    setCounterRes(res);
  };

  const generateAdvisory = async (district: string, category: string, growthRatio: number) => {
    const res = await apiRequest('/api/graph/early-warning/draft-advisory', {
      method: 'POST',
      body: { district, category, growthRatio },
    });
    setAdvisory(res);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900">Campaigns, Scam Reincarnation, Evidence Stress Testing & Early Warning</h1>
        <p className="text-xs text-slate-500">Modules 14, 15, 16 & 19 · Interactive clue ablation simulator, Counter-Evidence Agent & bilingual public safety advisories</p>
      </div>

      {/* SIGNATURE INNOVATION: Interactive Evidence Stress Testing (Module 16) */}
      <div className="vigil-card p-5 border-2 border-teal-600/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-700 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4" /> Module 16 · Interactive Evidence Stress Testing Simulator
            </div>
            <h2 className="text-base font-bold text-navy-900">
              Temporarily Include / Exclude Clues for Apex FinVest VIP Syndicate (Original Evidence Preserved)
            </h2>
          </div>
          <button
            onClick={() => { setExcludedIds([]); runStress(clues, []); }}
            className="vigil-btn-outline text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restore All Clues
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-2">
            {clues.map((c) => {
              const isExcluded = excludedIds.includes(c.clue_id);
              const impact = stressResult?.clue_impacts?.find((ci: any) => ci.clue_id === c.clue_id);
              return (
                <label
                  key={c.clue_id}
                  className={`flex items-start justify-between gap-3 p-3 rounded-lg border cursor-pointer transition ${
                    isExcluded ? 'bg-slate-100 border-dashed border-slate-300 opacity-65' : 'bg-white border-slate-200 hover:border-teal-400'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={!isExcluded}
                      onChange={() => toggleClue(c.clue_id)}
                      className="mt-1 accent-teal-700"
                    />
                    <div className="text-xs">
                      <div className={`font-semibold ${isExcluded ? 'line-through text-slate-500' : 'text-navy-900'}`}>{c.label}</div>
                      <div className="text-[11px] text-slate-500">
                        Source: {c.source_ref} · Weight: {c.weight} · Reliability: {c.reliability}
                        {c.is_shared_infrastructure_only && <span className="ml-1.5 text-amber-700 font-medium">(Shared Infra Only)</span>}
                      </div>
                    </div>
                  </div>
                  {impact && (
                    <span className="shrink-0 font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      LOO Δ -{impact.leave_one_out_drop} pts
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          {stressResult && (
            <div className="lg:col-span-5 bg-navy-900 text-white rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-navy-800 p-3 rounded-lg">
                  <div className="text-[11px] text-slate-400">Baseline Assessment</div>
                  <div className="text-2xl font-bold text-slate-200 font-mono">{stressResult.previous_score}%</div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{stressResult.previous_assessment}</div>
                </div>
                <div className="bg-navy-800 p-3 rounded-lg border border-teal-500/40">
                  <div className="text-[11px] text-teal-300">Stress-Tested Assessment</div>
                  <div className="text-2xl font-bold text-teal-400 font-mono">
                    {stressResult.updated_score}%
                    <span className="text-xs ml-1.5 text-amber-300">({stressResult.delta >= 0 ? '+' : ''}{stressResult.delta})</span>
                  </div>
                  <div className="text-[11px] text-white mt-0.5">{stressResult.updated_assessment}</div>
                </div>
              </div>

              {stressResult.most_influential_clue && (
                <div className="p-3 rounded-lg bg-navy-800/80 text-xs">
                  <div className="text-teal-300 font-semibold mb-0.5">Most Influential Clue</div>
                  <div>{stressResult.most_influential_clue.label} (removal shifts score by -{stressResult.most_influential_clue.leave_one_out_drop} pts)</div>
                </div>
              )}

              <div className="p-3 rounded-lg bg-teal-900/40 border border-teal-500/30 text-xs">
                <div className="font-semibold text-teal-300 mb-0.5">Recommended Next Verification</div>
                <div className="text-slate-100">{stressResult.recommended_verification}</div>
              </div>
              <div className="text-[11px] text-slate-400">
                Original case evidence remains untouched and immutable in the Evidence Vault.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Counter-Evidence Live Challenge Demo (Module 15) */}
      <div className="vigil-card p-5 space-y-3 border-amber-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" /> Module 15 · Counter-Evidence AI Agent (False-Positive Prevention)
            </h2>
            <p className="text-xs text-slate-500">Test how VIGIL challenges and withdraws an erroneous shared-CDN link to legitimate merchant kovai-textiles.test</p>
          </div>
          <button onClick={runSharedCdnCounterTest} className="vigil-btn-navy text-xs">
            Run Counter-Evidence Challenge on Shared-CDN Case
          </button>
        </div>
        {counterRes && (
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-amber-950">{counterRes.summary}</strong>
              <StatusBadge label={counterRes.recommendation_status} />
            </div>
            <div className="grid md:grid-cols-2 gap-2.5 pt-1">
              {counterRes.challenges.map((c: any) => (
                <div key={c.challenge_id} className="bg-white p-2.5 rounded border border-amber-200">
                  <div className="font-bold text-navy-900">{c.category} (-{c.confidence_penalty} pts)</div>
                  <div className="text-slate-700 mt-0.5">{c.finding}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Alt: {c.alternative_explanation}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Discovered Campaigns & Scam Reincarnation (Module 14) */}
      <div className="vigil-card p-5 space-y-3">
        <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-600" /> Module 14 · Fraud Campaigns & Scam Reincarnation Detection
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {campaigns.map((c) => (
            <div key={c.campaignId} className={`p-4 rounded-xl border text-xs space-y-2 ${c.reincarnationOf ? 'border-red-300 bg-red-50/30' : 'border-slate-200 bg-slate-50/40'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] text-slate-500">{c.campaignId} · {c.category}</div>
                  <div className="text-sm font-bold text-navy-900">{c.name}</div>
                </div>
                <StatusBadge label={c.isHistorical ? 'Low' : c.reincarnationOf ? 'Critical' : 'High'} />
              </div>
              <p className="text-slate-700 leading-relaxed">{c.modusOperandi}</p>
              {c.reincarnationParent && (
                <div className="p-2.5 rounded-lg bg-red-100/70 border border-red-200 text-red-950">
                  <strong>Possible Scam Reincarnation Alert:</strong> Linked to closed historical campaign{' '}
                  <span className="font-mono font-semibold">{c.reincarnationParent.name}</span> ({c.reincarnationParent.firstSeen} – {c.reincarnationParent.lastSeen}). Shared indicators:{' '}
                  <span className="font-mono">{c.reincarnationParent.sharedIndicators.join(', ')}</span>
                </div>
              )}
              <div className="flex flex-wrap gap-3 pt-1 font-mono text-[11px] text-slate-600">
                <span>Complaints: <strong>{c.liveComplaintCount || c.complaintCount}</strong> ({c.liveDuplicateCount || c.duplicateCount} dup)</span>
                <span>Loss: <strong>{formatINR(c.liveTotalLoss || c.totalReportedLoss)}</strong></span>
                <span>Districts: {(c.districts || []).slice(0, 3).join(', ')}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Module 19: Emerging Scam Early Warning + Bilingual Public Awareness Draft */}
      {earlyWarning && (
        <div className="vigil-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-navy-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-teal-700" /> Module 19 · Emerging Scam Early Warning (Tamil Nadu District Surges)
              </h2>
              <p className="text-xs text-slate-500">{earlyWarning.privacyGuard}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {earlyWarning.districtSurges.slice(0, 8).map((d: any) => (
              <div key={d.district} className="p-3 rounded-lg border bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between">
                  <strong className="text-navy-900">{d.district}</strong>
                  <StatusBadge label={d.severity} />
                </div>
                <div className="font-mono text-slate-700">Last 7d: <strong>{d.last7Days}</strong> (Base: {d.weeklyBaseline}/wk · <strong>{d.growthRatio}x</strong>)</div>
                <button
                  onClick={() => generateAdvisory(d.district, earlyWarning.categorySurges[0]?.category || 'Part-Time Task / Job Fraud', d.growthRatio)}
                  className="text-[11px] text-teal-700 font-semibold hover:underline inline-flex items-center gap-1"
                >
                  <Languages className="w-3 h-3" /> Draft Tamil & English Alert
                </button>
              </div>
            ))}
          </div>

          {advisory && (
            <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-200 space-y-3 text-xs">
              <div className="font-bold text-teal-950">{advisory.status}</div>
              <div className="grid md:grid-cols-2 gap-4">
                <pre className="whitespace-pre-wrap font-sans bg-white p-3 rounded-lg border text-slate-800">{advisory.englishDraft}</pre>
                <pre className="whitespace-pre-wrap font-sans bg-white p-3 rounded-lg border text-slate-800">{advisory.tamilDraft}</pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
