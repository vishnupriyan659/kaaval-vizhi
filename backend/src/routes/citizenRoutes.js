/**
 * Portal A — Citizen Complaint Management, Citizen Auth & Status Tracking.
 * NCRP-style demonstration portal (NOT an official NCRP integration).
 * Supports both authenticated citizens (RBAC role='citizen') and optional demo guest intake.
 */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { store } from '../db/store.js';
import { optionalAuth, requireCitizenAuth, signToken } from '../middleware/auth.js';
import { createRateLimiter, inspectPromptInjection, sendError, validateUploadedFile } from '../middleware/security.js';
import { analyzeComplaintAI, computePriorityAI, detectDuplicatesAI } from '../services/aiClient.js';
import { addEvidenceItem } from '../services/evidenceVault.js';
import { patrolScheduler } from '../services/patrolScheduler.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 30, keyPrefix: 'citizen-auth' });

// 1. Citizen Registration
router.post('/auth/register', authLimiter, async (req, res) => {
  const { fullName, email, password, phone = '', district = 'Chennai', preferredLanguage = 'English' } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!fullName || String(fullName).trim().length < 2) {
    return sendError(res, 400, 'Full name is required (min 2 characters).', 'VALIDATION_ERROR');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return sendError(res, 400, 'A valid email address is required.', 'VALIDATION_ERROR');
  }
  if (!password || String(password).length < 6) {
    return sendError(res, 400, 'Password must be at least 6 characters.', 'VALIDATION_ERROR');
  }
  if (store.data.citizens.some((c) => c.email.toLowerCase() === cleanEmail)) {
    return sendError(res, 409, 'An account with this email already exists.', 'DUPLICATE_ACCOUNT');
  }

  const citizenId = `CIT-${new Date().getFullYear()}-${String(store.data.citizens.length + 1).padStart(4, '0')}`;
  const citizen = {
    citizenId,
    fullName: String(fullName).trim(),
    email: cleanEmail,
    phone: String(phone).trim(),
    district: String(district).trim() || 'Chennai',
    preferredLanguage,
    role: 'citizen',
    passwordHash: bcrypt.hashSync(String(password), 10),
    createdAt: new Date().toISOString(),
  };

  store.data.citizens.push(citizen);
  await store.upsertMongo('CitizenUser', { citizenId }, citizen);
  store.addAudit({
    actor: citizenId,
    role: 'citizen',
    action: 'CITIZEN_REGISTERED',
    targetType: 'citizen',
    targetId: citizenId,
  });
  store.save();

  const token = signToken(citizen);
  return res.status(201).json({
    token,
    user: {
      citizenId: citizen.citizenId,
      fullName: citizen.fullName,
      email: citizen.email,
      phone: citizen.phone,
      district: citizen.district,
      preferredLanguage: citizen.preferredLanguage,
      role: 'citizen',
    },
    portalNotice: 'Prototype demonstration citizen account — not an official NCRP account.',
  });
});

// 2. Citizen Login
router.post('/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return sendError(res, 400, 'Email and password are required.', 'VALIDATION_ERROR');
  }
  const citizen = store.data.citizens.find((c) => c.email.toLowerCase() === cleanEmail);
  if (!citizen || !bcrypt.compareSync(String(password), citizen.passwordHash)) {
    return sendError(res, 401, 'Invalid citizen credentials.', 'INVALID_CREDENTIALS');
  }
  const token = signToken(citizen);
  store.addAudit({
    actor: citizen.citizenId,
    role: 'citizen',
    action: 'CITIZEN_LOGIN',
    targetType: 'session',
    targetId: citizen.citizenId,
  });
  return res.json({
    token,
    user: {
      citizenId: citizen.citizenId,
      fullName: citizen.fullName,
      email: citizen.email,
      phone: citizen.phone,
      district: citizen.district,
      preferredLanguage: citizen.preferredLanguage,
      role: 'citizen',
    },
  });
});

