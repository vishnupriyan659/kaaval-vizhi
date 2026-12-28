/**
 * Autonomous Evidence-Aware Adaptive Cyber Patrol Scheduler (Section 5 & 10).
 * - Automatically enqueues complaint-linked URLs/domains within strict authorization boundaries.
 * - Uses Weighted Age-of-Information (risk + expected information gain + freshness + anti-starvation).
 * - Compares new observations against previous captures, detects changes, archives SHA-256 evidence,
 *   notifies authorized officers via Socket.IO, and plans the next permitted verification task.
 */
import { store } from '../db/store.js';
import { validatePatrolTargetUrl } from '../middleware/security.js';
import { domainIntelAI, patrolUrlAI } from './aiClient.js';
import { addEvidenceItem } from './evidenceVault.js';

class AdaptivePatrolScheduler {
  constructor() {
    this.timer = null;
    this.running = false;
    this.tickIntervalMs = Number(process.env.PATROL_SCHEDULER_INTERVAL_MS || 120_000);
    this.lastTickAt = null;
    this.io = null;
  }

  attachSocket(io) {
    this.io = io;
  }

  /**
   * Automatically enqueue or boost a patrol target when a new complaint contains URLs.
   */
  enqueueFromComplaint(complaint) {
    const urls = (complaint.indicators || [])
      .filter((i) => i.type === 'url')
      .map((i) => i.normalized_value);
    if (!urls.length) return [];

    const enqueued = [];
    for (const rawUrl of urls.slice(0, 3)) {
      const check = validatePatrolTargetUrl(rawUrl, store.data.settings.patrolAllowlist);
      if (!check.allowed) continue;

      let existing = store.data.patrolSchedules.find((s) => s.url === rawUrl);
      if (existing) {
        existing.priorityScore = Math.min(99, (existing.priorityScore || 50) + 6);
        existing.linkedComplaintsCount = (existing.linkedComplaintsCount || 1) + 1;
        existing.reason = `Escalated by new complaint ${complaint.complaintId} (${complaint.district}); evidence freshness prioritized.`;
        enqueued.push(existing);
      } else {
        let host = check.host;
        const schedule = {
          scheduleId: `PAT-SCHED-${String(store.data.patrolSchedules.length + 1).padStart(2, '0')}-${Date.now().toString().slice(-3)}`,
          url: rawUrl,
          domain: host,
          campaignId: complaint.campaignId || null,
          sourceComplaintId: complaint.complaintId,
          priorityScore: Math.min(95, Math.max(45, Math.round(complaint.priority?.score || 65))),
          uncertaintyScore: 0.78,
          intervalMinutes: 30,
          linkedComplaintsCount: 1,
          status: 'Active — Auto-Scheduled from Complaint',
          reason: `Automatically scheduled from ${complaint.complaintId} (${complaint.category}) within authorized allowlist.`,
          lastCheckedAt: null,
          nextPlannedCheckAt: new Date(Date.now() + 60_000).toISOString(),
          lastObservedUpi: (complaint.indicators || []).find((i) => i.type === 'upi_id')?.normalized_value || null,
          lastHtmlSha256: null,
          changeAlertsCount: 0,
          history: [],
        };
        store.data.patrolSchedules.unshift(schedule);
        enqueued.push(schedule);
      }
    }
    if (enqueued.length) store.save();
    return enqueued;
  }

  /**
   * Compute adaptive priority score (Weighted Age-of-Information + Expected Info Gain).
   * Prevents low-priority targets from ever being starved indefinitely.
   */
  computeAdaptiveScore(schedule, nowMs = Date.now()) {
    const lastMs = schedule.lastCheckedAt ? new Date(schedule.lastCheckedAt).getTime() : nowMs - 24 * 3600_000;
    const ageMinutes = Math.max(1, (nowMs - lastMs) / 60_000);
    const freshnessFactor = Math.min(24, ageMinutes / Math.max(10, schedule.intervalMinutes || 60));
    const riskNorm = Math.min(1, Math.max(0.1, (schedule.priorityScore || 40) / 100));
    const uncertainty = schedule.uncertaintyScore ?? 0.6;
    const infoGain = 0.2 + riskNorm * 0.5 + uncertainty * 0.3;
    const isPaused = String(schedule.status || '').startsWith('Paused');
    // Even paused/low-priority benign items get occasional rolling freshness checks (never permanently ignored)
    const effectiveWeight = isPaused ? 0.12 : infoGain;
    return Number((freshnessFactor * effectiveWeight * 100).toFixed(2));
  }

