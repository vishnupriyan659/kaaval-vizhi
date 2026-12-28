import {
  ExploitxCryptoIntel,
  NetworkEdgeData,
  NetworkNodeData,
  NodeEntityType,
  UpiBankingIntel,
} from '../types/vigil';

export type ClusterKey = string;

export interface EnrichedNetworkNode extends NetworkNodeData {
  clusterKey: ClusterKey;
  shortLabel: string;
  isAggregateCluster?: boolean;
  aggregatedCount?: number;
  aggregatedLossInr?: number;
  aggregatedCampaignId?: string;
  memberNodeIds?: string[];
  dimmed?: boolean;
  tier: number;
}

export interface EnrichedNetworkEdge extends NetworkEdgeData {
  dimmed?: boolean;
  isSyntheticAggregate?: boolean;
}

export interface CampaignClusterMeta {
  id: string;
  label: string;
  complaintCount: number;
  totalLossInr: number;
  entityCount: number;
}

export interface ClusteredGraphResult {
  nodes: EnrichedNetworkNode[];
  edges: EnrichedNetworkEdge[];
  campaigns: CampaignClusterMeta[];
  clusterCenters: Record<string, { x: number; y: number; z: number }>;
}

const ANON_LABELS: Record<string, string> = {
  'n-cmp-001': 'Case #A-01',
  'n-cmp-003': 'Case #A-02',
  'n-cmp-008': 'Case #A-03',
  'n-cmp-004': 'Case #A-04',
  'n-cmp-013': 'Case #A-05',
  'n-cmp-002': 'Case #B-01',
  'n-cmp-005': 'Case #B-02',
  'n-cmp-010': 'Case #B-03',
  'n-upi-tneb': 'Collection VPA #1',
  'n-upi-agg': 'Pooled Aggregator',
  'n-merchant-legit': 'Cleared Merchant',
  'n-bank-sbi': 'Layer-1 Bank',
  'n-bank-hdfc': 'Layer-2 Mule Hub',
  'n-web-tneb': 'Utility Phish #1',
  'n-web-coop': 'Bank KYC Phish',
  'n-web-apex': 'Crypto Drainer Site',
  'n-wallet-trx': 'Tron Intake Wallet',
  'n-wallet-evm': 'EVM Consolidator',
  'n-contact-tg': 'Syndicate Channel',
  'n-contact-wa': 'SMS Sender Node',
  'n-ev-patrol': 'Patrol Snapshot',
  'n-camp-001': 'Utility Wave II',
  'n-camp-002': 'Apex Crypto Ring',
};

function formatCompactLakhs(amountInr: number): string {
  if (!amountInr || amountInr <= 0) return '₹0';
  if (amountInr >= 100000) return `₹${(amountInr / 100000).toFixed(1)}L`;
  if (amountInr >= 1000) return `₹${Math.round(amountInr / 1000)}K`;
  return `₹${amountInr}`;
}

export function getShortNodeLabel(node: NetworkNodeData, anonymize = false): string {
  if (anonymize && ANON_LABELS[node.id]) {
    return ANON_LABELS[node.id];
  }
  const raw = node.label.trim();

  if (node.entityType === 'complaint') {
    const idMatch = raw.match(/(\d{3,4})$/);
    if (idMatch) {
      return node.district ? `#${idMatch[1]} · ${node.district}` : `Case #${idMatch[1]}`;
    }
    return raw.length > 18 ? `${raw.slice(0, 16)}…` : raw;
  }

  if (node.entityType === 'upi' && raw.includes('@')) {
    const [user, handle] = raw.split('@');
    const shortUser = user.length > 10 ? `${user.slice(0, 9)}…` : user;
    return `${shortUser}@${handle}`;
  }

  if (node.entityType === 'bank_account') {
    return raw.replace('-DEMO-', '-');
  }

  if (node.entityType === 'website') {
    return raw.replace(/^https?:\/\//, '').replace(/^www\./, '');
  }

  if (node.entityType === 'crypto_wallet') {
    if (raw.length > 18 && !raw.includes('...')) {
      return `${raw.slice(0, 6)}…${raw.slice(-4)}`;
    }
    return raw.replace(/\s*\([^)]*\)$/, '');
  }

  if (node.entityType === 'campaign') {
    return raw.length > 24 ? `${raw.slice(0, 22)}…` : raw;
  }

  return raw.length > 20 ? `${raw.slice(0, 18)}…` : raw;
}

