/**
 * Section 7 (UPI & Bank Fraud Investigation) & Section 8 (EXPLOITX Cryptocurrency Investigation).
 * Includes:
 * - Statement batch import (CSV/XLSX/JSON)
 * - Potential mule-account pattern detection (investigative indicators for officer review)
 * - One-Click Payment Investigation API
 * - EXPLOITX wallet/TxHash validation + One-Click Crypto Investigation API (strictly separating
 *   observed blockchain transactions from inferred associations, optional live EVM JSON-RPC lookup)
 */
import { Router } from 'express';
import multer from 'multer';
import XLSX from 'xlsx';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import { sendError, validateUploadedFile } from '../middleware/security.js';
import { addEvidenceItem } from '../services/evidenceVault.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(...requirePoliceAuth);

function detectMuleAccountPatterns(transactions) {
  const inbound = new Map();
  const outbound = new Map();
  for (const tx of transactions) {
    if (!inbound.has(tx.toUpiOrAccount)) inbound.set(tx.toUpiOrAccount, []);
    inbound.get(tx.toUpiOrAccount).push(tx);
    if (!outbound.has(tx.fromAccount)) outbound.set(tx.fromAccount, []);
    outbound.get(tx.fromAccount).push(tx);
  }

  const suspects = [];
  for (const [acct, inTxs] of inbound.entries()) {
    const outTxs = outbound.get(acct) || [];
    const uniqueSenders = new Set(inTxs.map((t) => t.fromAccount)).size;
    const totalIn = inTxs.reduce((a, b) => a + Number(b.amount || 0), 0);
    const totalOut = outTxs.reduce((a, b) => a + Number(b.amount || 0), 0);
    const passThroughRatio = totalIn > 0 ? Number((totalOut / totalIn).toFixed(2)) : 0;

    const flags = [];
    if (uniqueSenders >= 2) flags.push(`High fan-in: received transfers from ${uniqueSenders} distinct sources`);
    if (outTxs.length >= 1 && passThroughRatio >= 0.7) {
      flags.push(`Rapid pass-through/layering: ${Math.round(passThroughRatio * 100)}% of inbound funds moved onward`);
    }
    if (acct.toUpperCase().includes('MULE') || acct.toUpperCase().includes('OTC')) {
      flags.push('Matches synthetic layering/consolidation role label in authorized dataset');
    }

    if (flags.length > 0) {
      suspects.push({
        accountOrUpi: acct,
        uniqueSenders,
        inboundTxCount: inTxs.length,
        outboundTxCount: outTxs.length,
        totalInboundINR: totalIn,
        totalOutboundINR: totalOut,
        passThroughRatio,
        indicators: flags,
        reviewDisclaimer: 'Potential mule-account pattern is an investigative indicator only; requires bank KYC & officer verification.',
      });
    }
  }
  return suspects.sort((a, b) => b.totalInboundINR - a.totalInboundINR);
}