// 3. Citizen Session Profile
router.get('/auth/me', ...requireCitizenAuth, (req, res) => {
  const citizen = store.data.citizens.find((c) => c.citizenId === req.user.citizenId);
  if (!citizen) return sendError(res, 404, 'Citizen profile not found.', 'NOT_FOUND');
  return res.json({
    user: {
      citizenId: citizen.citizenId,
      fullName: citizen.fullName,
      email: citizen.email,
      phone: citizen.phone,
      district: citizen.district,
      preferredLanguage: citizen.preferredLanguage,
      role: 'citizen',
    },
  });
});

// 4. Authenticated Citizen's Own Complaints (Strict Ownership Authorization)
router.get('/my-complaints', ...requireCitizenAuth, (req, res) => {
  const mine = store.data.complaints
    .filter((c) => c.citizenId === req.user.citizenId)
    .map((c) => ({
      complaintId: c.complaintId,
      acknowledgementNo: c.acknowledgementNo,
      district: c.district,
      category: c.category,
      language: c.language,
      reportedLoss: c.reportedLoss,
      incidentDate: c.incidentDate,
      status: c.status,
      verificationStatus: c.verificationStatus,
      createdAt: c.createdAt,
      attachmentCount: (c.attachments || []).length,
    }));
  return res.json({ total: mine.length, complaints: mine });
});

// 5. Authenticated Citizen Single Complaint View (Data Minimization — no internal police notes)
router.get('/complaints/:complaintId', ...requireCitizenAuth, (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.complaintId);
  if (!cmp) return sendError(res, 404, 'Complaint not found.', 'NOT_FOUND');
  if (cmp.citizenId !== req.user.citizenId) {
    return sendError(res, 403, 'Access denied: you may only view complaints submitted under your account.', 'FORBIDDEN_OWNERSHIP');
  }
  const hasInv = store.data.investigations.some((i) => i.complaintId === cmp.complaintId);
  return res.json({
    complaint: {
      complaintId: cmp.complaintId,
      acknowledgementNo: cmp.acknowledgementNo,
      district: cmp.district,
      category: cmp.category,
      language: cmp.language,
      description: cmp.description,
      incidentDate: cmp.incidentDate,
      reportedLoss: cmp.reportedLoss,
      paymentMethod: cmp.paymentMethod,
      status: cmp.status,
      verificationStatus: cmp.verificationStatus,
      investigationInitiated: hasInv,
      attachments: (cmp.attachments || []).map((a) => ({
        evidenceId: a.evidenceId,
        originalName: a.originalName,
        sha256: a.sha256,
      })),
      createdAt: cmp.createdAt,
    },
  });
});

