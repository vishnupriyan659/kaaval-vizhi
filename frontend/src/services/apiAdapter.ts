import {
  ComplaintRecord,
  ExploitxCryptoIntel,
  FraudCategory,
  InvestigationModuleId,
  NetworkEdgeData,
  NetworkNodeData,
  PriorityLevel,
  UpiBankingIntel,
} from '../types/vigil';
import {
  EXPLOITX_CRYPTO_INTEL_MAP,
  UPI_BANKING_INTEL_MAP,
} from '../data/syntheticDataset';

/**
 * Clean API adapter interface prepared for future MERN backend (/api/v1/*)
 * and Python Agentic AI microservices (/ai/v1/*).
 * In this standalone prototype, deterministic local simulation engines fulfill
 * all operations without requiring external or paid APIs.
 */
export interface VigilBackendConfig {
  mode: 'standalone-simulation' | 'mern-python-api';
  mernBaseUrl?: string;
  pythonAgentBaseUrl?: string;
}

export const ACTIVE_BACKEND_CONFIG: VigilBackendConfig = {
  mode: 'mern-python-api',
  mernBaseUrl: (import.meta.env.VITE_API_BASE_URL || '').trim() || '/api',
  pythonAgentBaseUrl: '/api/investigations',
};

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortInr(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }
  return `₹${amount}`;
}

/**
 * Automatically detects relevant investigation modules based on a complaint's
 * available digital identifiers and category.
 */
export function detectModulesForComplaint(complaint: ComplaintRecord): InvestigationModuleId[] {
  const modules = new Set<InvestigationModuleId>();
  const id = complaint.identifiers;

  if (
    id.upiIds.length > 0 ||
    id.utrNumbers.length > 0 ||
    id.bankAccounts.length > 0 ||
    complaint.category === 'UPI Payment Fraud' ||
    complaint.category === 'Banking & KYC Impersonation'
  ) {
    modules.add('upi_banking');
  }

  if (
    id.walletAddresses.length > 0 ||
    id.txHashes.length > 0 ||
    complaint.category === 'Cryptocurrency Investment Fraud'
  ) {
    modules.add('exploitx_crypto');
  }

  if (id.urls.length > 0 || complaint.category === 'Phishing & Spoofed Website') {
    modules.add('website_intel');
  }

  if (id.emails.length > 0) {
    modules.add('email_phishing');
  }

  if (id.socialHandles.length > 0 || id.phones.length > 0) {
    modules.add('social_media');
  }

  modules.add('historical_fraud');

  return Array.from(modules);
}

/**
 * Simulates the Python Agentic AI complaint analysis pipeline for any unanalysed
 * or newly submitted citizen / CSV complaints.
 */