// Module 11: UPI & Banking Overview + Repeated Payment Identifier Correlation + Fund-Flow Graph + Mule Patterns
router.get('/upi', (req, res) => {
  const { search = '', campaignId = '' } = req.query;
  const upiStats = new Map();

  for (const c of store.data.complaints) {
    for (const ind of c.indicators || []) {
      if (ind.type !== 'upi_id') continue;
      const key = String(ind.normalized_value).toLowerCase();
      if (!upiStats.has(key)) {
        upiStats.set(key, {
          upiId: key,
          complaintIds: new Set(),
          independentCount: 0,
          duplicateCount: 0,
          totalReportedLoss: 0,
          districts: new Set(),
          websites: new Set(),
          campaigns: new Set(),
        });
      }
      const st = upiStats.get(key);
      if (!st.complaintIds.has(c.complaintId)) {
        st.complaintIds.add(c.complaintId);
        if (c.isDuplicateFlagged) st.duplicateCount += 1;
        else {
          st.independentCount += 1;
          st.totalReportedLoss += Number(c.reportedLoss) || 0;
        }
        if (c.district) st.districts.add(c.district);
        if (c.campaignId) st.campaigns.add(c.campaignId);
        for (const sub of c.indicators || []) {
          if (sub.type === 'domain' || sub.type === 'url') st.websites.add(sub.normalized_value);
        }
      }
    }
  }

  let correlatedUpis = Array.from(upiStats.values())
    .map((u) => {
      const mem = store.data.fraudMemory.find((m) => m.indicator.toLowerCase() === u.upiId);
      return {
        upiId: u.upiId,
        totalComplaints: u.complaintIds.size,
        independentComplaints: u.independentCount,
        duplicateComplaints: u.duplicateCount,
        totalReportedLoss: u.totalReportedLoss,
        districts: Array.from(u.districts),
        associatedWebsites: Array.from(u.websites).slice(0, 4),
        campaigns: Array.from(u.campaigns),
        historicalFinding: mem ? mem.previousVerification : 'No prior archive record',
        officerRemarks: mem ? mem.officerRemarks : '',
      };
    })
    .sort((a, b) => b.totalReportedLoss - a.totalReportedLoss);

  if (search) {
    const q = String(search).toLowerCase();
    correlatedUpis = correlatedUpis.filter((u) => u.upiId.includes(q));
  }

  let transactions = [...store.data.upiTransactions];
  if (campaignId) transactions = transactions.filter((t) => t.campaignId === campaignId);
  if (search) {
    const q = String(search).toLowerCase();
    transactions = transactions.filter(
      (t) =>
        t.fromAccount.toLowerCase().includes(q) ||
        t.toUpiOrAccount.toLowerCase().includes(q) ||
        t.utr.toLowerCase().includes(q)
    );
  }

  const timeline = [...transactions].sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  const muleAccountPatterns = detectMuleAccountPatterns(transactions);

  const nodeMap = new Map();
  for (const tx of transactions) {
    if (!nodeMap.has(tx.fromAccount)) {
      nodeMap.set(tx.fromAccount, {
        id: tx.fromAccount,
        label: tx.fromAccount,
        layer: tx.fromAccount.startsWith('victim.') ? 'victim' : tx.fromAccount.includes('@') ? 'layer1_upi' : 'layer2_bank',
      });
    }
    if (!nodeMap.has(tx.toUpiOrAccount)) {
      nodeMap.set(tx.toUpiOrAccount, {
        id: tx.toUpiOrAccount,
        label: tx.toUpiOrAccount,
        role: tx.role,
        layer: tx.toUpiOrAccount.includes('OTC') ? 'offramp' : tx.toUpiOrAccount.includes('MULE') ? 'layer2_bank' : 'layer1_upi',
      });
    }
  }

  return res.json({
    dataLabel: 'Clearly Labelled Synthetic Banking & UPI Transaction Records (Demo Mode)',
    disclaimer: 'Arbitrary UPI IDs do NOT reveal private bank transactions or account-holder identities. Real banking and NCRP integrations require authorized institutional access.',
    correlatedUpis,
    transactions: timeline,
    muleAccountPatterns,
    fundFlowGraph: {
      nodes: Array.from(nodeMap.values()),
      edges: timeline.map((t) => ({
        id: t.txId,
        source: t.fromAccount,
        target: t.toUpiOrAccount,
        amount: t.amount,
        mode: t.mode,
        utr: t.utr,
        timestamp: t.timestamp,
        sourceNote: t.sourceNote,
      })),
    },
    missingFinancialEvidence: [
      'Originating bank KYC & PAN verification for MULE-ACCT-8821-SYNTH (requires BNSS Sec 94 / Section 91 CrPC notice)',
      'Beneficiary settlement ledger for OTC-DESK-P2P-SYNTH',
    ],
  });
});

