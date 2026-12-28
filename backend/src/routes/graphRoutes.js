/**
 * Modules 13, 14, 19, 20, 21:
 * Unified Fraud Knowledge Graph, Campaigns & Scam Reincarnation,
 * Emerging Scam Early Warning (+ Tamil/English advisory drafts),
 * Investigation Time Machine, and Persistent Fraud Memory.
 */
import { Router } from 'express';
import { store } from '../db/store.js';
import { graphEngine } from '../db/graphStore.js';
import { requirePoliceAuth } from '../middleware/auth.js';

const router = Router();
router.use(...requirePoliceAuth);
const requireAuth = (_req, _res, next) => next();

// Module 13: Unified Fraud Knowledge Graph
router.get('/unified', requireAuth, (req, res) => {
  const graph = graphEngine.buildGraph(store.data, {
    campaignId: req.query.campaignId || '',
    search: req.query.search || '',
    edgeCategory: req.query.edgeCategory || '',
    nodeType: req.query.nodeType || '',
    untilDate: req.query.untilDate || '',
  });
  return res.json(graph);
});

// Module 14: Campaigns & Scam Reincarnation Detection
router.get('/campaigns', requireAuth, (_req, res) => {
  const enriched = store.data.campaigns.map((camp) => {
    const linked = store.data.complaints.filter((c) => c.campaignId === camp.campaignId);
    const parent = camp.reincarnationOf
      ? store.data.campaigns.find((p) => p.campaignId === camp.reincarnationOf)
      : null;
    return {
      ...camp,
      liveComplaintCount: linked.length,
      liveIndependentCount: linked.filter((c) => !c.isDuplicateFlagged).length,
      liveDuplicateCount: linked.filter((c) => c.isDuplicateFlagged).length,
      liveTotalLoss: linked.reduce((acc, c) => acc + (Number(c.reportedLoss) || 0), 0),
      reincarnationParent: parent
        ? {
            campaignId: parent.campaignId,
            name: parent.name,
            firstSeen: parent.firstSeen,
            lastSeen: parent.lastSeen,
            sharedIndicators: (camp.indicators || []).filter((i) => (parent.indicators || []).includes(i)),
          }
        : null,
    };
  });
  return res.json({ campaigns: enriched });
});

// Module 19: Emerging Scam Early Warning + Draft Tamil & English Public Awareness Advisories
router.get('/early-warning', requireAuth, (_req, res) => {
  const complaints = store.data.complaints;
  const now = new Date('2026-12-27T23:59:59Z').getTime();
  const sevenDays = 7 * 86400000;
  const prevWindow = 21 * 86400000;

  const recentDistrict = {};
  const baseDistrict = {};
  const recentCategory = {};
  const baseCategory = {};

  for (const c of complaints) {
    if (c.isDuplicateFlagged) continue;
    const t = new Date(c.createdAt || c.incidentDate || '2026-12-20').getTime();
    const age = now - t;
    const d = c.district || 'Unknown';
    const cat = c.category || 'Other';
    if (age <= sevenDays) {
      recentDistrict[d] = (recentDistrict[d] || 0) + 1;
      recentCategory[cat] = (recentCategory[cat] || 0) + 1;
    } else if (age <= sevenDays + prevWindow) {
      baseDistrict[d] = (baseDistrict[d] || 0) + 1;
      baseCategory[cat] = (baseCategory[cat] || 0) + 1;
    }
  }

  const districtSurges = Object.keys(recentDistrict)
    .map((district) => {
      const recent = recentDistrict[district] || 0;
      const weeklyBaseline = Math.max(1, (baseDistrict[district] || 3) / 3);
      const ratio = Number((recent / weeklyBaseline).toFixed(2));
      return {
        district,
        last7Days: recent,
        weeklyBaseline: Number(weeklyBaseline.toFixed(1)),
        growthRatio: ratio,
        severity: ratio >= 2.2 ? 'Critical Surge' : ratio >= 1.5 ? 'Elevated' : 'Normal',
      };
    })
    .sort((a, b) => b.growthRatio - a.growthRatio)
    .slice(0, 12);

  const categorySurges = Object.keys(recentCategory)
    .map((category) => {
      const recent = recentCategory[category] || 0;
      const weeklyBaseline = Math.max(1, (baseCategory[category] || 4) / 3);
      const ratio = Number((recent / weeklyBaseline).toFixed(2));
      return { category, last7Days: recent, weeklyBaseline: Number(weeklyBaseline.toFixed(1)), growthRatio: ratio };
    })
    .sort((a, b) => b.growthRatio - a.growthRatio);

  return res.json({
    privacyGuard: 'Aggregated complaint statistics only — zero victim personal identities exposed.',
    districtSurges,
    categorySurges,
  });
});

