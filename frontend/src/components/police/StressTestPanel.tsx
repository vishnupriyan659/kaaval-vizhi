import React from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Sliders } from 'lucide-react';
import { StressTestClue } from '../../types/vigil';

interface StressTestPanelProps {
  clues: StressTestClue[];
  excludedClueIds: string[];
  onToggleClue: (clueId: string) => void;
  onResetAll: () => void;
}

export const StressTestPanel: React.FC<StressTestPanelProps> = ({
  clues,
  excludedClueIds,
  onToggleClue,
  onResetAll,
}) => {
  const originalScore = Math.min(
    96,
    clues.reduce((acc, c) => acc + c.influenceWeight, 0)
  );
  const excludedSet = new Set(excludedClueIds);
  const excludedClues = clues.filter((c) => excludedSet.has(c.id));

  const updatedScore = Math.max(
    8,
    clues
      .filter((c) => !excludedSet.has(c.id))
      .reduce((acc, c) => acc + c.influenceWeight, 0)
  );

  const delta = updatedScore - originalScore;

  const getBand = (score: number) => {
    if (score >= 80) return { label: 'Strongly Corroborated Link', color: '#174539' };
    if (score >= 55) return { label: 'Moderately Supported — Verify Gaps', color: '#326A54' };
    if (score >= 30) return { label: 'Weak Circumstantial Link', color: '#B45309' };
    return { label: 'Insufficient Basis — Do Not Enforce', color: '#B42318' };
  };

  const origBand = getBand(originalScore);
  const newBand = getBand(updatedScore);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EDF1EE]">
        <div>
          <p className="text-xs font-semibold text-[#174539] inline-flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            Evidence Stress Testing (What-If)
          </p>
          <p className="text-[11px] text-[#69756F] mt-0.5">
            Temporarily exclude clues to test robustness; original evidence is never modified.
          </p>
        </div>
        {excludedClueIds.length > 0 && (
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#174539] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Restore All
          </button>
        )}
      </div>

      {/* Original vs Updated Assessment Comparison */}
      <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] text-[#69756F]">Original Assessment</p>
            <p className="font-data text-2xl font-semibold text-[#252E2A] mt-0.5">
              {originalScore}%
            </p>
            <p className="text-[11px] font-medium mt-0.5" style={{ color: origBand.color }}>
              {origBand.label}
            </p>
          </div>
          <div className="border-l border-[#EDF1EE] pl-4">
            <p className="text-[10px] text-[#69756F]">Updated What-If Assessment</p>
            <motion.p
              key={updatedScore}
              initial={{ scale: 0.94, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1 }}
              className="font-data text-2xl font-semibold mt-0.5"
              style={{ color: newBand.color }}
            >
              {updatedScore}%
              {delta !== 0 && <span className="text-xs font-normal ml-1.5">({delta}%)</span>}
            </motion.p>
            <p className="text-[11px] font-medium mt-0.5" style={{ color: newBand.color }}>
              {newBand.label}
            </p>
          </div>
        </div>

        {/* Animated Strength Meter */}
        <div className="h-2 rounded-full bg-[#EDF1EE] overflow-hidden">
          <motion.div
            animate={{ width: `${updatedScore}%` }}
            transition={{ type: 'spring', stiffness: 200, damping: 24 }}
            className="h-full rounded-full"
            style={{ backgroundColor: newBand.color }}
          />
        </div>
      </div>

      {/* Interactive Clue Toggle List */}
      <div>
        <div className="flex items-center justify-between text-[11px] text-[#69756F] mb-2">
          <span className="font-semibold text-[#252E2A]">Toggle Individual Evidence Clues</span>
          <span>3D Graph updates immediately</span>
        </div>

        <div className="space-y-2">
          {clues.map((clue) => {
            const excluded = excludedSet.has(clue.id);
            return (
              <div
                key={clue.id}
                className={`p-3 rounded-xl border transition-all ${
                  excluded
                    ? 'bg-[#F4F6F4] border-dashed border-[#A9C2B3] opacity-75'
                    : 'bg-white border-[#DCE2DE]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        excluded ? 'line-through text-[#69756F]' : 'text-[#252E2A]'
                      }`}
                    >
                      {clue.label}
                    </p>
                    <p className="text-[10px] text-[#69756F] mt-0.5">
                      {clue.category} · {clue.sourceType} ·{' '}
                      <span className="font-data text-[#174539] font-semibold">
                        Influence: {clue.influenceWeight} pts
                      </span>
                    </p>
                    <p className="text-[11px] text-[#55625B] mt-1">{clue.summary}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleClue(clue.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      excluded
                        ? 'bg-white text-[#174539] border-[#174539]'
                        : 'bg-[#F4F6F4] text-[#55625B] border-[#DCE2DE] hover:border-[#174539] hover:text-[#174539]'
                    }`}
                  >
                    {excluded ? 'Restore' : 'Exclude'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Missing Information & Recommended Verification when clues are excluded */}
      {excludedClues.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#FEF7EC] border border-[#F3D9B1] rounded-xl p-4 space-y-2.5"
        >
          <p className="text-xs font-semibold text-[#252E2A]">
            Impact of Excluded Clues ({excludedClues.length}) &amp; Recommended Verification
          </p>
          {excludedClues.map((c) => (
            <div
              key={c.id}
              className="text-[11px] border-t border-[#F3D9B1] pt-2 first:border-t-0 first:pt-0"
            >
              <p className="font-semibold text-[#B45309]">Gap: {c.missingVerificationIfExcluded}</p>
              <p className="text-[#55625B] mt-0.5">
                Recommended Action: {c.recommendedActionIfExcluded}
              </p>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
};
