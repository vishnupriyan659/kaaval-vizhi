import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  History,
  Pause,
  Play,
  RefreshCcw,
  ShieldCheck,
} from 'lucide-react';
import { useVigil } from '../../context/VigilContext';
import { formatInr } from '../../services/apiAdapter';
import { LivingNetwork3D } from '../network/LivingNetwork3D';
import { CounterEvidencePanel } from './CounterEvidencePanel';

export const CampaignIntelligence: React.FC = () => {
  const {
    campaigns,
    networkNodes,
    networkEdges,
    counterEvidenceCases,
    timeMachineStages,
    openComplaintInWorkspace,
    complaints,
  } = useVigil();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    campaigns[0]?.id || 'camp-001'
  );
  const [stageIdx, setStageIdx] = useState<number>(Math.max(0, timeMachineStages.length - 1));
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const activeCampaign = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0];
  const currentStage =
    timeMachineStages[Math.min(stageIdx, Math.max(0, timeMachineStages.length - 1))] ||
    timeMachineStages[0];

  // Auto-advance playback for Investigation Time Machine
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStageIdx((prev) => {
        if (prev >= timeMachineStages.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isPlaying, timeMachineStages.length]);

  const timeMachineGraph = useMemo(() => {
    const nodeSet = new Set(currentStage.activeNodeIds);
    const edgeSet = new Set(currentStage.activeEdgeIds);
    return {
      nodes: networkNodes.filter((n) => nodeSet.has(n.id)),
      edges: networkEdges.filter((e) => edgeSet.has(e.id)),
    };
  }, [currentStage, networkNodes, networkEdges]);

  const linkedComplaints = useMemo(() => {
    if (!activeCampaign) return [];
    return complaints.filter((c) => activeCampaign.linkedComplaintIds.includes(c.id));
  }, [activeCampaign, complaints]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE2DE]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            Persistent Fraud Memory &amp; 3D Historical Replay
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] mt-1 tracking-tight">
            Campaign Intelligence &amp; Time Machine
          </h1>
          <p className="text-xs text-[#69756F] mt-1">
            Scam reincarnation detection, reused infrastructure tracking, automatic case expansion,
            and 3D timeline replay
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {campaigns.map((camp) => (
            <button
              key={camp.id}
              type="button"
              onClick={() => setSelectedCampaignId(camp.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                activeCampaign?.id === camp.id
                  ? 'bg-[#174539] text-white border-[#174539]'
                  : 'bg-white text-[#55625B] border-[#DCE2DE] hover:border-[#174539] hover:text-[#174539]'
              }`}
            >
              {camp.codeName}
            </button>
          ))}
        </div>
      </div>

      {/* INVESTIGATION TIME MACHINE (3D Living Network Evolution) */}
      <section className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EDF1EE]">
          <div>
            <p className="text-xs font-semibold text-[#174539] inline-flex items-center gap-1.5">
              <History className="w-4 h-4" />
              3D Investigation Time Machine — Kaveri Utility Wave Evolution
            </p>
            <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-0.5">
              Stage {stageIdx + 1}: {currentStage.phaseTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!isPlaying && stageIdx === timeMachineStages.length - 1) {
                  setStageIdx(0);
                }
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause Replay' : 'Replay Evolution'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStageIdx(0);
              }}
              className="p-2 rounded-lg border border-[#DCE2DE] bg-white text-[#55625B] hover:border-[#174539] hover:text-[#174539] cursor-pointer"
              aria-label="Reset timeline to Stage 1"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Timeline Slider Control */}
        <div className="bg-white border border-[#DCE2DE] rounded-xl px-5 py-4">
          <input
            type="range"
            min={0}
            max={Math.max(0, timeMachineStages.length - 1)}
            step={1}
            value={Math.min(stageIdx, Math.max(0, timeMachineStages.length - 1))}
            onChange={(e) => {
              setIsPlaying(false);
              setStageIdx(Number(e.target.value));
            }}
            aria-label="Investigation Time Machine stage slider"
            className="w-full vigil-slider"
          />
          <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
            {timeMachineStages.map((st, idx) => (
              <button
                key={st.stageIndex}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStageIdx(idx);
                }}
                className={`text-left text-[11px] transition-colors cursor-pointer ${
                  idx === stageIdx
                    ? 'text-[#174539] font-semibold'
                    : idx < stageIdx
                      ? 'text-[#252E2A]'
                      : 'text-[#69756F]'
                }`}
              >
                <span className="font-data block">{st.dateLabel}</span>
                <span className="text-[10px] truncate block">Stage {idx + 1}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Live 3D Graph + Synchronized Stage Metrics & Officer Decision */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-7">
            <LivingNetwork3D
              nodes={timeMachineGraph.nodes}
              edges={timeMachineGraph.edges}
              heightClass="h-[420px]"
              compact
              allow2DInspectionToggle
              default2DLayout="chronological"
            />
          </div>

          <div className="xl:col-span-5 flex flex-col justify-between bg-white border border-[#DCE2DE] rounded-xl p-5 space-y-4">
            {/* Stage Snapshot Metrics */}
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[#EDF1EE]">
              <div>
                <p className="text-[10px] text-[#69756F]">Linked Cases</p>
                <p className="font-data text-2xl font-semibold text-[#252E2A]">
                  {currentStage.complaintCount}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#69756F]">Cumulative Loss</p>
                <p className="font-data text-lg font-semibold text-[#174539] mt-0.5">
                  {formatInr(currentStage.cumulativeLossInr)}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#69756F]">Risk Assessment</p>
                <p
                  className={`font-data text-sm font-semibold mt-1 ${
                    currentStage.riskLevel === 'Critical' ? 'text-[#B42318]' : 'text-[#B45309]'
                  }`}
                >
                  {currentStage.riskLevel}
                </p>
              </div>
            </div>

            <div className="space-y-3 flex-1">
              <p className="text-xs text-[#252E2A] leading-relaxed">{currentStage.summary}</p>

              <div>
                <p className="text-[11px] font-semibold text-[#69756F] mb-1.5">
                  Evidence Available at {currentStage.dateLabel}
                </p>
                <ul className="space-y-1 text-xs text-[#55625B]">
                  {currentStage.availableEvidence.map((ev, i) => (
                    <li key={i}>• {ev}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Recorded Historical Officer Decision */}
            <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#174539] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Recorded Officer Decision
                </span>
                <span className="font-data text-[#69756F]">
                  {currentStage.officerDecision.timestamp}
                </span>
              </div>
              <p className="text-[#252E2A] mt-1 leading-relaxed">
                {currentStage.officerDecision.action}
              </p>
              <p className="text-[10px] text-[#69756F] mt-1">
                Logged by {currentStage.officerDecision.officer}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ACTIVE CAMPAIGN INTELLIGENCE DOSSIER */}
      {activeCampaign && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6 space-y-6">
            <div className="pb-4 border-b border-[#EDF1EE]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-data font-semibold text-[#174539]">
                  {activeCampaign.codeName} · {activeCampaign.status}
                </span>
                <span className="font-data text-[#252E2A] font-semibold">
                  Total Reported: {formatInr(activeCampaign.totalReportedLossInr)}
                </span>
              </div>
              <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1">
                {activeCampaign.title}
              </h2>
              <p className="text-xs text-[#69756F] mt-1">
                {activeCampaign.firstSeen} · Districts:{' '}
                {activeCampaign.affectedDistricts.join(', ')}
              </p>
            </div>

            {/* Emerging Scam Warning (Semantic Red Alert) */}
            <div className="bg-[#FEF2F2] border border-[#F1C5C5] rounded-xl p-4 flex items-start gap-3 text-xs">
              <AlertTriangle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#B42318]">
                  Emerging Scam Warning &amp; Automatic Case Expansion
                </p>
                <p className="text-[#252E2A] mt-1 leading-relaxed">
                  {activeCampaign.emergingWarning}
                </p>
              </div>
            </div>

            {/* Scam Reincarnation Comparison Table */}
            <div>
              <h3 className="text-xs font-semibold text-[#252E2A] mb-2.5">
                Scam Reincarnation Comparison (Evidence-Supported Historical Match)
              </h3>
              <div className="overflow-x-auto border border-[#DCE2DE] rounded-xl bg-white">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#F4F6F4] border-b border-[#DCE2DE] text-[11px] text-[#69756F]">
                      <th className="py-2.5 px-3">Dimension</th>
                      <th className="py-2.5 px-3">Historical Wave</th>
                      <th className="py-2.5 px-3">Current 2027 Wave</th>
                      <th className="py-2.5 px-3">Assessment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1EE]">
                    {activeCampaign.reincarnationComparison.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-medium text-[#252E2A]">{row.dimension}</td>
                        <td className="py-2.5 px-3 text-[#69756F]">{row.historicalCampaign}</td>
                        <td className="py-2.5 px-3 text-[#252E2A]">{row.currentWave}</td>
                        <td className="py-2.5 px-3 font-data text-[11px] font-semibold text-[#174539] whitespace-nowrap">
                          {row.matchStrength}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Persistent Fraud Memory — Reused Identifiers */}
            <div>
              <h3 className="text-xs font-semibold text-[#252E2A] mb-2.5">
                Persistent Fraud Memory — Reused Identifiers Highlighted
              </h3>
              <div className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-white">
                {activeCampaign.reusedIdentifiers.map((ri, i) => (
                  <div
                    key={i}
                    className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-data font-semibold text-[#174539]">{ri.identifier}</p>
                      <p className="text-[11px] text-[#69756F] mt-0.5">
                        {ri.type} · Prior sighting: {ri.priorCampaign} ({ri.priorDate})
                      </p>
                    </div>
                    <span className="font-data text-[11px] text-[#252E2A] whitespace-nowrap">
                      Cases: {ri.currentCases.join(', ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Linked Complaints */}
            <div>
              <h3 className="text-xs font-semibold text-[#252E2A] mb-2">
                Linked Complaint Group ({linkedComplaints.length} cases)
              </h3>
              <div className="flex flex-wrap gap-2">
                {linkedComplaints.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openComplaintInWorkspace(c.id)}
                    className="px-3 py-1.5 rounded-lg border border-[#DCE2DE] bg-white hover:border-[#174539] text-xs font-data font-semibold text-[#174539] transition-colors cursor-pointer"
                  >
                    {c.referenceId} · {c.district}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dedicated Counter-Evidence Showcase */}
          <div className="xl:col-span-5 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-6">
            <CounterEvidencePanel cases={counterEvidenceCases} compact />
          </div>
        </section>
      )}
    </motion.div>
  );
};
