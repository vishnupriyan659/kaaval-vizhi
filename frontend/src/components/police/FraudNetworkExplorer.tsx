import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Filter, Layers } from 'lucide-react';
import { useVigil } from '../../context/VigilContext';
import {
  EdgeEvidenceType,
  NetworkEdgeData,
  NetworkNodeData,
  NodeEntityType,
} from '../../types/vigil';
import { LivingNetwork3D } from '../network/LivingNetwork3D';

const ENTITY_OPTIONS: { type: NodeEntityType; label: string }[] = [
  { type: 'complaint', label: 'Complaints' },
  { type: 'upi', label: 'UPI Handles' },
  { type: 'bank_account', label: 'Bank Accounts' },
  { type: 'crypto_wallet', label: 'Crypto Wallets' },
  { type: 'website', label: 'Websites' },
  { type: 'contact', label: 'Contacts' },
  { type: 'evidence', label: 'Evidence' },
  { type: 'campaign', label: 'Campaigns' },
  { type: 'merchant_legit', label: 'Cleared Business' },
];

const EDGE_OPTIONS: { type: EdgeEvidenceType; label: string }[] = [
  { type: 'documented_transaction', label: 'Documented Transactions' },
  { type: 'observed_association', label: 'Observed Associations' },
  { type: 'unverified_hypothesis', label: 'Unverified AI Hypotheses' },
];

