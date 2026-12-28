/**
 * Modules 7, 8, 9, 10 & 18: Autonomous Cyber Patrolling, Adaptive Patrol Scheduler,
 * SSRF/Allowlist Guard, Domain Intel, Blacklist, and Controlled Test-Site Live Mutation.
 */
import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePoliceAuth } from '../middleware/auth.js';
import { sendError, validatePatrolTargetUrl } from '../middleware/security.js';
import { domainIntelAI, patrolUrlAI } from '../services/aiClient.js';
import { addEvidenceItem } from '../services/evidenceVault.js';
import { patrolScheduler } from '../services/patrolScheduler.js';
import { getTestSiteStates, mutateTestSitePayment, resetTestSites } from '../services/testSiteServer.js';

const router = Router();

// Enforce Police RBAC on all patrol endpoints (citizens cannot access police patrolling tools)
router.use(...requirePoliceAuth);

// Execute an authorized passive cyber patrol scan (SSRF + Allowlist guarded)
router.post('/scan', async (req, res) => {
  const { url, caseId = 'CMP-2026-DEMO-001' } = req.body || {};
  if (!url) return sendError(res, 400, 'Target URL is required.', 'VALIDATION_ERROR');

  const guard = validatePatrolTargetUrl(url, store.data.settings.patrolAllowlist);
  if (!guard.allowed) {
    store.addAudit({
      actor: req.user.username,
      role: req.user.role,
      action: 'CYBER_PATROL_BLOCKED',
      targetType: 'url',
      targetId: String(url),
      details: { code: guard.code, reason: guard.reason },
    });
    return res.status(403).json({
      error: guard.reason,
      code: guard.code,
      patrol: {
        original_url: url,
        final_url: url,
        availability: 'blocked_by_security_policy',
        error: guard.reason,
        capture_timestamp: new Date().toISOString(),
        safety_controls: 'SSRF & Allowlist boundary enforced.',
      },
    });
  }

  // If URL matches an existing schedule, run through unified adaptive scheduler engine
  const existingSched = store.data.patrolSchedules.find((s) => s.url === url);
  if (existingSched) {
    const out = await patrolScheduler.executeScheduleCheck(existingSched.scheduleId, req.user.username, caseId);
    return res.json({
      patrol: { patrolId: out.task.taskId, caseId, scannedBy: req.user.username, ...out.patrol },
      domainIntelligence: out.domainIntelligence,
      recurrenceDetection: out.recurrenceDetection,
      schedule: out.schedule,
      task: out.task,
      changeDetected: out.changeDetected,
      changeSummary: out.changeSummary,
    });
  }

  const [result, domainIntelligence] = await Promise.all([
    patrolUrlAI(url, store.data.settings.patrolAllowlist, store.data.blacklistEntries),
    domainIntelAI(guard.host),
  ]);
  const record = {
    patrolId: `PAT-${Date.now()}`,
    caseId,
    scannedBy: req.user.username,
    domain_intelligence: domainIntelligence,
    ...result,
  };
  store.data.patrolRecords.unshift(record);

  addEvidenceItem({
    caseId,
    category: 'website_capture',
    isOriginalEvidence: true,
    title: `Passive Cyber Patrol Capture — ${url}`,
    filename: `${record.patrolId}.json`,
    mimeType: 'application/json',
    contentBuffer: Buffer.from(JSON.stringify(record, null, 2), 'utf-8'),
    capturedBy: req.user.username,
    sourceUrl: result.final_url || url,
  });

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'CYBER_PATROL_SCAN',
    targetType: 'url',
    targetId: url,
    details: { availability: result.availability, sha256: result.screenshot_sha256 },
  });
  store.save();

  return res.json({ patrol: record, domainIntelligence, changeDetected: false, changeSummary: null });
});

// Domain & Infrastructure Intelligence lookup
router.get('/domain/:domain', async (req, res) => {
  const domain = String(req.params.domain || '').trim().toLowerCase();
  if (!domain) return sendError(res, 400, 'Domain is required.', 'VALIDATION_ERROR');
  const intel = await domainIntelAI(domain);
  return res.json({ domainIntelligence: intel });
});

router.get('/history', (_req, res) => {
  return res.json({ records: store.data.patrolRecords.slice(0, 60) });
});

// Patrol Tasks History & Adaptive Scheduler Status
router.get('/tasks', (_req, res) => {
  return res.json({
    scheduler: patrolScheduler.getStatus(),
    tasks: store.data.patrolTasks.slice(0, 80),
  });
});

router.get('/schedules', (_req, res) => {
  const sorted = [...store.data.patrolSchedules]
    .map((s) => ({ ...s, adaptiveScore: patrolScheduler.computeAdaptiveScore(s) }))
    .sort((a, b) => b.adaptiveScore - a.adaptiveScore);
  return res.json({ scheduler: patrolScheduler.getStatus(), schedules: sorted });
});