// 6. Submit Citizen Complaint (Authenticated Citizen OR Demo Intake) with Strict File Validation + Auto AI Pipeline + Auto Patrol Enqueue
router.post('/complaints', optionalAuth, upload.array('attachments', 5), async (req, res) => {
  try {
    const body = req.body || {};
    const description = String(body.description || '').trim();
    if (!description || description.length < 10) {
      return sendError(res, 400, 'Please provide a detailed complaint description (at least 10 characters).', 'VALIDATION_ERROR');
    }

    // Validate every uploaded attachment BEFORE persisting anything
    for (const f of req.files || []) {
      const check = validateUploadedFile(f);
      if (!check.valid) {
        return sendError(res, 400, `File validation failed for '${f.originalname}': ${check.reason}`, 'INVALID_FILE');
      }
    }

    const seq = store.data.complaints.length + 1;
    const complaintId = `CMP-2026-${String(seq).padStart(4, '0')}`;
    const acknowledgementNo = `VIGIL-TN-2026-${String(100000 + seq)}`;
    const reportedLoss = body.reportedLoss ? Number(body.reportedLoss) : 0;
    const citizenId = req.user?.role === 'citizen' ? req.user.citizenId : null;
    const injectionCheck = inspectPromptInjection(description);

    const extraFields = {
      upi_refs: body.upiRefs || '',
      bank_refs: body.bankRefs || '',
      crypto_wallets: body.cryptoWallets || '',
      tx_hashes: body.txHashes || '',
      urls: body.websiteUrls || '',
      social_handles: body.socialHandles || '',
    };

    const suspectDetails = [
      body.upiRefs && `UPI: ${body.upiRefs}`,
      body.bankRefs && `Bank Ref: ${body.bankRefs}`,
      body.cryptoWallets && `Wallet: ${body.cryptoWallets}`,
      body.txHashes && `TxHash: ${body.txHashes}`,
      body.websiteUrls && `URL: ${body.websiteUrls}`,
      body.socialHandles && `Social: ${body.socialHandles}`,
    ]
      .filter(Boolean)
      .join(' | ');

    // 1. Automatic Multilingual AI Analysis & Indicator Extraction
    const aiAnalysis = await analyzeComplaintAI({
      complaint_id: complaintId,
      description,
      suspect_details: suspectDetails,
      category_hint: body.category || null,
      reported_loss: reportedLoss > 0 ? reportedLoss : null,
      payment_method: body.paymentMethod || null,
      district: body.district || null,
      incident_date: body.incidentDate || null,
      extra_fields: extraFields,
    });

    const extractedInds = aiAnalysis.extracted_indicators || [];

    // 2. Duplicate Detection & Similar Complaint Clustering (Original Always Preserved)
    const corpusSlice = store.data.complaints.slice(0, 120).map((c) => ({
      complaint_id: c.complaintId,
      description: c.description,
      indicators: (c.indicators || []).map((i) => i.normalized_value),
      reported_loss: c.reportedLoss,
      district: c.district,
    }));
    const dupRes = await detectDuplicatesAI({
      target: {
        complaint_id: complaintId,
        description,
        indicators: extractedInds.map((i) => i.normalized_value),
        reported_loss: aiAnalysis.reported_financial_loss || reportedLoss,
        district: body.district || 'Unknown',
      },
      corpus: corpusSlice,
    });

    const exactOrNear = (dupRes.matches || []).find(
      (m) => m.match_type === 'exact_duplicate' || m.match_type === 'near_duplicate'
    );

    // 3. Historical Pattern & Campaign Correlation
    const indValues = new Set(extractedInds.map((i) => String(i.normalized_value).toLowerCase()));
    let matchedCampaign = null;
    for (const camp of store.data.campaigns) {
      const overlap = (camp.indicators || []).filter((ci) => indValues.has(String(ci).toLowerCase()));
      if (overlap.length > 0) {
        matchedCampaign = camp;
        break;
      }
    }
    const memoryMatches = store.data.fraudMemory.filter((m) => indValues.has(m.indicator.toLowerCase()));

    // 4. Explainable AI Priority Calculation
    const priority = await computePriorityAI({
      complaint_id: complaintId,
      independent_complaint_count: dupRes.independent_supporting_reports || 1,
      reported_loss: aiAnalysis.reported_financial_loss || reportedLoss || 0,
      recent_7d_growth_ratio: matchedCampaign ? 1.5 : 0.6,
      site_active: extractedInds.some((i) => i.type === 'url'),
      evidence_reliability_score: Math.min(0.95, 0.45 + extractedInds.length * 0.1),
      known_campaign_match: Boolean(matchedCampaign || memoryMatches.length),
      time_sensitive_preservation: extractedInds.some((i) => ['url', 'crypto_wallet', 'tx_hash'].includes(i.type)),
      golden_window_urgency: extractedInds.some((i) => ['crypto_wallet', 'tx_hash'].includes(i.type)) ? 78 : 0,
      missing_critical_evidence_count: (aiAnalysis.missing_information || []).length,
      weights: store.data.settings.priorityWeights,
    });

    // 5. Preserve validated attachments in Digital Evidence Vault with SHA-256
    const attachments = [];
    for (const f of req.files || []) {
      const ev = addEvidenceItem({
        caseId: complaintId,
        category: 'screenshot',
        isOriginalEvidence: true,
        title: `Citizen Attachment: ${f.originalname}`,
        filename: f.originalname,
        mimeType: f.mimetype || 'application/octet-stream',
        contentBuffer: f.buffer,
        capturedBy: citizenId || 'Citizen Portal Upload',
      });
      attachments.push({
        evidenceId: ev.evidenceId,
        originalName: f.originalname,
        mimeType: f.mimetype,
        sizeBytes: f.size,
        sha256: ev.sha256,
      });
    }

    const complaintRecord = {
      complaintId,
      acknowledgementNo,
      citizenId,
      source: 'citizen_portal',
      complainantName: String(body.complainantName || req.user?.fullName || 'Anonymous Citizen (Demo)').trim(),
      language: body.language || aiAnalysis.detected_language || 'English',
      category: body.category || aiAnalysis.probable_fraud_category || 'Unclassified Cyber Fraud',
      description,
      suspectDetails,
      district: body.district || req.user?.district || 'Chennai',
      incidentDate: body.incidentDate || new Date().toISOString().slice(0, 10),
      reportedLoss: aiAnalysis.reported_financial_loss || reportedLoss || 0,
      paymentMethod: body.paymentMethod || aiAnalysis.payment_mechanism || 'Unknown',
      status: exactOrNear ? 'Flagged Possible Duplicate (Preserved)' : 'Received — Queued for Investigation',
      isDuplicateFlagged: Boolean(exactOrNear),
      duplicateOf: exactOrNear ? exactOrNear.complaint_id : null,
      duplicateSummary: dupRes,
      campaignId: matchedCampaign ? matchedCampaign.campaignId : null,
      historicalMemoryHitIds: memoryMatches.map((m) => m.memoryId),
      promptInjectionFlagged: injectionCheck.detected || Boolean(aiAnalysis.prompt_injection_detected),
      verificationStatus: 'Pending Officer Review',
      createdAt: new Date().toISOString(),
      priority,
      indicators: extractedInds,
      aiAnalysis,
      attachments,
      originalRecord: { ...body, citizenId, submittedAt: new Date().toISOString() },
    };

    store.data.complaints.unshift(complaintRecord);
    await store.upsertMongo('Complaint', { complaintId }, complaintRecord);

    // Archive original complaint narrative in Evidence Vault
    addEvidenceItem({
      caseId: complaintId,
      category: 'original_complaint',
      isOriginalEvidence: true,
      title: `Original Citizen Complaint Intake (${complaintId})`,
      filename: `${complaintId}_original.json`,
      mimeType: 'application/json',
      contentBuffer: Buffer.from(JSON.stringify(complaintRecord.originalRecord, null, 2), 'utf-8'),
      capturedBy: citizenId || 'Citizen Portal Intake',
      sourceUrl: `portal://citizen/${complaintId}`,
    });

    // Automatically enqueue permitted URLs into Adaptive Cyber Patrol Queue
    const scheduledPatrols = patrolScheduler.enqueueFromComplaint(complaintRecord);

    if (matchedCampaign) {
      matchedCampaign.complaintCount = (matchedCampaign.complaintCount || 0) + 1;
      if (!exactOrNear) matchedCampaign.independentCount = (matchedCampaign.independentCount || 0) + 1;
      else matchedCampaign.duplicateCount = (matchedCampaign.duplicateCount || 0) + 1;
      matchedCampaign.totalReportedLoss = (matchedCampaign.totalReportedLoss || 0) + (complaintRecord.reportedLoss || 0);
      matchedCampaign.lastSeen = new Date().toISOString().slice(0, 10);
    }

    const notif = store.addNotification({
      severity: priority.tier === 'Critical' ? 'Critical' : 'High',
      type: 'New Citizen Complaint',
      title: `${complaintId} (${complaintRecord.district}): ${complaintRecord.category} — INR ${Number(complaintRecord.reportedLoss).toLocaleString('en-IN')}`,
      caseId: complaintId,
      metadata: { priorityTier: priority.tier, scheduledPatrolsCount: scheduledPatrols.length },
    });

    store.addTimelineEvent({
      batchLabel: 'Live Intake',
      title: `New Citizen Complaint ${complaintId} Received (${complaintRecord.district})`,
      campaignId: matchedCampaign?.campaignId || 'UNASSIGNED',
      riskScore: priority.score,
      confidenceScore: Math.round((aiAnalysis.category_confidence || 0.75) * 100),
      aiRecommendation: (aiAnalysis.recommended_verification_steps || [])[0] || 'Review complaint indicators.',
      counterEvidenceNote: exactOrNear ? `Flagged possible duplicate of ${exactOrNear.complaint_id}; preserved intact.` : 'New independent report.',
      officerDecision: 'Pending officer review',
      activeComplaintsCount: store.data.complaints.length,
      totalLoss: complaintRecord.reportedLoss,
    });

    store.addAudit({
      actor: citizenId || 'guest-citizen',
      role: 'citizen',
      action: 'CITIZEN_COMPLAINT_SUBMITTED',
      targetType: 'complaint',
      targetId: complaintId,
      details: { district: complaintRecord.district, priorityTier: priority.tier, indicators: extractedInds.length, scheduledPatrols: scheduledPatrols.length },
    });
    store.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('complaint:new', {
        notificationId: notif.notificationId,
        complaintId,
        acknowledgementNo,
        district: complaintRecord.district,
        category: complaintRecord.category,
        reportedLoss: complaintRecord.reportedLoss,
        priorityTier: priority.tier,
        priorityScore: priority.score,
        scheduledPatrols: scheduledPatrols.map((p) => p.scheduleId),
      });
    }

    return res.status(201).json({
      acknowledgementNo,
      complaintId,
      status: complaintRecord.status,
      detectedLanguage: aiAnalysis.detected_language,
      probableCategory: complaintRecord.category,
      priorityTier: priority.tier,
      priorityScore: priority.score,
      extractedIndicatorCount: extractedInds.length,
      scheduledPatrolIds: scheduledPatrols.map((p) => p.scheduleId),
      historicalMemoryHits: memoryMatches.length,
      attachmentsSaved: attachments.length,
      storageMode: store.storageMode,
      portalNotice: 'Submitted to KAAVAL VIZHI / VIGIL NCRP-style demonstration portal (NOT an official NCRP submission).',
    });
  } catch (err) {
    return sendError(res, 500, `Failed to register complaint: ${err.message}`, 'COMPLAINT_SUBMIT_FAILED');
  }
});

