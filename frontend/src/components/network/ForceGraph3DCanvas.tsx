import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import ForceGraph3D, { ForceGraph3DInstance, LinkObject, NodeObject } from '3d-force-graph';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ClusteredGraphResult,
  EnrichedNetworkEdge,
  EnrichedNetworkNode,
} from '../../utils/networkHierarchy';

export interface ForceGraph3DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusNode: (nodeId: string) => void;
  focusCluster: (clusterKey: string) => void;
}

interface ForceGraph3DCanvasProps {
  graph: ClusteredGraphResult;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  expandedCampaignId: string | null;
  compact?: boolean;
  onSelectNode: (node: EnrichedNetworkNode | null) => void;
  onSelectEdge: (edge: EnrichedNetworkEdge | null) => void;
  onExpandCampaign?: (campaignId: string | null) => void;
}

interface PositionedNode extends NodeObject {
  id: string;
  data: EnrichedNetworkNode;
  fx: number;
  fy: number;
  fz: number;
  x: number;
  y: number;
  z: number;
}

interface GraphLink extends LinkObject<PositionedNode> {
  id: string;
  source: string | PositionedNode;
  target: string | PositionedNode;
  data: EnrichedNetworkEdge;
}

interface NodeTargetVisual {
  coreColor: THREE.Color;
  emissiveColor: THREE.Color;
  emissiveIntensity: number;
  opacity: number;
  roughness: number;
  clearcoat: number;
  ringColor: THREE.Color;
  ringOpacity: number;
  satColor: THREE.Color;
  secondaryRingColor: THREE.Color;
  secondaryRingOpacity: number;
  pearlColor: THREE.Color;
  showHighlight: boolean;
  highlightColor: THREE.Color;
  highlightOpacity: number;
  breathBoost: number;
}

interface NodeVisualHandles {
  nodeId: string;
  clusterKey: string;
  tier: number;
  group: THREE.Group;
  data: EnrichedNetworkNode;
  baseHex: number;
  semanticRingHex: number;
  baseDimmed: boolean;
  coreMat: THREE.MeshPhysicalMaterial;
  ringMat: THREE.MeshStandardMaterial;
  satMat?: THREE.MeshPhysicalMaterial;
  secondaryRingMat?: THREE.MeshStandardMaterial;
  pearlMat?: THREE.MeshPhysicalMaterial;
  orbitRing?: THREE.Mesh;
  secondaryRing?: THREE.Mesh;
  highlightRing: THREE.Mesh;
  highlightMat: THREE.MeshBasicMaterial;
  target: NodeTargetVisual;
  currentScale: number;
}

interface LinkVisualHandle {
  edge: EnrichedNetworkEdge;
  material: THREE.MeshLambertMaterial;
  targetColor: THREE.Color;
  targetOpacity: number;
}

interface SelectionWaveState {
  rootId: string;
  startAt: number;
  nodeHopDepth: Map<string, number>;
  edgeWaveMap: Map<string, { hop: number; fromId: string; toId: string }>;
}

interface ActiveEdgePulse {
  edgeId: string;
  fromId: string;
  toId: string;
  curvature: number;
  startAt: number;
  duration: number;
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
}

interface FinancialFlowPulse {
  edgeId: string;
  sourceId: string;
  targetId: string;
  curvature: number;
  phaseOffset: number;
  cycleMs: number;
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  auraMat: THREE.MeshBasicMaterial;
}

interface EdgeDrawOverlay {
  edgeId: string;
  startAt: number;
  duration: number;
  line: THREE.Line;
  lineMat: THREE.LineBasicMaterial;
  tip: THREE.Mesh;
  tipMat: THREE.MeshBasicMaterial;
  points: THREE.Vector3[];
}

// Forest Green, Jade, Emerald, Complementary Sage & Semantic Warning Palette
const PALETTE = {
  forestDeep: 0x123f32,
  forestPrimary: 0x174539,
  jadeRich: 0x1e5b47,
  emeraldActive: 0x247a5e,
  emeraldSoft: 0x389674,
  emeraldPulse: 0x45ad88,
  sageMid: 0x5d8272,
  sageMuted: 0xaabcb1,
  sagePale: 0xc5d3ca,
  pearlLight: 0xeef5f0,
  warningAmber: 0xb45309,
  warningRed: 0xb42318,
};

const ENTITY_COLORS: Record<string, number> = {
  campaign: PALETTE.forestPrimary,
  complaint: PALETTE.jadeRich,
  upi: 0x2a6b55,
  bank_account: 0x1b4e40,
  crypto_wallet: 0x266368,
  website: 0x3b5b6e,
  contact: PALETTE.sageMid,
  evidence: 0x6b7e74,
  transaction: 0x2f6d57,
  merchant_legit: 0x3c7d61,
};

const HOP_DELAY_MS = 270;
const PULSE_TRAVEL_MS = 440;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|ANGLE.*SwiftShader/i.test(rendererStr);
  } catch {
    return false;
  }
}

// Determine semantic status ring tint (amber/red reserved strictly for meaningful investigation warnings)
function getSemanticStatusRingHex(node: EnrichedNetworkNode): number {
  const metaVals = Object.values(node.metadata || {})
    .join(' ')
    .toLowerCase();
  if (metaVals.includes('critical')) {
    return PALETTE.warningRed;
  }
  if (
    !node.verified ||
    metaVals.includes('unverified') ||
    metaVals.includes('high') ||
    metaVals.includes('escalated') ||
    metaVals.includes('reincarnat')
  ) {
    return PALETTE.warningAmber;
  }
  if (node.entityType === 'merchant_legit') {
    return PALETTE.emeraldSoft;
  }
  return 0x86ad99;
}

// Compute a deterministic quadratic Bezier control point matching three-forcegraph curvature
function getEdgeControlPoint(
  start: THREE.Vector3,
  end: THREE.Vector3,
  curvature: number
): THREE.Vector3 {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const diff = new THREE.Vector3().subVectors(end, start);
  const len = diff.length();
  if (len < 0.001 || curvature === 0) return mid;
  const up = Math.abs(diff.y / len) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const perp = new THREE.Vector3().crossVectors(diff, up).normalize();
  return mid.addScaledVector(perp, len * curvature * 0.5);
}

function sampleQuadraticBezier(
  start: THREE.Vector3,
  ctrl: THREE.Vector3,
  end: THREE.Vector3,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const inv = 1 - t;
  out.set(
    inv * inv * start.x + 2 * inv * t * ctrl.x + t * t * end.x,
    inv * inv * start.y + 2 * inv * t * ctrl.y + t * t * end.y,
    inv * inv * start.z + 2 * inv * t * ctrl.z + t * t * end.z
  );
  return out;
}

function computeStructured3DPositions(
  graph: ClusteredGraphResult,
  expandedCampaignId: string | null
): PositionedNode[] {
  const nodesByCluster = new Map<string, EnrichedNetworkNode[]>();
  graph.nodes.forEach((n) => {
    const arr = nodesByCluster.get(n.clusterKey) || [];
    arr.push(n);
    nodesByCluster.set(n.clusterKey, arr);
  });

  const hashId = (s: string) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  };

  const placed: PositionedNode[] = [];

  nodesByCluster.forEach((clusterNodes, clusterKey) => {
    const center = graph.clusterCenters[clusterKey] || { x: 0, y: 0, z: 0 };
    const isExpandedCluster = expandedCampaignId === clusterKey;

    const tier0 = clusterNodes.filter((n) => n.tier === 0);
    const tier1 = clusterNodes.filter((n) => n.tier === 1);
    const tier2 = clusterNodes.filter((n) => n.tier >= 2);

    tier0.forEach((n, idx) => {
      const offset = tier0.length > 1 ? (idx - (tier0.length - 1) / 2) * 34 : 0;
      placed.push({
        id: n.id,
        data: n,
        x: center.x + offset,
        y: center.y,
        z: center.z,
        fx: center.x + offset,
        fy: center.y,
        fz: center.z,
      });
    });

    const r1 = tier0.length === 0 ? 38 : isExpandedCluster ? 64 : 58;
    tier1.forEach((n, idx) => {
      const angle = (idx / Math.max(1, tier1.length)) * Math.PI * 2 + 0.35;
      const elev = Math.sin(angle * 2 + hashId(n.id) * 1.4) * 20;
      const x = center.x + Math.cos(angle) * r1;
      const y = center.y + elev;
      const z = center.z + Math.sin(angle) * r1;
      placed.push({ id: n.id, data: n, x, y, z, fx: x, fy: y, fz: z });
    });

    const r2 = tier0.length === 0 ? 74 : isExpandedCluster ? 108 : 96;
    tier2.forEach((n, idx) => {
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const theta = idx * goldenAngle + 0.6;
      const band = tier2.length <= 1 ? 0 : (idx / (tier2.length - 1)) * 1.15 - 0.575;
      const radial = r2 * Math.cos(band * 0.75);
      const x = center.x + Math.cos(theta) * radial;
      const y = center.y + Math.sin(band) * (r2 * 0.58);
      const z = center.z + Math.sin(theta) * radial;
      placed.push({ id: n.id, data: n, x, y, z, fx: x, fy: y, fz: z });
    });
  });

  const minDist = 36;
  for (let iter = 0; iter < 18; iter++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const dx = b.fx - a.fx;
        const dy = b.fy - a.fy;
        const dz = b.fz - a.fz;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.52;
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const aFixed = a.data.tier === 0;
          const bFixed = b.data.tier === 0;
          if (!aFixed) {
            a.fx -= nx * (bFixed ? push * 2 : push);
            a.fy -= ny * (bFixed ? push * 2 : push);
            a.fz -= nz * (bFixed ? push * 2 : push);
          }
          if (!bFixed) {
            b.fx += nx * (aFixed ? push * 2 : push);
            b.fy += ny * (aFixed ? push * 2 : push);
            b.fz += nz * (aFixed ? push * 2 : push);
          }
        }
      }
    }
  }

  placed.forEach((p) => {
    p.x = p.fx;
    p.y = p.fy;
    p.z = p.fz;
  });

  return placed;
}