export function analyseComplaintBatchLocally(
  complaints: ComplaintRecord[],
  targetIds?: string[]
): ComplaintRecord[] {
  const knownUpiCounts = new Map<string, number>();
  const knownWalletCounts = new Map<string, number>();
  const knownUrlCounts = new Map<string, number>();
  const knownBankCounts = new Map<string, number>();

  for (const c of complaints) {
    c.identifiers.upiIds.forEach((u) => knownUpiCounts.set(u.toLowerCase(), (knownUpiCounts.get(u.toLowerCase()) || 0) + 1));
    c.identifiers.walletAddresses.forEach((w) => knownWalletCounts.set(w.toLowerCase(), (knownWalletCounts.get(w.toLowerCase()) || 0) + 1));
    c.identifiers.urls.forEach((u) => knownUrlCounts.set(u.toLowerCase(), (knownUrlCounts.get(u.toLowerCase()) || 0) + 1));
    c.identifiers.bankAccounts.forEach((b) => knownBankCounts.set(b.toLowerCase(), (knownBankCounts.get(b.toLowerCase()) || 0) + 1));
  }

  return complaints.map((complaint) => {
    if (targetIds && !targetIds.includes(complaint.id)) {
      return complaint;
    }

    // Extract any extra identifiers from raw description if missing
    const desc = complaint.originalDescription;
    const extractedUpis = Array.from(
      new Set([
        ...complaint.identifiers.upiIds,
        ...(desc.match(/[a-zA-Z0-9._-]+@(okaxis|okicici|okhdfcbank|ybl|ibl|upi|axl)/gi) || []),
      ])
    );
    const extractedUrls = Array.from(
      new Set([
        ...complaint.identifiers.urls,
        ...(desc.match(/https?:\/\/[^\s,)]+/gi) || []),
      ])
    );
    const extractedWallets = Array.from(
      new Set([
        ...complaint.identifiers.walletAddresses,
        ...(desc.match(/\b(0x[a-fA-F0-9]{12,42}|T[A-Za-z0-9]{20,38})\b/g) || []),
      ])
    );

    const updatedIds = {
      ...complaint.identifiers,
      upiIds: extractedUpis,
      urls: extractedUrls,
      walletAddresses: extractedWallets,
    };

    const sharedUpi = extractedUpis.some((u) => (knownUpiCounts.get(u.toLowerCase()) || 0) > 1);
    const sharedWallet = extractedWallets.some((w) => (knownWalletCounts.get(w.toLowerCase()) || 0) > 1);
    const sharedUrl = extractedUrls.some((u) => (knownUrlCounts.get(u.toLowerCase()) || 0) > 1);
    const sharedBank = complaint.identifiers.bankAccounts.some(
      (b) => (knownBankCounts.get(b.toLowerCase()) || 0) > 1
    );

    // Check possible duplicate against earlier complaints
    let duplicateOf = complaint.duplicateOf;
    let duplicateSimilarity = complaint.duplicateSimilarity;
    let clusterId = complaint.clusterId;
    let campaignId = complaint.campaignId;

    if (!duplicateOf) {
      const sibling = complaints.find(
        (other) =>
          other.id !== complaint.id &&
          other.reportedAt <= complaint.reportedAt &&
          (other.identifiers.upiIds.some((u) => extractedUpis.includes(u)) ||
            other.identifiers.urls.some((u) => extractedUrls.includes(u)))
      );
      if (sibling) {
        if (sibling.district === complaint.district && sibling.category === complaint.category) {
          duplicateOf = sibling.referenceId;
          duplicateSimilarity = 86;
        }
        clusterId = clusterId || sibling.clusterId || 'CLU-AUTO-2027';
        campaignId = campaignId || sibling.campaignId;
      }
    }

    if (!clusterId && (sharedUpi || sharedWallet || sharedUrl || sharedBank)) {
      clusterId = sharedWallet ? 'CLU-CRYPTO-2027-B' : 'CLU-UTIL-2027-A';
    }

    // Recalculate score cleanly if not yet analysed
    let score = complaint.priorityScore;
    const rationale = [...complaint.priorityRationale];

    if (!complaint.analysed) {
      score = 45;
      rationale.length = 0;

      if (complaint.amountInr >= 500000) {
        score += 24;
        rationale.push({
          factor: 'High Financial Loss Magnitude',
          impact: '+24 priority weight',
          evidenceRef: `Reported financial loss of ${formatInr(complaint.amountInr)}.`,
        });
      } else if (complaint.amountInr >= 100000) {
        score += 15;
        rationale.push({
          factor: 'Substantial Financial Loss',
          impact: '+15 priority weight',
          evidenceRef: `Reported financial loss of ${formatInr(complaint.amountInr)}.`,
        });
      }

      if (sharedUpi || sharedWallet || sharedBank) {
        score += 26;
        rationale.push({
          factor: 'Multi-Complaint Financial Identifier Reuse',
          impact: '+26 priority weight',
          evidenceRef: 'Extracted UPI, bank account, or crypto wallet matches existing active complaints.',
        });
      }

      if (sharedUrl) {
        score += 14;
        rationale.push({
          factor: 'Active Infrastructure Overlap',
          impact: '+14 priority weight',
          evidenceRef: 'Reported URL matches domain currently tracked in Cyber Patrol.',
        });
      }

      if (rationale.length === 0) {
        rationale.push({
          factor: 'Initial Baseline Assessment',
          impact: '+45 baseline weight',
          evidenceRef: 'Standard triage priority assigned; monitoring for future cross-case overlaps.',
        });
      }
      score = Math.min(97, score);
    }

    const priority: PriorityLevel =
      score >= 90 ? 'Critical' : score >= 76 ? 'High' : score >= 55 ? 'Medium' : 'Low';

    const recommendedModules = detectModulesForComplaint({
      ...complaint,
      identifiers: updatedIds,
    });

    const aiSummary =
      complaint.aiSummary ||
      `${complaint.category} reported in ${complaint.district} involving ${formatInr(
        complaint.amountInr
      )}. Extracted ${extractedUpis.length} UPI, ${extractedWallets.length} wallet, and ${
        extractedUrls.length
      } URL indicators${clusterId ? `; grouped into ${clusterId}` : ''}.`;

    return {
      ...complaint,
      identifiers: updatedIds,
      aiSummary,
      priority,
      priorityScore: score,
      priorityRationale: rationale,
      duplicateOf,
      duplicateSimilarity,
      clusterId,
      campaignId,
      analysed: true,
      status: complaint.status === 'Submitted' ? 'Triage Complete' : complaint.status,
      recommendedModules,
    };
  });
}

