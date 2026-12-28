/**
 * Dual-mode Graph Intelligence Engine (Neo4j + Built-in Local Property Graph).
 * Clearly separates observed_reference, documented_transfer, inferred_association,
 * rejected_link, and verified_finding edge types for Cytoscape.js visualization.
 */
import neo4j from 'neo4j-driver';
import { config } from '../config/env.js';

export class VigilGraphEngine {
  constructor() {
    this.neo4jDriver = null;
    this.mode = 'local-property-graph';
  }

  async init() {
    if (config.neo4jUri) {
      try {
        this.neo4jDriver = neo4j.driver(
          config.neo4jUri,
          neo4j.auth.basic(config.neo4jUser, config.neo4jPassword)
        );
        await this.neo4jDriver.verifyConnectivity();
        this.mode = 'neo4j';
      } catch (err) {
        console.warn('[VIGIL Graph] Neo4j unreachable, using built-in local property graph engine:', err.message);
        this.neo4jDriver = null;
        this.mode = 'local-property-graph';
      }
    }
  }

  /**
   * Build Unified Fraud Knowledge Graph from live store state.
   * Supports filtering by campaignId, nodeTypes, edgeCategory, search query, and timeline cutoff.
   */
  buildGraph(storeData, filters = {}) {
    const {
      campaignId = '',
      search = '',
      edgeCategory = '',
      nodeType = '',
      untilDate = '',
      maxComplaints = 65,
    } = filters;

    const nodes = new Map();
    const edges = new Map();

    const addNode = (id, label, type, meta = {}) => {
      if (!id) return;
      if (!nodes.has(id)) {
        nodes.set(id, { id, label, type, ...meta });
      }
    };

    const addEdge = (source, target, relation, edgeKind, confidence = 0.85, meta = {}) => {
      if (!source || !target || source === target) return;
      const id = `${source}__${relation}__${target}`;
      if (!edges.has(id)) {
        edges.set(id, {
          id,
          source,
          target,
          relation,
          edgeKind, // observed_reference | documented_transfer | inferred_association | rejected_link | verified_finding
          confidence,
          ...meta,
        });
      }
    };

    // 1. Campaigns
    const campaigns = campaignId
      ? storeData.campaigns.filter((c) => c.campaignId === campaignId)
      : storeData.campaigns;

    for (const c of campaigns) {
      if (untilDate && c.firstSeen && c.firstSeen > untilDate) continue;
      addNode(c.campaignId, c.name, 'campaign', {
        status: c.status,
        isHistorical: !!c.isHistorical,
        category: c.category,
        totalReportedLoss: c.totalReportedLoss,
        complaintCount: c.complaintCount,
        firstSeen: c.firstSeen,
      });
      if (c.reincarnationOf) {
        const parent = storeData.campaigns.find((x) => x.campaignId === c.reincarnationOf);
        if (parent) {
          addNode(parent.campaignId, parent.name, 'campaign', {
            status: parent.status,
            isHistorical: true,
            category: parent.category,
            firstSeen: parent.firstSeen,
          });
          addEdge(
            c.campaignId,
            parent.campaignId,
            'POSSIBLE_REINCARNATION_OF',
            'inferred_association',
            0.81,
            { evidence: 'Shared payment & modus operandi signature across historical campaign' }
          );
        }
      }
    }

    // 2. Complaints (prioritize flagship demo + high-priority + campaign-linked)
    let complaints = storeData.complaints.filter((cmp) => {
      if (untilDate && cmp.createdAt && cmp.createdAt.slice(0, 10) > untilDate) return false;
      if (campaignId && cmp.campaignId !== campaignId) return false;
      return true;
    });
    complaints = [
      ...complaints.filter((c) => c.complaintId.includes('DEMO') || c.priority?.tier === 'Critical'),
      ...complaints.filter((c) => !c.complaintId.includes('DEMO') && c.priority?.tier !== 'Critical'),
    ].slice(0, maxComplaints);

    for (const cmp of complaints) {
      addNode(cmp.complaintId, `${cmp.complaintId} (${cmp.district})`, 'complaint', {
        district: cmp.district,
        category: cmp.category,
        reportedLoss: cmp.reportedLoss,
        priorityTier: cmp.priority?.tier || 'Medium',
        language: cmp.language,
        createdAt: cmp.createdAt,
        isDuplicate: !!cmp.isDuplicateFlagged,
      });

      if (cmp.campaignId && nodes.has(cmp.campaignId)) {
        const kind = cmp.verificationStatus === 'Verified' ? 'verified_finding' : 'inferred_association';
        addEdge(cmp.complaintId, cmp.campaignId, 'LINKED_TO_CAMPAIGN', kind, 0.84, {
          evidence: `Matched indicators & category (${cmp.category})`,
        });
      }

      if (cmp.isDuplicateFlagged && cmp.duplicateOf) {
        addEdge(cmp.complaintId, cmp.duplicateOf, 'POSSIBLE_DUPLICATE_OF', 'inferred_association', 0.91, {
          evidence: 'High TF-IDF narrative similarity — preserved without deletion',
        });
      }

      for (const ind of (cmp.indicators || []).slice(0, 6)) {
        const val = ind.normalized_value || ind.value;
        if (!val) continue;
        const typeMap = {
          url: 'website',
          domain: 'domain',
          upi_id: 'payment',
          bank_ref: 'payment',
          payment_link: 'payment',
          qr_reference: 'payment',
          crypto_wallet: 'wallet',
          tx_hash: 'transaction',
          telegram: 'social',
          instagram: 'social',
          facebook: 'social',
          whatsapp: 'social',
          phone: 'contact',
          email: 'contact',
        };
        const nType = typeMap[ind.type] || 'indicator';
        const nodeId = `${nType}:${val}`;
        addNode(nodeId, val, nType, {
          indicatorType: ind.type,
          sourceRef: cmp.complaintId,
        });
        addEdge(cmp.complaintId, nodeId, `REPORTED_${ind.type.toUpperCase()}`, 'observed_reference', 0.96, {
          evidence: ind.quote || `Reported in ${cmp.complaintId}`,
        });
      }
    }

    // 3. Documented Synthetic UPI/Bank Fund Transfers
    for (const tx of storeData.upiTransactions) {
      if (untilDate && tx.timestamp && tx.timestamp.slice(0, 10) > untilDate) continue;
      if (campaignId && tx.campaignId !== campaignId) continue;
      const fromId = `payment:${tx.fromAccount}`;
      const toId = `payment:${tx.toUpiOrAccount}`;
      addNode(fromId, tx.fromAccount, 'payment', { role: 'Originating Victim/Layer', synthetic: true });
      addNode(toId, tx.toUpiOrAccount, 'payment', { role: tx.role || 'Recipient Pool', synthetic: true });
      addEdge(fromId, toId, `TRANSFER ₹${Number(tx.amount).toLocaleString('en-IN')}`, 'documented_transfer', 0.99, {
        utr: tx.utr,
        amount: tx.amount,
        timestamp: tx.timestamp,
        evidence: `Documented synthetic bank/UPI record ${tx.utr}`,
      });
    }

    // 4. EXPLOITX Documented Crypto Transfers
    for (const ctx of storeData.cryptoTransactions) {
      if (untilDate && ctx.timestamp && ctx.timestamp.slice(0, 10) > untilDate) continue;
      if (campaignId && ctx.campaignId !== campaignId) continue;
      const fromId = `wallet:${ctx.from.toLowerCase()}`;
      const toId = `wallet:${ctx.to.toLowerCase()}`;
      addNode(fromId, ctx.fromLabel || `${ctx.from.slice(0, 10)}...`, 'wallet', {
        address: ctx.from,
        network: ctx.network,
        synthetic: true,
      });
      addNode(toId, ctx.toLabel || `${ctx.to.slice(0, 10)}...`, 'wallet', {
        address: ctx.to,
        network: ctx.network,
        exchangeLabel: ctx.exchangeLabel || null,
        synthetic: true,
      });
      addEdge(fromId, toId, `${ctx.amount} ${ctx.asset}`, 'documented_transfer', 0.99, {
        txHash: ctx.txHash,
        network: ctx.network,
        pattern: ctx.pattern,
        timestamp: ctx.timestamp,
        evidence: `EXPLOITX documented hop (${ctx.txHash.slice(0, 14)}...)`,
      });
    }

    // 5. Counter-Evidence Rejected Link (Legitimate Kovai Textiles sharing CloudEdge CDN!)
    if (!campaignId || campaignId === 'CAMP-FINVEST-2026') {
      const legitId = 'website:http://127.0.0.1:4050/sites/kovai-textiles-legit';
      addNode(legitId, 'kovai-textiles.test (Verified Benign)', 'website', {
        verifiedBenign: true,
        cdn: 'CloudEdge-Demo-CDN',
        note: 'Legitimate Tiruppur/Coimbatore textile exporter sharing public CDN IP',
      });
      if (nodes.has('CAMP-FINVEST-2026')) {
        addEdge(
          legitId,
          'CAMP-FINVEST-2026',
          'REJECTED_SHARED_CDN_LINK',
          'rejected_link',
          0.18,
          {
            evidence: 'Counter-Evidence Agent withdrew link: shared public CDN IP is NOT proof of criminal ownership.',
          }
        );
      }
    }

    // Apply optional nodeType / edgeCategory / search filters
    let nodeList = Array.from(nodes.values());
    let edgeList = Array.from(edges.values());

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchedIds = new Set(
        nodeList
          .filter((n) => n.id.toLowerCase().includes(q) || String(n.label).toLowerCase().includes(q))
          .map((n) => n.id)
      );
      // Include 1-hop neighbors so search produces a useful subgraph
      for (const e of edgeList) {
        if (matchedIds.has(e.source)) matchedIds.add(e.target);
        if (matchedIds.has(e.target)) matchedIds.add(e.source);
      }
      nodeList = nodeList.filter((n) => matchedIds.has(n.id));
    }