  /**
   * Execute a single permitted passive patrol verification task and plan the next verification.
   */
  async executeScheduleCheck(scheduleId, actor = 'patrol-scheduler', caseId = null) {
    const sched = store.data.patrolSchedules.find((s) => s.scheduleId === scheduleId);
    if (!sched) throw new Error(`Patrol schedule '${scheduleId}' not found.`);

    const urlGuard = validatePatrolTargetUrl(sched.url, store.data.settings.patrolAllowlist);
    if (!urlGuard.allowed) {
      const blockedTask = {
        taskId: `PTASK-${Date.now()}`,
        scheduleId: sched.scheduleId,
        url: sched.url,
        executedBy: actor,
        executedAt: new Date().toISOString(),
        status: 'blocked_by_policy',
        reason: urlGuard.reason,
        changeDetected: false,
      };
      store.data.patrolTasks.unshift(blockedTask);
      store.save();
      return { schedule: sched, task: blockedTask, patrol: { availability: 'blocked_by_policy', error: urlGuard.reason }, changeDetected: false };
    }

    const result = await patrolUrlAI(sched.url, store.data.settings.patrolAllowlist, store.data.blacklistEntries);
    const domainInfo = await domainIntelAI(sched.domain);
    const observedUpis = (result.extracted_indicators || []).filter((i) => i.type === 'upi_id').map((i) => i.normalized_value);
    const observedWallets = (result.extracted_indicators || []).filter((i) => i.type === 'crypto_wallet').map((i) => i.normalized_value);
    const observedAll = new Set(
      [sched.domain, ...observedUpis, ...observedWallets, ...(result.extracted_indicators || []).map((i) => i.normalized_value)]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
    );
    const currentUpi = observedUpis[0] || sched.lastObservedUpi;
    const currentHash = result.html_sha256 || result.screenshot_sha256;

    // Recurring Scam Campaign Detection on every patrol capture
    const matchedHistoricalCampaigns = store.data.campaigns.filter(
      (c) => (c.isHistorical || Boolean(c.reincarnationOf)) && (c.indicators || []).some((ind) => observedAll.has(String(ind).toLowerCase()))
    );
    const matchedMemory = store.data.fraudMemory.filter((m) => observedAll.has(m.indicator.toLowerCase()));
    const recurrenceDetection = {
      recurringScamDetected: matchedHistoricalCampaigns.length > 0 || matchedMemory.some((m) => !String(m.currentAssessment).toLowerCase().includes('benign')),
      matchedCampaigns: matchedHistoricalCampaigns.map((c) => ({
        campaignId: c.campaignId,
        name: c.name,
        isHistorical: Boolean(c.isHistorical),
        reincarnationOf: c.reincarnationOf || null,
      })),
      matchedMemoryIndicators: matchedMemory.map((m) => ({
        memoryId: m.memoryId,
        indicator: m.indicator,
        firstReported: m.firstReported,
        currentAssessment: m.currentAssessment,
      })),
    };

    const changes = [];
    if (result.availability === 'online') {
      if (currentUpi && sched.lastObservedUpi && currentUpi !== sched.lastObservedUpi) {
        changes.push(`Payment UPI rotated from '${sched.lastObservedUpi}' to '${currentUpi}'`);
      }
      if (sched.lastHtmlSha256 && currentHash && currentHash !== sched.lastHtmlSha256 && changes.length === 0) {
        changes.push('Page HTML content hash changed since previous baseline capture');
      }
    }

    const changeDetected = changes.length > 0;
    const changeSummary = changeDetected
      ? `CYBER PATROL CHANGE ALERT on ${sched.url}: ${changes.join('; ')}. Previous capture preserved.`
      : null;

    const targetCaseId = caseId || sched.sourceComplaintId || 'CMP-2026-DEMO-001';

    if (changeDetected) {
      sched.changeAlertsCount = (sched.changeAlertsCount || 0) + 1;
      sched.priorityScore = Math.min(99, (sched.priorityScore || 75) + 8);
      sched.intervalMinutes = Math.max(10, Math.floor((sched.intervalMinutes || 30) / 2));

      const notif = store.addNotification({
        severity: 'Critical',
        type: 'Cyber Patrol Change Alert',
        title: changeSummary,
        caseId: targetCaseId,
        metadata: { scheduleId: sched.scheduleId, url: sched.url, previousUpi: sched.lastObservedUpi, newUpi: currentUpi, sha256: result.screenshot_sha256 },
      });

      // Record newly observed UPI into Persistent Fraud Memory
      if (currentUpi && !store.data.fraudMemory.some((m) => m.indicator.toLowerCase() === currentUpi.toLowerCase())) {
        store.data.fraudMemory.unshift({
          memoryId: `MEM-${Date.now().toString().slice(-4)}`,
          indicator: currentUpi,
          indicatorType: 'upi_id',
          firstReported: new Date().toISOString().slice(0, 10),
          lastReported: new Date().toISOString().slice(0, 10),
          associatedComplaints: [targetCaseId],
          historicalObservations: [
            `${new Date().toISOString()}: Detected by Autonomous Cyber Patrol after rotation from ${sched.lastObservedUpi} on ${sched.url}.`,
          ],
          previousVerification: 'Detected via Autonomous Patrol — Pending Officer Verification',
          officerRemarks: 'SHA-256 capture archived in Digital Evidence Vault.',
          relatedCampaigns: sched.campaignId ? [sched.campaignId] : [],
          currentAssessment: 'High Risk — Live Rotated Payment Reference',
          recentChanges: `Rotated from ${sched.lastObservedUpi}`,
        });
      }

      const camp = store.data.campaigns.find((c) => c.campaignId === sched.campaignId);
      if (camp && currentUpi && !camp.indicators.includes(currentUpi)) {
        camp.indicators.push(currentUpi);
        camp.supportingEvidence.push(`Autonomous Cyber Patrol captured rotated UPI '${currentUpi}' on ${sched.url} (${new Date().toISOString()})`);
      }

      store.addTimelineEvent({
        batchLabel: 'Autonomous Patrol Alert',
        title: `Cyber Patrol Detected Change on ${sched.url} (${sched.lastObservedUpi || 'baseline'} → ${currentUpi || 'updated'})`,
        campaignId: sched.campaignId || 'CAMP-FINVEST-2026',
        riskScore: Math.max(92, sched.priorityScore),
        confidenceScore: 91,
        aiRecommendation: `Preserve SHA-256 capture and update officer review queue with ${currentUpi || 'updated content'}.`,
        counterEvidenceNote: 'Direct live capture verified with SHA-256 hash; historical baseline preserved.',
        officerDecision: 'Notification dispatched to authorized officers for review.',
        activeComplaintsCount: store.data.complaints.length,
        totalLoss: camp?.totalReportedLoss || 0,
      });

      if (this.io) {
        this.io.emit('patrol:change_detected', {
          notificationId: notif.notificationId,
          scheduleId: sched.scheduleId,
          url: sched.url,
          previousUpi: sched.lastObservedUpi,
          newUpi: currentUpi,
          sha256: result.screenshot_sha256,
          summary: changeSummary,
        });
      }
    }

    const nextIntervalMin = changeDetected ? Math.max(10, sched.intervalMinutes) : Math.min(240, sched.intervalMinutes || 60);
    const nextPlanned = new Date(Date.now() + nextIntervalMin * 60_000).toISOString();

    sched.history.unshift({
      timestamp: result.capture_timestamp || new Date().toISOString(),
      httpStatus: result.http_status,
      availability: result.availability,
      displayedUpi: currentUpi,
      previousUpi: changeDetected ? sched.lastObservedUpi : undefined,
      displayedWallets: observedWallets,
      pageTitle: result.page_title,
      htmlSha256: currentHash,
      changeDetected,
      note: changeDetected ? changeSummary : 'Routine permitted passive patrol check; no mutation detected.',
    });
    if (sched.history.length > 50) sched.history.length = 50;

    sched.lastCheckedAt = result.capture_timestamp || new Date().toISOString();
    sched.lastObservedUpi = currentUpi;
    sched.lastHtmlSha256 = currentHash;
    sched.nextPlannedCheckAt = nextPlanned;
    sched.uncertaintyScore = result.availability === 'online' ? 0.35 : 0.85;

    const ev = addEvidenceItem({
      caseId: targetCaseId,
      category: 'website_capture',
      isOriginalEvidence: true,
      title: `Autonomous Patrol Capture (${sched.scheduleId}) — ${sched.url}`,
      filename: `${sched.scheduleId}_${Date.now()}.json`,
      mimeType: 'application/json',
      contentBuffer: Buffer.from(JSON.stringify(result, null, 2), 'utf-8'),
      capturedBy: actor,
      sourceUrl: result.final_url || sched.url,
      metadata: { changeDetected, displayedUpi: currentUpi, nextPlannedCheckAt: nextPlanned },
    });

    const taskRecord = {
      taskId: `PTASK-${Date.now()}`,
      scheduleId: sched.scheduleId,
      url: sched.url,
      domain: sched.domain,
      executedBy: actor,
      executedAt: sched.lastCheckedAt,
      status: result.availability,
      httpStatus: result.http_status,
      changeDetected,
      changeSummary,
      recurrenceDetection,
      domainIntelligence: domainInfo,
      evidenceId: ev.evidenceId,
      sha256: ev.sha256,
      nextPlannedCheckAt: nextPlanned,
    };
    store.data.patrolTasks.unshift(taskRecord);
    if (store.data.patrolTasks.length > 200) store.data.patrolTasks.length = 200;

    store.data.patrolRecords.unshift({ ...result, domain_intelligence: domainInfo, recurrence_detection: recurrenceDetection, patrolId: taskRecord.taskId, caseId: targetCaseId, scannedBy: actor });
    if (store.data.patrolRecords.length > 150) store.data.patrolRecords.length = 150;

    if (recurrenceDetection.recurringScamDetected && this.io) {
      this.io.emit('patrol:recurrence_detected', {
        taskId: taskRecord.taskId,
        scheduleId: sched.scheduleId,
        url: sched.url,
        matchedCampaigns: recurrenceDetection.matchedCampaigns,
        matchedMemoryIndicators: recurrenceDetection.matchedMemoryIndicators,
      });
    }

    await store.upsertMongo('PatrolSchedule', { scheduleId: sched.scheduleId }, sched);
    store.addAudit({
      actor,
      role: actor === 'patrol-scheduler' ? 'agent' : 'officer',
      action: 'AUTONOMOUS_PATROL_TASK_EXECUTED',
      targetType: 'patrol_schedule',
      targetId: sched.scheduleId,
      details: { url: sched.url, availability: result.availability, changeDetected, recurringScamDetected: recurrenceDetection.recurringScamDetected, evidenceId: ev.evidenceId },
    });
    store.save();

    if (this.io) {
      this.io.emit('patrol:task_completed', taskRecord);
    }

    return { schedule: sched, task: taskRecord, patrol: result, domainIntelligence: domainInfo, recurrenceDetection, changeDetected, changeSummary };
  }