/**
 * Generates dynamic UPI / Banking intelligence for any newly submitted complaint
 * that does not yet have a pre-seeded synthetic record.
 */
export function getOrBuildUpiIntel(complaint: ComplaintRecord): UpiBankingIntel {
  if (UPI_BANKING_INTEL_MAP[complaint.id]) {
    return UPI_BANKING_INTEL_MAP[complaint.id];
  }

  const primaryUpi = complaint.identifiers.upiIds[0] || 'reported.beneficiary@upi';
  const primaryUtr = complaint.identifiers.utrNumbers[0] || `UTR27${complaint.referenceId.slice(-4)}091`;
  const primaryBank = complaint.identifiers.bankAccounts[0] || 'Requires Bank Authorization';

  return {
    complaintId: complaint.id,
    totalReportedLossInr: complaint.amountInr,
    reportedReferences: [
      {
        reference: primaryUpi,
        type: 'UPI VPA',
        relatedComplaintCount: complaint.clusterId ? 3 : 1,
        historicalFlag: complaint.clusterId
          ? `Correlates with active cluster ${complaint.clusterId} in synthetic memory.`
          : 'Newly reported VPA indexed in Persistent Fraud Memory for future matching.',
        verificationStatus: 'Verified via Complainant Receipt',
      },
      {
        reference: primaryUtr,
        type: 'UTR',
        relatedComplaintCount: 1,
        historicalFlag: 'Recorded directly from citizen submission.',
        verificationStatus: 'Pending Section 94 BNSS Request',
      },
    ],
    documentedHops: [
      {
        id: `hop-${complaint.id}-1`,
        step: 1,
        fromLabel: `${complaint.complainantAlias}`,
        fromIdentifier: 'Complainant Source Account (Protected)',
        toLabel: 'Reported Collection Handle',
        toIdentifier: primaryUpi,
        amountInr: complaint.amountInr,
        timestamp: `${complaint.incidentDate} · Reported Transfer`,
        rail: 'UPI',
        utrRef: primaryUtr,
        recordStatus: 'Citizen Receipt Provided',
        note: 'Documented directly from complainant submission.',
      },
      {
        id: `hop-${complaint.id}-2`,
        step: 2,
        fromLabel: 'First-Hop Settlement Bank',
        fromIdentifier: primaryBank,
        toLabel: 'Downstream Beneficiary Ledger',
        toIdentifier: 'Authorization Required',
        amountInr: complaint.amountInr,
        timestamp: 'Awaiting Nodal Disclosure',
        rail: 'IMPS',
        utrRef: 'Pending Legal Request',
        recordStatus: 'Requires Bank Legal Authorization',
        note: 'UPI VPA alone cannot access private bank transaction history; Section 94 BNSS authorization is required.',
      },
    ],
    evidenceGaps: [
      {
        item: `Beneficiary KYC & Outbound Statement for ${primaryUpi}`,
        authorityRequired: 'Section 94 BNSS Notice to PSP / Beneficiary Bank',
        reason: 'Private account ledgers and subscriber identities require lawful bank disclosure.',
      },
    ],
  };
}

/**
 * Generates dynamic EXPLOITX Crypto intelligence for newly submitted crypto complaints.
 */
