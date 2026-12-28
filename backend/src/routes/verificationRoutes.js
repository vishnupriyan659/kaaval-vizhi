/**
 * Modules 15, 16, 17 & 22:
 * Counter-Evidence AI Agent, Interactive Evidence Stress Testing,
 * Evidence-Gap Intelligence, and Human Verification Centre.
 */
import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import { runCounterEvidenceAI, runStressTestAI } from '../services/aiClient.js';
import { addEvidenceItem } from '../services/evidenceVault.js';

const router = Router();
router.use(...requirePoliceAuth);
const requireAuth = (_req, _res, next) => next();

// Module 16: Interactive Evidence Stress Testing
router.post('/stress-test', requireAuth, async (req, res) => {
  const { caseId = 'CMP-2026-DEMO-001', campaignId = 'CAMP-FINVEST-2026', clues, excludedClueIds = [] } = req.body || {};
  const camp = store.data.campaigns.find((c) => c.campaignId === campaignId);
  const activeClues = clues?.length ? clues : camp?.stressTestClues || [];
  if (!activeClues.length) {
    return res.status(400).json({ error: 'No clues available for stress testing.' });
  }

  const result = await runStressTestAI({
    case_id: caseId,
    target_entity: camp ? camp.name : campaignId,
    clues: activeClues,
    excluded_clue_ids: excludedClueIds,
  });

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'EVIDENCE_STRESS_TEST',
    targetType: 'campaign',
    targetId: campaignId,
    details: { excludedClueIds, previousScore: result.previous_score, updatedScore: result.updated_score },
  });

  return res.json(result);
});

// Module 15: Run Counter-Evidence AI Agent
router.post('/counter-evidence', requireAuth, async (req, res) => {
  const {
    caseId = 'CMP-2026-DEMO-001',
    proposedClaim = 'Link reported website & entity to Apex FinVest VIP syndicate',
    proposedConfidence = 74,
    clues = [],
    knownBenignEntities = ['kovai-textiles.test'],
    sharedCdnDetected = true,
    duplicateRatio = 0.14,
  } = req.body || {};

  const result = await runCounterEvidenceAI({
    case_id: caseId,
    proposed_claim: proposedClaim,
    proposed_confidence: Number(proposedConfidence),
    clues,
    known_benign_entities: knownBenignEntities,
    shared_cdn_or_host_detected: Boolean(sharedCdnDetected),
    duplicate_complaint_ratio: Number(duplicateRatio),
  });

  return res.json(result);
});

// Module 22: Human Verification Centre — list pending & verified decisions
router.get('/queue', requireAuth, (_req, res) => {
  const pending = store.data.complaints
    .filter((c) => !c.verificationStatus || c.verificationStatus.toLowerCase().includes('pending') || c.verificationStatus.includes('Further'))
    .sort((a, b) => (b.priority?.score || 0) - (a.priority?.score || 0))
    .slice(0, 40);

  return res.json({
    pendingCount: store.data.complaints.filter((c) => (c.verificationStatus || '').toLowerCase().includes('pending')).length,
    pendingCases: pending,
    recentDecisions: store.data.officerVerifications.slice(0, 30),
  });
});

// Record an authorized officer verification decision (Accept / Reject / Modify / Benign / Further Exam)
router.post('/decision', requireAuth, async (req, res) => {
  const {
    caseId,
    action, // Accept Classification | Reject Classification | Modify Classification | Mark Benign / False Positive | Requires Further Examination
    newClassification,
    redFlagDecisions = [],
    remarks = '',
  } = req.body || {};

  if (!caseId || !action) {
    return res.status(400).json({ error: 'caseId and action are required.' });
  }
  const cmp = store.data.complaints.find((c) => c.complaintId === caseId);
  if (!cmp) return res.status(404).json({ error: 'Case not found.' });

  const previousClassification = cmp.category;
  if (newClassification && newClassification.trim()) {
    cmp.category = newClassification.trim();
  }

  if (action === 'Accept Classification' || action === 'Modify Classification') {
    cmp.verificationStatus = 'Verified';
    cmp.status = 'Officer Verified — Eligible for Draft Notice';
  } else if (action === 'Mark Benign / False Positive') {
    cmp.verificationStatus = 'Marked Benign / False Positive';
    cmp.status = 'Closed — Verified Benign';
    cmp.priority = { ...(cmp.priority || {}), tier: 'Low', score: 15 };
  } else if (action === 'Reject Classification') {
    cmp.verificationStatus = 'Classification Rejected';
    cmp.status = 'AI Classification Rejected — Needs Re-Triage';
  } else {
    cmp.verificationStatus = 'Requires Further Examination';
    cmp.status = 'Under Extended Officer Examination';
  }

  const decision = {
    verificationId: `VER-${Date.now().toString().slice(-6)}`,
    caseId,
    action,
    previousClassification,
    newClassification: cmp.category,
    redFlagDecisions,
    remarks,
    officerUsername: req.user.username,
    officerFullName: req.user.fullName,
    officerRole: req.user.role,
    badgeNo: req.user.badgeNo,
    timestamp: new Date().toISOString(),
  };

  store.data.officerVerifications.unshift(decision);
  await Promise.all([
    store.upsertMongo('OfficerVerification', { verificationId: decision.verificationId }, decision),
    store.upsertMongo('Complaint', { complaintId: cmp.complaintId }, cmp),
  ]);

  // Archive signed officer decision in Evidence Vault (separate from AI findings)
  addEvidenceItem({
    caseId,
    category: 'officer_decision',
    isOriginalEvidence: true,
    title: `Officer Verification Decision (${action}) — ${req.user.username}`,
    filename: `${decision.verificationId}.json`,
    mimeType: 'application/json',
    contentBuffer: Buffer.from(JSON.stringify(decision, null, 2), 'utf-8'),
    capturedBy: `${req.user.fullName} (${req.user.badgeNo})`,
  });

  store.addTimelineEvent({
    batchLabel: 'Officer Decision',
    title: `${req.user.fullName} recorded "${action}" on ${caseId}`,
    campaignId: cmp.campaignId || 'UNASSIGNED',
    riskScore: cmp.priority?.score || 50,
    confidenceScore: action === 'Mark Benign / False Positive' ? 10 : 95,
    aiRecommendation: 'Human-in-the-loop review completed.',
    counterEvidenceNote: remarks || 'Officer remarks logged in audit trail.',
    officerDecision: `${action} by ${req.user.username}`,
    activeComplaintsCount: store.data.complaints.length,
    totalLoss: cmp.reportedLoss,
  });

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'OFFICER_VERIFICATION_DECISION',
    targetType: 'complaint',
    targetId: caseId,
    details: decision,
  });
  store.save();

  return res.status(201).json({ decision, complaint: cmp });
});

export default router;
