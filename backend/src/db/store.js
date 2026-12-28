/**
 * Dual-Mode Persistent Data Store for KAAVAL VIZHI / VIGIL.
 * - Production / MongoDB Atlas mode (`MONGODB_URI` configured): reads from and write-through syncs
 *   all domain documents (citizens, complaints, investigations, evidence, patrol schedules, verifications,
 *   campaigns, transactions, fraud memory, notifications, audit logs) to MongoDB Atlas!
 * - Zero-dependency local fallback mode: atomic persistent JSON store (`data/runtime/vigil_store.json`)
 *   so local runs work identically out of the box.
 */
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { getMongooseModels } from './mongooseModels.js';
import { buildSeedDataset, generateSampleNcrpFiles } from './seedDataset.js';

function ensureDefaults(data) {
  if (!Array.isArray(data.citizens)) {
    data.citizens = [
      {
        citizenId: 'CIT-DEMO-001',
        fullName: 'Karthikeyan Subramanian (Demo Citizen)',
        email: 'karthik.demo@citizen.test',
        phone: '+919840100111',
        district: 'Chennai',
        preferredLanguage: 'Tanglish',
        role: 'citizen',
        passwordHash: bcrypt.hashSync('Citizen@2026', 8),
        createdAt: '2026-12-20T08:00:00.000Z',
      },
    ];
  }
  if (!Array.isArray(data.patrolTasks)) data.patrolTasks = [];
  if (!Array.isArray(data.notifications)) {
    data.notifications = (data.alerts || []).map((a) => ({
      notificationId: `NOTIF-${a.alertId}`,
      severity: a.severity,
      type: a.type,
      title: a.title,
      caseId: a.caseId,
      timestamp: a.timestamp,
      read: Boolean(a.acknowledged),
    }));
  }
  // Ensure flagship demo complaint belongs to demo citizen for easy testing
  const demo = (data.complaints || []).find((c) => c.complaintId === 'CMP-2026-DEMO-001');
  if (demo && !demo.citizenId) demo.citizenId = 'CIT-DEMO-001';
  // Ensure evidence items have custodyHistory and investigatorNotes arrays
  for (const ev of data.evidenceVault || []) {
    if (!Array.isArray(ev.custodyHistory)) {
      ev.custodyHistory = [
        {
          timestamp: ev.capturedAt || new Date().toISOString(),
          actor: ev.capturedBy || 'system',
          action: 'INGESTED_AND_HASHED',
          note: `Initial SHA-256 hash recorded (${ev.sha256?.slice(0, 16)}...).`,
        },
      ];
    }
    if (!Array.isArray(ev.investigatorNotes)) ev.investigatorNotes = [];
  }
  return data;
}

class VigilStore {
  constructor() {
    this.storageMode = 'local-persistent-json';
    this.mongoConnected = false;
    this.models = null;
    this.filePath = path.join(config.localDataDir, 'vigil_store.json');
    this.data = null;
    this.saveTimer = null;
    this.mongoSyncTimer = null;
  }

