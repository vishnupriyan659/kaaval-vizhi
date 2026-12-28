import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Globe,
  History,
  Mail,
  MessageSquare,
  Scale,
  Sliders,
} from 'lucide-react';
import { useVigil } from '../../context/VigilContext';
import {
  EMAIL_PHISHING_INTEL_MAP,
  SOCIAL_INDICATORS_MAP,
  STRESS_TEST_CLUES,
} from '../../data/syntheticDataset';
import {
  buildInvestigationSubgraph,
  detectModulesForComplaint,
  formatInr,
  getOrBuildExploitxIntel,
  getOrBuildUpiIntel,
} from '../../services/apiAdapter';
import {
  mapBackendExploitxToUi,
  mapBackendUpiToUi,
} from '../../services/liveBackend';
import { InvestigationModuleId, NetworkEdgeData, NetworkNodeData } from '../../types/vigil';
import { LivingNetwork3D } from '../network/LivingNetwork3D';
import { UpiBankingModule } from './UpiBankingModule';
import { ExploitxCryptoModule } from './ExploitxCryptoModule';
import { CounterEvidencePanel } from './CounterEvidencePanel';
import { StressTestPanel } from './StressTestPanel';
import { SignatureButton } from '../ui/SignatureButton';

type RightTabId = InvestigationModuleId | 'counter_evidence' | 'stress_test';

const MODULE_LABELS: Record<RightTabId, string> = {
  upi_banking: 'UPI & Banking',
  exploitx_crypto: 'EXPLOITX Crypto',
  website_intel: 'Website',
  email_phishing: 'Email & Phishing',
  social_media: 'Social Media',
  historical_fraud: 'Historical',
  counter_evidence: 'Counter-Evidence',
  stress_test: 'Stress Test',
};