// One-Click Payment Investigation API (Section 7)
router.post('/upi/investigate', (req, res) => {
  const { complaintId = '', upiId = '', utr = '' } = req.body || {};
  const cmp = complaintId ? store.data.complaints.find((c) => c.complaintId === complaintId) : null;

  const targetUpis = new Set();
  const targetUtrs = new Set();
  if (upiId) targetUpis.add(String(upiId).trim().toLowerCase());
  if (utr) targetUtrs.add(String(utr).trim().toUpperCase());
  if (cmp) {
    for (const ind of cmp.indicators || []) {
      if (ind.type === 'upi_id') targetUpis.add(String(ind.normalized_value).toLowerCase());
      if (ind.type === 'bank_ref') targetUtrs.add(String(ind.normalized_value).toUpperCase());
    }
  }

  if (!targetUpis.size && !targetUtrs.size) {
    return sendError(res, 400, 'Provide complaintId (with payment indicators), upiId, or utr.', 'VALIDATION_ERROR');
  }

  // BFS expansion over documented synthetic transactions up to 3 hops to trace downstream layering
  const visitedAccounts = new Set(targetUpis);
  const matchedTxIds = new Set();
  const matchedTxs = [];

  for (let hop = 0; hop < 3; hop++) {
    let added = false;
    for (const tx of store.data.upiTransactions) {
      if (matchedTxIds.has(tx.txId)) continue;
      const fromL = tx.fromAccount.toLowerCase();
      const toL = tx.toUpiOrAccount.toLowerCase();
      const utrU = tx.utr.toUpperCase();
      if (visitedAccounts.has(fromL) || visitedAccounts.has(toL) || targetUtrs.has(utrU)) {
        matchedTxIds.add(tx.txId);
        matchedTxs.push(tx);
        visitedAccounts.add(fromL);
        visitedAccounts.add(toL);
        added = true;
      }
    }
    if (!added) break;
  }

  const timeline = matchedTxs.sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  const linkedComplaints = store.data.complaints
    .filter((c) => (c.indicators || []).some((i) => i.type === 'upi_id' && targetUpis.has(String(i.normalized_value).toLowerCase())))
    .map((c) => ({
      complaintId: c.complaintId,
      district: c.district,
      reportedLoss: c.reportedLoss,
      isDuplicateFlagged: c.isDuplicateFlagged,
      incidentDate: c.incidentDate,
    }));

  const mulePatterns = detectMuleAccountPatterns(timeline);
  const totalDocumentedFlow = timeline.reduce((acc, t) => acc + Number(t.amount || 0), 0);

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'ONE_CLICK_PAYMENT_INVESTIGATION',
    targetType: 'payment',
    targetId: complaintId || Array.from(targetUpis)[0] || Array.from(targetUtrs)[0],
    details: { matchedTransactions: timeline.length, linkedComplaints: linkedComplaints.length, mulePatterns: mulePatterns.length },
  });

  return res.json({
    investigationType: 'UPI & Banking One-Click Investigation (Synthetic / Authorized Records)',
    queriedUpis: Array.from(targetUpis),
    queriedUtrs: Array.from(targetUtrs),
    linkedComplaintsCount: linkedComplaints.length,
    independentComplaintsCount: linkedComplaints.filter((c) => !c.isDuplicateFlagged).length,
    linkedComplaints: linkedComplaints.slice(0, 25),
    documentedTransactionsCount: timeline.length,
    totalDocumentedFlowINR: totalDocumentedFlow,
    timeline,
    muleAccountPatterns: mulePatterns,
    disclaimer: 'UPI identifiers alone do not expose private bank accounts or KYC details. Real bank trails require authorized nodal responses.',
  });
});