    if (nodeType) {
      const allowed = new Set(nodeList.filter((n) => n.type === nodeType).map((n) => n.id));
      for (const e of edgeList) {
        if (allowed.has(e.source) || allowed.has(e.target)) {
          allowed.add(e.source);
          allowed.add(e.target);
        }
      }
      nodeList = nodeList.filter((n) => allowed.has(n.id));
    }

    const activeNodeIds = new Set(nodeList.map((n) => n.id));
    edgeList = edgeList.filter((e) => activeNodeIds.has(e.source) && activeNodeIds.has(e.target));

    if (edgeCategory) {
      edgeList = edgeList.filter((e) => e.edgeKind === edgeCategory);
    }

    return {
      engine: this.mode,
      stats: {
        nodeCount: nodeList.length,
        edgeCount: edgeList.length,
        edgeBreakdown: {
          observed_reference: edgeList.filter((e) => e.edgeKind === 'observed_reference').length,
          documented_transfer: edgeList.filter((e) => e.edgeKind === 'documented_transfer').length,
          inferred_association: edgeList.filter((e) => e.edgeKind === 'inferred_association').length,
          rejected_link: edgeList.filter((e) => e.edgeKind === 'rejected_link').length,
          verified_finding: edgeList.filter((e) => e.edgeKind === 'verified_finding').length,
        },
      },
      elements: {
        nodes: nodeList.map((n) => ({ data: n })),
        edges: edgeList.map((e) => ({ data: e })),
      },
    };
  }
}

export const graphEngine = new VigilGraphEngine();