export function getOrBuildExploitxIntel(complaint: ComplaintRecord): ExploitxCryptoIntel {
  if (EXPLOITX_CRYPTO_INTEL_MAP[complaint.id]) {
    return EXPLOITX_CRYPTO_INTEL_MAP[complaint.id];
  }

  const wallet = complaint.identifiers.walletAddresses[0] || '0x94DemoIntake...7b21';
  const isTron = wallet.startsWith('T');
  const chain: 'Tron' | 'Ethereum' = isTron ? 'Tron' : 'Ethereum';
  const txHash = complaint.identifiers.txHashes[0] || `0xdemo${complaint.referenceId.slice(-4)}91a7c4e2b8f0123456`;

  return {
    complaintId: complaint.id,
    primaryWallet: wallet,
    chainsObserved: isTron ? ['Tron', 'Ethereum'] : ['Ethereum', 'Polygon'],
    totalTracedInr: complaint.amountInr,
    patternAssessment: {
      patternName: 'Initial Intake & Suspected Consolidation Relay',
      summary: `Simulated EXPLOITX trace for ${wallet} shows rapid forwarding to an intermediary aggregator wallet within 45 minutes of complainant transfer.`,
      indicators: [
        'Low-dwell intake address forwarding >85% of received stablecoin balance',
        'Fee funding sourced from a shared gas-station relay (synthetic simulation)',
      ],
    },
    goldenWindow: {
      urgencyBand: 'Elevated (Estimated 6–18 hrs)',
      estimatedRemainingHoursRange: '6 – 18 hours (illustrative estimate)',
      uncertaintyNote:
        'Illustrative timing range only. On-chain liquidity exits can occur unpredictably; legal VASP notices require officer authorization.',
      basis: 'Simulated intermediate hop balance remains partially un-bridged.',
    },
    evidenceWindow: {
      availableOnChain: [
        `Public ${chain} transaction hash ${txHash.slice(0, 18)}... and block timestamp`,
        'Directional token transfer graph to intermediary relay wallet',
      ],
      requiresLegalAuthorization: [
        'Real-world owner identity — wallet addresses do not automatically reveal personal identities',
        'VASP / Exchange KYC disclosure and preservation request via authorized legal channel',
      ],
    },
    hops: [
      {
        id: `cx-dyn-1-${complaint.id}`,
        chain,
        fromWallet: 'Complainant Wallet (Demo)',
        fromLabel: complaint.complainantAlias,
        toWallet: wallet,
        toLabel: 'Reported Suspect Intake Wallet',
        asset: isTron ? 'USDT (TRC-20)' : 'USDT (ERC-20)',
        amountNative: `${Math.max(100, Math.round(complaint.amountInr / 86)).toLocaleString()} USDT`,
        approxInr: complaint.amountInr,
        txHash,
        timestamp: `${complaint.incidentDate} · Reported On-Chain`,
        patternTag: 'Victim Deposit',
        confidence: 'On-Chain Verified',
      },
      {
        id: `cx-dyn-2-${complaint.id}`,
        chain: 'Ethereum',
        fromWallet: wallet,
        fromLabel: 'Reported Suspect Intake Wallet',
        toWallet: '0x7a9E4d2C1b8F0e3A6d5C9b2E4f1A8c7D3e6B9a41',
        toLabel: 'Suspected EVM Consolidator',
        asset: 'USDT (ERC-20)',
        amountNative: `${Math.max(85, Math.round((complaint.amountInr * 0.88) / 86)).toLocaleString()} USDT`,
        approxInr: Math.round(complaint.amountInr * 0.88),
        txHash: `0xbridge${complaint.referenceId.slice(-4)}8841a2c9e0f`,
        timestamp: `${complaint.incidentDate} · +42 mins (Simulated)`,
        patternTag: 'Cross-Chain Bridge',
        confidence: 'Heuristic Cluster',
      },
    ],
  };
}

/**
 * Builds case-specific graph nodes & edges for progressive reveal inside Investigation Workspace.
 */