function buildSelectionWave(
  rootId: string,
  edges: EnrichedNetworkEdge[],
  now: number
): SelectionWaveState {
  const adjacency = new Map<string, { neighborId: string; edge: EnrichedNetworkEdge }[]>();
  edges.forEach((e) => {
    const a = adjacency.get(e.source) || [];
    a.push({ neighborId: e.target, edge: e });
    adjacency.set(e.source, a);
    const b = adjacency.get(e.target) || [];
    b.push({ neighborId: e.source, edge: e });
    adjacency.set(e.target, b);
  });

  const nodeHopDepth = new Map<string, number>();
  const edgeWaveMap = new Map<string, { hop: number; fromId: string; toId: string }>();
  const queue: { id: string; hop: number }[] = [{ id: rootId, hop: 0 }];
  nodeHopDepth.set(rootId, 0);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.hop >= 3) continue;
    const neighbors = adjacency.get(current.id) || [];
    for (const { neighborId, edge } of neighbors) {
      if (!edgeWaveMap.has(edge.id)) {
        edgeWaveMap.set(edge.id, {
          hop: current.hop,
          fromId: current.id,
          toId: neighborId,
        });
      }
      if (!nodeHopDepth.has(neighborId)) {
        nodeHopDepth.set(neighborId, current.hop + 1);
        queue.push({ id: neighborId, hop: current.hop + 1 });
      }
    }
  }

  return { rootId, startAt: now, nodeHopDepth, edgeWaveMap };
}

function createCompositeNodeObject(node: EnrichedNetworkNode): {
  group: THREE.Group;
  handles: NodeVisualHandles;
} {
  const group = new THREE.Group();
  const baseHex = ENTITY_COLORS[node.entityType] ?? PALETTE.jadeRich;
  const semanticRingHex = getSemanticStatusRingHex(node);

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: baseHex,
    roughness: 0.26,
    metalness: 0.2,
    clearcoat: 0.32,
    clearcoatRoughness: 0.3,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xdde9e1),
    sheenRoughness: 0.65,
    envMapIntensity: 0.92,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
    transparent: true,
    opacity: 1,
  });

  const ringMat = new THREE.MeshStandardMaterial({
    color: semanticRingHex,
    roughness: 0.3,
    metalness: 0.42,
    envMapIntensity: 0.85,
    transparent: true,
    opacity: 0.78,
  });

  let satMat: THREE.MeshPhysicalMaterial | undefined;
  let secondaryRingMat: THREE.MeshStandardMaterial | undefined;
  let pearlMat: THREE.MeshPhysicalMaterial | undefined;
  let orbitRing: THREE.Mesh | undefined;
  let secondaryRing: THREE.Mesh | undefined;

  if (node.entityType === 'campaign') {
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(10.5, 1), coreMat);
    group.add(core);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.78, 14, 52), ringMat);
    ring1.rotation.x = Math.PI * 0.38;
    group.add(ring1);
    orbitRing = ring1;

    secondaryRingMat = new THREE.MeshStandardMaterial({
      color: PALETTE.jadeRich,
      roughness: 0.4,
      metalness: 0.3,
      transparent: true,
      opacity: 0.5,
    });
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(18.2, 0.45, 12, 52), secondaryRingMat);
    ring2.rotation.y = Math.PI * 0.32;
    ring2.rotation.x = -Math.PI * 0.22;
    group.add(ring2);
    secondaryRing = ring2;
  } else if (node.isAggregateCluster) {
    const core = new THREE.Mesh(new THREE.SphereGeometry(7.2, 26, 26), coreMat);
    group.add(core);
    const satCount = Math.min(5, Math.max(3, node.aggregatedCount || 3));
    satMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b7a62,
      roughness: 0.32,
      metalness: 0.18,
      clearcoat: 0.24,
      clearcoatRoughness: 0.38,
      transparent: true,
      opacity: 1,
    });
    for (let i = 0; i < satCount; i++) {
      const a = (i / satCount) * Math.PI * 2;
      const sat = new THREE.Mesh(new THREE.SphereGeometry(2.3, 16, 16), satMat);
      sat.position.set(Math.cos(a) * 10.2, Math.sin(a * 2) * 2.2, Math.sin(a) * 10.2);
      group.add(sat);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(12.6, 0.55, 12, 44), ringMat);
    halo.rotation.x = Math.PI * 0.5;
    group.add(halo);
    orbitRing = halo;
  } else if (node.entityType === 'crypto_wallet') {
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(6.8, 0), coreMat);
    group.add(oct);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.46, 12, 36), ringMat);
    ring.rotation.x = Math.PI * 0.5;
    group.add(ring);
    orbitRing = ring;
  } else if (node.entityType === 'bank_account' || node.entityType === 'upi') {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 7.2, node.entityType === 'bank_account' ? 6 : 8),
      coreMat
    );
    group.add(cyl);
    const cap = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.42, 10, 32), ringMat);
    cap.rotation.x = Math.PI * 0.5;
    group.add(cap);
  } else if (node.entityType === 'website') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(9.6, 6.4, 2.6), coreMat);
    plate.rotation.y = Math.PI * 0.18;
    group.add(plate);
  } else if (node.entityType === 'merchant_legit') {
    pearlMat = new THREE.MeshPhysicalMaterial({
      color: PALETTE.pearlLight,
      roughness: 0.2,
      metalness: 0.08,
      clearcoat: 0.38,
      clearcoatRoughness: 0.26,
      transparent: true,
      opacity: 1,
    });
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 24), pearlMat);
    group.add(pearl);
    const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.75, 12, 40), coreMat);
    shieldRing.rotation.x = Math.PI * 0.42;
    group.add(shieldRing);
    orbitRing = shieldRing;
  } else {
    const radius = node.entityType === 'complaint' ? 5.8 : 4.6;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 22, 22), coreMat);
    group.add(sphere);
    if (node.entityType === 'complaint') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(radius + 2.1, 0.38, 10, 32), ringMat);
      collar.rotation.x = Math.PI * 0.48;
      group.add(collar);
    }
  }

  // Soft emerald/forest selection halo ring (toggled smoothly in-place)
  const selRadius = node.entityType === 'campaign' ? 21 : node.isAggregateCluster ? 15.8 : 11.2;
  const highlightMat = new THREE.MeshBasicMaterial({
    color: PALETTE.emeraldActive,
    transparent: true,
    opacity: 0,
  });
  const highlightRing = new THREE.Mesh(
    new THREE.TorusGeometry(selRadius, 0.55, 10, 44),
    highlightMat
  );
  highlightRing.rotation.x = Math.PI * 0.5;
  highlightRing.visible = false;
  group.add(highlightRing);

  const target: NodeTargetVisual = {
    coreColor: new THREE.Color(baseHex),
    emissiveColor: new THREE.Color(0x000000),
    emissiveIntensity: 0,
    opacity: 1,
    roughness: 0.26,
    clearcoat: 0.32,
    ringColor: new THREE.Color(semanticRingHex),
    ringOpacity: 0.78,
    satColor: new THREE.Color(0x3b7a62),
    secondaryRingColor: new THREE.Color(PALETTE.jadeRich),
    secondaryRingOpacity: 0.5,
    pearlColor: new THREE.Color(PALETTE.pearlLight),
    showHighlight: false,
    highlightColor: new THREE.Color(PALETTE.emeraldActive),
    highlightOpacity: 0,
    breathBoost: 0,
  };

  const handles: NodeVisualHandles = {
    nodeId: node.id,
    clusterKey: node.clusterKey,
    tier: node.tier,
    group,
    data: node,
    baseHex,
    semanticRingHex,
    baseDimmed: Boolean(node.dimmed),
    coreMat,
    ringMat,
    satMat,
    secondaryRingMat,
    pearlMat,
    orbitRing,
    secondaryRing,
    highlightRing,
    highlightMat,
    target,
    currentScale: 1,
  };

  return { group, handles };
}

