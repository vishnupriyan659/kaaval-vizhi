/**
 * System Administration, Explicit Integration Status, Configurable Weights/Thresholds,
 * Dataset Reset, Audit Logs, and Experimental Patrol Evaluation Benchmark.
 */
import { Router } from 'express';
import { config } from '../config/env.js';
import { store } from '../db/store.js';
import { graphEngine } from '../db/graphStore.js';
import { requirePoliceAuth, requireRole } from '../middleware/auth.js';
import { checkAiServiceHealth, getPatrolBenchmarkAI } from '../services/aiClient.js';
import { patrolScheduler } from '../services/patrolScheduler.js';
import { resetTestSites } from '../services/testSiteServer.js';

const router = Router();
router.use(...requirePoliceAuth);
const requireAuth = (_req, _res, next) => next();

router.get('/status', requireAuth, async (_req, res) => {
  const aiHealth = await checkAiServiceHealth();
  return res.json({
    environmentMode: config.mode,
    datasetNotice: store.data.meta.environment,
    integrations: [
      {
        name: 'Primary Database',
        status: store.mongoConnected ? `Connected (MongoDB Atlas — db: ${store.mongoDbName})` : 'Local Persistent Store (Fallback Active)',
        mode: store.storageMode,
        database: store.mongoConnected ? store.mongoDbName : 'local-json',
        limitation: store.mongoConnected ? null : 'Set MONGODB_URI or run docker-compose.yml for MongoDB cluster.',
      },
      {
        name: 'Graph Intelligence Engine',
        status: graphEngine.mode === 'neo4j' ? 'Connected (Neo4j)' : 'Built-in Property Graph Engine',
        mode: graphEngine.mode,
        limitation: graphEngine.mode === 'neo4j' ? null : 'Set NEO4J_URI for local Neo4j Bolt persistence.',
      },
      {
        name: 'Python FastAPI Agentic AI Service',
        status: aiHealth.reachable ? 'Connected (FastAPI + Scikit-learn + CV2)' : 'Offline (Node JS Fallback Active)',
        mode: aiHealth.reachable ? 'python-fastapi' : 'js-fallback',
        limitation: aiHealth.reachable ? null : 'Start Python FastAPI service on port 8001 for full TF-IDF & OpenCV QR pipeline.',
      },
      {
        name: 'Local LLM (Ollama)',
        status: aiHealth.ollama_status === 'connected' ? 'Connected (Ollama)' : 'Offline — Deterministic Multilingual NLP Active',
        mode: aiHealth.ollama_status || 'offline',
        limitation: 'Install Ollama locally and set OLLAMA_BASE_URL for generative LLM enrichment.',
      },
      {
        name: 'Controlled Cyber Patrol Target Server',
        status: `Active (http://127.0.0.1:${config.testSitePort})`,
        mode: 'allowlisted-passive-only',
        limitation: 'Restricted strictly to allowlisted test domains; never submits credentials or bypasses CAPTCHA.',
      },
      {
        name: 'Banking / UPI Nodal Connector',
        status: 'Synthetic Demo Adapter (Labelled Fictional Records)',
        mode: 'synthetic',
        limitation: 'Real banking/NPCI records require authorized institutional API / formal legal notice.',
      },
      {
        name: 'EXPLOITX Blockchain Intelligence',
        status: 'Synthetic Multi-Chain Ledger (EVM & TRON Demo)',
        mode: 'synthetic',
        limitation: 'Configure ETH_RPC_URL or authorized blockchain explorer key for live mainnet queries.',
      },
    ],
    settings: store.data.settings,
  });
});

router.put('/settings', requireAuth, (req, res) => {
  const { priorityWeights, riskThresholds, patrolAllowlist } = req.body || {};
  if (priorityWeights) store.data.settings.priorityWeights = { ...store.data.settings.priorityWeights, ...priorityWeights };
  if (riskThresholds) store.data.settings.riskThresholds = { ...store.data.settings.riskThresholds, ...riskThresholds };
  if (Array.isArray(patrolAllowlist)) store.data.settings.patrolAllowlist = patrolAllowlist.map((d) => String(d).trim().toLowerCase()).filter(Boolean);

  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'SYSTEM_SETTINGS_UPDATED',
    targetType: 'settings',
    targetId: 'global',
    details: store.data.settings,
  });
  store.save();
  return res.json({ settings: store.data.settings });
});

router.post('/reset-dataset', requireAuth, requireRole('admin', 'supervisor', 'investigator'), (req, res) => {
  const summary = store.resetDataset();
  resetTestSites();
  store.addAudit({
    actor: req.user.username,
    role: req.user.role,
    action: 'DEMO_DATASET_RESET',
    targetType: 'system',
    targetId: 'vigil_store',
    details: summary,
  });
  return res.json(summary);
});

router.get('/audit-logs', requireAuth, (_req, res) => {
  return res.json({ logs: store.data.auditLogs.slice(0, 120) });
});

router.get('/evaluation/patrol-benchmark', requireAuth, async (_req, res) => {
  const report = await getPatrolBenchmarkAI();
  return res.json(report);
});

export default router;