  async init() {
    fs.mkdirSync(config.localDataDir, { recursive: true });
    fs.mkdirSync(config.evidenceVaultDir, { recursive: true });
    fs.mkdirSync(config.samplesDir, { recursive: true });

    if (config.mongoUri) {
      const targetDb = config.mongoDbName || 'kaaval_vizhi';
      if (targetDb.toLowerCase() === 'speedtwin' || /\/speedtwin(\?|$)/i.test(config.mongoUri)) {
        throw new Error('[VIGIL Safety Guard] Refusing to connect to protected SpeedTwin database. Set database name to kaaval_vizhi.');
      }
      try {
        await mongoose.connect(config.mongoUri, {
          dbName: targetDb,
          authSource: 'admin',
          serverSelectionTimeoutMS: 10000,
        });
        this.mongoConnected = true;
        this.mongoDbName = mongoose.connection.name;
        this.storageMode = 'mongodb-atlas';
        this.models = getMongooseModels();
        console.log(`[VIGIL Store] Connected to MongoDB Atlas database: ${this.mongoDbName}`);
      } catch (err) {
        console.warn('[VIGIL Store] MongoDB unreachable, falling back to persistent local store:', err.message);
      }
    }

    // 1. If MongoDB is connected, attempt to load persisted state directly from MongoDB first
    if (this.mongoConnected && this.models) {
      try {
        const [snap, dbComplaints] = await Promise.all([
          this.models.StateSnapshot.findOne({ key: 'vigil_auxiliary_state' }).lean(),
          this.models.Complaint.find({}, { _id: 0, __v: 0 }).sort({ createdAt: -1 }).lean(),
        ]);
        if (snap?.payload && dbComplaints.length > 0) {
          const [
            dbCitizens,
            dbUsers,
            dbCampaigns,
            dbInvestigations,
            dbEvidence,
            dbSchedules,
            dbVerifs,
            dbAudits,
          ] = await Promise.all([
            this.models.CitizenUser.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.User.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.Campaign.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.Investigation.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.EvidenceItem.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.PatrolSchedule.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.OfficerVerification.find({}, { _id: 0, __v: 0 }).lean(),
            this.models.AuditLog.find({}, { _id: 0, __v: 0 }).sort({ timestamp: -1 }).limit(500).lean(),
          ]);

          this.data = ensureDefaults({
            ...snap.payload,
            complaints: dbComplaints,
            citizens: dbCitizens.length ? dbCitizens : snap.payload.citizens,
            users: dbUsers.length ? dbUsers : snap.payload.users,
            campaigns: dbCampaigns.length ? dbCampaigns : snap.payload.campaigns,
            investigations: dbInvestigations,
            evidenceVault: dbEvidence,
            patrolSchedules: dbSchedules.length ? dbSchedules : snap.payload.patrolSchedules,
            officerVerifications: dbVerifs,
            auditLogs: dbAudits,
          });
        }
      } catch (err) {
        console.warn('[VIGIL Store] MongoDB hydration warning:', err.message);
      }
    }

    // 2. If MongoDB Atlas is connected and empty, seed directly into MongoDB Atlas (no local JSON fallback!)
    if (!this.data) {
      if (this.mongoConnected && this.models) {
        this.data = ensureDefaults(buildSeedDataset());
        await this.syncAllToMongo();
        if (this.data.auditLogs?.length) {
          await this.models.AuditLog.insertMany(this.data.auditLogs, { ordered: false }).catch(() => {});
        }
      } else if (fs.existsSync(this.filePath)) {
        try {
          const raw = fs.readFileSync(this.filePath, 'utf-8');
          this.data = ensureDefaults(JSON.parse(raw));
          if (!this.data?.complaints || this.data.complaints.length < 100) {
            this.data = ensureDefaults(buildSeedDataset());
            this.saveNow();
          }
        } catch {
          this.data = ensureDefaults(buildSeedDataset());
          this.saveNow();
        }
      } else {
        this.data = ensureDefaults(buildSeedDataset());
        this.saveNow();
      }
    }

    try {
      generateSampleNcrpFiles(config.samplesDir);
    } catch (err) {
      console.warn('[VIGIL Store] Sample file generation warning:', err.message);
    }

    // Ensure all Mongoose collection indexes/namespaces exist in Atlas
    if (this.mongoConnected && this.models) {
      try {
        await Promise.all(Object.values(this.models).map((m) => m.createCollection().catch(() => {})));
      } catch {}
    }
  }

  async upsertMongo(modelName, filter, doc) {
    if (!this.mongoConnected || !this.models?.[modelName]) return;
    try {
      await this.models[modelName].updateOne(filter, { $set: doc }, { upsert: true });
    } catch (err) {
      console.warn(`[VIGIL Store] MongoDB upsert (${modelName}) warning:`, err.message);
    }
  }

  async syncAuxiliaryStateToMongo() {
    if (!this.mongoConnected || !this.models || !this.data) return;
    await this.models.StateSnapshot.updateOne(
      { key: 'vigil_auxiliary_state' },
      {
        $set: {
          key: 'vigil_auxiliary_state',
          updatedAtIso: new Date().toISOString(),
          payload: {
            meta: this.data.meta,
            upiTransactions: this.data.upiTransactions,
            cryptoTransactions: this.data.cryptoTransactions,
            blacklistEntries: this.data.blacklistEntries,
            fraudMemory: this.data.fraudMemory,
            timelineEvents: this.data.timelineEvents,
            patrolRecords: this.data.patrolRecords.slice(0, 150),
            patrolTasks: this.data.patrolTasks.slice(0, 150),
            importHistory: this.data.importHistory,
            draftNotices: this.data.draftNotices,
            alerts: this.data.alerts.slice(0, 150),
            notifications: this.data.notifications.slice(0, 150),
            settings: this.data.settings,
          },
        },
      },
      { upsert: true }
    );
  }