function getBaseLinkColorHex(edge: EnrichedNetworkEdge): number {
  if (edge.dimmed) return PALETTE.sagePale;
  if (edge.evidenceType === 'documented_transaction') return PALETTE.forestPrimary;
  if (edge.evidenceType === 'observed_association') return 0x4d7c68;
  return 0x8da699;
}

export const ForceGraph3DCanvas = React.forwardRef<ForceGraph3DHandle, ForceGraph3DCanvasProps>(
  (
    {
      graph,
      selectedNodeId,
      selectedEdgeId,
      expandedCampaignId,
      compact = false,
      onSelectNode,
      onSelectEdge,
      onExpandCampaign,
    },
    ref
  ) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const labelLayerRef = useRef<HTMLDivElement | null>(null);
    const fgRef = useRef<ForceGraph3DInstance | null>(null);
    const rafRef = useRef<number>(0);

    // Persistent references to Three.js objects so hover/selection mutates smoothly in-place (ZERO rebuilds)
    const nodeHandlesRef = useRef<Map<string, NodeVisualHandles>>(new Map());
    const linkHandlesRef = useRef<Map<string, LinkVisualHandle>>(new Map());

    // Dedicated scene overlay groups for emerald path pulses, financial pulses & line-drawing reveals
    const fxLayerRef = useRef<THREE.Group | null>(null);
    const activeEdgePulsesRef = useRef<ActiveEdgePulse[]>([]);
    const financialPulsesRef = useRef<FinancialFlowPulse[]>([]);
    const edgeDrawOverlaysRef = useRef<EdgeDrawOverlay[]>([]);
    const knownEdgeIdsRef = useRef<Set<string>>(new Set());
    const hasSeededEdgesRef = useRef<boolean>(false);

    // Shared geometries for pulse spheres (disposed cleanly on unmount)
    const pulseCoreGeoRef = useRef<THREE.SphereGeometry | null>(null);
    const pulseAuraGeoRef = useRef<THREE.SphereGeometry | null>(null);
    const finCoreGeoRef = useRef<THREE.SphereGeometry | null>(null);
    const finAuraGeoRef = useRef<THREE.SphereGeometry | null>(null);

    // Sequential BFS evidence wave state
    const selectionWaveRef = useRef<SelectionWaveState | null>(null);

    // Progressive scale-in animation schedule when expanding a campaign cluster
    const revealScheduleRef = useRef<Map<string, { startAt: number; duration: number }>>(new Map());
    const reducedMotionRef = useRef<boolean>(prefersReducedMotion());
    const cameraFlightRef = useRef<{
      startAt: number;
      duration: number;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromLook: THREE.Vector3;
      toLook: THREE.Vector3;
    } | null>(null);

    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
    const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
    const [webglUnavailable, setWebglUnavailable] = useState(false);

    const hoveredNodeIdRef = useRef<string | null>(null);
    const hoveredEdgeIdRef = useRef<string | null>(null);
    const autoRotateRef = useRef<boolean>(!expandedCampaignId && !reducedMotionRef.current);

    const propsRef = useRef({
      graph,
      selectedNodeId,
      selectedEdgeId,
      expandedCampaignId,
      hoveredNodeId,
      hoveredEdgeId,
      onSelectNode,
      onSelectEdge,
      onExpandCampaign,
    });
    propsRef.current = {
      graph,
      selectedNodeId,
      selectedEdgeId,
      expandedCampaignId,
      hoveredNodeId,
      hoveredEdgeId,
      onSelectNode,
      onSelectEdge,
      onExpandCampaign,
    };

    const positionedNodes = useMemo(
      () => computeStructured3DPositions(graph, expandedCampaignId),
      [graph, expandedCampaignId]
    );
    const positionedNodesRef = useRef<PositionedNode[]>(positionedNodes);
    positionedNodesRef.current = positionedNodes;

    const nodePosMapRef = useRef<Map<string, THREE.Vector3>>(new Map());
    useMemo(() => {
      const m = new Map<string, THREE.Vector3>();
      positionedNodes.forEach((n) => m.set(n.id, new THREE.Vector3(n.x, n.y, n.z)));
      nodePosMapRef.current = m;
    }, [positionedNodes]);

    const links = useMemo<GraphLink[]>(
      () =>
        graph.edges.map((e) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          data: e,
        })),
      [graph.edges]
    );

    const relatedNodeIds = useMemo(() => {
      const set = new Set<string>();
      const focusNode = hoveredNodeId || selectedNodeId;
      if (focusNode) {
        set.add(focusNode);
        graph.edges.forEach((e) => {
          if (e.source === focusNode) set.add(e.target);
          if (e.target === focusNode) set.add(e.source);
        });
      }
      const focusEdgeId = hoveredEdgeId || selectedEdgeId;
      if (focusEdgeId) {
        const edge = graph.edges.find((e) => e.id === focusEdgeId);
        if (edge) {
          set.add(edge.source);
          set.add(edge.target);
        }
      }
      return set;
    }, [selectedNodeId, hoveredNodeId, selectedEdgeId, hoveredEdgeId, graph.edges]);
    const relatedNodeIdsRef = useRef(relatedNodeIds);
    relatedNodeIdsRef.current = relatedNodeIds;

    const clearActiveEdgePulses = () => {
      const layer = fxLayerRef.current;
      activeEdgePulsesRef.current.forEach((p) => {
        layer?.remove(p.group);
        p.coreMat.dispose();
        p.auraMat.dispose();
      });
      activeEdgePulsesRef.current = [];
    };

    const clearFinancialPulses = () => {
      const layer = fxLayerRef.current;
      financialPulsesRef.current.forEach((p) => {
        layer?.remove(p.group);
        p.coreMat.dispose();
        p.auraMat.dispose();
      });
      financialPulsesRef.current = [];
    };

    const clearEdgeDrawOverlays = () => {
      const layer = fxLayerRef.current;
      edgeDrawOverlaysRef.current.forEach((ov) => {
        layer?.remove(ov.line);
        layer?.remove(ov.tip);
        ov.line.geometry.dispose();
        ov.lineMat.dispose();
        ov.tipMat.dispose();
      });
      edgeDrawOverlaysRef.current = [];
    };

    const rebuildFinancialPulses = (edges: EnrichedNetworkEdge[]) => {
      clearFinancialPulses();
      const layer = fxLayerRef.current;
      if (!layer || reducedMotionRef.current || !finCoreGeoRef.current || !finAuraGeoRef.current) {
        return;
      }

      const documented = edges.filter(
        (e) => e.evidenceType === 'documented_transaction' && !e.dimmed
      );
      documented.forEach((edge, idx) => {
        const group = new THREE.Group();
        const coreMat = new THREE.MeshBasicMaterial({
          color: PALETTE.emeraldPulse,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        const auraMat = new THREE.MeshBasicMaterial({
          color: PALETTE.emeraldSoft,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        });
        group.add(new THREE.Mesh(finCoreGeoRef.current!, coreMat));
        group.add(new THREE.Mesh(finAuraGeoRef.current!, auraMat));
        group.visible = false;
        layer.add(group);

        financialPulsesRef.current.push({
          edgeId: edge.id,
          sourceId: edge.source,
          targetId: edge.target,
          curvature: edge.isSyntheticAggregate ? 0.09 : 0.15,
          phaseOffset: (idx * 0.29) % 1,
          cycleMs: 3200 + (idx % 3) * 450,
          group,
          coreMat,
          auraMat,
        });
      });
    };

    const spawnSelectionEdgePulses = (wave: SelectionWaveState, edges: EnrichedNetworkEdge[]) => {
      clearActiveEdgePulses();
      const layer = fxLayerRef.current;
      if (
        !layer ||
        reducedMotionRef.current ||
        !pulseCoreGeoRef.current ||
        !pulseAuraGeoRef.current
      ) {
        return;
      }

      const edgeById = new Map(edges.map((e) => [e.id, e]));
      wave.edgeWaveMap.forEach((info, edgeId) => {
        const edge = edgeById.get(edgeId);
        if (!edge) return;
        const isFinancial = edge.evidenceType === 'documented_transaction';
        const isHypothesis = edge.evidenceType === 'unverified_hypothesis';

        const group = new THREE.Group();
        const coreHex = isHypothesis
          ? PALETTE.warningAmber
          : isFinancial
            ? PALETTE.emeraldPulse
            : PALETTE.emeraldSoft;
        const coreMat = new THREE.MeshBasicMaterial({
          color: coreHex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const auraMat = new THREE.MeshBasicMaterial({
          color: isHypothesis ? PALETTE.warningAmber : PALETTE.emeraldActive,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });

        group.add(new THREE.Mesh(pulseCoreGeoRef.current!, coreMat));
        group.add(new THREE.Mesh(pulseAuraGeoRef.current!, auraMat));
        group.visible = false;
        layer.add(group);

        activeEdgePulsesRef.current.push({
          edgeId,
          fromId: info.fromId,
          toId: info.toId,
          curvature: edge.isSyntheticAggregate ? 0.09 : 0.15,
          startAt: wave.startAt + info.hop * HOP_DELAY_MS,
          duration: PULSE_TRAVEL_MS,
          group,
          coreMat,
          auraMat,
        });
      });
    };

    const spawnNewlyDiscoveredEdgeDraws = (newEdges: EnrichedNetworkEdge[]) => {
      const layer = fxLayerRef.current;
      if (!layer || reducedMotionRef.current || newEdges.length === 0 || !finCoreGeoRef.current) {
        return;
      }
      const now = performance.now();
      const segments = 26;

      newEdges.forEach((edge, idx) => {
        const start = nodePosMapRef.current.get(edge.source);
        const end = nodePosMapRef.current.get(edge.target);
        if (!start || !end) return;

        const curv = edge.isSyntheticAggregate ? 0.09 : 0.15;
        const ctrl = getEdgeControlPoint(start, end, curv);
        const points: THREE.Vector3[] = [];
        for (let s = 0; s <= segments; s++) {
          const p = new THREE.Vector3();
          sampleQuadraticBezier(start, ctrl, end, s / segments, p);
          points.push(p);
        }

        const geom = new THREE.BufferGeometry().setFromPoints(points);
        geom.setDrawRange(0, 0);
        const isFinancial = edge.evidenceType === 'documented_transaction';
        const lineMat = new THREE.LineBasicMaterial({
          color: isFinancial ? PALETTE.emeraldActive : PALETTE.jadeRich,
          transparent: true,
          opacity: 0.92,
        });
        const line = new THREE.Line(geom, lineMat);
        line.renderOrder = 14;
        layer.add(line);

        const tipMat = new THREE.MeshBasicMaterial({
          color: PALETTE.emeraldPulse,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        const tip = new THREE.Mesh(finCoreGeoRef.current!, tipMat);
        tip.visible = false;
        layer.add(tip);

        edgeDrawOverlaysRef.current.push({
          edgeId: edge.id,
          startAt: now + idx * 65,
          duration: 520,
          line,
          lineMat,
          tip,
          tipMat,
          points,
        });
      });
    };

    const syncCursor = () => {
      const el = hostRef.current;
      if (!el) return;
      const isInteractive = Boolean(hoveredNodeIdRef.current || hoveredEdgeIdRef.current);
      const nextCursor = isInteractive ? 'pointer' : 'grab';
      el.style.cursor = nextCursor;
      const canvas = el.querySelector('canvas');
      if (canvas) {
        canvas.style.cursor = nextCursor;
      }
    };

    // Compute target colors/opacities for every node & link (lerped smoothly inside syncFrame)
    const computeVisualTargets = (now: number) => {
      const p = propsRef.current;
      const wave = selectionWaveRef.current;
      const related = relatedNodeIdsRef.current;
      const hasHover = Boolean(p.hoveredNodeId || p.hoveredEdgeId);
      const hasSelection = Boolean(p.selectedNodeId || p.selectedEdgeId);

      // Build set of edges currently mid-draw so their static mesh fades in smoothly
      const drawingEdgeProgress = new Map<string, number>();
      edgeDrawOverlaysRef.current.forEach((ov) => {
        const prog = Math.max(0, Math.min(1, (now - ov.startAt) / ov.duration));
        drawingEdgeProgress.set(ov.edgeId, prog);
      });

      nodeHandlesRef.current.forEach((handle) => {
        const isSel = p.selectedNodeId === handle.nodeId;
        const isHov = p.hoveredNodeId === handle.nodeId;
        const isHoverRel = hasHover && related.has(handle.nodeId);

        // Check sequential BFS wave arrival when a node is selected
        let waveHop: number | undefined;
        let waveArrived = false;
        let waveFreshPulse = 0;
        if (wave && p.selectedNodeId === wave.rootId) {
          waveHop = wave.nodeHopDepth.get(handle.nodeId);
          if (waveHop !== undefined) {
            const arrivalMs =
              waveHop === 0
                ? wave.startAt
                : wave.startAt + (waveHop - 1) * HOP_DELAY_MS + PULSE_TRAVEL_MS * 0.78;
            if (reducedMotionRef.current || now >= arrivalMs) {
              waveArrived = true;
              const sinceArrival = Math.max(0, now - arrivalMs);
              // Gentle single breath ripple as intelligence pulse reaches this node
              if (!reducedMotionRef.current && sinceArrival < 520) {
                waveFreshPulse = Math.sin((sinceArrival / 520) * Math.PI);
              }
            }
          }
        }

        const isSelectedEdgeEndpoint = Boolean(p.selectedEdgeId && related.has(handle.nodeId));
        const isIlluminatedBySelection =
          (waveArrived && waveHop !== undefined) || isSelectedEdgeEndpoint;

        const isUnrelatedDuringSelection =
          hasSelection &&
          !isSel &&
          !isHov &&
          !isHoverRel &&
          waveHop === undefined &&
          !isSelectedEdgeEndpoint;
        const isUnrelatedDuringHover =
          !hasSelection && hasHover && !isHov && !isHoverRel && !isSel;

        const dimmed = Boolean(
          (handle.baseDimmed && !isSel && !isHov && !isIlluminatedBySelection) ||
            isUnrelatedDuringSelection ||
            isUnrelatedDuringHover
        );

        const t = handle.target;

        if (isSel) {
          t.coreColor.setHex(PALETTE.emeraldActive);
          t.emissiveColor.setHex(PALETTE.emeraldSoft);
          t.emissiveIntensity = 0.24 + waveFreshPulse * 0.14;
          t.opacity = 1;
          t.roughness = 0.22;
          t.clearcoat = 0.4;
          t.ringColor.setHex(PALETTE.emeraldPulse);
          t.ringOpacity = 0.96;
          t.satColor.setHex(PALETTE.emeraldSoft);
          t.secondaryRingColor.setHex(PALETTE.emeraldActive);
          t.secondaryRingOpacity = 0.75;
          t.pearlColor.setHex(PALETTE.pearlLight);
          t.showHighlight = true;
          t.highlightColor.setHex(PALETTE.emeraldActive);
          t.highlightOpacity = 0.9;
          t.breathBoost = 0.04 + waveFreshPulse * 0.06;
        } else if (isIlluminatedBySelection) {
          // Sequential emerald/jade illumination stepping softly down by hop distance
          const hopFade = waveHop === 1 ? 1 : waveHop === 2 ? 0.72 : 0.52;
          t.coreColor
            .setHex(handle.baseHex)
            .lerp(new THREE.Color(PALETTE.emeraldActive), 0.45 * hopFade + waveFreshPulse * 0.35);
          t.emissiveColor.setHex(PALETTE.emeraldSoft);
          t.emissiveIntensity = 0.14 * hopFade + waveFreshPulse * 0.2;
          t.opacity = 0.96;
          t.roughness = 0.24;
          t.clearcoat = 0.36;
          t.ringColor
            .setHex(handle.semanticRingHex)
            .lerp(new THREE.Color(PALETTE.emeraldPulse), 0.55 * hopFade);
          t.ringOpacity = 0.92;
          t.satColor.setHex(0x3a8b6d);
          t.secondaryRingColor.setHex(PALETTE.emeraldSoft);
          t.secondaryRingOpacity = 0.65;
          t.pearlColor.setHex(PALETTE.pearlLight);
          t.showHighlight = waveHop === 1 || isHov;
          t.highlightColor.setHex(PALETTE.emeraldSoft);
          t.highlightOpacity = waveHop === 1 ? 0.52 + waveFreshPulse * 0.35 : 0.65;
          t.breathBoost = waveFreshPulse * 0.075;
        } else if (isHov) {
          t.coreColor.setHex(handle.baseHex).lerp(new THREE.Color(PALETTE.emeraldActive), 0.32);
          t.emissiveColor.setHex(PALETTE.jadeRich);
          t.emissiveIntensity = 0.18;
          t.opacity = 1;
          t.roughness = 0.24;
          t.clearcoat = 0.38;
          t.ringColor.setHex(PALETTE.emeraldSoft);
          t.ringOpacity = 0.95;
          t.satColor.setHex(0x468d71);
          t.secondaryRingColor.setHex(PALETTE.emeraldActive);
          t.secondaryRingOpacity = 0.65;
          t.pearlColor.setHex(PALETTE.pearlLight);
          t.showHighlight = true;
          t.highlightColor.setHex(PALETTE.emeraldSoft);
          t.highlightOpacity = 0.72;
          t.breathBoost = 0.03;
        } else if (isHoverRel) {
          t.coreColor.setHex(handle.baseHex).lerp(new THREE.Color(PALETTE.jadeRich), 0.2);
          t.emissiveColor.setHex(PALETTE.forestPrimary);
          t.emissiveIntensity = 0.08;
          t.opacity = 1;
          t.roughness = 0.26;
          t.clearcoat = 0.32;
          t.ringColor.setHex(handle.semanticRingHex);
          t.ringOpacity = 0.86;
          t.satColor.setHex(0x3e7d65);
          t.secondaryRingColor.setHex(PALETTE.jadeRich);
          t.secondaryRingOpacity = 0.55;
          t.pearlColor.setHex(PALETTE.pearlLight);
          t.showHighlight = false;
          t.highlightOpacity = 0;
          t.breathBoost = 0;
        } else if (dimmed) {
          // Gradual transition into muted sage tones for unrelated entities
          t.coreColor.setHex(PALETTE.sageMuted);
          t.emissiveColor.setHex(0x000000);
          t.emissiveIntensity = 0;
          t.opacity = 0.34;
          t.roughness = 0.82;
          t.clearcoat = 0;
          t.ringColor.setHex(PALETTE.sagePale);
          t.ringOpacity = 0.24;
          t.satColor.setHex(0xb6c7bd);
          t.secondaryRingColor.setHex(PALETTE.sagePale);
          t.secondaryRingOpacity = 0.16;
          t.pearlColor.setHex(0xd6e0da);
          t.showHighlight = false;
          t.highlightOpacity = 0;
          t.breathBoost = 0;
        } else {
          // Calm default resting forest/jade/sage state
          t.coreColor.setHex(handle.baseHex);
          t.emissiveColor.setHex(0x000000);
          t.emissiveIntensity = 0;
          t.opacity = 1;
          t.roughness = 0.26;
          t.clearcoat = 0.32;
          t.ringColor.setHex(handle.semanticRingHex);
          t.ringOpacity = 0.78;
          t.satColor.setHex(0x3b7a62);
          t.secondaryRingColor.setHex(PALETTE.jadeRich);
          t.secondaryRingOpacity = 0.5;
          t.pearlColor.setHex(PALETTE.pearlLight);
          t.showHighlight = false;
          t.highlightOpacity = 0;
          t.breathBoost = 0;
        }
      });

      linkHandlesRef.current.forEach((handle) => {
        const edge = handle.edge;
        const isSelEdge = p.selectedEdgeId === edge.id;
        const isHovEdge = p.hoveredEdgeId === edge.id;
        const isConnectedToHover =
          Boolean(p.hoveredNodeId) &&
          (edge.source === p.hoveredNodeId || edge.target === p.hoveredNodeId);

        const waveEdge = wave && p.selectedNodeId === wave.rootId ? wave.edgeWaveMap.get(edge.id) : undefined;
        let waveEdgeActive = false;
        if (waveEdge) {
          const edgeStart = wave!.startAt + waveEdge.hop * HOP_DELAY_MS;
          if (reducedMotionRef.current || now >= edgeStart) {
            waveEdgeActive = true;
          }
        }

        const drawProg = drawingEdgeProgress.get(edge.id);

        if (isSelEdge || isHovEdge || isConnectedToHover) {
          handle.targetColor.setHex(
            edge.evidenceType === 'unverified_hypothesis'
              ? PALETTE.warningAmber
              : PALETTE.emeraldActive
          );
          handle.targetOpacity = 0.96;
        } else if (waveEdgeActive) {
          const hopFade = waveEdge!.hop === 0 ? 1 : waveEdge!.hop === 1 ? 0.84 : 0.66;
          handle.targetColor.setHex(
            edge.evidenceType === 'unverified_hypothesis'
              ? PALETTE.warningAmber
              : edge.evidenceType === 'documented_transaction'
                ? PALETTE.emeraldActive
                : PALETTE.jadeRich
          );
          handle.targetOpacity = 0.92 * hopFade;
        } else if (hasSelection || hasHover) {
          handle.targetColor.setHex(PALETTE.sagePale);
          handle.targetOpacity = 0.19;
        } else if (edge.dimmed) {
          handle.targetColor.setHex(PALETTE.sagePale);
          handle.targetOpacity = 0.24;
        } else {
          handle.targetColor.setHex(getBaseLinkColorHex(edge));
          handle.targetOpacity = 0.8;
        }

        if (drawProg !== undefined) {
          handle.targetOpacity *= drawProg * drawProg;
        }
      });
    };

    const cancelCameraFlight = () => {
      cameraFlightRef.current = null;
    };

    const animateCameraTo = (
      toPos: { x: number; y: number; z: number },
      toLook: { x: number; y: number; z: number },
      durationMs = 820
    ) => {
      const fg = fgRef.current;
      if (!fg) return;
      const actualDuration = reducedMotionRef.current ? 0 : durationMs;
      if (actualDuration <= 0) {
        cameraFlightRef.current = null;
        fg.cameraPosition(toPos, toLook, 0);
        return;
      }
      const curPos = fg.cameraPosition();
      const controls = fg.controls() as { target?: THREE.Vector3 };
      const curTarget = controls?.target || new THREE.Vector3(0, 0, 0);
      cameraFlightRef.current = {
        startAt: performance.now(),
        duration: actualDuration,
        fromPos: new THREE.Vector3(curPos.x, curPos.y, curPos.z),
        toPos: new THREE.Vector3(toPos.x, toPos.y, toPos.z),
        fromLook: curTarget.clone(),
        toLook: new THREE.Vector3(toLook.x, toLook.y, toLook.z),
      };
    };

    const stopAutoRotate = () => {
      if (!autoRotateRef.current) return;
      autoRotateRef.current = false;
      const fg = fgRef.current;
      if (fg) {
        const controls = fg.controls() as { autoRotate?: boolean };
        if (controls) controls.autoRotate = false;
      }
    };

    const setCameraToCluster = (clusterKey: string, durationMs = 920) => {
      const center = propsRef.current.graph.clusterCenters[clusterKey] || { x: 0, y: 0, z: 0 };
      const dist = compact ? 196 : 218;
      animateCameraTo(
        { x: center.x + dist * 0.44, y: center.y + dist * 0.3, z: center.z + dist * 0.84 },
        { x: center.x, y: center.y, z: center.z },
        durationMs
      );
    };

    const setCameraOverview = (durationMs = 820) => {
      const count = positionedNodesRef.current.length;
      const dist = compact ? (count <= 8 ? 225 : 295) : count <= 12 ? 290 : 370;
      animateCameraTo({ x: 0, y: dist * 0.22, z: dist }, { x: 0, y: 0, z: 0 }, durationMs);
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        stopAutoRotate();
        const fg = fgRef.current;
        if (!fg) return;
        const cam = fg.cameraPosition();
        const controls = fg.controls() as { target?: THREE.Vector3 };
        const target = controls?.target || new THREE.Vector3(0, 0, 0);
        animateCameraTo(
          {
            x: target.x + (cam.x - target.x) * 0.78,
            y: target.y + (cam.y - target.y) * 0.78,
            z: target.z + (cam.z - target.z) * 0.78,
          },
          { x: target.x, y: target.y, z: target.z },
          320
        );
      },
      zoomOut: () => {
        stopAutoRotate();
        const fg = fgRef.current;
        if (!fg) return;
        const cam = fg.cameraPosition();
        const controls = fg.controls() as { target?: THREE.Vector3 };
        const target = controls?.target || new THREE.Vector3(0, 0, 0);
        animateCameraTo(
          {
            x: target.x + (cam.x - target.x) * 1.28,
            y: target.y + (cam.y - target.y) * 1.28,
            z: target.z + (cam.z - target.z) * 1.28,
          },
          { x: target.x, y: target.y, z: target.z },
          320
        );
      },
      resetView: () => {
        setCameraOverview(820);
        const fg = fgRef.current;
        if (fg && !reducedMotionRef.current) {
          autoRotateRef.current = true;
          const controls = fg.controls() as { autoRotate?: boolean };
          if (controls) controls.autoRotate = true;
        }
      },
      focusNode: (nodeId: string) => {
        stopAutoRotate();
        const targetNode = positionedNodesRef.current.find((n) => n.id === nodeId);
        if (!targetNode) return;
        animateCameraTo(
          { x: targetNode.x + 74, y: targetNode.y + 40, z: targetNode.z + 114 },
          { x: targetNode.x, y: targetNode.y, z: targetNode.z },
          760
        );
      },
      focusCluster: (clusterKey: string) => {
        stopAutoRotate();
        setCameraToCluster(clusterKey, 920);
      },
    }));

    useEffect(() => {
      const container = hostRef.current;
      if (!container) return;

      let fg: ForceGraph3DInstance | null = null;
      let envTarget: THREE.WebGLRenderTarget | null = null;
      let cleanupControls: (() => void) | null = null;

      // Shared pulse geometries
      pulseCoreGeoRef.current = new THREE.SphereGeometry(1.75, 14, 14);
      pulseAuraGeoRef.current = new THREE.SphereGeometry(3.5, 14, 14);
      finCoreGeoRef.current = new THREE.SphereGeometry(1.25, 12, 12);
      finAuraGeoRef.current = new THREE.SphereGeometry(2.55, 12, 12);

      try {
        const width = Math.max(260, container.clientWidth);
        const height = Math.max(280, container.clientHeight);

        const instance = new ForceGraph3D(container, {
          controlType: 'orbit',
          rendererConfig: {
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
          },
        });
        fg = instance;

        instance
          .width(width)
          .height(height)
          .backgroundColor('#F4F6F4')
          .showNavInfo(false)
          .enableNodeDrag(false)
          .cooldownTicks(1)
          .warmupTicks(0)
          .nodeLabel(() => '')
          .linkLabel(() => '')
          .nodeThreeObject((rawNode) => {
            const node = rawNode as PositionedNode;
            const { group, handles } = createCompositeNodeObject(node.data);
            nodeHandlesRef.current.set(node.id, handles);

            const sched = revealScheduleRef.current.get(node.id);
            if (sched && !reducedMotionRef.current) {
              group.scale.setScalar(0.18);
              handles.currentScale = 0.18;
            }
            return group;
          })
          .linkMaterial((rawLink) => {
            const link = rawLink as GraphLink;
            const existing = linkHandlesRef.current.get(link.id);
            if (existing) {
              existing.edge = link.data;
              return existing.material;
            }
            const baseHex = getBaseLinkColorHex(link.data);
            const mat = new THREE.MeshLambertMaterial({
              color: baseHex,
              transparent: true,
              opacity: link.data.dimmed ? 0.24 : 0.8,
            });
            const handle: LinkVisualHandle = {
              edge: link.data,
              material: mat,
              targetColor: new THREE.Color(baseHex),
              targetOpacity: link.data.dimmed ? 0.24 : 0.8,
            };
            linkHandlesRef.current.set(link.id, handle);
            return mat;
          })
          .linkWidth((rawLink) => {
            const link = rawLink as GraphLink;
            const edge = link.data;
            if (edge.evidenceType === 'documented_transaction') return 1.55;
            if (edge.evidenceType === 'observed_association') return 1.1;
            return 0.85;
          })
          .linkCurvature((rawLink) =>
            (rawLink as GraphLink).data.isSyntheticAggregate ? 0.09 : 0.15
          )
          .linkDirectionalArrowLength((rawLink) => {
            const link = rawLink as GraphLink;
            return link.data.evidenceType === 'documented_transaction' && !link.data.dimmed
              ? 4.4
              : 0;
          })
          .linkDirectionalArrowRelPos(0.84)
          // Disable default generic dot particles — replaced by our refined custom emerald directional light pulses
          .linkDirectionalParticles(0)
          .onNodeClick((rawNode) => {
            const node = rawNode as PositionedNode;
            stopAutoRotate();
            const d = node.data;
            const p = propsRef.current;
            if (d.isAggregateCluster && d.aggregatedCampaignId && p.onExpandCampaign) {
              p.onExpandCampaign(d.aggregatedCampaignId);
              const campNode = p.graph.nodes.find((n) => n.id === d.aggregatedCampaignId) || d;
              p.onSelectNode(campNode);
              setCameraToCluster(d.aggregatedCampaignId, 920);
              return;
            }
            if (d.entityType === 'campaign' && p.onExpandCampaign) {
              p.onExpandCampaign(d.id);
              p.onSelectNode(d);
              setCameraToCluster(d.id, 920);
              return;
            }
            p.onSelectNode(d);
            animateCameraTo(
              { x: node.x + 72, y: node.y + 38, z: node.z + 112 },
              { x: node.x, y: node.y, z: node.z },
              760
            );
          })
          .onNodeHover((rawNode) => {
            const node = rawNode as PositionedNode | null;
            const nextId = node ? node.id : null;
            if (hoveredNodeIdRef.current !== nextId) {
              hoveredNodeIdRef.current = nextId;
              setHoveredNodeId(nextId);
            }
            syncCursor();
          })
          .onLinkClick((rawLink) => {
            const link = rawLink as GraphLink;
            stopAutoRotate();
            propsRef.current.onSelectEdge(link.data);
          })
          .onLinkHover((rawLink) => {
            const link = rawLink as GraphLink | null;
            const nextId = link ? link.id : null;
            if (hoveredEdgeIdRef.current !== nextId) {
              hoveredEdgeIdRef.current = nextId;
              setHoveredEdgeId(nextId);
            }
            syncCursor();
          })
          .onBackgroundClick(() => {
            stopAutoRotate();
            const p = propsRef.current;
            p.onSelectNode(null);
            p.onSelectEdge(null);
            if (p.expandedCampaignId && p.onExpandCampaign) {
              p.onExpandCampaign(null);
              setCameraOverview(820);
            }
          });

        const renderer = instance.renderer();
        const isSoftwareGl = detectSoftwareWebGL(renderer);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.25 : 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.07;

        const scene = instance.scene();
        scene.fog = new THREE.FogExp2(0xf4f6f4, 0.0007);

        // Dedicated overlay layer for emerald evidence pulses, financial light pulses & line-drawing reveals
        const fxLayer = new THREE.Group();
        fxLayer.renderOrder = 15;
        scene.add(fxLayer);
        fxLayerRef.current = fxLayer;

        if (!isSoftwareGl) {
          const pmrem = new THREE.PMREMGenerator(renderer);
          envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
          scene.environment = envTarget.texture;
          pmrem.dispose();
        }

        // Refined four-point studio lighting for sculptural three-dimensional depth on Mist White
        const hemi = new THREE.HemisphereLight(0xffffff, 0xc6d8ce, 1.2);
        const keyLight = new THREE.DirectionalLight(0xfffcf6, 1.44);
        keyLight.position.set(175, 255, 195);
        const fillLight = new THREE.DirectionalLight(0xebf2ee, 0.65);
        fillLight.position.set(-165, 115, 145);
        const rimLight = new THREE.DirectionalLight(0xd4e8dd, 0.82);
        rimLight.position.set(-185, -80, -165);
        instance.lights([hemi, keyLight, fillLight, rimLight]);

        const controls = instance.controls() as {
          enableDamping?: boolean;
          dampingFactor?: number;
          minDistance?: number;
          maxDistance?: number;
          autoRotate?: boolean;
          autoRotateSpeed?: number;
          addEventListener?: (event: string, fn: () => void) => void;
          removeEventListener?: (event: string, fn: () => void) => void;
        };
        if (controls) {
          controls.enableDamping = true;
          controls.dampingFactor = 0.075;
          controls.minDistance = 75;
          controls.maxDistance = 680;
          controls.autoRotate = autoRotateRef.current;
          controls.autoRotateSpeed = 0.36;

          const onStart = () => {
            stopAutoRotate();
            cancelCameraFlight();
          };
          controls.addEventListener?.('start', onStart);
          cleanupControls = () => controls.removeEventListener?.('start', onStart);
        }

        fgRef.current = instance;
        nodeHandlesRef.current.clear();
        linkHandlesRef.current.clear();
        knownEdgeIdsRef.current = new Set(propsRef.current.graph.edges.map((e) => e.id));
        hasSeededEdgesRef.current = true;
        instance.graphData({ nodes: positionedNodesRef.current, links });
        rebuildFinancialPulses(propsRef.current.graph.edges);
        setCameraOverview(0);
        syncCursor();
      } catch {
        setWebglUnavailable(true);
      }

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || !fgRef.current) return;
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(260, Math.floor(entry.contentRect.height));
        fgRef.current.width(w).height(h);
      });
      ro.observe(container);

      let lastFrameTime = performance.now();
      const tmpPos = new THREE.Vector3();

      const syncFrame = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.004, (now - lastFrameTime) / 1000));
        lastFrameTime = now;

        const layer = labelLayerRef.current;
        const activeFg = fgRef.current;
        const reduced = reducedMotionRef.current;

        // 0. Smooth cubic-eased camera flight
        const flight = cameraFlightRef.current;
        if (flight && activeFg) {
          const t = Math.min(1, Math.max(0, (now - flight.startAt) / flight.duration));
          const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          const pos = new THREE.Vector3().lerpVectors(flight.fromPos, flight.toPos, eased);
          const look = new THREE.Vector3().lerpVectors(flight.fromLook, flight.toLook, eased);
          activeFg.cameraPosition(
            { x: pos.x, y: pos.y, z: pos.z },
            { x: look.x, y: look.y, z: look.z },
            0
          );
          if (t >= 1) cameraFlightRef.current = null;
        }

        // 1. Update dynamic visual targets (including sequential BFS wave arrival & smooth restoration)
        computeVisualTargets(now);
        const lerpAlpha = reduced ? 1 : 1 - Math.exp(-dt * 7.8);

        // 2. Smoothly lerp node materials, gyroscopic ring motion, breath & campaign scale-in
        nodeHandlesRef.current.forEach((handle) => {
          const t = handle.target;
          handle.coreMat.color.lerp(t.coreColor, lerpAlpha);
          handle.coreMat.emissive.lerp(t.emissiveColor, lerpAlpha);
          handle.coreMat.emissiveIntensity +=
            (t.emissiveIntensity - handle.coreMat.emissiveIntensity) * lerpAlpha;
          handle.coreMat.opacity += (t.opacity - handle.coreMat.opacity) * lerpAlpha;
          handle.coreMat.roughness += (t.roughness - handle.coreMat.roughness) * lerpAlpha;
          handle.coreMat.clearcoat += (t.clearcoat - handle.coreMat.clearcoat) * lerpAlpha;
          handle.coreMat.depthWrite = handle.coreMat.opacity > 0.85;

          handle.ringMat.color.lerp(t.ringColor, lerpAlpha);
          handle.ringMat.opacity += (t.ringOpacity - handle.ringMat.opacity) * lerpAlpha;

          if (handle.satMat) {
            handle.satMat.color.lerp(t.satColor, lerpAlpha);
            handle.satMat.opacity += (t.opacity - handle.satMat.opacity) * lerpAlpha;
            handle.satMat.depthWrite = handle.satMat.opacity > 0.85;
          }
          if (handle.secondaryRingMat) {
            handle.secondaryRingMat.color.lerp(t.secondaryRingColor, lerpAlpha);
            handle.secondaryRingMat.opacity +=
              (t.secondaryRingOpacity - handle.secondaryRingMat.opacity) * lerpAlpha;
          }
          if (handle.pearlMat) {
            handle.pearlMat.color.lerp(t.pearlColor, lerpAlpha);
            handle.pearlMat.opacity += (t.opacity - handle.pearlMat.opacity) * lerpAlpha;
            handle.pearlMat.depthWrite = handle.pearlMat.opacity > 0.85;
          }

          handle.highlightMat.color.lerp(t.highlightColor, lerpAlpha);
          handle.highlightMat.opacity +=
            (t.highlightOpacity - handle.highlightMat.opacity) * lerpAlpha;
          handle.highlightRing.visible = handle.highlightMat.opacity > 0.03;

          if (!reduced) {
            if (handle.orbitRing) handle.orbitRing.rotation.z += 0.0028;
            if (handle.secondaryRing) handle.secondaryRing.rotation.y -= 0.0022;
          }

          let baseScale = 1;
          const sched = revealScheduleRef.current.get(handle.nodeId);
          if (sched) {
            if (reduced) {
              revealScheduleRef.current.delete(handle.nodeId);
            } else {
              const elapsed = now - sched.startAt;
              if (elapsed <= 0) {
                baseScale = 0.18;
              } else if (elapsed >= sched.duration) {
                revealScheduleRef.current.delete(handle.nodeId);
              } else {
                const p = elapsed / sched.duration;
                baseScale = 0.18 + 0.82 * (1 - Math.pow(1 - p, 3));
              }
            }
          }

          const desiredScale = baseScale * (1 + (reduced ? 0 : t.breathBoost));
          handle.currentScale += (desiredScale - handle.currentScale) * (reduced ? 1 : lerpAlpha);
          handle.group.scale.setScalar(handle.currentScale);
        });

        // 3. Smoothly lerp link colors & opacities
        linkHandlesRef.current.forEach((handle) => {
          handle.material.color.lerp(handle.targetColor, lerpAlpha);
          handle.material.opacity += (handle.targetOpacity - handle.material.opacity) * lerpAlpha;
        });

        // 4. Animate sequential emerald evidence pulses along connected relationship paths
        if (activeEdgePulsesRef.current.length > 0 && !reduced) {
          const remaining: ActiveEdgePulse[] = [];
          for (const pulse of activeEdgePulsesRef.current) {
            const elapsed = now - pulse.startAt;
            if (elapsed < 0) {
              pulse.group.visible = false;
              remaining.push(pulse);
              continue;
            }
            if (elapsed > pulse.duration) {
              fxLayerRef.current?.remove(pulse.group);
              pulse.coreMat.dispose();
              pulse.auraMat.dispose();
              continue;
            }
            const start = nodePosMapRef.current.get(pulse.fromId);
            const end = nodePosMapRef.current.get(pulse.toId);
            if (!start || !end) {
              remaining.push(pulse);
              continue;
            }
            const rawT = elapsed / pulse.duration;
            const easedT =
              rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
            const ctrl = getEdgeControlPoint(start, end, pulse.curvature);
            sampleQuadraticBezier(start, ctrl, end, easedT, tmpPos);
            pulse.group.position.copy(tmpPos);
            pulse.group.visible = true;

            const envelope = Math.sin(rawT * Math.PI);
            pulse.coreMat.opacity = 0.92 * envelope;
            pulse.auraMat.opacity = 0.34 * envelope;
            pulse.group.scale.setScalar(0.85 + 0.3 * envelope);
            remaining.push(pulse);
          }
          activeEdgePulsesRef.current = remaining;
        }

        // 5. Animate subtle directional light pulses for documented financial transactions
        if (financialPulsesRef.current.length > 0 && !reduced) {
          const p = propsRef.current;
          const wave = selectionWaveRef.current;
          const hasFocus = Boolean(p.selectedNodeId || p.selectedEdgeId || p.hoveredNodeId || p.hoveredEdgeId);

          for (const fp of financialPulsesRef.current) {
            const start = nodePosMapRef.current.get(fp.sourceId);
            const end = nodePosMapRef.current.get(fp.targetId);
            if (!start || !end) {
              fp.group.visible = false;
              continue;
            }

            const isFocusedEdge =
              p.selectedEdgeId === fp.edgeId ||
              p.hoveredEdgeId === fp.edgeId ||
              (p.hoveredNodeId &&
                (fp.sourceId === p.hoveredNodeId || fp.targetId === p.hoveredNodeId)) ||
              Boolean(wave && p.selectedNodeId === wave.rootId && wave.edgeWaveMap.has(fp.edgeId));

            const cyclePos = ((now / fp.cycleMs + fp.phaseOffset) % 1 + 1) % 1;
            // Calm travel phase (first 62% of cycle), quiet rest phase (38% of cycle)
            if (cyclePos > 0.62) {
              fp.group.visible = false;
              continue;
            }
            const travelT = cyclePos / 0.62;
            const easedT =
              travelT < 0.5 ? 2 * travelT * travelT : 1 - Math.pow(-2 * travelT + 2, 2) / 2;
            const ctrl = getEdgeControlPoint(start, end, fp.curvature);
            sampleQuadraticBezier(start, ctrl, end, easedT, tmpPos);
            fp.group.position.copy(tmpPos);
            fp.group.visible = true;

            const envelope = Math.sin(travelT * Math.PI);
            const focusScale = hasFocus ? (isFocusedEdge ? 1.1 : 0.2) : 0.78;
            fp.coreMat.opacity = 0.85 * envelope * focusScale;
            fp.auraMat.opacity = 0.26 * envelope * focusScale;
            fp.group.scale.setScalar(isFocusedEdge ? 1.12 : 0.92);
          }
        }

        // 6. Animate elegant line-drawing reveals for newly discovered relationships
        if (edgeDrawOverlaysRef.current.length > 0) {
          const remaining: EdgeDrawOverlay[] = [];
          for (const ov of edgeDrawOverlaysRef.current) {
            const elapsed = now - ov.startAt;
            if (elapsed < 0) {
              ov.tip.visible = false;
              remaining.push(ov);
              continue;
            }
            if (reduced || elapsed >= ov.duration) {
              fxLayerRef.current?.remove(ov.line);
              fxLayerRef.current?.remove(ov.tip);
              ov.line.geometry.dispose();
              ov.lineMat.dispose();
              ov.tipMat.dispose();
              continue;
            }
            const rawT = elapsed / ov.duration;
            const easedT = 1 - Math.pow(1 - rawT, 3);
            const drawCount = Math.max(2, Math.round(easedT * ov.points.length));
            ov.line.geometry.setDrawRange(0, drawCount);
            ov.lineMat.opacity = 0.9 * (1 - rawT * 0.25);

            const tipIdx = Math.min(ov.points.length - 1, drawCount - 1);
            ov.tip.position.copy(ov.points[tipIdx]);
            ov.tip.visible = true;
            ov.tipMat.opacity = 0.95 * (1 - rawT * 0.4);
            remaining.push(ov);
          }
          edgeDrawOverlaysRef.current = remaining;
        }

        // 7. Collision-filtered screen-space labels
        if (layer && activeFg) {
          const nodes = positionedNodesRef.current;
          const p = propsRef.current;
          const wave = selectionWaveRef.current;
          const width = container.clientWidth;
          const height = container.clientHeight;
          const camPos = activeFg.camera().position;

          const scored = nodes.map((n) => {
            const screen = activeFg.graph2ScreenCoords(n.x, n.y, n.z);
            const dist = camPos.distanceTo(new THREE.Vector3(n.x, n.y, n.z));
            const isSelected = p.selectedNodeId === n.id;
            const isHovered = p.hoveredNodeId === n.id;
            const isRelated =
              relatedNodeIdsRef.current.has(n.id) ||
              Boolean(wave && p.selectedNodeId === wave.rootId && wave.nodeHopDepth.has(n.id));
            const priority = isSelected
              ? 1000
              : isHovered
                ? 920
                : isRelated && (p.hoveredNodeId || p.hoveredEdgeId || p.selectedNodeId)
                  ? 840
                  : n.data.entityType === 'campaign'
                    ? 700
                    : n.data.isAggregateCluster
                      ? 620
                      : !n.data.dimmed
                        ? 400 - Math.min(250, dist * 0.4)
                        : 100 - Math.min(90, dist * 0.2);

            return { node: n, screen, dist, priority, isSelected, isHovered, isRelated };
          });

          scored.sort((a, b) => b.priority - a.priority);

          const occupied: { x1: number; y1: number; x2: number; y2: number }[] = [];
          const visibleMap = new Map<string, { x: number; y: number; opacity: number }>();

          for (const item of scored) {
            const { node, screen, dist, isSelected, isHovered, isRelated } = item;
            if (
              !Number.isFinite(screen.x) ||
              !Number.isFinite(screen.y) ||
              screen.x < 16 ||
              screen.x > width - 16 ||
              screen.y < 16 ||
              screen.y > height - 16
            ) {
              continue;
            }
            if (
              node.data.dimmed &&
              !isSelected &&
              !isHovered &&
              node.data.entityType !== 'campaign'
            ) {
              continue;
            }
            if (
              dist > 470 &&
              !isSelected &&
              !isHovered &&
              node.data.entityType !== 'campaign' &&
              !node.data.isAggregateCluster
            ) {
              continue;
            }

            const estWidth = Math.min(184, Math.max(74, node.data.shortLabel.length * 6.3 + 20));
            const estHeight =
              node.data.isAggregateCluster || node.data.entityType === 'campaign' ? 28 : 22;
            const yOffset =
              node.data.entityType === 'campaign' ? 24 : node.data.isAggregateCluster ? 20 : 16;
            const lx = screen.x;
            const ly = screen.y + yOffset;

            const box = {
              x1: lx - estWidth / 2 - 6,
              y1: ly - estHeight / 2 - 4,
              x2: lx + estWidth / 2 + 6,
              y2: ly + estHeight / 2 + 4,
            };

            const collides = occupied.some(
              (o) => !(box.x2 < o.x1 || box.x1 > o.x2 || box.y2 < o.y1 || box.y1 > o.y2)
            );
            if (collides && !isSelected && !isHovered) continue;

            occupied.push(box);
            const hasActiveFocus = Boolean(
              p.hoveredNodeId || p.hoveredEdgeId || p.selectedNodeId || p.selectedEdgeId
            );
            const mutedByFocus = hasActiveFocus && !isHovered && !isRelated && !isSelected;
            const distFade = Math.max(0.45, Math.min(1, 1 - (dist - 240) / 380));
            visibleMap.set(node.id, {
              x: lx,
              y: ly,
              opacity:
                isSelected || isHovered ? 1 : mutedByFocus || node.data.dimmed ? 0.34 : distFade,
            });
          }

          const children = layer.children;
          for (let i = 0; i < children.length; i++) {
            const el = children[i] as HTMLElement;
            const id = el.dataset.nodeId;
            if (!id) continue;
            const vis = visibleMap.get(id);
            if (!vis) {
              el.style.opacity = '0';
              el.style.visibility = 'hidden';
            } else {
              el.style.visibility = 'visible';
              el.style.opacity = String(vis.opacity);
              el.style.transform = `translate3d(${vis.x.toFixed(1)}px, ${vis.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
            }
          }
        }
        rafRef.current = window.requestAnimationFrame(syncFrame);
      };

      rafRef.current = window.requestAnimationFrame(syncFrame);

      return () => {
        window.cancelAnimationFrame(rafRef.current);
        ro.disconnect();
        cleanupControls?.();
        clearActiveEdgePulses();
        clearFinancialPulses();
        clearEdgeDrawOverlays();
        pulseCoreGeoRef.current?.dispose();
        pulseAuraGeoRef.current?.dispose();
        finCoreGeoRef.current?.dispose();
        finAuraGeoRef.current?.dispose();
        nodeHandlesRef.current.clear();
        linkHandlesRef.current.forEach((h) => h.material.dispose());
        linkHandlesRef.current.clear();
        revealScheduleRef.current.clear();
        selectionWaveRef.current = null;
        fxLayerRef.current = null;

        if (fg) {
          try {
            const scene = fg.scene();
            scene.traverse((obj) => {
              const mesh = obj as THREE.Mesh;
              if (mesh.geometry) mesh.geometry.dispose();
              if (mesh.material) {
                if (Array.isArray(mesh.material)) {
                  mesh.material.forEach((m) => m.dispose());
                } else {
                  mesh.material.dispose();
                }
              }
            });
            envTarget?.dispose();
            fg._destructor();
          } catch {
            // Ignore disposal errors
          }
          fgRef.current = null;
        }
        container.innerHTML = '';
      };
    }, []);

    // Update graph geometry only when topology/clusters actually change
    useEffect(() => {
      const fg = fgRef.current;
      if (!fg) return;

      // Detect newly discovered relationships for elegant line-drawing reveals
      const currentEdgeIds = new Set(graph.edges.map((e) => e.id));
      const newlyDiscovered = hasSeededEdgesRef.current
        ? graph.edges.filter((e) => !knownEdgeIdsRef.current.has(e.id))
        : [];
      knownEdgeIdsRef.current = currentEdgeIds;
      hasSeededEdgesRef.current = true;

      // Schedule staggered progressive reveal for entities belonging to the expanded campaign
      revealScheduleRef.current.clear();
      if (expandedCampaignId && !reducedMotionRef.current) {
        const now = performance.now();
        const focusedNodes = positionedNodes
          .filter((n) => n.data.clusterKey === expandedCampaignId && n.data.tier > 0)
          .sort((a, b) => a.data.tier - b.data.tier);
        focusedNodes.forEach((n, idx) => {
          revealScheduleRef.current.set(n.id, {
            startAt: now + 90 + idx * 55,
            duration: 380,
          });
        });
      }

      clearActiveEdgePulses();
      clearEdgeDrawOverlays();
      nodeHandlesRef.current.clear();
      linkHandlesRef.current.forEach((h) => h.material.dispose());
      linkHandlesRef.current.clear();
      fg.graphData({ nodes: positionedNodes, links });
      rebuildFinancialPulses(graph.edges);

      if (newlyDiscovered.length > 0 && newlyDiscovered.length <= 16) {
        spawnNewlyDiscoveredEdgeDraws(newlyDiscovered);
      }

      // Re-anchor active selection wave cleanly if topology changed while a node stayed selected
      if (selectedNodeId && graph.nodes.some((n) => n.id === selectedNodeId)) {
        const wave = buildSelectionWave(selectedNodeId, graph.edges, performance.now());
        selectionWaveRef.current = wave;
        spawnSelectionEdgePulses(wave, graph.edges);
      }
    }, [positionedNodes, links, expandedCampaignId]);

    // Trigger sequential BFS emerald illumination wave when a node is selected, or smoothly restore when cleared
    useEffect(() => {
      if (!selectedNodeId) {
        selectionWaveRef.current = null;
        clearActiveEdgePulses();
        return;
      }
      const wave = buildSelectionWave(selectedNodeId, graph.edges, performance.now());
      selectionWaveRef.current = wave;
      spawnSelectionEdgePulses(wave, graph.edges);
    }, [selectedNodeId]);

    useEffect(() => {
      const fg = fgRef.current;
      if (!fg) return;
      if (expandedCampaignId) {
        stopAutoRotate();
        setCameraToCluster(expandedCampaignId, 920);
      } else {
        setCameraOverview(820);
      }
    }, [expandedCampaignId]);

    if (webglUnavailable) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#F4F6F4] p-6 text-center">
          <div className="max-w-sm space-y-2">
            <p className="text-sm font-semibold text-[#174539]">3D WebGL Renderer Unavailable</p>
            <p className="text-xs text-[#69756F]">
              Switch to the 2D Graph view in the toolbar above to inspect this network.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div
        className="relative w-full h-full overflow-hidden bg-[#F4F6F4]"
        onMouseLeave={() => {
          hoveredNodeIdRef.current = null;
          hoveredEdgeIdRef.current = null;
          setHoveredNodeId(null);
          setHoveredEdgeId(null);
          syncCursor();
        }}
      >
        <div ref={hostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Screen-space collision-filtered node labels (zero hover popups) */}
        <div
          ref={labelLayerRef}
          className="pointer-events-none absolute inset-0 overflow-hidden z-10"
          aria-hidden="true"
        >
          {graph.nodes.map((node) => {
            const isCampaign = node.entityType === 'campaign';
            const isAgg = Boolean(node.isAggregateCluster);
            const isSelected = selectedNodeId === node.id;
            const isHovered = hoveredNodeId === node.id;
            return (
              <div
                key={node.id}
                data-node-id={node.id}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  visibility: 'hidden',
                  willChange: 'transform, opacity',
                }}
                className={`px-2 py-0.5 rounded-md border whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-[#174539] text-white border-[#174539] text-[11px] font-semibold shadow-xs'
                    : isCampaign
                      ? 'bg-white text-[#174539] border-[#174539]/45 text-[11px] font-semibold shadow-xs'
                      : isAgg
                        ? 'bg-[#EDF4EF] text-[#174539] border-[#326A54]/50 text-[10.5px] font-semibold shadow-xs'
                        : isHovered
                          ? 'bg-white text-[#174539] border-[#174539] text-[10.5px] font-semibold'
                          : 'bg-white/92 text-[#252E2A] border-[#DCE2DE] text-[10px] font-medium'
                }`}
              >
                {node.shortLabel}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

ForceGraph3DCanvas.displayName = 'ForceGraph3DCanvas';
