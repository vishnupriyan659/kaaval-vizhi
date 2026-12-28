import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { UpiBankingIntel } from '../../types/vigil';
import { formatInr } from '../../services/apiAdapter';
import { buildUpiFundFlowGraph } from '../../utils/networkHierarchy';
import { CytoscapeGraph } from './CytoscapeGraph';

interface UpiBankingModuleProps {
  intel: UpiBankingIntel;
}

export const UpiBankingModule: React.FC<UpiBankingModuleProps> = ({ intel }) => {
  const [selectedHopId, setSelectedHopId] = useState<string>(intel.documentedHops[0]?.id || '');
  const activeHop =
    intel.documentedHops.find((h) => h.id === selectedHopId) || intel.documentedHops[0];
  const fundFlowGraph = useMemo(() => buildUpiFundFlowGraph(intel), [intel]);

  return (
    <div className="space-y-5">
      {/* Explicit Legal & Technical Boundary Safeguard */}
      <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-3.5 py-2.5 flex items-start gap-2.5">
        <Lock className="w-4 h-4 text-[#174539] shrink-0 mt-0.5" />
        <p className="text-[11px] text-[#252E2A] leading-relaxed">
          <strong>Authorization Boundary:</strong> A reported UPI ID alone never grants access to
          private bank histories. Documented Layer-2 transfers below represent synthetic authorized
          bank responses; unverified downstream hops require formal Section 94 BNSS production
          notices.
        </p>
      </div>

      {/* Interactive Directional Fund-Flow Visualization */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-[#252E2A]">Documented Fund-Trail Flow</h4>
          <span className="font-data text-[11px] text-[#174539] font-semibold">
            Cluster Loss: {formatInr(intel.totalReportedLossInr)}
          </span>
        </div>

        {fundFlowGraph.nodes.length > 0 && (
          <div className="mb-3 h-[230px] rounded-xl border border-[#DCE2DE] bg-[#F4F6F4] overflow-hidden">
            <CytoscapeGraph
              nodes={fundFlowGraph.nodes}
              edges={fundFlowGraph.edges}
              layoutKind="layered"
              selectedEdgeId={activeHop?.id || null}
              showInlineControls
              onSelectEdge={(edge) => {
                if (edge) setSelectedHopId(edge.id);
              }}
            />
          </div>
        )}

        <div className="bg-[#F4F6F4] border border-[#DCE2DE] rounded-xl p-3 space-y-2.5">
          {intel.documentedHops.map((hop, idx) => {
            const isSelected = activeHop?.id === hop.id;
            const requiresAuth = hop.recordStatus === 'Requires Bank Legal Authorization';

            return (
              <motion.button
                key={hop.id}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                onClick={() => setSelectedHopId(hop.id)}
                className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-[#174539] shadow-xs'
                    : 'bg-white/80 border-[#DCE2DE] hover:border-[#326A54]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-data font-semibold text-[#174539]">
                    Hop {hop.step} · {hop.rail}
                  </span>
                  <span className="font-data font-semibold text-[#252E2A]">
                    {formatInr(hop.amountInr)}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[#252E2A] truncate">{hop.fromIdentifier}</p>
                    <p className="text-[10px] text-[#69756F] truncate">{hop.fromLabel}</p>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 ${
                      requiresAuth ? 'text-[#69756F]' : 'text-[#174539]'
                    }`}
                  />
                  <div className="min-w-0 flex-1 text-right">
                    <p
                      className={`font-medium truncate ${
                        requiresAuth ? 'text-[#B45309] italic' : 'text-[#252E2A]'
                      }`}
                    >
                      {hop.toIdentifier}
                    </p>
                    <p className="text-[10px] text-[#69756F] truncate">{hop.toLabel}</p>
                  </div>
                </div>

                <div className="mt-2 pt-2 border-t border-[#EDF1EE] flex items-center justify-between gap-2 text-[10px]">
                  <span
                    className={
                      requiresAuth ? 'text-[#B42318] font-semibold' : 'text-[#326A54] font-semibold'
                    }
                  >
                    {hop.recordStatus}
                  </span>
                  <span className="font-data text-[#69756F]">{hop.timestamp}</span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Selected Hop Detail */}
        {activeHop && (
          <div className="mt-2.5 bg-white border border-[#DCE2DE] rounded-xl p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#252E2A]">
                Hop {activeHop.step} Record Verification
              </span>
              <span className="font-data text-[11px] text-[#69756F]">Ref: {activeHop.utrRef}</span>
            </div>
            <p className="text-[#55625B] mt-1 leading-relaxed">{activeHop.note}</p>
          </div>
        )}
      </div>

      {/* Reported Payment References & Historical Associations */}
      <div>
        <h4 className="text-xs font-semibold text-[#252E2A] mb-2">
          Reported Payment References &amp; Historical Links
        </h4>
        <div className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-white">
          {intel.reportedReferences.map((ref, idx) => (
            <div key={idx} className="p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-data font-semibold text-[#174539] break-all">
                  {ref.reference}
                </span>
                <span className="font-data text-[11px] text-[#69756F] whitespace-nowrap shrink-0">
                  {ref.relatedComplaintCount} case(s)
                </span>
              </div>
              <p className="text-[11px] text-[#55625B] mt-1 leading-relaxed">
                {ref.historicalFlag}
              </p>
              <p className="text-[10px] text-[#326A54] mt-1 font-semibold inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                {ref.verificationStatus}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Evidence Gaps */}
      <div>
        <h4 className="text-xs font-semibold text-[#252E2A] mb-2">
          Evidence Gaps Requiring Authorization
        </h4>
        <div className="space-y-2">
          {intel.evidenceGaps.map((gap, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-[#FEF2F2]/75 border border-[#F1C5C5] text-xs"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-[#B42318] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#252E2A]">{gap.item}</p>
                  <p className="text-[11px] text-[#B42318] font-medium mt-0.5">
                    {gap.authorityRequired}
                  </p>
                  <p className="text-[11px] text-[#69756F] mt-0.5">{gap.reason}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