export function assignNodeClusters(
  nodes: NetworkNodeData[],
  edges: NetworkEdgeData[]
): Map<string, ClusterKey> {
  const clusterByNode = new Map<string, ClusterKey>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const clearedIds = new Set<string>();
  nodes.forEach((n) => {
    if (n.entityType === 'merchant_legit' || n.id === 'n-upi-agg') {
      clusterByNode.set(n.id, 'cleared');
      clearedIds.add(n.id);
    }
  });

  const campaignNodes = nodes.filter((n) => n.entityType === 'campaign');
  campaignNodes.forEach((c) => clusterByNode.set(c.id, c.id));

  const adj = new Map<string, string[]>();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => {
    if (clearedIds.has(e.source) || clearedIds.has(e.target)) return;
    if (!adj.has(e.source) || !adj.has(e.target)) return;
    adj.get(e.source)!.push(e.target);
    adj.get(e.target)!.push(e.source);
  });

  const queue: { id: string; cluster: ClusterKey }[] = campaignNodes.map((c) => ({
    id: c.id,
    cluster: c.id,
  }));

  while (queue.length > 0) {
    const { id, cluster } = queue.shift()!;
    for (const nextId of adj.get(id) || []) {
      if (!clusterByNode.has(nextId)) {
        clusterByNode.set(nextId, cluster);
        queue.push({ id: nextId, cluster });
      }
    }
  }

  nodes.forEach((n) => {
    if (clusterByNode.has(n.id)) return;
    const text = `${n.id} ${n.label} ${n.summary}`.toLowerCase();
    if (
      n.entityType === 'crypto_wallet' ||
      text.includes('apex') ||
      text.includes('exploitx') ||
      text.includes('tron') ||
      text.includes('polygon') ||
      text.includes('kovaiquant')
    ) {
      clusterByNode.set(n.id, nodeMap.has('n-camp-002') ? 'n-camp-002' : 'cluster-crypto');
    } else if (
      text.includes('tneb') ||
      text.includes('hdfc-demo-3319') ||
      text.includes('sbin-demo-8942') ||
      text.includes('coopbank') ||
      text.includes('kaveri')
    ) {
      clusterByNode.set(n.id, nodeMap.has('n-camp-001') ? 'n-camp-001' : 'cluster-utility');
    } else {
      clusterByNode.set(n.id, 'general');
    }
  });

  return clusterByNode;
}

function getTierForEntity(entityType: NodeEntityType, isAggregate = false): number {
  if (entityType === 'campaign') return 0;
  if (isAggregate) return 1;
  if (
    entityType === 'bank_account' ||
    entityType === 'crypto_wallet' ||
    entityType === 'upi' ||
    entityType === 'website'
  ) {
    return 1;
  }
  return 2;
}

function computeClusterCenters(
  clusterKeys: string[]
): Record<string, { x: number; y: number; z: number }> {
  const centers: Record<string, { x: number; y: number; z: number }> = {};
  const primary = clusterKeys.filter((k) => k !== 'cleared' && k !== 'general');
  const hasCleared = clusterKeys.includes('cleared');
  const hasGeneral = clusterKeys.includes('general');

  if (primary.length === 1) {
    centers[primary[0]] = { x: 0, y: 0, z: 0 };
  } else if (primary.length === 2) {
    centers[primary[0]] = { x: -125, y: 8, z: 18 };
    centers[primary[1]] = { x: 125, y: -6, z: -18 };
  } else {
    const radius = 135;
    primary.forEach((k, idx) => {
      const angle = (idx / Math.max(1, primary.length)) * Math.PI * 2;
      centers[k] = {
        x: Math.cos(angle) * radius,
        y: idx % 2 === 0 ? 12 : -12,
        z: Math.sin(angle) * radius,
      };
    });
  }

  if (hasCleared) centers['cleared'] = { x: 0, y: -96, z: 72 };
  if (hasGeneral) centers['general'] = { x: 0, y: 92, z: -64 };

  return centers;
}

