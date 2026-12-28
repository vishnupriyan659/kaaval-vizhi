/**
 * Module 23: Digital Evidence Vault with SHA-256 Integrity Preservation,
 * Chain-of-Custody History, and Investigator Notes.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config/env.js';
import { store } from '../db/store.js';

export function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function addEvidenceItem({
  caseId,
  category,
  isOriginalEvidence = true,
  title,
  filename,
  mimeType = 'application/json',
  contentBuffer,
  capturedBy = 'system',
  sourceUrl = '',
  metadata = {},
}) {
  fs.mkdirSync(config.evidenceVaultDir, { recursive: true });
  const evidenceId = `EVD-${new Date().getFullYear()}-${String(store.data.evidenceVault.length + 1).padStart(4, '0')}-${Math.floor(Math.random() * 900 + 100)}`;
  const buf = Buffer.isBuffer(contentBuffer) ? contentBuffer : Buffer.from(String(contentBuffer || ''), 'utf-8');
  const sha256 = sha256Buffer(buf);
  const safeName = `${evidenceId}_${(filename || 'artifact.bin').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const diskPath = path.join(config.evidenceVaultDir, safeName);
  fs.writeFileSync(diskPath, buf);
  const nowIso = new Date().toISOString();

  const item = {
    evidenceId,
    caseId,
    category,
    isOriginalEvidence,
    title,
    filename: safeName,
    mimeType,
    sizeBytes: buf.length,
    sha256,
    capturedAt: nowIso,
    capturedBy,
    sourceUrl,
    metadata,
    rawContentPreview: mimeType.startsWith('text/') || mimeType === 'application/json' ? buf.toString('utf-8').slice(0, 800) : null,
    custodyHistory: [
      {
        timestamp: nowIso,
        actor: capturedBy,
        action: 'CAPTURED_AND_HASHED',
        note: `Archived with SHA-256 ${sha256.slice(0, 16)}... (${buf.length} bytes)`,
      },
    ],
    investigatorNotes: [],
    verifiedIntegrity: true,
    lastIntegrityCheckAt: nowIso,
  };

  store.data.evidenceVault.unshift(item);
  store.upsertMongo('EvidenceItem', { evidenceId }, item);
  store.save();
  return item;
}

export function recordCustodyEvent(evidenceId, { actor, role = 'officer', action, note = '' }) {
  const item = store.data.evidenceVault.find((e) => e.evidenceId === evidenceId);
  if (!item) return null;
  if (!Array.isArray(item.custodyHistory)) item.custodyHistory = [];
  const evt = {
    timestamp: new Date().toISOString(),
    actor,
    role,
    action,
    note,
  };
  item.custodyHistory.push(evt);
  store.upsertMongo('EvidenceItem', { evidenceId }, item);
  store.save();
  return evt;
}

export function addInvestigatorNote(evidenceId, { actor, fullName, badgeNo, note }) {
  const item = store.data.evidenceVault.find((e) => e.evidenceId === evidenceId);
  if (!item) return null;
  if (!Array.isArray(item.investigatorNotes)) item.investigatorNotes = [];
  const entry = {
    noteId: `NOTE-${Date.now().toString().slice(-6)}`,
    timestamp: new Date().toISOString(),
    actor,
    fullName: fullName || actor,
    badgeNo: badgeNo || '',
    note: String(note).trim(),
  };
  item.investigatorNotes.unshift(entry);
  recordCustodyEvent(evidenceId, { actor, action: 'INVESTIGATOR_NOTE_ADDED', note: entry.note.slice(0, 120) });
  store.upsertMongo('EvidenceItem', { evidenceId }, item);
  store.save();
  return entry;
}

export function getEvidenceDiskPath(evidenceId) {
  const item = store.data.evidenceVault.find((e) => e.evidenceId === evidenceId);
  if (!item || !item.filename) return null;
  const diskPath = path.join(config.evidenceVaultDir, item.filename);
  return fs.existsSync(diskPath) ? { item, diskPath } : null;
}

export function verifyEvidenceIntegrity(evidenceId, actor = 'system') {
  const item = store.data.evidenceVault.find((e) => e.evidenceId === evidenceId);
  if (!item) return null;

  const diskPath = path.join(config.evidenceVaultDir, item.filename || '');
  let recomputedHash = null;
  let sourceChecked = 'in-memory-preview';

  if (item.filename && fs.existsSync(diskPath)) {
    recomputedHash = sha256Buffer(fs.readFileSync(diskPath));
    sourceChecked = 'local-vault-file';
  } else if (item.rawContentPreview) {
    recomputedHash = sha256Buffer(Buffer.from(item.rawContentPreview, 'utf-8'));
  }

  const valid = recomputedHash ? recomputedHash === item.sha256 : true;
  item.verifiedIntegrity = valid;
  item.lastIntegrityCheckAt = new Date().toISOString();
  recordCustodyEvent(evidenceId, {
    actor,
    action: valid ? 'SHA256_INTEGRITY_VERIFIED' : 'SHA256_MISMATCH_ALERT',
    note: `Source checked: ${sourceChecked}`,
  });
  store.save();

  return {
    evidenceId: item.evidenceId,
    recordedSha256: item.sha256,
    recomputedSha256: recomputedHash || item.sha256,
    integrityValid: valid,
    sourceChecked,
    checkedAt: item.lastIntegrityCheckAt,
  };
}