export function buildInvestigationSubgraph(
  complaint: ComplaintRecord,
  allNodes: NetworkNodeData[],
  allEdges: NetworkEdgeData[]
): { nodes: NetworkNodeData[]; edges: NetworkEdgeData[] } {
  const existingNode = allNodes.find((n) => n.label === complaint.referenceId);
  if (existingNode) {
    // 2-hop neighborhood around this complaint
    const directEdges = allEdges.filter((e) => e.source === existingNode.id || e.target === existingNode.id);
    const hop1Ids = new Set<string>([existingNode.id]);
    directEdges.forEach((e) => {
      hop1Ids.add(e.source);
      hop1Ids.add(e.target);
    });
    const hop2Edges = allEdges.filter((e) => hop1Ids.has(e.source) || hop1Ids.has(e.target));
    const finalNodeIds = new Set<string>(hop1Ids);
    hop2Edges.forEach((e) => {
      finalNodeIds.add(e.source);
      finalNodeIds.add(e.target);
    });

    return {
      nodes: allNodes.filter((n) => finalNodeIds.has(n.id)),
      edges: hop2Edges,
    };
  }

  // Dynamically build subgraph for newly submitted Citizen / CSV complaint
  const nodes: NetworkNodeData[] = [
    {
      id: `dyn-${complaint.id}`,
      label: complaint.referenceId,
      sublabel: `${complaint.district} · ${formatShortInr(complaint.amountInr)}`,
      entityType: 'complaint',
      district: complaint.district,
      amountInr: complaint.amountInr,
      verified: true,
      summary: complaint.aiSummary || complaint.originalDescription,
      metadata: {
        Category: complaint.category,
        District: complaint.district,
        Loss: formatInr(complaint.amountInr),
        Channel: complaint.channel,
      },
    },
  ];
  const edges: NetworkEdgeData[] = [];

  complaint.identifiers.upiIds.forEach((upi, idx) => {
    const existing = allNodes.find((n) => n.label.toLowerCase() === upi.toLowerCase());
    const targetId = existing ? existing.id : `dyn-upi-${complaint.id}-${idx}`;
    if (existing) {
      nodes.push(existing);
    } else {
      nodes.push({
        id: targetId,
        label: upi,
        sublabel: 'Reported UPI VPA',
        entityType: 'upi',
        verified: true,
        summary: `UPI handle reported in ${complaint.referenceId}.`,
        metadata: { Type: 'UPI VPA', Authorization: 'Requires Bank Notice for Layer-2' },
      });
    }
    edges.push({
      id: `dyn-e-upi-${complaint.id}-${idx}`,
      source: `dyn-${complaint.id}`,
      target: targetId,
      label: `UPI ${formatShortInr(complaint.amountInr)}`,
      evidenceType: 'documented_transaction',
      amountInr: complaint.amountInr,
      detail: `Reported UPI payment to ${upi}.`,
    });
  });

  complaint.identifiers.walletAddresses.forEach((wallet, idx) => {
    const shortW = wallet.length > 16 ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : wallet;
    const targetId = `dyn-wal-${complaint.id}-${idx}`;
    nodes.push({
      id: targetId,
      label: shortW,
      sublabel: 'Reported Crypto Wallet',
      entityType: 'crypto_wallet',
      verified: true,
      summary: `Wallet ${wallet} reported in ${complaint.referenceId}.`,
      metadata: { Address: wallet, Module: 'EXPLOITX Trace' },
    });
    edges.push({
      id: `dyn-e-wal-${complaint.id}-${idx}`,
      source: `dyn-${complaint.id}`,
      target: targetId,
      label: 'Crypto Transfer',
      evidenceType: 'documented_transaction',
      amountInr: complaint.amountInr,
      detail: `On-chain transfer reported to ${wallet}.`,
    });
  });

  complaint.identifiers.urls.forEach((url, idx) => {
    const cleanDomain = url.replace(/^https?:\/\//, '').split('/')[0];
    const existing = allNodes.find((n) => n.label.toLowerCase() === cleanDomain.toLowerCase());
    const targetId = existing ? existing.id : `dyn-url-${complaint.id}-${idx}`;
    if (existing) {
      nodes.push(existing);
    } else {
      nodes.push({
        id: targetId,
        label: cleanDomain,
        sublabel: 'Reported Website',
        entityType: 'website',
        verified: true,
        summary: `Suspicious URL ${url} submitted for Cyber Patrol assessment.`,
        metadata: { URL: url, Status: 'Queued for Patrol' },
      });
    }
    edges.push({
      id: `dyn-e-url-${complaint.id}-${idx}`,
      source: `dyn-${complaint.id}`,
      target: targetId,
      label: 'Reported URL',
      evidenceType: 'observed_association',
      detail: `Complainant interacted with ${url}.`,
    });
  });

  if (nodes.length === 1) {
    nodes.push({
      id: `dyn-ev-${complaint.id}`,
      label: 'Primary Intake Record',
      sublabel: 'Awaiting Additional Clues',
      entityType: 'evidence',
      verified: true,
      summary: 'Initial citizen statement indexed; awaiting payment reference or document extraction.',
      metadata: { Status: 'Intake Logged' },
    });
    edges.push({
      id: `dyn-e-ev-${complaint.id}`,
      source: `dyn-${complaint.id}`,
      target: `dyn-ev-${complaint.id}`,
      label: 'Filed Statement',
      evidenceType: 'observed_association',
      detail: 'Original citizen statement preserved verbatim.',
    });
  }

  const uniqueNodes = Array.from(new Map(nodes.map((n) => [n.id, n])).values());
  const uniqueEdges = Array.from(new Map(edges.map((e) => [e.id, e])).values());
  return { nodes: uniqueNodes, edges: uniqueEdges };
}

/**
 * Parses CSV text into synthetic ComplaintRecords.
 */
export function parseComplaintsCsv(csvText: string): ComplaintRecord[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const results: ComplaintRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    // Simple CSV split respecting quoted fields
    const cols = lines[i].match(/(".*?"|[^",]+)(?=\s*,|\s*$)|(?<=,)(?=,)|(?<=,)$/g) || lines[i].split(',');
    const clean = (val?: string) => (val || '').replace(/^"|"$/g, '').trim();

    const refId = clean(cols[0]) || `TN-CYB-2027-CSV${Math.floor(100 + Math.random() * 899)}`;
    const title = clean(cols[1]) || 'Imported Cybercrime Complaint';
    const rawCat = clean(cols[2]);
    const validCategories: FraudCategory[] = [
      'UPI Payment Fraud',
      'Cryptocurrency Investment Fraud',
      'Phishing & Spoofed Website',
      'Banking & KYC Impersonation',
      'Task & Job Recruitment Scam',
      'Digital Arrest & Extortion',
    ];
    const category: FraudCategory = validCategories.includes(rawCat as FraudCategory)
      ? (rawCat as FraudCategory)
      : 'UPI Payment Fraud';
    const district = clean(cols[3]) || 'Chennai';
    const amountInr = Number(clean(cols[4]).replace(/[^0-9.]/g, '')) || 50000;
    const upiId = clean(cols[5]);
    const url = clean(cols[6]);
    const wallet = clean(cols[7]);
    const description = clean(cols[8]) || title;

    const record: ComplaintRecord = {
      id: `cmp-csv-${Date.now()}-${i}`,
      referenceId: refId,
      title,
      category,
      district,
      reportedAt: new Date().toISOString(),
      incidentDate: new Date().toISOString().slice(0, 10),
      complainantAlias: `CSV Import Record #${i} (${district}, Demo)`,
      channel: 'CSV Batch Import',
      amountInr,
      originalDescription: description,
      aiSummary: '',
      identifiers: {
        upiIds: upiId ? [upiId] : [],
        utrNumbers: [],
        bankAccounts: description.includes('HDFC-DEMO-3319') ? ['HDFC-DEMO-3319'] : [],
        walletAddresses: wallet ? [wallet] : [],
        txHashes: [],
        urls: url ? [url] : [],
        emails: [],
        phones: [],
        socialHandles: description.includes('@KovaiQuantDesk_Demo') ? ['Telegram: @KovaiQuantDesk_Demo'] : [],
      },
      priority: 'Medium',
      priorityScore: 55,
      priorityRationale: [
        {
          factor: 'Imported Pending Analysis',
          impact: 'Awaiting AI Triage',
          evidenceRef: 'Run "Analyse Complaints" to extract identifiers, detect duplicates, and score priority.',
        },
      ],
      status: 'Submitted',
      analysed: false,
      traced: false,
      documents: [],
      recommendedModules: [],
      timelineUpdates: [
        {
          date: 'Just Imported',
          label: 'CSV Record Imported',
          detail: 'Original complaint description preserved; pending AI triage.',
          completed: true,
        },
      ],
    };

    record.recommendedModules = detectModulesForComplaint(record);
    results.push(record);
  }
  return results;
}