router.post('/early-warning/draft-advisory', requireAuth, (req, res) => {
  const { district = 'Coimbatore', category = 'Part-Time Task / Job Fraud', growthRatio = 3.1 } = req.body || {};
  return res.json({
    status: 'DRAFT — REQUIRES SUPERVISOR APPROVAL BEFORE PUBLIC RELEASE',
    createdBy: req.user.username,
    createdAt: new Date().toISOString(),
    englishDraft:
      `[PUBLIC CYBER SAFETY ADVISORY — DRAFT FOR APPROVAL]\n` +
      `Tamil Nadu Police Cyber Crime Wing has observed an elevated cluster (${growthRatio}x weekly increase) of "${category}" reports in ${district} and surrounding districts.\n` +
      `• Do NOT trust Telegram/WhatsApp groups promising guaranteed daily profits or prepaid task commissions.\n` +
      `• Verify merchant credentials independently and never transfer funds to unverified personal UPI handles or crypto wallets.\n` +
      `• Report suspected cyber fraud immediately at cybercrime.gov.in or call 1930.`,
    tamilDraft:
      `[பொதுமக்கள் இணைய பாதுகாப்பு எச்சரிக்கை — அதிகாரப்பூர்வ ஒப்புதலுக்கான வரைவு]\n` +
      `${district} மற்றும் அருகிலுள்ள மாவட்டங்களில் "${category}" தொடர்பான புகார்கள் (${growthRatio} மடங்கு) அதிகரித்துள்ளதாக தமிழ்நாடு காவல்துறை சைபர் குற்றப்பிரிவு கண்டறிந்துள்ளது.\n` +
      `• டெலிகிராம்/வாட்ஸ்அப் குழுக்களில் அதிக லாபம் அல்லது பகுதி நேர வேலை கமிஷன் தருவதாக வரும் போலியான விளம்பரங்களை நம்ப வேண்டாம்.\n` +
      `• தெரியாத தனிநபர் UPI கணக்குகள் அல்லது கிரிப்டோ வாலட்டுகளுக்கு பணம் அனுப்ப வேண்டாம்.\n` +
      `• இணைய மோசடி ஏற்பட்டால் உடனடியாக 1930 என்ற எண்ணிலோ அல்லது cybercrime.gov.in இணையதளத்திலோ புகார் அளிக்கவும்.`,
  });
});

// Module 20: Investigation Time Machine (Historical Replay)
router.get('/timeline', requireAuth, (req, res) => {
  const { campaignId = '' } = req.query;
  let events = store.data.timelineEvents;
  if (campaignId) events = events.filter((e) => e.campaignId === campaignId);
  return res.json({
    totalSnapshots: events.length,
    events,
  });
});

// Module 21: Persistent Fraud Memory
router.get('/memory', requireAuth, (req, res) => {
  const q = String(req.query.search || '').toLowerCase();
  const list = q
    ? store.data.fraudMemory.filter(
        (m) =>
          m.indicator.toLowerCase().includes(q) ||
          m.currentAssessment.toLowerCase().includes(q) ||
          (m.officerRemarks || '').toLowerCase().includes(q)
      )
    : store.data.fraudMemory;
  return res.json({ records: list });
});

router.post('/memory/:memoryId/remark', requireAuth, (req, res) => {
  const mem = store.data.fraudMemory.find((m) => m.memoryId === req.params.memoryId);
  if (!mem) return res.status(404).json({ error: 'Fraud memory record not found.' });
  const { remarks, assessment } = req.body || {};
  if (remarks) mem.officerRemarks = String(remarks);
  if (assessment) mem.currentAssessment = String(assessment);
  mem.historicalObservations.push(`${new Date().toISOString().slice(0, 10)}: Officer ${req.user.username} updated assessment to "${mem.currentAssessment}" — ${mem.officerRemarks}`);
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'FRAUD_MEMORY_UPDATED',
    targetType: 'fraud_memory',
    targetId: mem.memoryId,
    details: { remarks, assessment },
  });
  store.save();
  return res.json({ record: mem });
});

export default router;