// Single authorized banking transaction record import
router.post('/upi/transactions', (req, res) => {
  const { complaintId, campaignId, fromAccount, toUpiOrAccount, amount, mode = 'IMPS', utr, role = 'Authorized Imported Record' } = req.body || {};
  if (!fromAccount || !toUpiOrAccount || !amount || !utr) {
    return sendError(res, 400, 'fromAccount, toUpiOrAccount, amount, and utr are required.', 'VALIDATION_ERROR');
  }
  const tx = {
    txId: `UPI-TX-${Date.now().toString().slice(-5)}`,
    complaintId: complaintId || 'CMP-2026-DEMO-001',
    campaignId: campaignId || 'CAMP-FINVEST-2026',
    fromAccount: String(fromAccount).trim(),
    toUpiOrAccount: String(toUpiOrAccount).trim(),
    amount: Number(amount),
    mode,
    utr: String(utr).trim().toUpperCase(),
    timestamp: new Date().toISOString(),
    role,
    sourceNote: `Imported by ${req.user.username} (Authorized Record)`,
  };
  store.data.upiTransactions.push(tx);
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'BANK_RECORD_IMPORTED',
    targetType: 'upi_transaction',
    targetId: tx.txId,
    details: tx,
  });
  store.save();
  return res.status(201).json({ transaction: tx });
});

// Batch CSV / XLSX / JSON Transaction Statement Import (Section 7)
router.post('/upi/import-statement', upload.single('file'), (req, res) => {
  let rows = [];
  if (req.file) {
    const check = validateUploadedFile(req.file);
    if (!check.valid) return sendError(res, 400, check.reason, 'INVALID_FILE');
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    addEvidenceItem({
      caseId: req.body?.caseId || 'STATEMENT-IMPORT',
      category: 'payment_record',
      isOriginalEvidence: true,
      title: `Authorized Transaction Statement: ${req.file.originalname}`,
      filename: req.file.originalname,
      mimeType: req.file.mimetype || 'application/octet-stream',
      contentBuffer: req.file.buffer,
      capturedBy: req.user.username,
    });
  } else if (Array.isArray(req.body?.transactions)) {
    rows = req.body.transactions;
  } else {
    return sendError(res, 400, 'Upload a CSV/XLSX statement file or pass a JSON transactions array.', 'VALIDATION_ERROR');
  }

  let imported = 0;
  let skipped = 0;
  const created = [];
  for (const r of rows) {
    const fromAccount = String(r.fromAccount || r.From || r.Sender || '').trim();
    const toUpiOrAccount = String(r.toUpiOrAccount || r.To || r.Recipient || '').trim();
    const amount = Number(String(r.amount || r.Amount || 0).replace(/[^0-9.]/g, ''));
    const utr = String(r.utr || r.UTR || r.Reference || '').trim().toUpperCase();
    if (!fromAccount || !toUpiOrAccount || !amount || !utr) {
      skipped += 1;
      continue;
    }
    const tx = {
      txId: `UPI-STMT-${Date.now().toString().slice(-4)}-${imported + 1}`,
      complaintId: String(r.complaintId || req.body?.caseId || 'CMP-2026-DEMO-001'),
      campaignId: String(r.campaignId || 'CAMP-FINVEST-2026'),
      fromAccount,
      toUpiOrAccount,
      amount,
      mode: String(r.mode || r.Mode || 'IMPS').toUpperCase(),
      utr,
      timestamp: r.timestamp || new Date().toISOString(),
      role: String(r.role || 'Imported Statement Record'),
      sourceNote: `Statement import by ${req.user.username}`,
    };
    store.data.upiTransactions.push(tx);
    created.push(tx);
    imported += 1;
  }

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'PAYMENT_STATEMENT_IMPORTED',
    targetType: 'payment_statement',
    targetId: req.file?.originalname || 'json-batch',
    details: { imported, skipped },
  });
  store.save();
  return res.status(201).json({ importedCount: imported, skippedCount: skipped, transactions: created });
});

// EXPLOITX Address & TxHash Validator (Section 8)
function validateCryptoIdentifier(val) {
  const s = String(val || '').trim();
  if (/^0x[a-fA-F0-9]{64}$/.test(s)) return { valid: true, kind: 'tx_hash', network: 'Ethereum / EVM', normalized: s.toLowerCase() };
  if (/^0x[a-fA-F0-9]{40}$/.test(s)) return { valid: true, kind: 'wallet_address', network: 'Ethereum / EVM', normalized: s.toLowerCase() };
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(s)) return { valid: true, kind: 'wallet_address', network: 'TRON (TRC-20)', normalized: s };
  if (/^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/i.test(s)) return { valid: true, kind: 'wallet_address', network: 'Bitcoin', normalized: s };
  return { valid: false, kind: 'unknown', network: 'Unknown', normalized: s };
}

