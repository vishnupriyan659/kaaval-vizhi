/**
 * Module 24: Automated Investigation Reports (JSON, CSV, XLSX, PDF)
 * & Draft Section 79(3)(b) IT Act Notices (DOCX, PDF).
 */
import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import {
  buildCaseReportData,
  generateReportCsvString,
  generateReportPdfBuffer,
  generateReportXlsxBuffer,
  generateSection79NoticeDocxBuffer,
  generateSection79NoticePdfBuffer,
} from '../services/reportGenerator.js';

const router = Router();
router.use(...requirePoliceAuth);
const requireAuth = (_req, _res, next) => next();

router.get('/case/:complaintId', requireAuth, async (req, res) => {
  const cmp = store.data.complaints.find((c) => c.complaintId === req.params.complaintId);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.' });

  const report = buildCaseReportData(cmp, store.data);
  const format = String(req.query.format || 'json').toLowerCase();

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: `REPORT_EXPORT_${format.toUpperCase()}`,
    targetType: 'complaint',
    targetId: cmp.complaintId,
  });

  if (format === 'csv') {
    const csv = generateReportCsvString(report);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="VIGIL_Report_${cmp.complaintId}.csv"`);
    return res.send(csv);
  }
  if (format === 'xlsx') {
    const buf = generateReportXlsxBuffer(report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="VIGIL_Report_${cmp.complaintId}.xlsx"`);
    return res.send(buf);
  }
  if (format === 'pdf') {
    const buf = await generateReportPdfBuffer(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="VIGIL_Report_${cmp.complaintId}.pdf"`);
    return res.send(buf);
  }
  return res.json({ report });
});

// List draft Section 79(3)(b) notices
router.get('/notices', requireAuth, (_req, res) => {
  return res.json({ notices: store.data.draftNotices });
});

// Generate a DRAFT Section 79(3)(b) notice (strictly requires verified classification & supporting evidence!)
router.post('/notices/section79', requireAuth, (req, res) => {
  const { caseId, intermediaryName = 'DemoReg Internet Services / Intermediary Nodal Officer', targetUrl, customNotes = '' } = req.body || {};
  const cmp = store.data.complaints.find((c) => c.complaintId === caseId);
  if (!cmp) return res.status(404).json({ error: 'Complaint not found.' });

  // Enforce human-in-the-loop safeguard!
  if (cmp.verificationStatus !== 'Verified') {
    return res.status(409).json({
      error: 'Policy Safeguard: Draft Section 79(3)(b) notice requires Officer Verification ("Verified" classification) first. Please verify the case in the Human Verification Centre.',
      currentVerificationStatus: cmp.verificationStatus,
    });
  }

  const evidence = store.data.evidenceVault.filter((e) => e.caseId === cmp.complaintId);
  if (!evidence.length && !(cmp.indicators || []).length) {
    return res.status(409).json({
      error: 'Policy Safeguard: Supporting documented evidence is required before generating a draft Section 79(3)(b) notice.',
    });
  }

  const lastVerif = store.data.officerVerifications.find((v) => v.caseId === cmp.complaintId);
  const urlVal = targetUrl || cmp.indicators?.find((i) => i.type === 'url' || i.type === 'domain')?.normalized_value || 'Not Specified';

  const notice = {
    noticeId: `SEC79-DRAFT-${Date.now().toString().slice(-6)}`,
    status: 'DRAFT — FOR AUTHORIZED LEGAL & OFFICER REVIEW ONLY',
    autoSent: false,
    caseId: cmp.complaintId,
    intermediaryName,
    targetUrl: urlVal,
    verifiedClassification: cmp.category,
    verifiedBy: lastVerif ? `${lastVerif.officerFullName} (${lastVerif.badgeNo}) on ${lastVerif.timestamp}` : `${req.user.fullName} (${req.user.badgeNo})`,
    evidenceSummary:
      `${cmp.aiAnalysis?.short_summary || cmp.description}\n` +
      `Reported Loss: INR ${Number(cmp.reportedLoss || 0).toLocaleString('en-IN')}. ` +
      `Extracted Indicators: ${(cmp.indicators || []).map((i) => `${i.type}:${i.normalized_value}`).join(', ')}. ` +
      (customNotes ? `Officer Notes: ${customNotes}` : ''),
    evidenceHashes: evidence.map((e) => `${e.evidenceId}:${e.sha256.slice(0, 16)}...`),
    preparedBy: req.user.fullName,
    preparedByRole: req.user.role,
    createdAt: new Date().toISOString(),
  };

  store.data.draftNotices.unshift(notice);
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'DRAFT_SECTION_79_NOTICE_CREATED',
    targetType: 'notice',
    targetId: notice.noticeId,
    details: { caseId, targetUrl: urlVal },
  });
  store.save();

  return res.status(201).json({ notice });
});

router.get('/notices/:noticeId/export/:format', requireAuth, async (req, res) => {
  const notice = store.data.draftNotices.find((n) => n.noticeId === req.params.noticeId);
  if (!notice) return res.status(404).json({ error: 'Draft notice not found.' });
  const fmt = String(req.params.format || 'pdf').toLowerCase();
  if (fmt === 'docx') {
    const buf = await generateSection79NoticeDocxBuffer(notice);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${notice.noticeId}_DRAFT.docx"`);
    return res.send(buf);
  }
  const buf = await generateSection79NoticePdfBuffer(notice);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${notice.noticeId}_DRAFT.pdf"`);
  return res.send(buf);
});

export default router;