export const FraudNetworkExplorer: React.FC = () => {
  const {
    networkNodes,
    networkEdges,
    complaints,
    openComplaintInWorkspace,
    networkFocusNodeId,
    setNetworkFocusNodeId,
  } = useVigil();

  const [enabledEntities, setEnabledEntities] = useState<NodeEntityType[]>(
    ENTITY_OPTIONS.map((o) => o.type)
  );
  const [enabledEdges, setEnabledEdges] = useState<EdgeEvidenceType[]>(
    EDGE_OPTIONS.map((o) => o.type)
  );
  const [selectedNode, setSelectedNode] = useState<NetworkNodeData | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<NetworkEdgeData | null>(null);

  // Sync focus handed off from Landing Page "Explore Network"
  useEffect(() => {
    if (!networkFocusNodeId) return;
    const match = networkNodes.find((n) => n.id === networkFocusNodeId) || null;
    if (match) {
      setSelectedNode(match);
      setSelectedEdge(null);
    }
  }, [networkFocusNodeId, networkNodes]);

  const toggleEntity = (t: NodeEntityType) => {
    setEnabledEntities((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const toggleEdge = (t: EdgeEvidenceType) => {
    setEnabledEdges((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const filteredNodes = useMemo(
    () => networkNodes.filter((n) => enabledEntities.includes(n.entityType)),
    [networkNodes, enabledEntities]
  );

  const filteredEdges = useMemo(() => {
    const validIds = new Set(filteredNodes.map((n) => n.id));
    return networkEdges.filter(
      (e) =>
        enabledEdges.includes(e.evidenceType) &&
        validIds.has(e.source) &&
        validIds.has(e.target)
    );
  }, [networkEdges, filteredNodes, enabledEdges]);

  const linkedComplaint = selectedNode
    ? complaints.find((c) => c.referenceId === selectedNode.label)
    : undefined;

  const connectedEdgesForNode = useMemo(() => {
    if (!selectedNode) return [];
    return filteredEdges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [selectedNode, filteredEdges]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#DCE2DE]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#326A54]">
            Unified Cross-Case 3D Entity Intelligence
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#252E2A] mt-1 tracking-tight">
            Fraud Network Explorer
          </h1>
          <p className="text-xs text-[#69756F] mt-1">
            {filteredNodes.length} visible entities · {filteredEdges.length} relationships ·
            Interactive 3D topology with instant 2D forensic inspection toggle
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEnabledEntities(ENTITY_OPTIONS.map((o) => o.type));
            setEnabledEdges(EDGE_OPTIONS.map((o) => o.type));
            setSelectedNode(null);
            setSelectedEdge(null);
            setNetworkFocusNodeId(null);
          }}
          className="text-xs font-semibold text-[#174539] hover:underline whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
        >
          Reset All Filters
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-[#69756F] inline-flex items-center gap-1 mr-1">
            <Layers className="w-3.5 h-3.5 text-[#174539]" /> Entities:
          </span>
          {ENTITY_OPTIONS.map((opt) => {
            const active = enabledEntities.includes(opt.type);
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => toggleEntity(opt.type)}
                className={`px-2.5 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#174539] text-white border-[#174539]'
                    : 'bg-white text-[#69756F] border-[#DCE2DE] hover:border-[#174539] hover:text-[#174539]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EDF1EE]">
          <span className="text-[11px] font-semibold text-[#69756F] inline-flex items-center gap-1 mr-1">
            <Filter className="w-3.5 h-3.5 text-[#326A54]" /> Relationship Basis:
          </span>
          {EDGE_OPTIONS.map((opt) => {
            const active = enabledEdges.includes(opt.type);
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => toggleEdge(opt.type)}
                className={`px-2.5 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EDF4EF] text-[#174539] border-[#326A54] font-semibold'
                    : 'bg-white text-[#69756F] border-[#DCE2DE] hover:border-[#326A54]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 3D Living Graph + Contextual Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-4">
          <LivingNetwork3D
            nodes={filteredNodes}
            edges={filteredEdges}
            heightClass="h-[580px]"
            focusNodeId={networkFocusNodeId}
            showClusterPresets
            enableCampaignExpansion
            allow2DInspectionToggle
            default2DLayout="clustered"
            onSelectNode={(n) => {
              setSelectedNode(n);
              if (n) {
                setSelectedEdge(null);
                setNetworkFocusNodeId(n.id);
              } else {
                setNetworkFocusNodeId(null);
              }
            }}
            onSelectEdge={(e) => {
              setSelectedEdge(e);
              if (e) setSelectedNode(null);
            }}
          />
        </div>

        <aside className="xl:col-span-4 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-5 min-h-[632px] flex flex-col justify-between">
          {selectedNode ? (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#EDF1EE]">
                <p className="text-[11px] font-data font-semibold text-[#174539] capitalize">
                  {selectedNode.entityType.replace('_', ' ')}
                </p>
                <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1 break-all">
                  {selectedNode.label}
                </h2>
                {selectedNode.sublabel && (
                  <p className="text-xs text-[#69756F] mt-0.5">{selectedNode.sublabel}</p>
                )}
              </div>

              <p className="text-xs text-[#55625B] leading-relaxed">{selectedNode.summary}</p>

              <div>
                <h3 className="text-xs font-semibold text-[#252E2A] mb-2">Entity Attributes</h3>
                <dl className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-white text-xs">
                  {Object.entries(selectedNode.metadata).map(([k, v]) => (
                    <div key={k} className="px-3.5 py-2 flex items-center justify-between gap-2">
                      <dt className="text-[#69756F]">{k}</dt>
                      <dd className="font-data text-[#252E2A] font-medium text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#252E2A] mb-2">
                  Connected Relationships ({connectedEdgesForNode.length})
                </h3>
                <div className="space-y-2 max-h-[210px] overflow-y-auto">
                  {connectedEdgesForNode.map((edge) => (
                    <div
                      key={edge.id}
                      className="p-2.5 rounded-lg bg-white border border-[#DCE2DE] text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#252E2A]">{edge.label}</span>
                        <span className="font-data text-[10px] text-[#174539] capitalize">
                          {edge.evidenceType.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[#69756F] mt-0.5">{edge.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              {linkedComplaint && (
                <button
                  type="button"
                  onClick={() => openComplaintInWorkspace(linkedComplaint.id)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] transition-colors cursor-pointer"
                >
                  Open {linkedComplaint.referenceId} in Investigation Workspace
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : selectedEdge ? (
            <div className="space-y-4">
              <div className="pb-4 border-b border-[#EDF1EE]">
                <p className="text-[11px] font-data font-semibold text-[#326A54] capitalize">
                  {selectedEdge.evidenceType.replace('_', ' ')}
                </p>
                <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1">
                  {selectedEdge.label}
                </h2>
              </div>
              <p className="text-xs text-[#55625B] leading-relaxed">{selectedEdge.detail}</p>
              <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl p-3.5 text-xs text-[#252E2A]">
                {selectedEdge.evidenceType === 'documented_transaction'
                  ? 'Documented Transaction: Supported by complainant payment receipt, on-chain hash, or authorized synthetic bank record.'
                  : selectedEdge.evidenceType === 'observed_association'
                    ? 'Observed Association: Corroborated through Cyber Patrol snapshot or multiple independent complainant reports.'
                    : 'Unverified AI Hypothesis: Requires human investigator verification and supporting records before enforcement reliance.'}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#174539]">Evidence Inspector</p>
                <h2 className="font-editorial text-2xl font-bold text-[#252E2A] mt-1">
                  Select a 3D entity or link
                </h2>
                <p className="text-xs text-[#69756F] mt-2 leading-relaxed">
                  Click any assembly in the 3D Living Intelligence Network to fly the camera to it,
                  highlight its connected evidence cluster, and inspect evidentiary metadata. Click
                  empty canvas space to restore the full 360° overview.
                </p>
              </div>
              <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#252E2A]">3D Spatial Legend</p>
                <p className="text-[#69756F]">
                  • <strong className="text-[#174539]">Forest Green cores &amp; hubs</strong>{' '}
                  represent citizen complaints and active Tamil Nadu campaigns.
                </p>
                <p className="text-[#69756F]">
                  • <strong className="text-[#2B6770]">Teal octahedra</strong> represent EXPLOITX
                  traced cryptocurrency wallets.
                </p>
                <p className="text-[#69756F]">
                  • <strong className="text-[#326A54]">Sage ring assemblies</strong> mark Kanchi
                  Weaves Heritage, cleared via the Counter-Evidence Agent.
                </p>
              </div>
            </div>
          )}

          <p className="text-[11px] text-[#69756F] pt-4 border-t border-[#EDF1EE]">
            Synchronized with Citizen Portal submissions and CSV imports in real time.
          </p>
        </aside>
      </div>
    </motion.div>
  );
};