router.post('/exploitx/validate', (req, res) => {
  const { value } = req.body || {};
  if (!value) return sendError(res, 400, 'value is required.', 'VALIDATION_ERROR');
  return res.json(validateCryptoIdentifier(value));
});

// Optional Live Public EVM RPC Lookup when ETH_RPC_URL is configured
async function tryLiveEvmLookup(addressOrHash, kind) {
  const rpc = (process.env.ETH_RPC_URL || '').trim();
  if (!rpc) return { queried: false, reason: 'ETH_RPC_URL not configured (using labelled synthetic EXPLOITX demonstration adapter).' };
  try {
    const body =
      kind === 'tx_hash'
        ? { jsonrpc: '2.0', id: 1, method: 'eth_getTransactionByHash', params: [addressOrHash] }
        : { jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [addressOrHash, 'latest'] };
    const r = await fetch(rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) return { queried: true, error: `RPC HTTP ${r.status}` };
    const data = await r.json();
    return { queried: true, rpcResult: data.result };
  } catch (err) {
    return { queried: true, error: err.message };
  }
}

// Module 12: EXPLOITX Cryptocurrency Intelligence Overview
router.get('/exploitx', (req, res) => {
  const { wallet = '', campaignId = '' } = req.query;
  let txs = [...store.data.cryptoTransactions];
  if (campaignId) txs = txs.filter((t) => t.campaignId === campaignId);
  if (wallet) {
    const w = String(wallet).toLowerCase();
    txs = txs.filter(
      (t) =>
        t.from.toLowerCase().includes(w) ||
        t.to.toLowerCase().includes(w) ||
        t.txHash.toLowerCase().includes(w)
    );
  }
  txs.sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));

  const nodes = new Map();
  for (const tx of txs) {
    if (!nodes.has(tx.from)) {
      nodes.set(tx.from, { id: tx.from, label: tx.fromLabel || `${tx.from.slice(0, 10)}...`, network: tx.network, kind: tx.hop === 1 ? 'origin' : 'relay' });
    }
    if (!nodes.has(tx.to)) {
      nodes.set(tx.to, { id: tx.to, label: tx.toLabel || `${tx.to.slice(0, 10)}...`, network: tx.network, exchangeLabel: tx.exchangeLabel || null, kind: tx.exchangeLabel ? 'vasp_exchange' : 'relay' });
    }
  }

  const patterns = [
    { pattern: 'Rapid Multi-Hop Transfers', observed: txs.length >= 3, evidence: 'Relay hops 1→2 completed within 29 minutes of initial deposit.', caution: 'Investigative observation only — not standalone proof of wrongdoing.' },
    { pattern: 'Fund Splitting', observed: txs.some((t) => t.pattern === 'fund_splitting'), evidence: '0x71c9...a402 split 25,700 USDT into two relay wallets (14,500 + 11,200 USDT) within 5 minutes.', caution: 'Requires officer verification and exchange records.' },
    { pattern: 'Fund Consolidation', observed: txs.some((t) => t.pattern === 'fund_consolidation'), evidence: 'Both relay wallets re-consolidated 25,660 USDT into Consolidation Vault 0x44d2...e812.', caution: 'Investigative clustering observation.' },
    { pattern: 'VASP / Exchange Deposit Proximity', observed: txs.some((t) => Boolean(t.exchangeLabel)), evidence: '25,600 USDT moved to labelled synthetic VASP deposit cluster DemoVASP-Exchange-Alpha.', caution: 'Wallet addresses do not establish personal identity; formal VASP KYC notice required.' },
  ];

  const goldenWindow = {
    urgencyScore: txs.length >= 4 ? 89.0 : 58.0,
    urgencyTier: txs.length >= 4 ? 'Critical Urgency' : 'Elevated',
    recentActivitySummary: 'Latest documented consolidation (25,600 USDT) reached DemoVASP-Exchange-Alpha deposit address on 2026-12-26T22:45:00Z.',
    priorityReasons: [
      'Funds reached an identifiable VASP/exchange deposit cluster where preservation notices may prevent fiat off-ramping.',
      'Multi-hop split-and-consolidate sequence indicates active laundering workflow.',
      'Linked to recurring 2025 historical campaign wallet (0x71c9...a402).',
    ],
    timeSensitiveEvidence: [
      'Exchange hot-wallet deposit credit & internal user account mapping',
      'Withdrawal destination bank/card rails & session IP addresses',
    ],
    validatedCountdownAvailable: false,
    uncertaintyRange: 'Explainable urgency score (89/100, ±7 pts); no validated liquidity-drain timing model is available so no fabricated countdown clock is displayed.',
  };

  const evidenceWindows = [
    {
      serviceProvider: 'DemoVASP-Exchange-Alpha (Synthetic Labelled VASP)',
      network: 'Ethereum / EVM (ERC-20 USDT)',
      supportingTxRefs: txs.filter((t) => t.exchangeLabel?.includes('Alpha')).map((t) => t.txHash),
      targetDepositAddress: '0xee990011223344556677889900aabbccddeeff99',
      evidenceAlreadyAvailable: [
        '4 documented multi-hop synthetic transaction hashes linking CMP-2026-DEMO-001 to deposit cluster',
        'SHA-256 archived EXPLOITX ledger export (EVD-2026-0003)',
        'Corroborating citizen complaint narrative & UPI on-ramp trail',
      ],
      informationStillRequired: [
        'Verified legal identity (KYC / Aadhaar / Passport / PAN) of deposit account holder',
        'Complete internal trade & fiat off-ramp withdrawal logs',
        'Device fingerprints and login IP history around 2026-12-26T22:45Z',
      ],
      recommendedOfficerRequest: 'Prepare authorized law-enforcement preservation & KYC disclosure request (BNSS Sec 94 / FIU-IND channel) referencing exact TxHash and UTC timestamp.',
      identityDisclaimer: 'Wallet addresses alone do NOT establish real-world identity. Verified VASP provider records are mandatory.',
    },
  ];

  return res.json({
    adapterStatus: 'EXPLOITX Demonstration Adapter (Original EXPLOITX source repo outside workspace — clearly labelled synthetic EVM & TRON ledger + optional ETH_RPC_URL)',
    supportedNetworks: [
      { network: 'Ethereum / EVM', status: process.env.ETH_RPC_URL ? 'Live RPC + Synthetic Demo Ledger' : 'Active (Synthetic Demo Ledger)' },
      { network: 'TRON (TRC-20)', status: 'Active (Synthetic Demo Ledger)' },
      { network: 'Bitcoin', status: 'Validation Active (Configure Explorer Key for Live)' },
    ],
    boundedDepthLimit: 4,
    totalVolumeUsd: txs.reduce((a, b) => a + (b.usdValue || 0), 0),
    observedTransactions: txs,
    transactions: txs,
    inferredAssociations: [
      {
        associationType: 'wallet_cluster_recurrence',
        confidence: 0.84,
        summary: 'Wallet 0x71c9...a402 appeared in both closed CrownWealth 2025 archive and active 2026 Apex FinVest complaints.',
        disclaimer: 'Inferred investigative association — NOT an observed on-chain ownership proof.',
      },
    ],
    multiHopGraph: {
      nodes: Array.from(nodes.values()),
      edges: txs.map((t) => ({
        id: t.txHash,
        source: t.from,
        target: t.to,
        amount: `${t.amount.toLocaleString()} ${t.asset}`,
        hop: t.hop,
        pattern: t.pattern,
        timestamp: t.timestamp,
        network: t.network,
        edgeKind: 'observed_blockchain_transfer',
      })),
    },
    patterns,
    goldenWindow,
    evidenceWindows,
  });
});