// Add an explicitly authorized URL to the Patrol Queue
router.post('/schedules', (req, res) => {
  const { url, campaignId = null, intervalMinutes = 30, priorityScore = 70, reason = 'Officer-scheduled permitted monitoring' } = req.body || {};
  if (!url) return sendError(res, 400, 'Target URL is required.', 'VALIDATION_ERROR');
  const guard = validatePatrolTargetUrl(url, store.data.settings.patrolAllowlist);
  if (!guard.allowed) {
    return sendError(res, 403, guard.reason, guard.code);
  }
  const schedule = {
    scheduleId: `PAT-SCHED-${Date.now().toString().slice(-5)}`,
    url: String(url).trim(),
    domain: guard.host,
    campaignId,
    priorityScore: Number(priorityScore),
    uncertaintyScore: 0.7,
    intervalMinutes: Math.max(5, Number(intervalMinutes)),
    status: 'Active — Officer Scheduled',
    reason,
    lastCheckedAt: null,
    nextPlannedCheckAt: new Date().toISOString(),
    lastObservedUpi: null,
    changeAlertsCount: 0,
    history: [],
  };
  store.data.patrolSchedules.unshift(schedule);
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'PATROL_SCHEDULE_CREATED',
    targetType: 'patrol_schedule',
    targetId: schedule.scheduleId,
    details: { url: schedule.url, intervalMinutes: schedule.intervalMinutes },
  });
  store.save();
  return res.status(201).json({ schedule });
});

router.post('/schedules/:scheduleId/run', async (req, res) => {
  try {
    const out = await patrolScheduler.executeScheduleCheck(
      req.params.scheduleId,
      req.user.username,
      req.body?.caseId || null
    );
    return res.json(out);
  } catch (err) {
    return sendError(res, 404, err.message, 'NOT_FOUND');
  }
});

// Trigger one adaptive scheduler tick manually or toggle background scheduler
router.post('/scheduler/tick', async (req, res) => {
  const out = await patrolScheduler.runAdaptiveTick(`manual-tick:${req.user.username}`);
  return res.json({ scheduler: patrolScheduler.getStatus(), executed: out });
});

router.post('/scheduler/toggle', (req, res) => {
  const { enabled } = req.body || {};
  if (enabled === true) patrolScheduler.start();
  else if (enabled === false) patrolScheduler.stop();
  else if (patrolScheduler.running) patrolScheduler.stop();
  else patrolScheduler.start();
  return res.json({ scheduler: patrolScheduler.getStatus() });
});

// Controlled Test Website Management
router.get('/test-sites', (_req, res) => {
  return res.json({ sites: getTestSiteStates() });
});

router.post('/test-sites/:slug/mutate', (req, res) => {
  const updated = mutateTestSitePayment(req.params.slug, req.body?.newUpiId);
  if (!updated) return sendError(res, 404, 'Controlled test site not found.', 'NOT_FOUND');
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'TEST_SITE_MUTATED',
    targetType: 'controlled_test_site',
    targetId: req.params.slug,
    details: { newUpiId: updated.upiId, version: updated.version },
  });
  return res.json({
    site: updated,
    message: `Controlled test site '${req.params.slug}' now displays UPI '${updated.upiId}'. Run Cyber Patrol to detect and archive the mutation.`,
  });
});

router.post('/test-sites/reset', (_req, res) => {
  const sites = resetTestSites();
  const s1 = store.data.patrolSchedules.find((s) => s.scheduleId === 'PAT-SCHED-01');
  if (s1) {
    s1.lastObservedUpi = 'apex.wealthpool@demobank';
    s1.lastHtmlSha256 = null;
    store.save();
  }
  return res.json({ sites });
});

// Module 9: Blacklist & Historical Intelligence Adapter
router.get('/blacklist', (_req, res) => {
  return res.json({ entries: store.data.blacklistEntries });
});

router.post('/blacklist', (req, res) => {
  const { indicator, type = 'domain', status = 'Suspected', source = 'Officer Entry', reason = '' } = req.body || {};
  if (!indicator) return sendError(res, 400, 'Indicator value is required.', 'VALIDATION_ERROR');
  const entry = {
    id: `BL-${Date.now().toString().slice(-5)}`,
    indicator: String(indicator).trim().toLowerCase(),
    type,
    status,
    source,
    reliability: 0.9,
    verified: req.user.role !== 'investigator',
    reason,
    timestamp: new Date().toISOString(),
  };
  store.data.blacklistEntries.unshift(entry);
  store.save();
  return res.status(201).json({ entry });
});

export default router;
