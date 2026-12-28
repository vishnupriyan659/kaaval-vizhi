import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

// Lightweight .env parser (loads root .env, stripping optional surrounding quotes)
const envPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      let v = trimmed.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

const rawCors = (process.env.CORS_ORIGIN || '*').trim();
const corsOrigins =
  rawCors === '*'
    ? '*'
    : rawCors
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean);

const publicApiUrl = (process.env.PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
let publicApiHost = '';
if (publicApiUrl) {
  try {
    publicApiHost = new URL(publicApiUrl).hostname.toLowerCase();
  } catch {}
}

const baseAllowlist = (
  process.env.PATROL_ALLOWLIST_DOMAINS ||
  'localhost,127.0.0.1,example.test,tn-demo.test,finvest-demo.test,goldtrade-demo.test,jobportal-demo.test,kovai-textiles.test,tn-powerbill.test'
)
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

if (publicApiHost && !baseAllowlist.includes(publicApiHost)) {
  baseAllowlist.push(publicApiHost);
}

const jwtSecret = process.env.JWT_SECRET || 'vigil-tn-police-hackathon-2026-jwt-secret';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.warn('[VIGIL Security Warning] JWT_SECRET is not set in environment; set a strong random secret in production!');
}

const rawAiUrl = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001').trim().replace(/\/+$/, '');
const aiServiceUrl = /^https?:\/\//i.test(rawAiUrl) ? rawAiUrl : `http://${rawAiUrl}`;

export const config = {
  mode: process.env.VIGIL_MODE || 'demo',
  port: Number(process.env.PORT || 4000),
  testSitePort: Number(process.env.CONTROLLED_TEST_SITE_PORT || 4050),
  enableStandaloneTestSitePort: process.env.DISABLE_STANDALONE_TEST_SITE_PORT !== 'true',
  publicApiUrl,
  corsOrigin: corsOrigins,
  jwtSecret,
  mongoUri: process.env.MONGODB_URI || '',
  mongoDbName: (process.env.MONGODB_DB_NAME || 'kaaval_vizhi').trim(),
  neo4jUri: process.env.NEO4J_URI || '',
  neo4jUser: process.env.NEO4J_USER || 'neo4j',
  neo4jPassword: process.env.NEO4J_PASSWORD || 'vigil_local_graph',
  aiServiceUrl,
  ollamaUrl: process.env.OLLAMA_BASE_URL || '',
  localDataDir: path.resolve(ROOT_DIR, process.env.LOCAL_DATA_DIR || 'data/runtime'),
  evidenceVaultDir: path.resolve(ROOT_DIR, process.env.EVIDENCE_VAULT_DIR || 'data/evidence'),
  samplesDir: path.resolve(ROOT_DIR, 'data/samples'),
  patrolAllowlist: baseAllowlist,
};