// One-Click EXPLOITX Crypto Investigation API (Section 8)
router.post('/exploitx/investigate', async (req, res) => {
  const { complaintId = '', walletOrHash = '' } = req.body || {};
  const cmp = complaintId ? store.data.complaints.find((c) => c.complaintId === complaintId) : null;
  const targets = [];
  if (walletOrHash) targets.push(String(walletOrHash).trim());
  if (cmp) {
    for (const ind of cmp.indicators || []) {
      if (ind.type === 'crypto_wallet' || ind.type === 'tx_hash') targets.push(ind.normalized_value);
    }
  }
  if (!targets.length) {
    return sendError(res, 400, 'Provide walletOrHash or a complaintId containing cryptocurrency indicators.', 'VALIDATION_ERROR');
  }

  const validations = targets.map(validateCryptoIdentifier);
  const targetSet = new Set(validations.map((v) => v.normalized.toLowerCase()));

  // Multi-hop BFS over documented synthetic blockchain ledger (bounded depth = 4)
  const visitedWallets = new Set(targetSet);
  const observedTxIds = new Set();
  const observedTransactions = [];
  for (let depth = 0; depth < 4; depth++) {
    let added = false;
    for (const tx of store.data.cryptoTransactions) {
      if (observedTxIds.has(tx.txHash)) continue;
      if (visitedWallets.has(tx.from.toLowerCase()) || visitedWallets.has(tx.to.toLowerCase()) || targetSet.has(tx.txHash.toLowerCase())) {
        observedTxIds.add(tx.txHash);
        observedTransactions.push(tx);
        visitedWallets.add(tx.from.toLowerCase());
        visitedWallets.add(tx.to.toLowerCase());
        added = true;
      }
    }
    if (!added) break;
  }
  observedTransactions.sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));

  // Recurring wallet check across complaints
  const recurringComplaints = store.data.complaints
    .filter((c) => (c.indicators || []).some((i) => i.type === 'crypto_wallet' && targetSet.has(String(i.normalized_value).toLowerCase())))
    .map((c) => ({ complaintId: c.complaintId, district: c.district, reportedLoss: c.reportedLoss, incidentDate: c.incidentDate }));

  const liveRpcCheck = validations[0]?.valid && validations[0].network.includes('EVM')
    ? await tryLiveEvmLookup(validations[0].normalized, validations[0].kind)
    : { queried: false, reason: 'Non-EVM or synthetic demo lookup' };

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'ONE_CLICK_EXPLOITX_INVESTIGATION',
    targetType: 'crypto',
    targetId: targets[0],
    details: { observedHops: observedTransactions.length, recurringComplaints: recurringComplaints.length },
  });

  return res.json({
    adapterLabel: 'EXPLOITX Demonstration Adapter (Clearly Labelled Synthetic Ledger + Optional Live EVM RPC)',
    validations,
    liveRpcCheck,
    observedTransactions,
    inferredAssociations: [
      {
        type: 'recurring_wallet_across_complaints',
        confidence: recurringComplaints.length >= 2 ? 0.86 : 0.45,
        recurringComplaintsCount: recurringComplaints.length,
        recurringComplaints: recurringComplaints.slice(0, 20),
        disclaimer: 'Blockchain tracing cannot independently establish the real-world person controlling a wallet without verified VASP KYC.',
      },
    ],
    goldenWindow: {
      urgencyScore: observedTransactions.length >= 4 ? 89.0 : observedTransactions.length > 0 ? 64.0 : 30.0,
      validatedCountdownAvailable: false,
      note: 'Explainable urgency score based on hop recency & VASP deposit proximity.',
    },
    evidenceWindow: {
      vaspDetected: observedTransactions.find((t) => t.exchangeLabel)?.exchangeLabel || 'None observed yet',
      identityDisclaimer: 'Require verified VASP/exchange KYC records via authorized police legal request.',
    },
  });
});

export default router;
