import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { NetworkEdgeData, NetworkNodeData } from '../../types/vigil';
import {
  buildClusteredViewGraph,
  EnrichedNetworkEdge,
  EnrichedNetworkNode,
} from '../../utils/networkHierarchy';
import { ForceGraph3DCanvas, ForceGraph3DHandle } from './ForceGraph3DCanvas';
import {
  CytoscapeGraph,
  CytoscapeGraphHandle,
  CytoscapeLayoutKind,
} from '../police/CytoscapeGraph';

export interface LivingNetwork3DProps {
  nodes: NetworkNodeData[];
  edges: NetworkEdgeData[];
  excludedEdgeIds?: string[];
  heightClass?: string;
  compact?: boolean;
  anonymize?: boolean;
  showClusterPresets?: boolean;
  allow2DInspectionToggle?: boolean;
  enableCampaignExpansion?: boolean;
  defaultMode?: '3d' | '2d';
  default2DLayout?: CytoscapeLayoutKind;
  focusNodeId?: string | null;
  onSelectNode?: (node: NetworkNodeData | null) => void;
  onSelectEdge?: (edge: NetworkEdgeData | null) => void;
}

export const LivingNetwork3D: React.FC<LivingNetwork3DProps> = ({
  nodes,
  edges,
  excludedEdgeIds = [],
  heightClass = 'h-[520px]',
  compact = false,
  anonymize = false,
  showClusterPresets = false,
  allow2DInspectionToggle = true,
  enableCampaignExpansion = false,
  defaultMode = '3d',
  default2DLayout = 'clustered',
  focusNodeId = null,
  onSelectNode,
  onSelectEdge,
}) => {
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(defaultMode);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(focusNodeId);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const graph3DRef = useRef<ForceGraph3DHandle | null>(null);
  const graph2DRef = useRef<CytoscapeGraphHandle | null>(null);

  // Build hierarchically clustered view graph shared by both 3D and 2D renderers
  const clusteredGraph = useMemo(
    () =>
      buildClusteredViewGraph(nodes, edges, {
        enableCampaignExpansion,
        expandedCampaignId,
        anonymize,
        excludedEdgeIds,
      }),
    [nodes, edges, enableCampaignExpansion, expandedCampaignId, anonymize, excludedEdgeIds]
  );

  // Sync external focusNodeId changes (e.g., handoff from Landing Page -> Fraud Network Explorer)
  useEffect(() => {
    if (!focusNodeId) return;
    setSelectedNodeId(focusNodeId);
    setSelectedEdgeId(null);

    const visibleMatch = clusteredGraph.nodes.find((n) => n.id === focusNodeId);
    if (!visibleMatch && enableCampaignExpansion) {
      const parentAggregate = clusteredGraph.nodes.find(
        (n) => n.isAggregateCluster && n.memberNodeIds?.includes(focusNodeId)
      );
      if (parentAggregate?.aggregatedCampaignId) {
        setExpandedCampaignId(parentAggregate.aggregatedCampaignId);
      }
    }

    const timer = window.setTimeout(() => {
      if (viewMode === '3d') {
        graph3DRef.current?.focusNode(focusNodeId);
      } else {
        graph2DRef.current?.focusNode(focusNodeId);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [focusNodeId, clusteredGraph.nodes, enableCampaignExpansion, viewMode]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  // Reset campaign filter if selected campaign is no longer present in filtered graph
  useEffect(() => {
    if (
      expandedCampaignId &&
      !clusteredGraph.campaigns.some((c) => c.id === expandedCampaignId)
    ) {
      setExpandedCampaignId(null);
    }
  }, [expandedCampaignId, clusteredGraph.campaigns]);

  const handleSelectNode = (node: EnrichedNetworkNode | NetworkNodeData | null) => {
    setSelectedNodeId(node ? node.id : null);
    if (node) setSelectedEdgeId(null);
    onSelectNode?.(node);
  };

  const handleSelectEdge = (edge: EnrichedNetworkEdge | NetworkEdgeData | null) => {
    setSelectedEdgeId(edge ? edge.id : null);
    if (edge) setSelectedNodeId(null);
    onSelectEdge?.(edge);
  };

  const handleSelectCampaign = (campaignId: string | null) => {
    setExpandedCampaignId(campaignId);
    if (!campaignId) {
      window.setTimeout(() => {
        if (viewMode === '3d') graph3DRef.current?.resetView();
        else graph2DRef.current?.resetView();
      }, 90);
      return;
    }

    const campNode = clusteredGraph.nodes.find((n) => n.id === campaignId) || null;
    if (campNode) {
      setSelectedNodeId(campNode.id);
      setSelectedEdgeId(null);
      onSelectNode?.(campNode);
    }

    window.setTimeout(() => {
      if (viewMode === '3d') graph3DRef.current?.focusCluster(campaignId);
      else graph2DRef.current?.focusCluster(campaignId);
    }, 120);
  };

  const handleZoomIn = () => {
    if (viewMode === '3d') graph3DRef.current?.zoomIn();
    else graph2DRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    if (viewMode === '3d') graph3DRef.current?.zoomOut();
    else graph2DRef.current?.zoomOut();
  };

  const handleResetView = () => {
    setExpandedCampaignId(null);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    onSelectNode?.(null);
    onSelectEdge?.(null);
    window.setTimeout(() => {
      if (viewMode === '3d') graph3DRef.current?.resetView();
      else graph2DRef.current?.resetView();
    }, 80);
  };

  const showCampaignSelector =
    (showClusterPresets || enableCampaignExpansion) && clusteredGraph.campaigns.length > 0;

  const renderToolbar = (inFullscreenModal: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
      {/* Left group: 2D/3D Switch + Campaign Selector */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {allow2DInspectionToggle && (
          <div
            role="group"
            aria-label="Network visualization mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#EDF1EE] border border-[#DCE2DE] shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              aria-pressed={viewMode === '3d'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-[#174539] text-white shadow-xs'
                  : 'text-[#55625B] hover:text-[#174539]'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              aria-pressed={viewMode === '2d'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-[#174539] text-white shadow-xs'
                  : 'text-[#55625B] hover:text-[#174539]'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              2D
            </button>
          </div>
        )}

        {showCampaignSelector && (
          <div
            role="group"
            aria-label="Campaign focus selector"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => handleSelectCampaign(null)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                expandedCampaignId === null
                  ? 'bg-[#174539] text-white border-[#174539]'
                  : 'bg-white text-[#55625B] border-[#DCE2DE] hover:border-[#174539] hover:text-[#174539]'
              }`}
            >
              All Campaigns
            </button>
            {clusteredGraph.campaigns.map((camp) => {
              const active = expandedCampaignId === camp.id;
              return (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => handleSelectCampaign(active ? null : camp.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#174539] text-white border-[#174539]'
                      : 'bg-white text-[#55625B] border-[#DCE2DE] hover:border-[#174539] hover:text-[#174539]'
                  }`}
                >
                  {camp.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right group: Zoom, Reset, Fullscreen */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="inline-flex items-center rounded-lg border border-[#DCE2DE] bg-white overflow-hidden">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="p-1.5 text-[#55625B] hover:text-[#174539] hover:bg-[#EDF4EF] transition-colors cursor-pointer border-r border-[#DCE2DE]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="p-1.5 text-[#55625B] hover:text-[#174539] hover:bg-[#EDF4EF] transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleResetView}
          title="Reset view"
          aria-label="Reset view"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[11px] font-medium text-[#55625B] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        {inFullscreenModal ? (
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            title="Exit fullscreen"
            aria-label="Exit fullscreen"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#174539] bg-[#174539] text-[11px] font-medium text-white hover:bg-[#11352C] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            title="Fullscreen network view"
            aria-label="Fullscreen network view"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[11px] font-medium text-[#55625B] hover:border-[#174539] hover:text-[#174539] transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderActiveViewport = (viewportHeightClass: string) => {
    if (clusteredGraph.nodes.length === 0) {
      return (
        <div
          className={`w-full ${viewportHeightClass} rounded-xl border border-[#DCE2DE] bg-[#F4F6F4] flex items-center justify-center text-xs text-[#69756F]`}
        >
          No entities match the current filter criteria.
        </div>
      );
    }

    return (
      <div
        className={`relative w-full ${viewportHeightClass} rounded-xl border border-[#DCE2DE] bg-[#F4F6F4] overflow-hidden`}
      >
        {viewMode === '3d' ? (
          <ForceGraph3DCanvas
            ref={graph3DRef}
            graph={clusteredGraph}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            expandedCampaignId={expandedCampaignId}
            compact={compact}
            onSelectNode={handleSelectNode}
            onSelectEdge={handleSelectEdge}
            onExpandCampaign={(cid) => handleSelectCampaign(cid)}
          />
        ) : (
          <CytoscapeGraph
            ref={graph2DRef}
            nodes={clusteredGraph.nodes}
            edges={clusteredGraph.edges}
            layoutKind={default2DLayout}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            expandedCampaignId={expandedCampaignId}
            excludedEdgeIds={excludedEdgeIds}
            anonymize={anonymize}
            showInlineControls={false}
            onSelectNode={handleSelectNode}
            onSelectEdge={handleSelectEdge}
            onExpandCampaign={(cid) => handleSelectCampaign(cid)}
          />
        )}
      </div>
    );
  };

  const renderEvidenceLegend = () => (
    <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#69756F]">
      <div className="flex flex-wrap items-center gap-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-[#174539] inline-block" />
          Documented Transaction
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#326A54] inline-block" />
          Observed Association
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dotted border-[#69756F] inline-block" />
          AI Hypothesis
        </span>
      </div>
      <span className="font-data text-[10px] text-[#69756F]">
        {clusteredGraph.nodes.length} nodes · {clusteredGraph.edges.length} links
      </span>
    </div>
  );

  return (
    <div className="w-full">
      {renderToolbar(false)}

      {isFullscreen ? (
        <div
          className={`w-full ${heightClass} rounded-xl border border-[#DCE2DE] bg-[#F4F6F4] flex flex-col items-center justify-center gap-2 text-xs text-[#69756F]`}
        >
          <Minimize2 className="w-5 h-5 text-[#174539]" />
          <span>Network explorer is active in fullscreen view.</span>
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            className="px-3 py-1.5 rounded-lg bg-[#174539] text-white text-xs font-medium hover:bg-[#11352C] transition-colors cursor-pointer"
          >
            Return to Inline View
          </button>
        </div>
      ) : (
        renderActiveViewport(heightClass)
      )}

      {renderEvidenceLegend()}

      {/* Fullscreen Modal — Only One Live Renderer Mounted At Any Time */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen Network Intelligence Explorer"
          className="fixed inset-0 z-50 bg-[#17211D]/55 backdrop-blur-xs p-4 sm:p-6 flex items-center justify-center"
        >
          <div className="w-full h-full max-w-[1440px] bg-[#FAFBFA] border border-[#DCE2DE] rounded-2xl shadow-xl p-4 sm:p-5 flex flex-col">
            {renderToolbar(true)}
            <div className="flex-1 min-h-0">{renderActiveViewport('h-full')}</div>
            {renderEvidenceLegend()}
          </div>
        </div>
      )}
    </div>
  );
};