  /**
   * Run one adaptive scheduler tick: picks highest Weighted AoI target & executes check.
   */
  async runAdaptiveTick(actor = 'patrol-scheduler') {
    if (!store.data?.patrolSchedules?.length) return null;
    const ranked = [...store.data.patrolSchedules]
      .map((s) => ({ s, score: this.computeAdaptiveScore(s) }))
      .sort((a, b) => b.score - a.score);
    const chosen = ranked[0]?.s;
    if (!chosen) return null;
    this.lastTickAt = new Date().toISOString();
    return this.executeScheduleCheck(chosen.scheduleId, actor);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.timer = setInterval(() => {
      this.runAdaptiveTick('patrol-scheduler').catch((err) => {
        console.warn('[VIGIL Patrol Scheduler] Tick error:', err.message);
      });
    }, this.tickIntervalMs);
    this.timer.unref?.();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.running = false;
  }

  getStatus() {
    return {
      running: this.running,
      tickIntervalMs: this.tickIntervalMs,
      lastTickAt: this.lastTickAt,
      queueSize: store.data?.patrolSchedules?.length || 0,
      completedTasksCount: store.data?.patrolTasks?.length || 0,
      rankedNextQueue: (store.data?.patrolSchedules || [])
        .map((s) => ({
          scheduleId: s.scheduleId,
          url: s.url,
          adaptivePriority: this.computeAdaptiveScore(s),
          status: s.status,
          nextPlannedCheckAt: s.nextPlannedCheckAt || null,
        }))
        .sort((a, b) => b.adaptivePriority - a.adaptivePriority),
    };
  }
}

export const patrolScheduler = new AdaptivePatrolScheduler();