  async syncAllToMongo() {
    if (!this.mongoConnected || !this.models || !this.data) return;
    const bulkUpsert = async (model, docs, keyField) => {
      if (!docs?.length) return;
      const ops = docs.map((d) => ({
        updateOne: { filter: { [keyField]: d[keyField] }, update: { $set: d }, upsert: true },
      }));
      await model.bulkWrite(ops, { ordered: false }).catch(() => {});
    };

    await Promise.all([
      bulkUpsert(this.models.CitizenUser, this.data.citizens, 'citizenId'),
      bulkUpsert(this.models.User, this.data.users, 'username'),
      bulkUpsert(this.models.Complaint, this.data.complaints, 'complaintId'),
      bulkUpsert(this.models.Campaign, this.data.campaigns, 'campaignId'),
      bulkUpsert(this.models.Investigation, this.data.investigations, 'investigationId'),
      bulkUpsert(this.models.EvidenceItem, this.data.evidenceVault, 'evidenceId'),
      bulkUpsert(this.models.PatrolSchedule, this.data.patrolSchedules, 'scheduleId'),
      bulkUpsert(this.models.OfficerVerification, this.data.officerVerifications, 'verificationId'),
      this.syncAuxiliaryStateToMongo(),
    ]);
  }

  save() {
    if (this.mongoConnected) {
      // MongoDB Atlas is active — do NOT use local JSON fallback.
      // Individual domain entities use immediate upsertMongo(); debounced save syncs auxiliary snapshot only.
      if (this.mongoSyncTimer) clearTimeout(this.mongoSyncTimer);
      this.mongoSyncTimer = setTimeout(() => {
        this.syncAuxiliaryStateToMongo().catch(() => {});
      }, 500);
      return;
    }
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 150);
  }

  saveNow() {
    if (!this.data || this.mongoConnected) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  resetDataset() {
    this.data = ensureDefaults(buildSeedDataset());
    if (this.mongoConnected) {
      this.syncAllToMongo().catch(() => {});
    } else {
      this.saveNow();
    }
    return {
      reset: true,
      complaints: this.data.complaints.length,
      campaigns: this.data.campaigns.length,
      upiTransactions: this.data.upiTransactions.length,
      cryptoTransactions: this.data.cryptoTransactions.length,
      timestamp: new Date().toISOString(),
    };
  }

  addNotification({ severity = 'Medium', type = 'System Alert', title, caseId = null, metadata = {} }) {
    const notif = {
      notificationId: `NOTIF-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      severity,
      type,
      title,
      caseId,
      metadata,
      timestamp: new Date().toISOString(),
      read: false,
    };
    this.data.notifications.unshift(notif);
    if (this.data.notifications.length > 300) this.data.notifications.length = 300;
    this.data.alerts.unshift({
      alertId: notif.notificationId,
      severity,
      type,
      title,
      caseId,
      timestamp: notif.timestamp,
      acknowledged: false,
    });
    if (this.data.alerts.length > 200) this.data.alerts.length = 200;
    this.save();
    return notif;
  }

  addAudit({ actor, role, action, targetType, targetId, details = {} }) {
    const entry = {
      auditId: `AUD-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`,
      timestamp: new Date().toISOString(),
      actor: actor || 'system',
      role: role || 'system',
      action,
      targetType,
      targetId,
      details,
    };
    this.data.auditLogs.unshift(entry);
    if (this.data.auditLogs.length > 2000) this.data.auditLogs.length = 2000;
    this.save();
    if (this.mongoConnected && this.models) {
      this.models.AuditLog.create(entry).catch(() => {});
    }
    return entry;
  }

  addTimelineEvent(evt) {
    const entry = {
      eventId: `EVT-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      timestamp: evt.timestamp || new Date().toISOString(),
      ...evt,
    };
    this.data.timelineEvents.push(entry);
    this.save();
    return entry;
  }
}

export const store = new VigilStore();
