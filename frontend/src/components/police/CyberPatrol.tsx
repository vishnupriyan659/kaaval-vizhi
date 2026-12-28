import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowUpRight, Clock, Eye, Globe, Play, RefreshCw, ShieldAlert, Zap } from 'lucide-react';
import { useVigil } from '../../context/VigilContext';

export const CyberPatrol: React.FC = () => {
  const {
    websites,
    rawPatrolSchedules,
    complaints,
    openComplaintInWorkspace,
    runLivePatrolSchedule,
    runLivePatrolTick,
    mutateControlledTestSite,
    resetControlledTestSites,
    pushToast,
  } = useVigil();
  const [selectedDomain, setSelectedDomain] = useState<string>(websites[0]?.domain || '');
  const [compareIdx, setCompareIdx] = useState<number>(1);
  const [busyAction, setBusyAction] = useState<string>('');
  const [lastPatrolNote, setLastPatrolNote] = useState<string>('');

  const activeSite = websites.find((w) => w.domain === selectedDomain) || websites[0];
  if (!activeSite) return null;

  const matchingSchedule = rawPatrolSchedules.find(
    (s: any) =>
      s.url === activeSite.url ||
      s.domain === activeSite.domain ||
      String(s.url || '').includes(activeSite.domain)
  );

  const handleRunPatrol = async () => {
    const schedId = matchingSchedule?.scheduleId || rawPatrolSchedules[0]?.scheduleId;
    if (!schedId) return;
    setBusyAction('run');
    try {
      const out = await runLivePatrolSchedule(schedId);
      const rec = out?.recurrenceDetection;
      setLastPatrolNote(
        out?.changeDetected
          ? `CHANGE DETECTED: ${out.changeSummary}${rec?.reincarnationDetected ? ` · Recurring Scam Match (${rec.matchedCampaigns?.length || 1} campaign)` : ''}`
          : `Passive check succeeded on ${out?.schedule?.url || activeSite.url} · Availability: ${out?.patrol?.availability || 'online'}.`
      );
    } catch (err: any) {
      pushToast({ tone: 'error', title: 'Patrol check failed', detail: err?.message });
    } finally {
      setBusyAction('');
    }
  };

  const handleMutateSite = async () => {
    setBusyAction('mutate');
    try {
      const finvestSite = websites.find((w) => w.url.includes('finvest-vip'));
      if (finvestSite) {
        setSelectedDomain(finvestSite.domain);
      }
      const out = await mutateControlledTestSite('finvest-vip');
      setLastPatrolNote(out?.message || 'Controlled test site payment endpoint mutated.');
    } catch (err: any) {
      pushToast({ tone: 'error', title: 'Mutation failed', detail: err?.message });
    } finally {
      setBusyAction('');
    }
  };

  const handleResetSites = async () => {
    setBusyAction('reset');
    try {
      await resetControlledTestSites();
      setLastPatrolNote('Controlled test sites reset to baseline state.');
    } catch (err: any) {
      pushToast({ tone: 'error', title: 'Reset failed', detail: err?.message });
    } finally {
      setBusyAction('');
    }
  };

  const handleAdaptiveTick = async () => {
    setBusyAction('tick');
    try {
      const out = await runLivePatrolTick();
      setLastPatrolNote(
        out?.executed?.schedule?.url
          ? `Adaptive scheduler selected & checked ${out.executed.schedule.url}`
          : 'Adaptive scheduler evaluated all queues.'
      );
    } catch (err: any) {
      pushToast({ tone: 'error', title: 'Adaptive tick failed', detail: err?.message });
    } finally {
      setBusyAction('');
    }
  };

  const activeShot =
    activeSite.screenshots[Math.min(compareIdx, activeSite.screenshots.length - 1)] ||
    activeSite.screenshots[0];
  const baselineShot = activeSite.screenshots[0];

  const linkedComplaints = complaints.filter((c) => activeSite.relatedComplaintIds.includes(c.id));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-6"
    >
      {/* Header & Controlled Simulation Disclosure */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE2DE]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            Controlled Digital Patrolling Workspace
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] mt-1 tracking-tight">
            Cyber Patrol
          </h1>
          <p className="text-xs text-[#69756F] mt-1">
            Monitoring reported fraud domains, DOM content mutations, blacklist status, and evidence
            gaps
          </p>
        </div>

        <div className="space-y-2.5 max-w-xl">
          <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-3.5 py-2 text-[11px] text-[#252E2A]">
            <strong>Authorized Controlled Patrol Boundary:</strong> Live passive HTTP/HTML checks
            run strictly against allowlisted controlled test sites (:4050) with SSRF protection &amp;
            SHA-256 archival. External registrar/blacklist lookups are labelled demonstration
            adapters.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleRunPatrol}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] disabled:opacity-60 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {busyAction === 'run' ? 'Patrolling…' : 'Run Live Patrol Check'}
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleAdaptiveTick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DCE2DE] text-[#252E2A] text-xs font-medium hover:border-[#174539] hover:text-[#174539] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Adaptive Tick
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleMutateSite}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#F3D9B1] text-[#B45309] text-xs font-medium hover:bg-[#FEF7EC] disabled:opacity-60 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              Mutate Test-Site UPI
            </button>
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleResetSites}
              className="px-2.5 py-1.5 text-xs text-[#69756F] hover:text-[#252E2A] cursor-pointer"
            >
              Reset Test Site
            </button>
          </div>
        </div>
      </div>

      {lastPatrolNote && (
        <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-4 py-2.5 text-xs text-[#174539] font-medium flex items-center justify-between gap-3">
          <span>{lastPatrolNote}</span>
          <button
            type="button"
            onClick={() => setLastPatrolNote('')}
            className="text-[11px] hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split: Monitored Domains List + Detailed Patrol Dossier */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monitored Websites List */}
        <div className="xl:col-span-4 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EDF1EE] flex items-center justify-between text-xs text-[#69756F]">
            <span>Monitored Domains ({websites.length})</span>
            <span className="font-data">Adaptive Cadence</span>
          </div>

          <div className="divide-y divide-[#EDF1EE]">
            {websites.map((site) => {
              const selected = site.domain === activeSite.domain;
              return (
                <button
                  key={site.domain}
                  type="button"
                  onClick={() => {
                    setSelectedDomain(site.domain);
                    setCompareIdx(site.screenshots.length - 1);
                  }}
                  className={`w-full text-left px-4 py-4 transition-colors cursor-pointer ${
                    selected ? 'bg-[#EDF4EF]' : 'hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-data font-semibold text-[#252E2A] truncate">
                      {site.domain}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        site.riskAssessment === 'Critical' ? 'text-[#B42318]' : 'text-[#B45309]'
                      }`}
                    >
                      {site.riskAssessment} Risk
                    </span>
                  </div>
                  <p className="text-xs text-[#69756F] mt-1 truncate">
                    Spoofs: {site.spoofedEntity}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#69756F]">
                    <span>{site.monitoringPriority}</span>
                    <span className="font-data">{site.relatedComplaintIds.length} complaint(s)</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Domain Detailed Intelligence */}
        <div className="xl:col-span-8 space-y-6">
          {/* Domain Overview & Adaptive Recommendation */}
          <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#EDF1EE]">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#174539] font-data font-semibold">
                  <Globe className="w-3.5 h-3.5" />
                  <span>{activeSite.domain}</span>
                </div>
                <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1">
                  Target Impersonated: {activeSite.spoofedEntity}
                </h2>
                <p className="text-xs text-[#69756F] mt-1">
                  {activeSite.availability} · Registered {activeSite.registeredDate} ·{' '}
                  {activeSite.hostingRegion}
                </p>
              </div>
              <div className="text-xs sm:text-right shrink-0">
                <p className="text-[#69756F]">Monitoring Priority</p>
                <p className="font-data font-semibold text-[#174539] mt-0.5">
                  {activeSite.monitoringPriority}
                </p>
              </div>
            </div>

            {/* Adaptive Monitoring Recommendation */}
            <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-4 py-3 text-xs">
              <p className="font-semibold text-[#174539]">Adaptive Monitoring Recommendation</p>
              <p className="text-[#252E2A] mt-1 leading-relaxed">
                {activeSite.adaptiveRecommendation}
              </p>
            </div>

            {/* Forensic Screenshot History & Content-Change Comparison */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-semibold text-[#252E2A] inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#174539]" />
                  Forensic Snapshot History &amp; Content Changes (Simulated)
                </h3>
                <div className="flex items-center gap-1.5">
                  {activeSite.screenshots.map((ss, idx) => (
                    <button
                      key={ss.id}
                      type="button"
                      onClick={() => setCompareIdx(idx)}
                      className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
                        activeShot.id === ss.id
                          ? 'bg-[#174539] text-white border-[#174539]'
                          : 'bg-white text-[#69756F] border-[#DCE2DE] hover:border-[#174539]'
                      }`}
                    >
                      {ss.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rendered Forensic Webpage Capture Preview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#F4F6F4] border border-[#DCE2DE] rounded-xl overflow-hidden">
                  <div className="px-3 py-2 bg-[#EDF1EE] border-b border-[#DCE2DE] flex items-center justify-between text-[10px] font-data text-[#55625B]">
                    <span className="truncate">{activeSite.url}</span>
                    <span className="shrink-0 ml-2">{activeShot.capturedAt}</span>
                  </div>
                  <div className="p-4 bg-white m-3 rounded-lg border border-[#DCE2DE] space-y-3">
                    <p className="text-[10px] font-data text-[#326A54]">
                      CAPTURED PAGE PREVIEW (SIMULATED)
                    </p>
                    <p className="text-sm font-semibold text-[#252E2A]">{activeShot.pageTitle}</p>
                    <p className="text-xs text-[#55625B] leading-relaxed">
                      {activeShot.headlineText}
                    </p>
                    <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-md px-3 py-2 font-data text-[11px] text-[#174539]">
                      {activeShot.paymentPrompt}
                    </div>
                    <div className="inline-block px-3 py-1.5 rounded-md bg-[#252E2A] text-white text-[11px]">
                      {activeShot.ctaLabel}
                    </div>
                  </div>
                </div>

                {/* Change Delta & Payment Indicators */}
                <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#252E2A]">
                      Observation Diff vs. Baseline
                    </p>
                    <p className="text-[11px] text-[#69756F] mt-1 leading-relaxed">
                      {activeShot.visualNote}
                    </p>

                    {activeShot.changedFields.length > 0 ? (
                      <div className="mt-3 space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#B42318]">
                          Significant Content Changes:
                        </p>
                        <ul className="space-y-1 text-xs text-[#252E2A]">
                          {activeShot.changedFields.map((ch) => (
                            <li key={ch} className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#B42318]" />
                              <span>{ch}</span>
                            </li>
                          ))}
                        </ul>
                        {baselineShot.id !== activeShot.id && (
                          <p className="text-[11px] font-data text-[#69756F] pt-2 border-t border-[#EDF1EE]">
                            Baseline ({baselineShot.capturedAt}): {baselineShot.paymentPrompt}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-[#69756F]">
                        Baseline capture established for future mutation diffing.
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EDF1EE]">
                    <p className="text-[11px] font-semibold text-[#252E2A] mb-1">
                      Observed Payment Indicators
                    </p>
                    <div className="font-data text-[11px] text-[#174539] space-y-0.5">
                      {activeSite.paymentIndicators.map((p) => (
                        <p key={p} className="break-all">
                          {p}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Blacklist Results & Evidence Gaps */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
                <h4 className="text-xs font-semibold text-[#252E2A] mb-2.5">
                  Blacklist Assessment (Simulated)
                </h4>
                <div className="divide-y divide-[#EDF1EE] text-xs">
                  {activeSite.blacklistStatus.map((b, idx) => (
                    <div
                      key={idx}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-[#252E2A] font-medium">{b.source}</p>
                        <p className="text-[10px] font-data text-[#69756F]">{b.checkedAt}</p>
                      </div>
                      <span
                        className={`font-data text-[11px] font-semibold ${
                          b.result === 'Listed'
                            ? 'text-[#B42318]'
                            : b.result === 'Under Review'
                              ? 'text-[#B45309]'
                              : 'text-[#69756F]'
                        }`}
                      >
                        {b.result}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
                <h4 className="text-xs font-semibold text-[#252E2A] mb-2.5 inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#B45309]" />
                  Evidence Gaps
                </h4>
                <ul className="space-y-2 text-xs text-[#55625B]">
                  {activeSite.evidenceGaps.map((g, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <AlertCircle className="w-3.5 h-3.5 text-[#B42318] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{g}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Patrol Activity Timeline & Linked Complaints */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-5">
              <h3 className="text-xs font-semibold text-[#252E2A] mb-3 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#174539]" />
                Patrol Activity Timeline
              </h3>
              <ol className="space-y-3.5">
                {activeSite.patrolTimeline.map((pt, i) => (
                  <li
                    key={i}
                    className="text-xs border-b border-[#EDF1EE] pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#252E2A]">{pt.event}</span>
                      <span className="font-data text-[10px] text-[#69756F]">{pt.timestamp}</span>
                    </div>
                    <p className="text-[#69756F] mt-0.5 leading-relaxed">{pt.detail}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-5">
              <h3 className="text-xs font-semibold text-[#252E2A] mb-3">
                Previous Complaint Associations ({linkedComplaints.length})
              </h3>
              <div className="divide-y divide-[#EDF1EE]">
                {linkedComplaints.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openComplaintInWorkspace(c.id)}
                    className="w-full text-left py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 hover:text-[#174539] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-data text-[11px] font-semibold text-[#174539]">
                        {c.referenceId}
                      </p>
                      <p className="text-xs text-[#252E2A] truncate">{c.title}</p>
                      <p className="text-[10px] text-[#69756F]">
                        {c.district} · {c.status}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 shrink-0 text-[#69756F]" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