export function buildClusteredViewGraph(
  rawNodes: NetworkNodeData[],
  rawEdges: NetworkEdgeData[],
  options: {
    enableCampaignExpansion?: boolean;
    expandedCampaignId?: string | null;
    anonymize?: boolean;
    excludedEdgeIds?: string[];
  } = {}
): ClusteredGraphResult {
  const {
    enableCampaignExpansion = false,
    expandedCampaignId = null,
    anonymize = false,
    excludedEdgeIds = [],
  } = options;

  const excludedSet = new Set(excludedEdgeIds);
  const activeRawEdges = rawEdges.filter((e) => !excludedSet.has(e.id));
  const clusterByNode = assignNodeClusters(rawNodes, activeRawEdges);

  const campaignNodes = rawNodes.filter((n) => n.entityType === 'campaign');
  const campaignsMeta: CampaignClusterMeta[] = campaignNodes.map((cn) => {
    const members = rawNodes.filter((n) => clusterByNode.get(n.id) === cn.id);
    const complaints = members.filter((n) => n.entityType === 'complaint');
    const totalLoss = complaints.reduce((sum, c) => sum + (c.amountInr || 0), 0);
    return {
      id: cn.id,
      label: anonymize ? getShortNodeLabel(cn, true) : cn.label,
      complaintCount: complaints.length,
      totalLossInr: totalLoss,
      entityCount: members.length,
    };
  });

  const uniqueClusterKeys = Array.from(new Set(Array.from(clusterByNode.values())));
  const clusterCenters = computeClusterCenters(uniqueClusterKeys);

  const canAggregate =
    enableCampaignExpansion &&
    campaignNodes.length > 0 &&
    rawNodes.filter((n) => n.entityType === 'complaint').length >= 3;

  if (!canAggregate) {
    const enrichedNodes: EnrichedNetworkNode[] = rawNodes.map((n) => {
      const ck = clusterByNode.get(n.id) || 'general';
      const isDimmed = Boolean(expandedCampaignId && ck !== expandedCampaignId);
      return {
        ...n,
        clusterKey: ck,
        shortLabel: getShortNodeLabel(n, anonymize),
        dimmed: isDimmed,
        tier: getTierForEntity(n.entityType, false),
      };
    });

    const nodeDimMap = new Map(enrichedNodes.map((n) => [n.id, Boolean(n.dimmed)]));
    const enrichedEdges: EnrichedNetworkEdge[] = activeRawEdges.map((e) => ({
      ...e,
      dimmed: Boolean(expandedCampaignId && (nodeDimMap.get(e.source) || nodeDimMap.get(e.target))),
    }));

    return {
      nodes: enrichedNodes,
      edges: enrichedEdges,
      campaigns: campaignsMeta,
      clusterCenters,
    };
  }

  const outNodes: EnrichedNetworkNode[] = [];
  const collapsedToAggregate = new Map<string, string>();
  const hiddenNodeIds = new Set<string>();

  for (const camp of campaignNodes) {
    const isExpanded = expandedCampaignId === camp.id;
    const isDimmed = Boolean(expandedCampaignId && !isExpanded);
    const campMembers = rawNodes.filter((n) => clusterByNode.get(n.id) === camp.id);
    const campComplaints = campMembers.filter((n) => n.entityType === 'complaint');

    if (!isExpanded && campComplaints.length >= 2) {
      const aggId = `agg-complaints-${camp.id}`;
      const totalLoss = campComplaints.reduce((s, c) => s + (c.amountInr || 0), 0);
      const districts = Array.from(
        new Set(campComplaints.map((c) => c.district).filter(Boolean))
      ) as string[];

      campComplaints.forEach((c) => collapsedToAggregate.set(c.id, aggId));
      campMembers.forEach((m) => {
        if (m.entityType === 'contact' || m.entityType === 'evidence') {
          hiddenNodeIds.add(m.id);
        }
      });

      outNodes.push({
        id: aggId,
        label: `${campComplaints.length} Linked Complaints (${anonymize ? getShortNodeLabel(camp, true) : camp.label})`,
        shortLabel: `${campComplaints.length} Complaints · ${formatCompactLakhs(totalLoss)}`,
        sublabel: `${districts.slice(0, 3).join(', ')}${districts.length > 3 ? ` +${districts.length - 3}` : ''}`,
        entityType: 'complaint',
        amountInr: totalLoss,
        verified: true,
        summary: `Aggregated cluster of ${campComplaints.length} citizen complaints linked to ${camp.label} totaling ${formatCompactLakhs(totalLoss)}.`,
        metadata: {
          Records: `${campComplaints.length} Complaints`,
          'Cumulative Loss': formatCompactLakhs(totalLoss),
          Districts: districts.join(', ') || 'Tamil Nadu',
        },
        clusterKey: camp.id,
        isAggregateCluster: true,
        aggregatedCount: campComplaints.length,
        aggregatedLossInr: totalLoss,
        aggregatedCampaignId: camp.id,
        memberNodeIds: campComplaints.map((c) => c.id),
        dimmed: isDimmed,
        tier: 1,
      });
    }
  }

  rawNodes.forEach((n) => {
    if (collapsedToAggregate.has(n.id) || hiddenNodeIds.has(n.id)) return;
    const ck = clusterByNode.get(n.id) || 'general';
    const isDimmed = Boolean(expandedCampaignId && ck !== expandedCampaignId);
    outNodes.push({
      ...n,
      clusterKey: ck,
      shortLabel: getShortNodeLabel(n, anonymize),
      dimmed: isDimmed,
      tier: getTierForEntity(n.entityType, false),
    });
  });

  const validOutIds = new Set(outNodes.map((n) => n.id));
  const edgeDedup = new Map<string, EnrichedNetworkEdge>();

  activeRawEdges.forEach((e) => {
    const mappedSource = collapsedToAggregate.get(e.source) || e.source;
    const mappedTarget = collapsedToAggregate.get(e.target) || e.target;

    if (mappedSource === mappedTarget) return;
    if (!validOutIds.has(mappedSource) || !validOutIds.has(mappedTarget)) return;

    const isSynthetic =
      collapsedToAggregate.has(e.source) || collapsedToAggregate.has(e.target);
    const dedupKey = isSynthetic
      ? `agg:${mappedSource}->${mappedTarget}:${e.evidenceType}`
      : e.id;

    const existing = edgeDedup.get(dedupKey);
    if (existing) {
      const nextCount = (existing.weight || 1) + 1;
      const nextAmount = (existing.amountInr || 0) + (e.amountInr || 0);
      existing.weight = nextCount;
      existing.amountInr = nextAmount;
      existing.label =
        nextAmount > 0
          ? `${nextCount} transfers · ${formatCompactLakhs(nextAmount)}`
          : `${nextCount} linked records`;
      existing.detail = `${nextCount} documented/observed records connect this complaint cluster to the destination entity.`;
    } else {
      const sNode = outNodes.find((n) => n.id === mappedSource);
      const tNode = outNodes.find((n) => n.id === mappedTarget);
      edgeDedup.set(dedupKey, {
        ...e,
        id: isSynthetic ? dedupKey : e.id,
        source: mappedSource,
        target: mappedTarget,
        weight: 1,
        isSyntheticAggregate: isSynthetic,
        dimmed: Boolean(expandedCampaignId && (sNode?.dimmed || tNode?.dimmed)),
      });
    }
  });

  outNodes
    .filter((n) => n.isAggregateCluster && n.aggregatedCampaignId)
    .forEach((agg) => {
      const campId = agg.aggregatedCampaignId!;
      if (!validOutIds.has(campId)) return;
      const syntheticId = `agg-hub-${agg.id}-${campId}`;
      if (!edgeDedup.has(syntheticId)) {
        edgeDedup.set(syntheticId, {
          id: syntheticId,
          source: agg.id,
          target: campId,
          label: `${agg.aggregatedCount || 0} Cases in Campaign`,
          evidenceType: 'observed_association',
          weight: agg.aggregatedCount || 2,
          amountInr: agg.aggregatedLossInr,
          detail: `${agg.aggregatedCount} complaints grouped under this fraud campaign.`,
          isSyntheticAggregate: true,
          dimmed: agg.dimmed,
        });
      }
    });

  return {
    nodes: outNodes,
    edges: Array.from(edgeDedup.values()),
    campaigns: campaignsMeta,
    clusterCenters,
  };
}

