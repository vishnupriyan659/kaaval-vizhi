/**
 * Module 23 / Section 11: Digital Evidence Management Routes.
 * Supports validated upload, SHA-256 verification, chain-of-custody history,
 * investigator notes, access-restricted download, and full audit logging.
 */
import { Router } from 'express';
import multer from 'multer';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import { sendError, validateUploadedFile } from '../middleware/security.js';
import {
  addEvidenceItem,
  addInvestigatorNote,
  getEvidenceDiskPath,
  recordCustodyEvent,
  verifyEvidenceIntegrity,
} from '../services/evidenceVault.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Strict access restriction: only authorized police roles can inspect/upload/download evidence vault items
router.use(...requirePoliceAuth);

router.get('/', (req, res) => {
  const { caseId = '', category = '', originalOnly = '' } = req.query;
  let items = store.data.evidenceVault;
  if (caseId) items = items.filter((e) => e.caseId === caseId);
  if (category) items = items.filter((e) => e.category === category);
  if (originalOnly === 'true') items = items.filter((e) => e.isOriginalEvidence);
  if (originalOnly === 'false') items = items.filter((e) => !e.isOriginalEvidence);

  return res.json({
    total: items.length,
    originalCount: items.filter((e) => e.isOriginalEvidence).length,
    aiDerivedCount: items.filter((e) => !e.isOriginalEvidence).length,
    items,
  });
});

// Upload new digital evidence artifact with strict file validation & SHA-256 hashing
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return sendError(res, 400, 'File attachment is required.', 'VALIDATION_ERROR');
  const check = validateUploadedFile(req.file);
  if (!check.valid) return sendError(res, 400, check.reason, 'INVALID_FILE');

  const { caseId = 'CMP-2026-DEMO-001', category = 'screenshot', title = '', sourceUrl = '' } = req.body || {};
  const item = addEvidenceItem({
    caseId: String(caseId).trim(),
    category: String(category).trim(),
    isOriginalEvidence: true,
    title: title || `Officer Evidence Upload: ${req.file.originalname}`,
    filename: req.file.originalname,
    mimeType: req.file.mimetype || 'application/octet-stream',
    contentBuffer: req.file.buffer,
    capturedBy: `${req.user.fullName} (${req.user.badgeNo || req.user.username})`,
    sourceUrl: String(sourceUrl).trim(),
  });

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'EVIDENCE_UPLOADED',
    targetType: 'evidence',
    targetId: item.evidenceId,
    details: { caseId: item.caseId, filename: req.file.originalname, sha256: item.sha256 },
  });

  return res.status(201).json({ evidence: item });
});

// Inspect single evidence item + full chain-of-custody + investigator notes
router.get('/:evidenceId', (req, res) => {
  const item = store.data.evidenceVault.find((e) => e.evidenceId === req.params.evidenceId);
  if (!item) return sendError(res, 404, 'Evidence item not found.', 'NOT_FOUND');
  recordCustodyEvent(item.evidenceId, {
    actor: req.user.username,
    role: req.user.role,
    action: 'VIEWED_BY_OFFICER',
    note: `Inspected by ${req.user.fullName}`,
  });
  return res.json({ evidence: item });
});

// Authorized download with custody logging
router.get('/:evidenceId/download', (req, res) => {
  const found = getEvidenceDiskPath(req.params.evidenceId);
  if (!found) return sendError(res, 404, 'Evidence file not found on vault storage.', 'NOT_FOUND');
  recordCustodyEvent(found.item.evidenceId, {
    actor: req.user.username,
    role: req.user.role,
    action: 'DOWNLOADED_BY_OFFICER',
    note: `Downloaded by ${req.user.fullName} (${req.user.badgeNo || req.user.username})`,
  });
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'EVIDENCE_DOWNLOADED',
    targetType: 'evidence',
    targetId: found.item.evidenceId,
  });
  return res.download(found.diskPath, found.item.filename);
});

// Add investigator note to an evidence item
router.post('/:evidenceId/notes', (req, res) => {
  const { note } = req.body || {};
  if (!note || String(note).trim().length < 2) {
    return sendError(res, 400, 'Investigator note text is required.', 'VALIDATION_ERROR');
  }
  const entry = addInvestigatorNote(req.params.evidenceId, {
    actor: req.user.username,
    fullName: req.user.fullName,
    badgeNo: req.user.badgeNo,
    note,
  });
  if (!entry) return sendError(res, 404, 'Evidence item not found.', 'NOT_FOUND');
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'EVIDENCE_NOTE_ADDED',
    targetType: 'evidence',
    targetId: req.params.evidenceId,
    details: entry,
  });
  return res.status(201).json({ note: entry });
});

// Append custody event explicitly (e.g., courtroom export / transfer to FSL)
router.post('/:evidenceId/custody', (req, res) => {
  const { action, note = '' } = req.body || {};
  if (!action) return sendError(res, 400, 'Custody action is required.', 'VALIDATION_ERROR');
  const evt = recordCustodyEvent(req.params.evidenceId, {
    actor: req.user.username,
    role: req.user.role,
    action: String(action).trim(),
    note: String(note).trim(),
  });
  if (!evt) return sendError(res, 404, 'Evidence item not found.', 'NOT_FOUND');
  return res.status(201).json({ custodyEvent: evt });
});

// Live SHA-256 Integrity Re-Verification
router.post('/:evidenceId/verify', (req, res) => {
  const result = verifyEvidenceIntegrity(req.params.evidenceId, req.user.username);
  if (!result) return sendError(res, 404, 'Evidence item not found.', 'NOT_FOUND');
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'EVIDENCE_INTEGRITY_VERIFIED',
    targetType: 'evidence',
    targetId: req.params.evidenceId,
    details: result,
  });
  return res.json(result);
});

export default router;
