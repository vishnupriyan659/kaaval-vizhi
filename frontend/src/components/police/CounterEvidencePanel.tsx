import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Scale, ShieldCheck, ShieldOff } from 'lucide-react';
import { CounterEvidenceCase } from '../../types/vigil';

interface CounterEvidencePanelProps {
  cases: CounterEvidenceCase[];
  compact?: boolean;
}

export const CounterEvidencePanel: React.FC<CounterEvidencePanelProps> = ({
  cases,
  compact = false,
}) => {
  const [selectedId, setSelectedId] = useState<string>(cases[0]?.id || '');
  const active = cases.find((c) => c.id === selectedId) || cases[0];

  if (!active) return null;

  const outcomeStyle =
    active.outcome === 'Withdrawn'
      ? 'text-[#174539] bg-[#EDF4EF] border-[#C5D8CC]'
      : active.outcome === 'Strengthened'
        ? 'text-[#B42318] bg-[#FEF2F2] border-[#F1C5C5]'
        : 'text-[#B45309] bg-[#FEF7EC] border-[#F3D9B1]';

  return (
    <div className="space-y-5">
      {/* Case Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDF1EE]">
        <div>
          <p className="text-xs font-semibold text-[#174539] inline-flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5" />
            Counter-Evidence Verification Agent
          </p>
          <p className="text-[11px] text-[#69756F] mt-0.5">
            Actively searches for contradictory evidence before recommending any suspect link
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {cases.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`px-2.5 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer ${
                active.id === c.id
                  ? 'bg-[#174539] text-white border-[#174539]'
                  : 'bg-white text-[#69756F] border-[#DCE2DE] hover:border-[#174539]'
              }`}
            >
              {c.outcome === 'Withdrawn' ? 'Kanchi Weaves (Cleared)' : 'HDFC-DEMO-3319'}
            </button>
          ))}
        </div>
      </div>

      {/* Verdict Summary Header */}
      <motion.div
        key={active.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white border border-[#DCE2DE] rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#252E2A]">{active.subjectEntity}</p>
            <p className="text-[11px] text-[#69756F]">{active.subjectType}</p>
          </div>
          <div className={`px-3 py-1 rounded-lg border text-xs font-semibold ${outcomeStyle}`}>
            Association {active.outcome}
          </div>
        </div>

        {/* Confidence Shift Bar */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#EDF1EE]">
          <div>
            <p className="text-[10px] text-[#69756F]">Initial Automated Assessment</p>
            <p className="font-data text-lg font-semibold text-[#69756F] mt-0.5">
              {active.initialConfidence}%
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#69756F]">After Counter-Evidence Review</p>
            <p
              className={`font-data text-lg font-semibold mt-0.5 ${
                active.outcome === 'Withdrawn' ? 'text-[#326A54]' : 'text-[#B42318]'
              }`}
            >
              {active.revisedConfidence}% ({active.outcome})
            </p>
          </div>
        </div>

        <p className="text-xs text-[#252E2A] leading-relaxed">{active.executiveSummary}</p>
      </motion.div>

      {/* Side-by-Side Supporting vs Contradictory Evidence */}
      <div className={`grid grid-cols-1 ${compact ? '' : 'md:grid-cols-2'} gap-4`}>
        {/* Supporting Evidence */}
        <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
          <h4 className="text-xs font-semibold text-[#174539] pb-2 border-b border-[#EDF1EE]">
            Supporting Evidence ({active.supportingEvidence.length})
          </h4>
          <div className="mt-3 space-y-3">
            {active.supportingEvidence.map((item) => (
              <div key={item.id} className="text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#252E2A]">{item.title}</p>
                  <span className="text-[10px] font-data text-[#326A54] whitespace-nowrap shrink-0">
                    {item.weightLabel}
                  </span>
                </div>
                <p className="text-[11px] text-[#69756F] mt-0.5 leading-relaxed">{item.detail}</p>
                <p className="text-[10px] text-[#69756F] mt-1">Source: {item.source}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Contradictory Evidence */}
        <div className="bg-white border border-[#C5D8CC] rounded-xl p-4">
          <h4 className="text-xs font-semibold text-[#326A54] pb-2 border-b border-[#EDF1EE] inline-flex items-center gap-1.5">
            {active.outcome === 'Withdrawn' ? (
              <ShieldOff className="w-3.5 h-3.5" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            Contradictory Evidence ({active.contradictoryEvidence.length})
          </h4>
          <div className="mt-3 space-y-3">
            {active.contradictoryEvidence.map((item) => (
              <div key={item.id} className="text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#252E2A]">{item.title}</p>
                  <span className="text-[10px] font-data text-[#326A54] whitespace-nowrap shrink-0">
                    {item.weightLabel}
                  </span>
                </div>
                <p className="text-[11px] text-[#55625B] mt-0.5 leading-relaxed">{item.detail}</p>
                <p className="text-[10px] text-[#69756F] mt-1">Source: {item.source}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reasoning Audit & Officer Guidance */}
      <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl p-4 space-y-2">
        <p className="text-xs font-semibold text-[#174539]">Officer Guidance</p>
        <p className="text-xs text-[#252E2A] leading-relaxed">{active.officerGuidance}</p>
        <ol className="pt-2 border-t border-[#DCE2DE] space-y-1 text-[11px] text-[#55625B] list-decimal list-inside">
          {active.reasoningSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </div>
    </div>
  );
};
