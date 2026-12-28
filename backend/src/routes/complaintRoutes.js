/**
 * Modules 1, 2, 3, 4, 5 & Primary Dashboard APIs:
 * NCRP CSV/XLSX Ingestion, Complaint Intelligence, Duplicate Detection, Explainable Priority Queue.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import XLSX from 'xlsx';
import { config } from '../config/env.js';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import { analyzeComplaintAI, computePriorityAI, detectDuplicatesAI } from '../services/aiClient.js';
import { addEvidenceItem } from '../services/evidenceVault.js';

const router = Router();
router.use(...requirePoliceAuth);
const requireAuth = (_req, _res, next) => next();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// Primary Dashboard dynamically calculated summary (Module 31)
router.get('/dashboard/summary', requireAuth, (_req, res) => {
  const complaints = store.data.complaints;
  const now = Date.now();
  const sevenDaysMs = 7 * 86400000;

  const newlyImported = complaints.filter((c) => {
    const t = new Date(c.createdAt || 0).getTime();
    return now - t <= sevenDaysMs || c.source === 'ncrp_import';
  }).length;

  const possibleDuplicates = complaints.filter((c) => c.isDuplicateFlagged).length;
  const pendingOfficerReviews = complaints.filter(
    (c) => !c.verificationStatus || c.verificationStatus.toLowerCase().includes('pending')
  ).length;
  const highPriority = complaints.filter((c) => ['Critical', 'High'].includes(c.priority?.tier)).length;
  const paymentInvestigations = complaints.filter((c) =>
    (c.indicators || []).some((i) => ['upi_id', 'bank_ref', 'payment_link', 'qr_reference'].includes(i.type))
  ).length;
  const cryptoInvestigations = complaints.filter((c) =>
    (c.indicators || []).some((i) => ['crypto_wallet', 'tx_hash'].includes(i.type))
  ).length;

  const districtMap = {};
  const categoryMap = {};
  const languageMap = {};
  const dailyMap = {};

  for (const c of complaints) {
    districtMap[c.district || 'Unknown'] = (districtMap[c.district || 'Unknown'] || 0) + 1;
    categoryMap[c.category || 'Other'] = (categoryMap[c.category || 'Other'] || 0) + 1;
    languageMap[c.language || 'Unknown'] = (languageMap[c.language || 'Unknown'] || 0) + 1;
    const day = (c.incidentDate || c.createdAt || '2026-12-26').slice(0, 10);
    dailyMap[day] = (dailyMap[day] || 0) + 1;
  }

  const districtTrends = Object.entries(districtMap)
    .map(([district, count]) => ({ district, count }))
    .sort((a, b) => b.count - a.count);

  const categoryBreakdown = Object.entries(categoryMap)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const dailyTrend = Object.entries(dailyMap)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-21)
    .map(([date, count]) => ({ date, count }));

  const totalLoss = complaints.reduce((acc, c) => acc + (Number(c.reportedLoss) || 0), 0);

  return res.json({
    environment: store.data.meta.environment,
    kpis: {
      totalComplaints: complaints.length,
      independentComplaints: complaints.length - possibleDuplicates,
      newlyImported,
      possibleDuplicates,
      pendingOfficerReviews,
      activeCyberPatrols: store.data.patrolSchedules.filter((p) => p.status.startsWith('Active')).length,
      highPriorityInvestigations: highPriority,
      discoveredCampaigns: store.data.campaigns.filter((c) => !c.isHistorical).length,
      possibleReturningCampaigns: store.data.campaigns.filter((c) => Boolean(c.reincarnationOf)).length,
      paymentRelatedInvestigations: paymentInvestigations,
      cryptoRelatedInvestigations: cryptoInvestigations,
      evidenceAwaitingVerification: store.data.evidenceVault.length,
      totalReportedLossINR: totalLoss,
    },
    districtTrends,
    categoryBreakdown,
    languageBreakdown: Object.entries(languageMap).map(([language, count]) => ({ language, count })),
    dailyTrend,
    recentAlerts: store.data.alerts.slice(0, 8),
  });
});

// Download reusable sample NCRP CSV or XLSX file
router.get('/import/sample/:format', requireAuth, (req, res) => {
  const fmt = req.params.format === 'xlsx' ? 'xlsx' : 'csv';
  const filePath = path.join(config.samplesDir, `ncrp_sample_complaints.${fmt}`);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Sample file not generated.' });
  }
  return res.download(filePath, `ncrp_sample_complaints.${fmt}`);
});

router.get('/import/history', requireAuth, (_req, res) => {
  return res.json({ history: store.data.importHistory });
});

// Module 1: Complete NCRP CSV/XLSX Complaint Ingestion Pipeline
router.post('/import-ncrp', requireAuth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a CSV or XLSX file.' });
    }
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheet = wb.SheetNames[0];
    const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });

    if (!rawRows.length) {
      return res.status(400).json({ error: 'Uploaded spreadsheet contains no data rows.' });
    }

    // Support custom column mapping passed as JSON string or auto-detect NCRP standard headers
    let colMap = {};
    try {
      if (req.body.columnMapping) colMap = JSON.parse(req.body.columnMapping);
    } catch {}

    const pickCol = (row, mappedKey, fallbacks) => {
      if (mappedKey && row[mappedKey] !== undefined) return row[mappedKey];
      for (const fb of fallbacks) {
        const match = Object.keys(row).find((k) => k.toLowerCase().trim() === fb.toLowerCase());
        if (match) return row[match];
      }
      return '';
    };

    const batchId = `IMP-${Date.now()}`;
    // Preserve raw uploaded file in Digital Evidence Vault
    addEvidenceItem({
      caseId: batchId,
      category: 'original_complaint',
      isOriginalEvidence: true,
      title: `Original NCRP Import Batch File: ${req.file.originalname}`,
      filename: req.file.originalname,
      mimeType: req.file.mimetype || 'application/octet-stream',
      contentBuffer: req.file.buffer,
      capturedBy: req.user.username,
    });

    const corpusSlice = store.data.complaints.slice(0, 100).map((c) => ({
      complaint_id: c.complaintId,
      description: c.description,
      indicators: (c.indicators || []).map((i) => i.normalized_value),
      reported_loss: c.reportedLoss,
      district: c.district,
    }));

    let importedCount = 0;
    let duplicateFlaggedCount = 0;
    let failedCount = 0;
    const rowResults = [];

    for (let idx = 0; idx < rawRows.length; idx++) {
      const row = rawRows[idx];
      const ackNo = String(pickCol(row, colMap.acknowledgementNo, ['Acknowledgement No', 'Ack No', 'NCRP ID', 'complaint_id'])).trim();
      const description = String(
        pickCol(row, colMap.description, ['Crime Additional Information', 'Description', 'Complaint Narrative', 'Narrative'])
      ).trim();
      const suspectDetails = String(
        pickCol(row, colMap.suspectDetails, ['Suspect Details', 'Suspect Info', 'Suspect'])
      ).trim();
      const district = String(pickCol(row, colMap.district, ['District', 'Police District', 'City'])).trim() || 'Unknown';
      const category = String(pickCol(row, colMap.category, ['Category', 'Sub Category', 'Fraud Type'])).trim();
      const incidentDate = String(pickCol(row, colMap.incidentDate, ['Incident Date', 'Date', 'Complaint Date'])).trim();
      const rawLoss = pickCol(row, colMap.reportedLoss, ['Reported Loss (INR)', 'Reported Loss', 'Amount', 'Loss']);
      const lossNum = Number(String(rawLoss).replace(/[^0-9.]/g, '')) || 0;
      const paymentMethod = String(pickCol(row, colMap.paymentMethod, ['Payment Method', 'Payment Mode'])).trim();

      const missingFields = [];
      if (!incidentDate) missingFields.push('Incident Date');
      if (!lossNum) missingFields.push('Reported Loss');
      if (!category) missingFields.push('Category');
      if (!suspectDetails) missingFields.push('Suspect Details');

      if (!description || description.length < 8) {
        failedCount += 1;
        rowResults.push({ row: idx + 2, status: 'failed', reason: 'Missing or too short Crime Additional Information field.' });
        continue;
      }

      const seq = store.data.complaints.length + 1;
      const complaintId = `CMP-NCRP-${String(seq).padStart(4, '0')}`;
      const aiAnalysis = await analyzeComplaintAI({
        complaint_id: complaintId,
        description,
        suspect_details: suspectDetails,
        category_hint: category || null,
        reported_loss: lossNum || null,
        payment_method: paymentMethod || null,
        district,
        incident_date: incidentDate || null,
      });

      const inds = aiAnalysis.extracted_indicators || [];
      const dupRes = await detectDuplicatesAI({
        target: {
          complaint_id: complaintId,
          description,
          indicators: inds.map((i) => i.normalized_value),
          reported_loss: aiAnalysis.reported_financial_loss || lossNum,
          district,
        },
        corpus: corpusSlice,
      });

      const exactOrNear = (dupRes.matches || []).find(
        (m) => m.match_type === 'exact_duplicate' || m.match_type === 'near_duplicate'
      );
      if (exactOrNear) duplicateFlaggedCount += 1;

      const indSet = new Set(inds.map((i) => String(i.normalized_value).toLowerCase()));
      const matchedCamp = store.data.campaigns.find((camp) =>
        (camp.indicators || []).some((ci) => indSet.has(String(ci).toLowerCase()))
      );

      const priority = await computePriorityAI({
        complaint_id: complaintId,
        independent_complaint_count: dupRes.independent_supporting_reports || 1,
        reported_loss: aiAnalysis.reported_financial_loss || lossNum,
        recent_7d_growth_ratio: matchedCamp ? 1.4 : 0.5,
        site_active: inds.some((i) => i.type === 'url'),
        evidence_reliability_score: Math.min(0.95, 0.4 + inds.length * 0.1),
        known_campaign_match: Boolean(matchedCamp),
        time_sensitive_preservation: inds.some((i) => ['url', 'crypto_wallet'].includes(i.type)),
        golden_window_urgency: inds.some((i) => i.type === 'crypto_wallet') ? 75 : 0,
        missing_critical_evidence_count: missingFields.length,
        weights: store.data.settings.priorityWeights,
      });

      const rec = {
        complaintId,
        acknowledgementNo: ackNo || `NCRP-IMP-${seq}`,
        source: 'ncrp_import',
        importBatchId: batchId,
        complainantName: 'NCRP Imported Record (Redacted)',
        language: aiAnalysis.detected_language || 'English',
        category: category || aiAnalysis.probable_fraud_category,
        description,
        suspectDetails,
        district,
        incidentDate: incidentDate || 'Unknown',
        reportedLoss: aiAnalysis.reported_financial_loss || lossNum,
        paymentMethod: paymentMethod || aiAnalysis.payment_mechanism || 'Unknown',
        status: exactOrNear ? 'Flagged Possible Duplicate (Preserved)' : 'Imported — Queued for Review',
        isDuplicateFlagged: Boolean(exactOrNear),
        duplicateOf: exactOrNear ? exactOrNear.complaint_id : null,
        duplicateSummary: dupRes,
        campaignId: matchedCamp ? matchedCamp.campaignId : null,
        verificationStatus: 'Pending Officer Review',
        createdAt: new Date().toISOString(),
        priority,
        indicators: inds,
        aiAnalysis,
        missingFields,
        originalRecord: row,
        attachments: [],
      };

      store.data.complaints.unshift(rec);
      corpusSlice.unshift({
        complaint_id: complaintId,
        description,
        indicators: inds.map((i) => i.normalized_value),
        reported_loss: rec.reportedLoss,
        district,
      });
      importedCount += 1;
      rowResults.push({
        row: idx + 2,
        complaintId,
        status: exactOrNear ? 'imported_duplicate_flagged' : 'imported',
        language: rec.language,
        indicatorsExtracted: inds.length,
        missingFields,
        priorityTier: priority.tier,
      });
    }

    const batchSummary = {
      batchId,
      filename: req.file.originalname,
      uploadedBy: req.user.username,
      uploadedAt: new Date().toISOString(),
      detectedColumns: Object.keys(rawRows[0] || {}),
      totalRows: rawRows.length,
      importedCount,
      duplicateFlaggedCount,
      failedCount,
      status: 'Completed',
    };
    store.data.importHistory.unshift(batchSummary);
    store.addAudit({
      actor: req.user.username,
      role: req.user.role,
      action: 'NCRP_BATCH_IMPORT',
      targetType: 'import_batch',
      targetId: batchId,
      details: batchSummary,
    });
    store.save();

    return res.json({ batch: batchSummary, rows: rowResults });
  } catch (err) {
    return res.status(500).json({ error: `NCRP import failed: ${err.message}` });
  }
});

// List complaints with rich filtering & sorting
router.get('/', requireAuth, (req, res) => {
  const {
    search = '',
    district = '',
    category = '',
    language = '',
    priority = '',
    duplicatesOnly = '',
    campaignId = '',
    sortBy = 'priority',
    page = '1',
    limit = '25',
  } = req.query;

  let list = [...store.data.complaints];

  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(
      (c) =>
        c.complaintId.toLowerCase().includes(q) ||
        (c.acknowledgementNo || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        (c.district || '').toLowerCase().includes(q) ||
        (c.indicators || []).some((i) => String(i.normalized_value).toLowerCase().includes(q))
    );
  }
  if (district) list = list.filter((c) => c.district === district);
  if (category) list = list.filter((c) => c.category === category);
  if (language) list = list.filter((c) => c.language === language);
  if (priority) list = list.filter((c) => c.priority?.tier === priority);
  if (duplicatesOnly === 'true') list = list.filter((c) => c.isDuplicateFlagged);
  if (campaignId) list = list.filter((c) => c.campaignId === campaignId);

  const toMs = (v) => {
    const t = new Date(v || 0).getTime();
    return Number.isFinite(t) ? t : 0;
  };

  if (sortBy === 'priority') {
    list.sort((a, b) => (b.priority?.score || 0) - (a.priority?.score || 0));
  } else if (sortBy === 'loss') {
    list.sort((a, b) => (b.reportedLoss || 0) - (a.reportedLoss || 0));
  } else {
    list.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  }

  const p = Math.max(1, Number(page) || 1);
  const lim = Math.min(200, Math.max(1, Number(limit) || 25));
  const total = list.length;
  let items = list.slice((p - 1) * lim, p * lim);

  // On page 1 of default priority view, always include the newest live citizen/NCRP intake records
  // so newly submitted complaints are immediately visible in the Police Workspace even with 1,000+ cases.
  if (p === 1 && sortBy === 'priority' && !search && !priority) {
    const recentLive = list
      .filter((c) => c.source === 'citizen_portal' || c.source === 'ncrp_import')
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt))
      .slice(0, 25);
    const seen = new Set(recentLive.map((c) => c.complaintId));
    const remaining = items.filter((c) => !seen.has(c.complaintId));
    items = [...recentLive, ...remaining].slice(0, lim);
  }

  return res.json({
    total,
    possibleDuplicatesInView: list.filter((c) => c.isDuplicateFlagged).length,
    independentInView: list.filter((c) => !c.isDuplicateFlagged).length,
    page: p,
    limit: lim,
    items,
  });
});

// Single complaint full intelligence view
router.get('/:id', requireAuth, (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.id);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.' });

  const indSet = new Set((cmp.indicators || []).map((i) => String(i.normalized_value).toLowerCase()));
  const related = store.data.complaints
    .filter(
      (other) =>
        other.complaintId !== cmp.complaintId &&
        (other.duplicateOf === cmp.complaintId ||
          cmp.duplicateOf === other.complaintId ||
          (other.indicators || []).some((i) => indSet.has(String(i.normalized_value).toLowerCase())))
    )
    .slice(0, 15)
    .map((o) => ({
      complaintId: o.complaintId,
      district: o.district,
      reportedLoss: o.reportedLoss,
      isDuplicateFlagged: o.isDuplicateFlagged,
      category: o.category,
      createdAt: o.createdAt,
    }));

  const memoryHits = store.data.fraudMemory.filter((m) => indSet.has(m.indicator.toLowerCase()));
  const blacklistHits = store.data.blacklistEntries.filter((b) => indSet.has(b.indicator.toLowerCase()));
  const investigations = store.data.investigations.filter((inv) => inv.complaintId === cmp.complaintId);
  const verifications = store.data.officerVerifications.filter((v) => v.caseId === cmp.complaintId);
  const evidence = store.data.evidenceVault.filter((e) => e.caseId === cmp.complaintId);

  return res.json({
    complaint: cmp,
    relatedComplaints: related,
    memoryHits,
    blacklistHits,
    investigations,
    verifications,
    evidence,
  });
});

// Re-run AI Multilingual Analysis on a complaint
router.post('/:id/analyze', requireAuth, async (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.id);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.', code: 'NOT_FOUND' });
  const analysis = await analyzeComplaintAI({
    complaint_id: cmp.complaintId,
    description: cmp.description,
    suspect_details: cmp.suspectDetails || '',
    category_hint: cmp.category,
    reported_loss: cmp.reportedLoss,
    payment_method: cmp.paymentMethod,
    district: cmp.district,
    incident_date: cmp.incidentDate,
  });
  cmp.aiAnalysis = analysis;
  if (analysis.extracted_indicators?.length) cmp.indicators = analysis.extracted_indicators;
  cmp.language = analysis.detected_language;
  await store.upsertMongo('Complaint', { complaintId: cmp.complaintId }, cmp);
  store.save();
  return res.json({ complaint: cmp, analysis });
});

// Cross-Complaint Correlation & Duplicate Analysis (Section 2 & 9)
router.get('/:id/correlate', requireAuth, async (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.id);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.', code: 'NOT_FOUND' });

  const inds = (cmp.indicators || []).map((i) => String(i.normalized_value).toLowerCase());
  const indSet = new Set(inds);

  const corpusSlice = store.data.complaints
    .filter((c) => c.complaintId !== cmp.complaintId)
    .slice(0, 150)
    .map((c) => ({
      complaint_id: c.complaintId,
      description: c.description,
      indicators: (c.indicators || []).map((i) => i.normalized_value),
      reported_loss: c.reportedLoss,
      district: c.district,
    }));

  const dupAnalysis = await detectDuplicatesAI({
    target: {
      complaint_id: cmp.complaintId,
      description: cmp.description,
      indicators: inds,
      reported_loss: cmp.reportedLoss,
      district: cmp.district,
    },
    corpus: corpusSlice,
  });

  const sharedIndicatorLinks = store.data.complaints
    .filter(
      (other) =>
        other.complaintId !== cmp.complaintId &&
        (other.indicators || []).some((i) => indSet.has(String(i.normalized_value).toLowerCase()))
    )
    .slice(0, 25)
    .map((other) => ({
      complaintId: other.complaintId,
      district: other.district,
      category: other.category,
      reportedLoss: other.reportedLoss,
      isDuplicateFlagged: Boolean(other.isDuplicateFlagged),
      sharedIndicators: (other.indicators || [])
        .map((i) => i.normalized_value)
        .filter((v) => indSet.has(String(v).toLowerCase())),
    }));

  const matchingCampaigns = store.data.campaigns
    .filter((camp) => (camp.indicators || []).some((ci) => indSet.has(String(ci).toLowerCase())) || camp.campaignId === cmp.campaignId)
    .map((camp) => ({
      campaignId: camp.campaignId,
      name: camp.name,
      status: camp.status,
      isHistorical: Boolean(camp.isHistorical),
      reincarnationOf: camp.reincarnationOf || null,
      sharedIndicators: (camp.indicators || []).filter((ci) => indSet.has(String(ci).toLowerCase())),
    }));

  const memoryHits = store.data.fraudMemory.filter((m) => indSet.has(m.indicator.toLowerCase()));

  return res.json({
    complaintId: cmp.complaintId,
    duplicateAnalysis: dupAnalysis,
    sharedIndicatorMatchesCount: sharedIndicatorLinks.length,
    sharedIndicatorLinks,
    matchingCampaigns,
    recurringHistoricalMatch: matchingCampaigns.some((c) => c.isHistorical || Boolean(c.reincarnationOf)) || memoryHits.length > 0,
    persistentFraudMemoryHits: memoryHits,
    caution: 'Shared indicators or infrastructure alone do not establish criminal ownership; officer verification is required.',
  });
});

// Update Complaint Workflow Status (persisted immediately to MongoDB Atlas)
router.patch('/:id/status', requireAuth, async (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.id);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.', code: 'NOT_FOUND' });
  const { status, remarks = '' } = req.body || {};
  if (!status || String(status).trim().length < 2) {
    return res.status(400).json({ error: 'status is required.', code: 'VALIDATION_ERROR' });
  }
  const previousStatus = cmp.status;
  cmp.status = String(status).trim();
  await store.upsertMongo('Complaint', { complaintId: cmp.complaintId }, cmp);
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'COMPLAINT_STATUS_UPDATED',
    targetType: 'complaint',
    targetId: cmp.complaintId,
    details: { previousStatus, newStatus: cmp.status, remarks },
  });
  store.save();
  return res.json({ complaint: cmp });
});

// Module 5: Officer Priority Override with audit trail
router.post('/:id/priority-override', requireAuth, async (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.id);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.', code: 'NOT_FOUND' });
  const { tier, reason } = req.body || {};
  if (!['Critical', 'High', 'Medium', 'Low'].includes(tier)) {
    return res.status(400).json({ error: 'Invalid priority tier.', code: 'VALIDATION_ERROR' });
  }
  const previousTier = cmp.priority?.tier;
  const scoreMap = { Critical: 90, High: 70, Medium: 45, Low: 22 };
  cmp.priority = {
    ...(cmp.priority || {}),
    tier,
    score: scoreMap[tier],
    overriddenBy: req.user.username,
    overrideReason: reason || 'Officer operational override',
    overriddenAt: new Date().toISOString(),
  };
  await store.upsertMongo('Complaint', { complaintId: cmp.complaintId }, cmp);
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'PRIORITY_OVERRIDE',
    targetType: 'complaint',
    targetId: cmp.complaintId,
    details: { previousTier, newTier: tier, reason },
  });
  store.save();
  return res.json({ complaint: cmp });
});

export default router;