// 7. Public Acknowledgement Status Tracking
router.get('/track/:ackNo', (req, res) => {
  const q = String(req.params.ackNo || '').trim().toUpperCase();
  const cmp = store.data.complaints.find(
    (c) => (c.acknowledgementNo || '').toUpperCase() === q || (c.complaintId || '').toUpperCase() === q
  );
  if (!cmp) {
    return sendError(res, 404, 'Acknowledgement number not found in VIGIL records.', 'NOT_FOUND');
  }
  const hasInv = store.data.investigations.some((i) => i.complaintId === cmp.complaintId);
  return res.json({
    acknowledgementNo: cmp.acknowledgementNo,
    complaintId: cmp.complaintId,
    district: cmp.district,
    category: cmp.category,
    incidentDate: cmp.incidentDate,
    submittedAt: cmp.createdAt,
    status: cmp.status,
    verificationStatus: cmp.verificationStatus,
    investigationInitiated: hasInv,
    steps: [
      { label: 'Complaint Registered & Evidence Preserved (SHA-256)', done: true },
      { label: 'Automated Multilingual AI Intake & Indicator Extraction', done: true },
      { label: 'Prioritized Police Investigation Queue', done: true },
      { label: 'Autonomous Multi-Agent Evidence Trace', done: hasInv },
      { label: 'Authorized Officer Verification & Legal Review', done: cmp.verificationStatus === 'Verified' },
    ],
  });
});

export default router;
