import React, { useEffect, useImperativeHandle, useRef } from 'react';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';
import elk from 'cytoscape-elk';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { NetworkEdgeData, NetworkNodeData } from '../../types/vigil';
import {
  EnrichedNetworkEdge,
  EnrichedNetworkNode,
  getShortNodeLabel,
} from '../../utils/networkHierarchy';

let elkRegistered = false;
function ensureElkRegistered() {
  if (!elkRegistered) {
    const plugin =
      typeof elk === 'function'
        ? elk
        : (elk as unknown as { default?: cytoscape.Ext })?.default;
    if (plugin) {
      cytoscape.use(plugin as unknown as cytoscape.Ext);
      elkRegistered = true;
    }
  }
}

export type CytoscapeLayoutKind = 'clustered' | 'layered' | 'chronological';

export interface CytoscapeGraphHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusNode: (nodeId: string) => void;
  focusCluster: (clusterKey: string) => void;
}

interface CytoscapeGraphProps {
  nodes: (NetworkNodeData | EnrichedNetworkNode)[];
  edges: (NetworkEdgeData | EnrichedNetworkEdge)[];
  layoutKind?: CytoscapeLayoutKind;
  selectedNodeId?: string | null;
  selectedEdgeId?: string | null;
  expandedCampaignId?: string | null;
  excludedEdgeIds?: string[];
  anonymize?: boolean;
  showInlineControls?: boolean;
  onSelectNode?: (node: NetworkNodeData | null) => void;
  onSelectEdge?: (edge: NetworkEdgeData | null) => void;
  onExpandCampaign?: (campaignId: string | null) => void;
}

const NODE_STYLE_BY_TYPE: Record<
  string,
  { bg: string; border: string; shape: string; size: number }
> = {
  campaign: { bg: '#174539', border: '#0F3027', shape: 'hexagon', size: 46 },
  complaint: { bg: '#235948', border: '#174539', shape: 'ellipse', size: 32 },
  upi: { bg: '#326A54', border: '#174539', shape: 'round-rectangle', size: 30 },
  bank_account: { bg: '#1E4D40', border: '#11352C', shape: 'round-rectangle', size: 32 },
  crypto_wallet: { bg: '#2B6770', border: '#1B4950', shape: 'diamond', size: 32 },
  website: { bg: '#3E5C76', border: '#273E52', shape: 'round-rectangle', size: 30 },
  contact: { bg: '#5D7A6C', border: '#326A54', shape: 'ellipse', size: 26 },
  evidence: { bg: '#6F7F77', border: '#46544D', shape: 'tag', size: 26 },
  transaction: { bg: '#326A54', border: '#174539', shape: 'ellipse', size: 26 },
  merchant_legit: { bg: '#EEF5F0', border: '#326A54', shape: 'ellipse', size: 32 },
};

function isEnrichedNode(n: NetworkNodeData | EnrichedNetworkNode): n is EnrichedNetworkNode {
  return 'clusterKey' in n;
}