export const InvestigationWorkspace: React.FC = () => {
  const {
    complaints,
    selectedComplaintId,
    setSelectedComplaintId,
    networkNodes,
    networkEdges,
    websites,
    campaigns,
    counterEvidenceCases,
    backendUpiIntel,
    backendExploitxIntel,
    investigationsByComplaint,
    liveAgentSteps,
    traceComplaintEvidence,
    runLiveStressTest,
    markComplaintTraced,
    pushToast,
  } = useVigil();

  const complaint = useMemo(
    () => complaints.find((c) => c.id === selectedComplaintId) || complaints[0],
    [complaints, selectedComplaintId]
  );

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [isTracing, setIsTracing] = useState(false);
  const [revealedCount, setRevealedCount] = useState<number>(999);
  const [traceStatusMsg, setTraceStatusMsg] = useState<string>('');
  const [selectedNode, setSelectedNode] = useState<NetworkNodeData | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<NetworkEdgeData | null>(null);
  const [excludedClueIds, setExcludedClueIds] = useState<string[]>([]);
  const [liveStressResult, setLiveStressResult] = useState<any | null>(null);
  const traceTimersRef = useRef<number[]>([]);

  const clearTraceTimers = () => {
    traceTimersRef.current.forEach((id) => window.clearTimeout(id));
    traceTimersRef.current = [];
  };

  useEffect(() => clearTraceTimers, []);

  const detectedModules = useMemo(
    () => (complaint ? detectModulesForComplaint(complaint) : []),
    [complaint]
  );

  const availableTabs: RightTabId[] = useMemo(() => {
    return [...detectedModules, 'counter_evidence', 'stress_test'];
  }, [detectedModules]);

  const [activeTab, setActiveTab] = useState<RightTabId>(availableTabs[0] || 'upi_banking');

  // Keep active tab valid when switching complaints
  useEffect(() => {
    clearTraceTimers();
    setIsTracing(false);
    if (!availableTabs.includes(activeTab)) {
      setActiveTab(availableTabs[0] || 'upi_banking');
    }
    setSelectedNode(null);
    setSelectedEdge(null);
    setTraceStatusMsg('');
    setRevealedCount(complaint?.traced ? 999 : 2);
  }, [complaint?.id]);

  const fullSubgraph = useMemo(() => {
    if (!complaint) return { nodes: [], edges: [] };
    return buildInvestigationSubgraph(complaint, networkNodes, networkEdges);
  }, [complaint, networkNodes, networkEdges]);

  const visibleSubgraph = useMemo(() => {
    const visibleNodes = fullSubgraph.nodes.slice(0, Math.max(1, revealedCount));
    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    const visibleEdges = fullSubgraph.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
    );
    return { nodes: visibleNodes, edges: visibleEdges };
  }, [fullSubgraph, revealedCount]);

  // Excluded edges derived from Stress Test panel toggles
  const excludedEdgeIds = useMemo(() => {
    return STRESS_TEST_CLUES.filter((c) => excludedClueIds.includes(c.id)).map(
      (c) => c.edgeIdToAffect
    );
  }, [excludedClueIds]);

  const handleTraceEvidence = async () => {
    if (!complaint || isTracing) return;
    clearTraceTimers();
    setIsTracing(true);
    setRevealedCount(1);
    setRightOpen(true);

    const totalNodes = Math.max(1, fullSubgraph.nodes.length);
    const modNames = detectedModules.map((m) => MODULE_LABELS[m]).join(', ');
    setTraceStatusMsg(`Dispatching multi-agent orchestrator (${modNames}) via FastAPI + MongoDB Atlas…`);

    for (let i = 1; i <= totalNodes; i++) {
      const id = window.setTimeout(() => {
        setRevealedCount(i);
      }, i * 180);
      traceTimersRef.current.push(id);
    }

    try {
      const inv = await traceComplaintEvidence(complaint.id);
      markComplaintTraced(complaint.id);
      setRevealedCount(999);
      setTraceStatusMsg(
        `Investigation ${inv.investigationId} complete: ${(inv.routed_workflows || []).length} specialized agents executed · ${totalNodes} entities mapped.`
      );
    } catch (err: any) {
      setRevealedCount(999);
      setTraceStatusMsg(err?.message || 'Autonomous trace encountered an error.');
      pushToast({
        tone: 'error',
        title: 'Evidence trace failed',
        detail: err?.message || 'Ensure backend & FastAPI AI service are reachable.',
      });
    } finally {
      clearTraceTimers();
      setIsTracing(false);
    }
  };

  const handleToggleStressClue = async (id: string) => {
    const next = excludedClueIds.includes(id)
      ? excludedClueIds.filter((x) => x !== id)
      : [...excludedClueIds, id];
    setExcludedClueIds(next);
    if (!complaint) return;
    try {
      const res = await runLiveStressTest({
        caseId: complaint.id,
        campaignId: complaint.campaignId || 'CAMP-FINVEST-2026',
        clues: STRESS_TEST_CLUES.map((c) => ({
          clue_id: c.id,
          label: c.label,
          clue_type: c.category.toLowerCase(),
          weight: c.influenceWeight / 40,
          reliability: 0.9,
          supports_link: true,
        })),
        excludedClueIds: next,
      });
      setLiveStressResult(res);
    } catch {
      // local deterministic fallback remains visible in StressTestPanel
    }
  };

  if (!complaint) return null;

  const upiIntel = mapBackendUpiToUi(complaint, backendUpiIntel) || getOrBuildUpiIntel(complaint);
  const cryptoIntel =
    mapBackendExploitxToUi(complaint, backendExploitxIntel) || getOrBuildExploitxIntel(complaint);
  const activeInvestigation = investigationsByComplaint[complaint.id];
  const emailIntel = EMAIL_PHISHING_INTEL_MAP[complaint.id];
  const socialIntel = SOCIAL_INDICATORS_MAP[complaint.id] || [];
  const matchingWebsite = websites.find((w) =>
    complaint.identifiers.urls.some((u) => u.includes(w.domain))
  );
  const matchingCampaign = campaigns.find((c) => c.id === complaint.campaignId);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-4"
    >
      {/* Top Workspace Control Strip — Single Prominent Trace Evidence SignatureButton */}
      <div className="bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-[#69756F]">
              <span className="font-data font-semibold text-[#174539]">
                {complaint.referenceId}
              </span>
              <span aria-hidden="true">·</span>
              <span>{complaint.district}</span>
              <span aria-hidden="true">·</span>
              <span className="font-data text-[#252E2A] font-semibold">
                {formatInr(complaint.amountInr)}
              </span>
            </div>
            <h1 className="font-editorial text-xl sm:text-2xl font-bold text-[#252E2A] leading-tight truncate max-w-xl">
              {complaint.title}
            </h1>
          </div>

          <select
            value={complaint.id}
            onChange={(e) => setSelectedComplaintId(e.target.value)}
            aria-label="Switch active investigation case"
            className="px-3 py-2 text-xs bg-white border border-[#DCE2DE] rounded-lg text-[#252E2A] max-w-[230px]"
          >
            {complaints.map((c) => (
              <option key={c.id} value={c.id}>
                {c.referenceId} — {c.district}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setLeftOpen((o) => !o)}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#DCE2DE] rounded-xl bg-white text-[#55625B] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
            title="Toggle case dossier panel"
          >
            <ChevronLeft
              className={`w-3.5 h-3.5 transition-transform ${leftOpen ? '' : 'rotate-180'}`}
            />
            <span className="hidden sm:inline">Case</span>
          </button>

          <SignatureButton
            variant="primary"
            size="sm"
            loading={isTracing}
            icon={<Compass className={`w-3.5 h-3.5 ${isTracing ? 'animate-spin' : ''}`} />}
            onClick={handleTraceEvidence}
          >
            {isTracing ? 'Tracing…' : 'Trace Evidence'}
          </SignatureButton>

          <button
            type="button"
            onClick={() => setRightOpen((o) => !o)}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#DCE2DE] rounded-xl bg-white text-[#55625B] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
            title="Toggle intelligence results panel"
          >
            <span className="hidden sm:inline">Intel</span>
            <ChevronRight
              className={`w-3.5 h-3.5 transition-transform ${rightOpen ? '' : 'rotate-180'}`}
            />
          </button>
        </div>
      </div>

      {/* Trace Status Strip + Live Multi-Agent Execution Steps */}
      {(traceStatusMsg || activeInvestigation || (isTracing && liveAgentSteps.length > 0)) && (
        <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-4 py-3 space-y-2 text-xs text-[#252E2A]">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium">
              {traceStatusMsg ||
                `Investigation ${activeInvestigation?.investigationId} · ${(activeInvestigation?.routed_workflows || []).length} agents completed`}
            </p>
            <span className="font-data text-[11px] font-semibold text-[#174539] whitespace-nowrap">
              {visibleSubgraph.nodes.length}/{fullSubgraph.nodes.length} nodes revealed
            </span>
          </div>
          {(activeInvestigation?.agent_steps?.length > 0 || liveAgentSteps.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#C5D8CC]/60">
              {(activeInvestigation?.agent_steps || liveAgentSteps.slice(-6)).map((st: any, idx: number) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-white border border-[#DCE2DE] font-data text-[10px] text-[#174539]"
                  title={st.summary || st.detail}
                >
                  {st.agent_name || st.step}: {st.status}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Three-Panel Collapsible Signature Investigation Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Complaint Details & Case Evidence */}
        {leftOpen && (
          <motion.aside
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-3 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-4 space-y-4 max-h-[680px] overflow-y-auto"
          >
            <div className="pb-3 border-b border-[#EDF1EE]">
              <p className="text-[11px] font-semibold text-[#174539]">Complaint Dossier</p>
              <p className="text-xs text-[#69756F] mt-1">
                {complaint.category} · {complaint.priority} ({complaint.priorityScore})
              </p>
              <p className="text-xs text-[#55625B] mt-2 leading-relaxed">
                {complaint.originalDescription}
              </p>
            </div>

            <div className="space-y-2 pb-3 border-b border-[#EDF1EE]">
              <p className="text-[11px] font-semibold text-[#252E2A]">Auto-Detected Modules</p>
              <p className="text-[11px] text-[#69756F]">
                Determined automatically from available identifiers:
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {detectedModules.map((mod) => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => {
                      setRightOpen(true);
                      setActiveTab(mod);
                    }}
                    className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
                      activeTab === mod
                        ? 'bg-[#174539] text-white border-[#174539]'
                        : 'bg-white text-[#252E2A] border-[#DCE2DE] hover:border-[#174539]'
                    }`}
                  >
                    {MODULE_LABELS[mod]}
                  </button>
                ))}
              </div>
            </div>

            {/* Identifiers Summary */}
            <div className="space-y-1.5 pb-3 border-b border-[#EDF1EE] font-data text-[11px]">
              <p className="font-sans font-semibold text-[#252E2A]">Reported Clues</p>
              {complaint.identifiers.upiIds.map((u) => (
                <p key={u} className="text-[#174539] break-all">
                  UPI · {u}
                </p>
              ))}
              {complaint.identifiers.bankAccounts.map((b) => (
                <p key={b} className="text-[#252E2A] break-all">
                  AC · {b}
                </p>
              ))}
              {complaint.identifiers.walletAddresses.map((w) => (
                <p key={w} className="text-[#2B6770] break-all">
                  WALLET · {w}
                </p>
              ))}
              {complaint.identifiers.urls.map((u) => (
                <p key={u} className="text-[#3E5C76] break-all">
                  URL · {u}
                </p>
              ))}
              {complaint.identifiers.phones.map((p) => (
                <p key={p} className="text-[#55625B] break-all">
                  TEL · {p}
                </p>
              ))}
            </div>

            {/* Attached Case Evidence */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[#252E2A]">
                Case Evidence ({complaint.documents.length})
              </p>
              {complaint.documents.length === 0 ? (
                <p className="text-[11px] text-[#69756F]">
                  No uploaded files attached to this record.
                </p>
              ) : (
                complaint.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-2.5 rounded-lg bg-white border border-[#DCE2DE] text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 font-medium text-[#252E2A]">
                      <FileText className="w-3.5 h-3.5 text-[#174539] shrink-0" />
                      <span className="truncate">{doc.name}</span>
                    </div>
                    <p className="font-data text-[10px] text-[#69756F] mt-1">
                      SHA-256: {doc.sha256Short} · {doc.integrityStatus}
                    </p>
                  </div>
                ))
              )}
            </div>
          </motion.aside>
        )}

        {/* CENTRE PANEL: 3D Living Investigation Network (with 2D Cytoscape Toggle) */}
        <div
          className={`bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl p-4 space-y-3 ${
            leftOpen && rightOpen
              ? 'lg:col-span-5'
              : leftOpen || rightOpen
                ? 'lg:col-span-8'
                : 'lg:col-span-12'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-lg font-bold text-[#252E2A]">
                Living Investigation Network
              </h2>
              <p className="text-[11px] text-[#69756F]">
                {visibleSubgraph.nodes.length} entities · {visibleSubgraph.edges.length} connections
                {excludedClueIds.length > 0
                  ? ` · ${excludedClueIds.length} stress-test clue(s) temporarily excluded`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRightOpen(true);
                  setActiveTab('counter_evidence');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                  activeTab === 'counter_evidence'
                    ? 'bg-[#174539] text-white border-[#174539]'
                    : 'bg-white text-[#55625B] border-[#DCE2DE] hover:border-[#174539]'
                }`}
              >
                <Scale className="w-3 h-3" />
                Counter-Evidence
              </button>
              <button
                type="button"
                onClick={() => {
                  setRightOpen(true);
                  setActiveTab('stress_test');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                  activeTab === 'stress_test'
                    ? 'bg-[#174539] text-white border-[#174539]'
                    : 'bg-white text-[#55625B] border-[#DCE2DE] hover:border-[#174539]'
                }`}
              >
                <Sliders className="w-3 h-3" />
                Stress Test
              </button>
            </div>
          </div>

          <LivingNetwork3D
            nodes={visibleSubgraph.nodes}
            edges={visibleSubgraph.edges}
            excludedEdgeIds={excludedEdgeIds}
            heightClass="h-[480px]"
            compact
            allow2DInspectionToggle
            default2DLayout={
              detectedModules.includes('upi_banking') ||
              detectedModules.includes('exploitx_crypto')
                ? 'layered'
                : 'clustered'
            }
            onSelectNode={(n) => {
              setSelectedNode(n);
              if (n) setSelectedEdge(null);
            }}
            onSelectEdge={(e) => {
              setSelectedEdge(e);
              if (e) setSelectedNode(null);
            }}
          />

          {/* Selected Node or Edge Contextual Inspector Strip */}
          <div className="bg-white border border-[#DCE2DE] rounded-xl px-4 py-3 min-h-[72px]">
            {selectedNode ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#252E2A]">{selectedNode.label}</span>
                  <span className="font-data text-[11px] text-[#174539]">
                    {selectedNode.sublabel || selectedNode.entityType}
                  </span>
                </div>
                <p className="text-xs text-[#55625B] mt-1">{selectedNode.summary}</p>
              </div>
            ) : selectedEdge ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#252E2A]">
                    Relationship: {selectedEdge.label}
                  </span>
                  <span className="font-data text-[11px] text-[#326A54] capitalize">
                    {selectedEdge.evidenceType.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-[#55625B] mt-1">{selectedEdge.detail}</p>
              </div>
            ) : (
              <p className="text-xs text-[#69756F]">
                Orbit or click any 3D entity to fly-to and inspect its evidentiary status, switch
                to 2D Inspection mode anytime, or click{' '}
                <strong className="text-[#174539]">Trace Evidence</strong> to progressively expand
                clues.
              </p>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Contextual Intelligence Modules */}
        {rightOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-4 bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl flex flex-col max-h-[680px] overflow-hidden"
          >
            {/* Contextual Tabs */}
            <div className="px-3 pt-3 pb-2 border-b border-[#EDF1EE] flex items-center gap-1 overflow-x-auto bg-white">
              {availableTabs.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#174539] text-white'
                        : 'text-[#69756F] hover:bg-[#EDF4EF] hover:text-[#174539]'
                    }`}
                  >
                    {MODULE_LABELS[tab]}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Body */}
            <div className="p-4 overflow-y-auto flex-1">
              {activeTab === 'upi_banking' && <UpiBankingModule intel={upiIntel} />}

              {activeTab === 'exploitx_crypto' && <ExploitxCryptoModule intel={cryptoIntel} />}

              {activeTab === 'website_intel' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#174539]">
                    <Globe className="w-4 h-4" />
                    Website Intelligence (Simulated Observation)
                  </div>
                  {matchingWebsite ? (
                    <div className="space-y-3 text-xs">
                      <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5 space-y-1.5">
                        <p className="font-data font-semibold text-[#252E2A]">
                          {matchingWebsite.domain}
                        </p>
                        <p className="text-[#69756F]">
                          Spoofed Target: {matchingWebsite.spoofedEntity}
                        </p>
                        <p className="text-[#69756F]">
                          Registered: {matchingWebsite.registeredDate} ·{' '}
                          {matchingWebsite.hostingRegion}
                        </p>
                        <p className="text-[#174539] font-semibold">
                          {matchingWebsite.availability}
                        </p>
                      </div>
                      <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5">
                        <p className="font-semibold text-[#252E2A] mb-1.5">Blacklist Checks</p>
                        {matchingWebsite.blacklistStatus.map((b, i) => (
                          <div
                            key={i}
                            className="flex justify-between py-1 border-b border-[#EDF1EE] last:border-0 text-[11px]"
                          >
                            <span className="text-[#55625B]">{b.source}</span>
                            <span
                              className={`font-data font-semibold ${
                                b.result === 'Listed' ? 'text-[#B42318]' : 'text-[#326A54]'
                              }`}
                            >
                              {b.result}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-[11px] text-[#252E2A] leading-relaxed bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl p-3">
                        <strong>Adaptive Recommendation:</strong>{' '}
                        {matchingWebsite.adaptiveRecommendation}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 text-xs text-[#55625B]">
                      Reported URL ({complaint.identifiers.urls[0] || 'Pending extraction'}) has
                      been queued for controlled Cyber Patrol baseline capture.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'email_phishing' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#174539]">
                    <Mail className="w-4 h-4" />
                    Email &amp; Phishing Header Analysis
                  </div>
                  {emailIntel ? (
                    <div className="space-y-3 text-xs">
                      <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5 space-y-1.5 font-data text-[11px]">
                        <p className="text-[#252E2A]">From: {emailIntel.senderAddress}</p>
                        <p className="text-[#174539] font-semibold">
                          Reply-To: {emailIntel.replyTo}
                        </p>
                        <p className="text-[#55625B]">Relay IP: {emailIntel.originatingIp}</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        {[
                          { k: 'SPF', v: emailIntel.spf },
                          { k: 'DKIM', v: emailIntel.dkim },
                          { k: 'DMARC', v: emailIntel.dmarc },
                        ].map((auth) => (
                          <div
                            key={auth.k}
                            className="bg-white border border-[#DCE2DE] rounded-lg p-2.5"
                          >
                            <p className="text-[10px] text-[#69756F]">{auth.k}</p>
                            <p className="font-data text-xs font-semibold text-[#B42318] mt-0.5">
                              {auth.v}
                            </p>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-[#55625B] leading-relaxed">
                        {emailIntel.verdictNote}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 text-xs text-[#55625B]">
                      Reported email ({complaint.identifiers.emails[0] || 'None'}) queued for
                      header SPF/DKIM/DMARC inspection once raw .eml attachment is supplied.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'social_media' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#174539]">
                    <MessageSquare className="w-4 h-4" />
                    Reported Social Media Indicators
                  </div>
                  {socialIntel.length > 0 ? (
                    <div className="space-y-3">
                      {socialIntel.map((s, i) => (
                        <div
                          key={i}
                          className="bg-white border border-[#DCE2DE] rounded-xl p-3.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#252E2A]">
                              {s.platform}:{' '}
                              <span className="font-data text-[#174539]">{s.handleOrNumber}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-[#55625B]">{s.reportedRole}</p>
                          <p className="text-[10px] font-data text-[#326A54]">
                            {s.observationStatus} · Linked: {s.linkedComplaints.join(', ')}
                          </p>
                          <p className="text-[11px] text-[#69756F] pt-1">{s.note}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 text-xs text-[#55625B]">
                      Reported contact handles (
                      {[
                        ...complaint.identifiers.socialHandles,
                        ...complaint.identifiers.phones,
                      ].join(', ') || 'None'}
                      ) logged as complainant-reported indicators. Subscriber attribution requires
                      lawful platform/telecom disclosure.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'historical_fraud' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#174539]">
                    <History className="w-4 h-4" />
                    Historical Fraud Memory Matches
                  </div>
                  {matchingCampaign ? (
                    <div className="space-y-3 text-xs">
                      <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl p-3.5">
                        <p className="font-data text-[11px] font-semibold text-[#174539]">
                          {matchingCampaign.codeName} · {matchingCampaign.status}
                        </p>
                        <p className="font-semibold text-[#252E2A] mt-1">
                          {matchingCampaign.title}
                        </p>
                        <p className="text-[11px] text-[#55625B] mt-1 leading-relaxed">
                          {matchingCampaign.emergingWarning}
                        </p>
                      </div>
                      <div className="divide-y divide-[#EDF1EE] border border-[#DCE2DE] rounded-xl bg-white">
                        {matchingCampaign.reusedIdentifiers.map((ri, idx) => (
                          <div key={idx} className="p-3 text-[11px]">
                            <p className="font-data font-semibold text-[#252E2A]">
                              {ri.identifier}
                            </p>
                            <p className="text-[#69756F] mt-0.5">
                              {ri.type} · Prior: {ri.priorCampaign} ({ri.priorDate})
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white border border-[#DCE2DE] rounded-xl p-4 text-xs text-[#55625B]">
                      No prior archived campaign match detected yet. Indicators from{' '}
                      {complaint.referenceId} are now indexed in Persistent Fraud Memory.
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'counter_evidence' && (
                <CounterEvidencePanel cases={counterEvidenceCases} compact />
              )}

              {activeTab === 'stress_test' && (
                <div className="space-y-3">
                  {liveStressResult && (
                    <div className="bg-[#EDF4EF] border border-[#C5D8CC] rounded-xl px-3.5 py-2.5 text-[11px] text-[#252E2A]">
                      <p className="font-semibold text-[#174539]">
                        Live Backend Recalculation: {liveStressResult.previous_score}% →{' '}
                        {liveStressResult.updated_score}% ({liveStressResult.updated_assessment})
                      </p>
                      <p className="text-[#55625B] mt-0.5">
                        {liveStressResult.recommended_verification}
                      </p>
                    </div>
                  )}
                  <StressTestPanel
                    clues={STRESS_TEST_CLUES}
                    excludedClueIds={excludedClueIds}
                    onToggleClue={handleToggleStressClue}
                    onResetAll={() => {
                      setExcludedClueIds([]);
                      setLiveStressResult(null);
                    }}
                  />
                </div>
              )}
            </div>
          </motion.aside>
        )}
      </div>
    </motion.div>
  );
};