export function buildUpiFundFlowGraph(intel: UpiBankingIntel): {
  nodes: NetworkNodeData[];
  edges: NetworkEdgeData[];
} {
  const nodeMap = new Map<string, NetworkNodeData>();
  const edges: NetworkEdgeData[] = [];

  const inferEntityType = (
    identifier: string,
    label: string,
    requiresAuth: boolean
  ): NodeEntityType => {
    const lower = `${identifier} ${label}`.toLowerCase();
    if (requiresAuth || lower.includes('section 94') || lower.includes('unverified')) return 'evidence';
    if (lower.includes('@') || lower.includes('vpa') || lower.includes('upi')) return 'upi';
    if (lower.includes('victim') || lower.includes('complainant') || lower.includes('tn-cyb')) {
      return 'complaint';
    }
    return 'bank_account';
  };

  intel.documentedHops.forEach((hop) => {
    const requiresAuth = hop.recordStatus === 'Requires Bank Legal Authorization';
    const fromId = `upi-node-${hop.fromIdentifier.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const toId = `upi-node-${hop.toIdentifier.replace(/[^a-zA-Z0-9]/g, '_')}`;

    if (!nodeMap.has(fromId)) {
      nodeMap.set(fromId, {
        id: fromId,
        label: hop.fromIdentifier,
        sublabel: hop.fromLabel,
        entityType: inferEntityType(hop.fromIdentifier, hop.fromLabel, false),
        verified: true,
        summary: `${hop.fromLabel} (${hop.fromIdentifier})`,
        metadata: { Role: hop.fromLabel, Rail: hop.rail },
      });
    }

    if (!nodeMap.has(toId)) {
      nodeMap.set(toId, {
        id: toId,
        label: hop.toIdentifier,
        sublabel: hop.toLabel,
        entityType: inferEntityType(hop.toIdentifier, hop.toLabel, requiresAuth),
        verified: !requiresAuth,
        summary: `${hop.toLabel} (${hop.toIdentifier})`,
        metadata: { Role: hop.toLabel, Status: hop.recordStatus },
      });
    }

    edges.push({
      id: hop.id,
      source: fromId,
      target: toId,
      label: `${hop.rail} · ${formatCompactLakhs(hop.amountInr)}`,
      evidenceType: requiresAuth ? 'unverified_hypothesis' : 'documented_transaction',
      amountInr: hop.amountInr,
      detail: `Hop ${hop.step} (${hop.timestamp}) · Ref ${hop.utrRef}: ${hop.note}`,
    });
  });

  return { nodes: Array.from(nodeMap.values()), edges };
}

export function buildExploitxFlowGraph(
  intel: ExploitxCryptoIntel,
  chainFilter: string
): {
  nodes: NetworkNodeData[];
  edges: NetworkEdgeData[];
} {
  const hops =
    chainFilter === 'All' ? intel.hops : intel.hops.filter((h) => h.chain === chainFilter);
  const nodeMap = new Map<string, NetworkNodeData>();
  const edges: NetworkEdgeData[] = [];

  hops.forEach((hop) => {
    const fromId = `crypto-node-${hop.fromWallet.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 24)}`;
    const toId = `crypto-node-${hop.toWallet.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 24)}`;

    if (!nodeMap.has(fromId)) {
      const isVictim = hop.patternTag === 'Victim Deposit';
      nodeMap.set(fromId, {
        id: fromId,
        label: hop.fromLabel,
        sublabel: `${hop.chain} · ${hop.fromWallet.slice(0, 10)}…`,
        entityType: isVictim ? 'complaint' : 'crypto_wallet',
        verified: true,
        summary: `${hop.fromLabel} (${hop.fromWallet}) on ${hop.chain}`,
        metadata: { Chain: hop.chain, Wallet: hop.fromWallet },
      });
    }

    if (!nodeMap.has(toId)) {
      const isOffRamp = hop.patternTag === 'Off-Ramp Deposit Cluster';
      nodeMap.set(toId, {
        id: toId,
        label: hop.toLabel,
        sublabel: `${hop.chain} · ${hop.toWallet.slice(0, 10)}…`,
        entityType: isOffRamp ? 'campaign' : 'crypto_wallet',
        verified: hop.confidence === 'On-Chain Verified',
        summary: `${hop.toLabel} (${hop.toWallet}) on ${hop.chain}`,
        metadata: { Chain: hop.chain, Wallet: hop.toWallet, Pattern: hop.patternTag },
      });
    }

    edges.push({
      id: hop.id,
      source: fromId,
      target: toId,
      label: `${hop.chain} · ${hop.amountNative}`,
      evidenceType:
        hop.confidence === 'On-Chain Verified'
          ? 'documented_transaction'
          : 'unverified_hypothesis',
      amountInr: hop.approxInr,
      detail: `${hop.patternTag} (${hop.timestamp}) · Tx ${hop.txHash}`,
    });
  });

  return { nodes: Array.from(nodeMap.values()), edges };
}