export const CytoscapeGraph = React.forwardRef<CytoscapeGraphHandle, CytoscapeGraphProps>(
  (
    {
      nodes,
      edges,
      layoutKind = 'clustered',
      selectedNodeId = null,
      selectedEdgeId = null,
      expandedCampaignId = null,
      excludedEdgeIds = [],
      anonymize = false,
      showInlineControls = false,
      onSelectNode,
      onSelectEdge,
      onExpandCampaign,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const cyRef = useRef<Core | null>(null);

    const callbacksRef = useRef({ onSelectNode, onSelectEdge, onExpandCampaign });
    callbacksRef.current = { onSelectNode, onSelectEdge, onExpandCampaign };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        const cy = cyRef.current;
        if (!cy || cy.destroyed()) return;
        cy.animate({
          zoom: Math.min(2.6, cy.zoom() * 1.24),
          center: { eles: cy.elements() },
          duration: 240,
        });
      },
      zoomOut: () => {
        const cy = cyRef.current;
        if (!cy || cy.destroyed()) return;
        cy.animate({
          zoom: Math.max(0.35, cy.zoom() * 0.8),
          center: { eles: cy.elements() },
          duration: 240,
        });
      },
      resetView: () => {
        const cy = cyRef.current;
        if (!cy || cy.destroyed()) return;
        cy.elements().unselect();
        cy.animate({ fit: { eles: cy.elements(), padding: 36 }, duration: 300 });
      },
      focusNode: (nodeId: string) => {
        const cy = cyRef.current;
        if (!cy || cy.destroyed()) return;
        const target = cy.getElementById(nodeId);
        if (target.length > 0) {
          cy.elements().unselect();
          target.select();
          cy.animate({
            fit: { eles: target.closedNeighborhood(), padding: 64 },
            duration: 360,
          });
        }
      },
      focusCluster: (clusterKey: string) => {
        const cy = cyRef.current;
        if (!cy || cy.destroyed()) return;
        const groupId = `cluster-parent-${clusterKey}`;
        const parentEl = cy.getElementById(groupId);
        const targetEles =
          parentEl.length > 0
            ? parentEl.descendants().union(parentEl)
            : cy.nodes(`[clusterKey = "${clusterKey}"]`);
        if (targetEles.length > 0) {
          cy.animate({ fit: { eles: targetEles, padding: 54 }, duration: 400 });
        }
      },
    }));

    useEffect(() => {
      ensureElkRegistered();
      const el = containerRef.current;
      if (!el) return;

      const excludedSet = new Set(excludedEdgeIds);
      const validIds = new Set(nodes.map((n) => n.id));
      const elements: ElementDefinition[] = [];

      const useCompoundParents =
        layoutKind === 'clustered' &&
        nodes.some((n) => isEnrichedNode(n) && n.clusterKey && n.clusterKey !== 'general');

      if (useCompoundParents) {
        const clusterLabels = new Map<string, string>();
        nodes.forEach((n) => {
          if (!isEnrichedNode(n)) return;
          const ck = n.clusterKey;
          if (n.entityType === 'campaign') {
            clusterLabels.set(ck, n.shortLabel);
          } else if (!clusterLabels.has(ck)) {
            clusterLabels.set(
              ck,
              ck === 'cleared'
                ? 'Counter-Evidence Cleared'
                : ck === 'general'
                  ? 'Additional Records'
                  : 'Fraud Cluster'
            );
          }
        });

        clusterLabels.forEach((label, ck) => {
          const isDimmed = Boolean(expandedCampaignId && ck !== expandedCampaignId);
          elements.push({
            data: {
              id: `cluster-parent-${ck}`,
              label,
              clusterKey: ck,
              isClusterParent: true,
            },
            classes: isDimmed ? 'cluster-parent dimmed' : 'cluster-parent',
          });
        });
      }

      nodes.forEach((n) => {
        const enriched = isEnrichedNode(n);
        const styleSpec = NODE_STYLE_BY_TYPE[n.entityType] || NODE_STYLE_BY_TYPE.complaint;
        const isAgg = enriched && Boolean(n.isAggregateCluster);
        const shortLabel = enriched ? n.shortLabel : getShortNodeLabel(n, anonymize);
        const ck = enriched ? n.clusterKey : 'general';
        const isDimmed = enriched && Boolean(n.dimmed);
        const parentId = useCompoundParents && enriched ? `cluster-parent-${ck}` : undefined;

        elements.push({
          data: {
            id: n.id,
            parent: parentId,
            label: shortLabel,
            entityType: n.entityType,
            clusterKey: ck,
            bg: isAgg ? '#EDF4EF' : styleSpec.bg,
            border: isAgg ? '#174539' : styleSpec.border,
            shape: isAgg ? 'round-rectangle' : styleSpec.shape,
            size: isAgg ? 40 : styleSpec.size,
            rawNode: n,
          },
          classes: [n.entityType, isAgg ? 'aggregate-cluster' : '', isDimmed ? 'dimmed' : '']
            .filter(Boolean)
            .join(' '),
        });
      });

      edges.forEach((e) => {
        if (!validIds.has(e.source) || !validIds.has(e.target)) return;
        const isExcluded = excludedSet.has(e.id);
        const isDimmed = 'dimmed' in e && Boolean(e.dimmed);

        elements.push({
          data: {
            id: e.id,
            source: e.source,
            target: e.target,
            label: e.label,
            evidenceType: e.evidenceType,
            rawEdge: e,
          },
          classes: [e.evidenceType, isExcluded ? 'excluded' : '', isDimmed ? 'dimmed' : '']
            .filter(Boolean)
            .join(' '),
        });
      });

      const cy = cytoscape({
        container: el,
        elements,
        minZoom: 0.32,
        maxZoom: 2.8,
        wheelSensitivity: 0.22,
        boxSelectionEnabled: false,
        style: [
          {
            selector: 'node.cluster-parent',
            style: {
              'background-color': '#FAFBFA',
              'background-opacity': 0.86,
              'border-color': '#C5D8CC',
              'border-width': 1.4,
              'border-style': 'dashed',
              'shape': 'round-rectangle',
              'padding': '22px',
              'label': 'data(label)',
              'text-valign': 'top',
              'text-halign': 'center',
              'text-margin-y': -8,
              'font-size': 10.5,
              'font-weight': 700,
              'color': '#174539',
              'text-background-color': '#EDF4EF',
              'text-background-opacity': 0.96,
              'text-background-padding': '4px',
              'text-background-shape': 'roundrectangle',
            },
          },
          {
            selector: 'node[!isClusterParent]',
            style: {
              'background-color': 'data(bg)',
              'border-color': 'data(border)',
              'border-width': 2,
              'shape': 'data(shape)' as unknown as cytoscape.Css.NodeShape,
              'width': 'data(size)',
              'height': 'data(size)',
              'label': 'data(label)',
              'font-size': 9.5,
              'font-weight': 600,
              'color': '#252E2A',
              'text-valign': 'bottom',
              'text-halign': 'center',
              'text-margin-y': 7,
              'text-wrap': 'wrap',
              'text-max-width': '116px',
              'text-background-color': '#FAFBFA',
              'text-background-opacity': 0.92,
              'text-background-padding': '3px',
              'text-background-shape': 'roundrectangle',
              'transition-property': 'opacity, border-width, border-color',
              'transition-duration': 160,
            },
          },
          {
            selector: 'node.aggregate-cluster',
            style: {
              'width': 54,
              'height': 34,
              'border-width': 2.2,
              'color': '#174539',
              'font-weight': 700,
            },
          },
          {
            selector: 'node.campaign',
            style: {
              'border-width': 3,
              'font-size': 10.5,
              'font-weight': 700,
              'color': '#174539',
            },
          },
          {
            selector: 'node.merchant_legit',
            style: {
              'border-width': 2.6,
              'border-style': 'double',
            },
          },
          {
            selector: 'node.dimmed, node.hover-dimmed',
            style: {
              'opacity': 0.24,
            },
          },
          {
            selector: 'node.hover-highlight',
            style: {
              'border-color': '#123F32',
              'border-width': 3,
              'opacity': 1,
            },
          },
          {
            selector: 'node:selected',
            style: {
              'border-color': '#123F32',
              'border-width': 3.5,
              'overlay-color': '#174539',
              'overlay-opacity': 0.12,
              'overlay-padding': 7,
              'opacity': 1,
            },
          },
          {
            selector: 'edge',
            style: {
              'width': 1.75,
              'line-color': '#6F8B7C',
              'target-arrow-color': '#6F8B7C',
              'target-arrow-shape': 'triangle',
              'arrow-scale': 0.85,
              'curve-style': layoutKind === 'layered' ? 'taxi' : 'bezier',
              'label': '',
              'font-size': 9,
              'font-weight': 600,
              'color': '#174539',
              'text-background-color': '#FFFFFF',
              'text-background-opacity': 0.96,
              'text-background-padding': '3px',
              'text-border-width': 1,
              'text-border-color': '#DCE2DE',
              'text-border-opacity': 1,
              'text-rotation': 'none',
              'transition-property': 'opacity, width, line-color',
              'transition-duration': 160,
            },
          },
          {
            selector: 'edge.documented_transaction',
            style: {
              'line-color': '#174539',
              'target-arrow-color': '#174539',
              'width': 2.2,
              'line-style': 'solid',
            },
          },
          {
            selector: 'edge.observed_association',
            style: {
              'line-color': '#527E6B',
              'target-arrow-color': '#527E6B',
              'width': 1.6,
              'line-style': 'dashed',
              'line-dash-pattern': [6, 4],
            },
          },
          {
            selector: 'edge.unverified_hypothesis',
            style: {
              'line-color': '#8DA397',
              'target-arrow-color': '#8DA397',
              'width': 1.4,
              'line-style': 'dotted',
            },
          },
          {
            selector: 'edge.dimmed, edge.hover-dimmed',
            style: {
              'opacity': 0.16,
            },
          },
          {
            selector: 'edge.hover-highlight',
            style: {
              'width': 2.8,
              'line-color': '#123F32',
              'target-arrow-color': '#123F32',
              'opacity': 1,
            },
          },
          {
            selector: 'edge.excluded',
            style: {
              'opacity': 0.2,
              'line-color': '#B42318',
              'target-arrow-color': '#B42318',
              'line-style': 'dotted',
            },
          },
          {
            selector: 'edge:selected',
            style: {
              'width': 3.2,
              'line-color': '#123F32',
              'target-arrow-color': '#123F32',
              'label': 'data(label)',
              'opacity': 1,
              'z-index': 30,
            },
          },
        ],
      });

      const elkOptions =
        layoutKind === 'layered' || layoutKind === 'chronological'
          ? {
              name: 'elk',
              animate: false,
              fit: true,
              padding: 36,
              nodeDimensionsIncludeLabels: true,
              elk: {
                algorithm: 'layered',
                'elk.direction': 'RIGHT',
                'elk.spacing.nodeNode': 44,
                'elk.layered.spacing.nodeNodeBetweenLayers': 84,
                'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
                'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
              },
            }
          : {
              name: 'elk',
              animate: false,
              fit: true,
              padding: 38,
              nodeDimensionsIncludeLabels: true,
              elk: {
                algorithm: 'layered',
                'elk.direction': 'DOWN',
                'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
                'elk.spacing.nodeNode': 46,
                'elk.layered.spacing.nodeNodeBetweenLayers': 68,
                'elk.spacing.componentComponent': 64,
                'elk.padding': '[top=28,left=22,bottom=22,right=22]',
              },
            };

      let unmounted = false;
      const layout = cy.layout(elkOptions as unknown as cytoscape.LayoutOptions);
      layout.on('layoutstop', () => {
        if (!unmounted && !cy.destroyed()) {
          cy.fit(undefined, 34);
        }
      });
      layout.run();

      // Strict "Hover to Highlight, Click to Inspect" — zero floating hover popups
      cy.on('mouseover', 'node[!isClusterParent]', (evt) => {
        el.style.cursor = 'pointer';
        const target = evt.target;
        const neighborhood = target.closedNeighborhood();
        cy.elements('node[!isClusterParent], edge').addClass('hover-dimmed');
        neighborhood.removeClass('hover-dimmed').addClass('hover-highlight');
      });

      cy.on('mouseout', 'node[!isClusterParent]', () => {
        el.style.cursor = 'grab';
        cy.elements().removeClass('hover-dimmed hover-highlight');
      });

      cy.on('mouseover', 'edge', (evt) => {
        el.style.cursor = 'pointer';
        evt.target.addClass('hover-highlight');
      });

      cy.on('mouseout', 'edge', (evt) => {
        el.style.cursor = 'grab';
        evt.target.removeClass('hover-highlight');
      });

      cy.on('tap', 'node[!isClusterParent]', (evt) => {
        const raw = evt.target.data('rawNode') as NetworkNodeData | EnrichedNetworkNode;
        if (!raw) return;

        if (isEnrichedNode(raw) && raw.isAggregateCluster && raw.aggregatedCampaignId) {
          callbacksRef.current.onExpandCampaign?.(raw.aggregatedCampaignId);
          const campNode = nodes.find((n) => n.id === raw.aggregatedCampaignId) || raw;
          callbacksRef.current.onSelectNode?.(campNode);
          return;
        }
        if (raw.entityType === 'campaign' && callbacksRef.current.onExpandCampaign) {
          callbacksRef.current.onExpandCampaign(raw.id);
        }
        callbacksRef.current.onSelectNode?.(raw);
      });

      cy.on('tap', 'node.cluster-parent', (evt) => {
        const ck = evt.target.data('clusterKey') as string;
        if (ck && ck !== 'general' && ck !== 'cleared' && callbacksRef.current.onExpandCampaign) {
          callbacksRef.current.onExpandCampaign(ck);
          const campNode = nodes.find((n) => n.id === ck) || null;
          if (campNode) callbacksRef.current.onSelectNode?.(campNode);
        }
      });

      cy.on('tap', 'edge', (evt) => {
        const raw = evt.target.data('rawEdge') as NetworkEdgeData;
        if (raw) callbacksRef.current.onSelectEdge?.(raw);
      });

      cy.on('tap', (evt) => {
        if (evt.target === cy) {
          callbacksRef.current.onSelectNode?.(null);
          callbacksRef.current.onSelectEdge?.(null);
          if (expandedCampaignId && callbacksRef.current.onExpandCampaign) {
            callbacksRef.current.onExpandCampaign(null);
          }
        }
      });

      cyRef.current = cy;

      const ro = new ResizeObserver(() => {
        if (!cyRef.current || cyRef.current.destroyed()) return;
        cyRef.current.resize();
        cyRef.current.fit(undefined, 34);
      });
      ro.observe(el);

      return () => {
        unmounted = true;
        ro.disconnect();
        cyRef.current = null;
        // Guard cytoscape-elk async layout & animation frame callbacks if they settle after unmount
        const rawCy = cy as unknown as {
          notify?: (...args: unknown[]) => unknown;
          endBatch?: (...args: unknown[]) => unknown;
          headless?: () => boolean;
        };
        rawCy.notify = () => cy;
        rawCy.endBatch = () => cy;
        rawCy.headless = () => true;
        if (!cy.destroyed()) cy.destroy();
      };
    }, [nodes, edges, layoutKind, expandedCampaignId, excludedEdgeIds.join(','), anonymize]);

    useEffect(() => {
      const cy = cyRef.current;
      if (!cy || cy.destroyed()) return;
      cy.elements().unselect();
      if (selectedNodeId) {
        const el = cy.getElementById(selectedNodeId);
        if (el.length > 0) el.select();
      } else if (selectedEdgeId) {
        const el = cy.getElementById(selectedEdgeId);
        if (el.length > 0) el.select();
      }
    }, [selectedNodeId, selectedEdgeId]);

    return (
      <div className="flex flex-col w-full h-full bg-[#F4F6F4]">
        {showInlineControls && (
          <div className="flex items-center justify-end gap-1 px-2 py-1.5 bg-white border-b border-[#DCE2DE]">
            <button
              type="button"
              onClick={() => {
                const cy = cyRef.current;
                if (cy && !cy.destroyed()) cy.zoom(Math.min(2.6, cy.zoom() * 1.2));
              }}
              className="w-6 h-6 rounded border border-[#DCE2DE] flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] cursor-pointer"
              aria-label="Zoom in 2D graph"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const cy = cyRef.current;
                if (cy && !cy.destroyed()) cy.zoom(Math.max(0.35, cy.zoom() * 0.82));
              }}
              className="w-6 h-6 rounded border border-[#DCE2DE] flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] cursor-pointer"
              aria-label="Zoom out 2D graph"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const cy = cyRef.current;
                if (cy && !cy.destroyed()) cy.fit(undefined, 28);
              }}
              className="w-6 h-6 rounded border border-[#DCE2DE] flex items-center justify-center text-[#252E2A] hover:border-[#174539] hover:text-[#174539] cursor-pointer"
              aria-label="Fit 2D graph to view"
              title="Reset view"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        )}
        <div
          ref={containerRef}
          className="flex-1 w-full min-h-0 cursor-grab active:cursor-grabbing"
          aria-label="2D Investigation Network Graph"
        />
      </div>
    );
  }
);

CytoscapeGraph.displayName = 'CytoscapeGraph';
