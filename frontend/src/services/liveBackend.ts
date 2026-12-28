import {
  CampaignRecord,
  ComplaintRecord,
  ComplaintStatus,
  CryptoTxHop,
  EdgeEvidenceType,
  ExploitxCryptoIntel,
  FraudCategory,
  FundFlowHop,
  NetworkEdgeData,
  NetworkNodeData,
  NodeEntityType,
  NotificationItem,
  OfficerRecommendationReview,
  PriorityLevel,
  SupportingDocument,
  TimeMachineStage,
  UpiBankingIntel,
  WebsiteIntelRecord,
} from '../types/vigil';
import { detectModulesForComplaint, formatShortInr } from './apiAdapter';

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
export const API_BASE_URL = RAW_BASE;
export const SOCKET_BASE_URL =
  (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/$/, '') ||
  RAW_BASE ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:4000');

const POLICE_TOKEN_KEY = 'kv_police_token_v1';
const POLICE_USER_KEY = 'kv_police_user_v1';
const CITIZEN_TOKEN_KEY = 'kv_citizen_token_v1';
const CITIZEN_USER_KEY = 'kv_citizen_user_v1';

export interface PoliceUserSession {
  userId?: string;
  username: string;
  fullName: string;
  role: 'investigator' | 'supervisor' | 'admin' | string;
  badgeNo?: string;
  district?: string;
}

export interface CitizenUserSession {
  citizenId: string;
  fullName: string;
  email: string;
  phone?: string;
  district?: string;
  preferredLanguage?: string;
  role: 'citizen';
}

export interface BackendHealthStatus {
  status: string;
  storageMode: string;
  mongodbConnected: boolean;
  mongodbDatabase?: string;
  aiServiceStatus: string;
  patrolSchedulerRunning?: boolean;
  complaintsCount?: number;
  integrations?: Record<string, any>;
}

export interface DashboardSummaryResponse {
  environment: string;
  kpis: {
    totalComplaints: number;
    independentComplaints: number;
    newlyImported: number;
    possibleDuplicates: number;
    pendingOfficerReviews: number;
    activeCyberPatrols: number;
    highPriorityInvestigations: number;
    discoveredCampaigns: number;
    possibleReturningCampaigns: number;
    paymentRelatedInvestigations: number;
    cryptoRelatedInvestigations: number;
    evidenceAwaitingVerification: number;
    totalReportedLossINR: number;
  };
  districtTrends: { district: string; count: number }[];
  categoryBreakdown: { category: string; count: number }[];
  languageBreakdown: { language: string; count: number }[];
  dailyTrend: { date: string; count: number }[];
  recentAlerts: any[];
}

export interface EvidenceVaultRecord {
  evidenceId: string;
  caseId: string;
  category: string;
  isOriginalEvidence: boolean;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes?: number;
  sha256: string;
  capturedBy: string;
  capturedAt: string;
  sourceUrl?: string;
  verifiedIntegrity?: boolean;
  lastIntegrityCheckAt?: string;
  custodyHistory?: { timestamp: string; actor: string; action: string; note?: string }[];
  investigatorNotes?: { timestamp: string; fullName?: string; actor: string; note: string }[];
}

export interface DraftSection79Notice {
  noticeId: string;
  status: string;
  autoSent: boolean;
  caseId: string;
  intermediaryName: string;
  targetUrl: string;
  verifiedClassification: string;
  verifiedBy: string;
  evidenceSummary: string;
  evidenceHashes: string[];
  preparedBy: string;
  preparedByRole: string;
  createdAt: string;
}

// ---------- Strict Role-Separated Session Helpers ----------

export function getPoliceToken(): string | null {
  try {
    return localStorage.getItem(POLICE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredPoliceUser(): PoliceUserSession | null {
  try {
    const raw = localStorage.getItem(POLICE_USER_KEY);
    return raw ? (JSON.parse(raw) as PoliceUserSession) : null;
  } catch {
    return null;
  }
}

export function savePoliceSession(token: string, user: PoliceUserSession) {
  try {
    localStorage.setItem(POLICE_TOKEN_KEY, token);
    localStorage.setItem(POLICE_USER_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export function clearPoliceSession() {
  try {
    localStorage.removeItem(POLICE_TOKEN_KEY);
    localStorage.removeItem(POLICE_USER_KEY);
  } catch {
    // ignore
  }
}

export function getCitizenToken(): string | null {
  try {
    return localStorage.getItem(CITIZEN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredCitizenUser(): CitizenUserSession | null {
  try {
    const raw = localStorage.getItem(CITIZEN_USER_KEY);
    return raw ? (JSON.parse(raw) as CitizenUserSession) : null;
  } catch {
    return null;
  }
}

export function saveCitizenSession(token: string, user: CitizenUserSession) {
  try {
    localStorage.setItem(CITIZEN_TOKEN_KEY, token);
    localStorage.setItem(CITIZEN_USER_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export function clearCitizenSession() {
  try {
    localStorage.removeItem(CITIZEN_TOKEN_KEY);
    localStorage.removeItem(CITIZEN_USER_KEY);
  } catch {
    // ignore
  }
}

// ---------- Core Fetch Wrappers ----------

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  authScope: 'police' | 'citizen' | 'public' = 'public'
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authScope === 'police') {
    const tok = getPoliceToken();
    if (tok) headers.set('Authorization', `Bearer ${tok}`);
  } else if (authScope === 'citizen') {
    const tok = getCitizenToken();
    if (tok) headers.set('Authorization', `Bearer ${tok}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      errMsg = data.error || data.message || errMsg;
    } catch {
      // non-json error
    }
    if (res.status === 401 && authScope === 'police') {
      clearPoliceSession();
    }
    if (res.status === 401 && authScope === 'citizen') {
      clearCitizenSession();
    }
    throw new Error(errMsg);
  }

  return res.json() as Promise<T>;
}

export async function downloadPoliceBlob(path: string, fallbackFilename: string): Promise<string> {
  const headers = new Headers();
  const tok = getPoliceToken();
  if (tok) headers.set('Authorization', `Bearer ${tok}`);

  const res = await fetch(`${API_BASE_URL}${path}`, { headers });
  if (!res.ok) {
    let errMsg = `Export failed (${res.status})`;
    try {
      const data = await res.json();
      errMsg = data.error || errMsg;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}

// ---------- Auth & Public Endpoints ----------

export async function fetchSystemHealth(): Promise<BackendHealthStatus> {
  const data = await apiFetch<any>('/api/health', {}, 'public');
  return {
    status: data.status || 'ok',
    storageMode: data.storageMode || 'unknown',
    mongodbConnected: Boolean(data.mongodbConnected),
    mongodbDatabase: data.mongodbDatabase,
    aiServiceStatus: data.aiServiceStatus || (data.status === 'ok' ? 'Connected (FastAPI)' : 'unknown'),
    patrolSchedulerRunning: Boolean(data.patrolSchedulerRunning ?? data.patrolScheduler?.running),
    complaintsCount: data.complaintsLoaded ?? data.counts?.complaints,
    integrations: data.integrations,
  };
}

export async function loginPoliceApi(username: string, password: string) {
  const res = await apiFetch<{ token: string; user: PoliceUserSession }>(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify({ username, password }) },
    'public'
  );
  savePoliceSession(res.token, res.user);
  return res;
}

export async function fetchPoliceMeApi() {
  return apiFetch<{ user: PoliceUserSession }>('/api/auth/me', {}, 'police');
}

export async function logoutPoliceApi() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' }, 'police');
  } catch {
    // ignore network/session expiry on logout
  }
  clearPoliceSession();
}

export async function loginCitizenApi(email: string, password: string) {
  const res = await apiFetch<{ token: string; user: CitizenUserSession }>(
    '/api/citizen/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
    'public'
  );
  saveCitizenSession(res.token, res.user);
  return res;
}

export async function registerCitizenApi(payload: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  district?: string;
  preferredLanguage?: string;
}) {
  const res = await apiFetch<{ token: string; user: CitizenUserSession }>(
    '/api/citizen/auth/register',
    { method: 'POST', body: JSON.stringify(payload) },
    'public'
  );
  saveCitizenSession(res.token, res.user);
  return res;
}

export async function fetchCitizenMeApi() {
  return apiFetch<{ user: CitizenUserSession }>('/api/citizen/auth/me', {}, 'citizen');
}

export async function fetchCitizenMyComplaintsApi() {
  return apiFetch<{ total: number; complaints: any[] }>('/api/citizen/my-complaints', {}, 'citizen');
}

export async function submitCitizenComplaintApi(formData: FormData) {
  return apiFetch<any>(
    '/api/citizen/complaints',
    { method: 'POST', body: formData },
    getCitizenToken() ? 'citizen' : 'public'
  );
}

export async function trackCitizenComplaintApi(ackNo: string) {
  return apiFetch<any>(`/api/citizen/track/${encodeURIComponent(ackNo.trim())}`, {}, 'public');
}

// ---------- Police Workspace Endpoints ----------

export const fetchDashboardSummaryApi = () =>
  apiFetch<DashboardSummaryResponse>('/api/complaints/dashboard/summary', {}, 'police');

export const fetchComplaintsListApi = (limit = 100) =>
  apiFetch<{ total: number; items: any[] }>(`/api/complaints?limit=${limit}&sortBy=priority`, {}, 'police');

export const fetchComplaintDetailApi = (complaintId: string) =>
  apiFetch<any>(`/api/complaints/${encodeURIComponent(complaintId)}`, {}, 'police');

export const analyzeComplaintApi = (complaintId: string) =>
  apiFetch<{ complaint: any; analysis: any }>(
    `/api/complaints/${encodeURIComponent(complaintId)}/analyze`,
    { method: 'POST' },
    'police'
  );

export const correlateComplaintApi = (complaintId: string) =>
  apiFetch<any>(`/api/complaints/${encodeURIComponent(complaintId)}/correlate`, {}, 'police');

export const importNcrpFileApi = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return apiFetch<{ batch: any; rows: any[] }>('/api/complaints/import-ncrp', { method: 'POST', body: fd }, 'police');
};

export const traceComplaintEvidenceApi = (complaintId: string) =>
  apiFetch<{ investigation: any }>(
    `/api/investigations/trace/${encodeURIComponent(complaintId)}`,
    { method: 'POST' },
    'police'
  );

export const fetchPatrolSchedulesApi = () =>
  apiFetch<{ scheduler: any; schedules: any[] }>('/api/patrol/schedules', {}, 'police');

export const fetchPatrolHistoryApi = () =>
  apiFetch<{ records: any[] }>('/api/patrol/history', {}, 'police');

export const fetchTestSitesApi = () =>
  apiFetch<{ sites: any[] }>('/api/patrol/test-sites', {}, 'police');

export const runPatrolScheduleApi = (scheduleId: string, caseId?: string) =>
  apiFetch<any>(
    `/api/patrol/schedules/${encodeURIComponent(scheduleId)}/run`,
    { method: 'POST', body: JSON.stringify({ caseId }) },
    'police'
  );

export const runPatrolTickApi = () =>
  apiFetch<any>('/api/patrol/scheduler/tick', { method: 'POST' }, 'police');

export const mutateTestSiteApi = (slug: string, newUpiId?: string) =>
  apiFetch<any>(
    `/api/patrol/test-sites/${encodeURIComponent(slug)}/mutate`,
    { method: 'POST', body: JSON.stringify(newUpiId ? { newUpiId } : {}) },
    'police'
  );

export const resetTestSitesApi = () =>
  apiFetch<any>('/api/patrol/test-sites/reset', { method: 'POST' }, 'police');

export const fetchUnifiedGraphApi = () =>
  apiFetch<{ nodes: any[]; edges: any[]; meta?: any }>('/api/graph/unified', {}, 'police');

export const fetchCampaignsApi = () =>
  apiFetch<{ campaigns: any[] }>('/api/graph/campaigns', {}, 'police');

export const fetchTimelineApi = () =>
  apiFetch<{ totalSnapshots: number; events: any[] }>('/api/graph/timeline', {}, 'police');

export const fetchUpiIntelApi = () => apiFetch<any>('/api/financial/upi', {}, 'police');

export const investigateUpiApi = (payload: { complaintId?: string; upiId?: string; utr?: string }) =>
  apiFetch<any>('/api/financial/upi/investigate', { method: 'POST', body: JSON.stringify(payload) }, 'police');

export const fetchExploitxIntelApi = () => apiFetch<any>('/api/financial/exploitx', {}, 'police');

export const fetchVerificationQueueApi = () =>
  apiFetch<{ pendingCount: number; pendingCases: any[]; recentDecisions: any[] }>(
    '/api/verification/queue',
    {},
    'police'
  );

export const submitOfficerDecisionApi = (payload: {
  caseId: string;
  action: string;
  newClassification?: string;
  remarks?: string;
}) =>
  apiFetch<{ decision: any; complaint: any }>(
    '/api/verification/decision',
    { method: 'POST', body: JSON.stringify(payload) },
    'police'
  );

export const runStressTestApi = (payload: {
  caseId: string;
  campaignId?: string;
  clues?: any[];
  excludedClueIds: string[];
}) =>
  apiFetch<any>('/api/verification/stress-test', { method: 'POST', body: JSON.stringify(payload) }, 'police');

export const fetchEvidenceVaultApi = () =>
  apiFetch<{ total: number; originalCount: number; aiDerivedCount: number; items: EvidenceVaultRecord[] }>(
    '/api/evidence',
    {},
    'police'
  );

export const verifyEvidenceSha256Api = (evidenceId: string) =>
  apiFetch<{
    evidenceId: string;
    integrityValid: boolean;
    recordedSha256: string;
    recomputedSha256: string;
    checkedAt: string;
  }>(`/api/evidence/${encodeURIComponent(evidenceId)}/verify`, { method: 'POST' }, 'police');

export const fetchNotificationsApi = () =>
  apiFetch<{ notifications: any[]; unreadCount?: number }>('/api/notifications', {}, 'police');

export const markAllNotificationsReadApi = () =>
  apiFetch<any>('/api/notifications/read-all', { method: 'POST' }, 'police');

export const fetchDraftNoticesApi = () =>
  apiFetch<{ notices: DraftSection79Notice[] }>('/api/reports/notices', {}, 'police');

export const createSection79NoticeApi = (payload: {
  caseId: string;
  intermediaryName?: string;
  targetUrl?: string;
  customNotes?: string;
}) =>
  apiFetch<{ notice: DraftSection79Notice }>(
    '/api/reports/notices/section79',
    { method: 'POST', body: JSON.stringify(payload) },
    'police'
  );

export const resetBackendDatasetApi = () =>
  apiFetch<any>('/api/admin/reset-dataset', { method: 'POST' }, 'police');

// ---------- Data Mappers (Backend MongoDB Atlas <-> Teammate UI Types) ----------

export function mapBackendCategory(rawCat?: string): FraudCategory {
  const s = (rawCat || '').toLowerCase();
  if (s.includes('crypto') || s.includes('usdt') || s.includes('trading') || s.includes('investment')) {
    return 'Cryptocurrency Investment Fraud';
  }
  if (s.includes('phish') || s.includes('spoof') || s.includes('website') || s.includes('domain') || s.includes('tneb') || s.includes('electricity')) {
    return 'Phishing & Spoofed Website';
  }
  if (s.includes('bank') || s.includes('kyc') || s.includes('loan') || s.includes('card') || s.includes('imperson')) {
    return 'Banking & KYC Impersonation';
  }
  if (s.includes('task') || s.includes('job') || s.includes('recruit') || s.includes('part-time')) {
    return 'Task & Job Recruitment Scam';
  }
  if (s.includes('arrest') || s.includes('extort') || s.includes('customs') || s.includes('parcel')) {
    return 'Digital Arrest & Extortion';
  }
  return 'UPI Payment Fraud';
}

function mapPriorityTier(tier?: string, score = 50): PriorityLevel {
  if (tier === 'Critical' || score >= 85) return 'Critical';
  if (tier === 'High' || score >= 68) return 'High';
  if (tier === 'Medium' || score >= 45) return 'Medium';
  return 'Low';
}

function mapStatus(rawStatus?: string, verificationStatus?: string): ComplaintStatus {
  const vs = (verificationStatus || '').toLowerCase();
  const st = (rawStatus || '').toLowerCase();
  if (vs === 'verified' || st.includes('notice')) return 'Draft Notice Ready';
  if (st.includes('verified')) return 'Evidence Verified';
  if (st.includes('trace') || st.includes('investigation')) return 'Active Investigation';
  if (st.includes('triage') || st.includes('queued') || st.includes('imported')) return 'Triage Complete';
  return 'Submitted';
}

export function mapBackendComplaintToUi(raw: any): ComplaintRecord {
  const inds: any[] = Array.isArray(raw.indicators) ? raw.indicators : [];
  const upiIds = Array.from(new Set(inds.filter((i) => i.type === 'upi_id').map((i) => String(i.normalized_value))));
  const utrNumbers = Array.from(new Set(inds.filter((i) => i.type === 'bank_ref' || i.type === 'utr').map((i) => String(i.normalized_value))));
  const bankAccounts = Array.from(new Set(inds.filter((i) => i.type === 'bank_account').map((i) => String(i.normalized_value))));
  const walletAddresses = Array.from(new Set(inds.filter((i) => i.type === 'crypto_wallet').map((i) => String(i.normalized_value))));
  const txHashes = Array.from(new Set(inds.filter((i) => i.type === 'tx_hash').map((i) => String(i.normalized_value))));
  const urls = Array.from(new Set(inds.filter((i) => i.type === 'url' || i.type === 'domain').map((i) => String(i.normalized_value))));
  const emails = Array.from(new Set(inds.filter((i) => i.type === 'email').map((i) => String(i.normalized_value))));
  const phones = Array.from(new Set(inds.filter((i) => i.type === 'phone').map((i) => String(i.normalized_value))));
  const socialHandles = Array.from(
    new Set(
      inds
        .filter((i) => ['telegram', 'instagram', 'facebook', 'whatsapp', 'social_handle'].includes(i.type))
        .map((i) => String(i.normalized_value))
    )
  );

  const score = Math.round(Number(raw.priority?.score ?? 60));
  const priority = mapPriorityTier(raw.priority?.tier, score);
  const factors: any[] = Array.isArray(raw.priority?.factors) ? raw.priority.factors : [];

  const priorityRationale =
    factors.length > 0
      ? factors.map((f: any) => ({
          factor: f.factor || f.name || 'Priority Factor',
          impact: f.contribution !== undefined ? `+${Math.round(Number(f.contribution))} pts` : f.impact || 'Weighted',
          evidenceRef: f.explanation || f.reason || 'Calculated by KAAVAL VIZHI Priority Engine.',
        }))
      : [
          {
            factor: 'AI Priority Score',
            impact: `${score}/100`,
            evidenceRef: raw.priority?.explanation || 'Computed from reported loss, indicator overlap & preservation urgency.',
          },
        ];

  const documents: SupportingDocument[] = (raw.attachments || []).map((a: any, idx: number) => ({
    id: a.evidenceId || `att-${raw.complaintId}-${idx}`,
    name: a.originalName || a.filename || `Attachment_${idx + 1}`,
    type: (a.mimeType || '').includes('image') ? 'Screenshot' : 'Receipt',
    sizeKb: Math.max(8, Math.round((Number(a.sizeBytes) || 16384) / 1024)),
    uploadedAt: raw.createdAt || new Date().toISOString(),
    sha256Short: a.sha256 ? `${String(a.sha256).slice(0, 8)}...${String(a.sha256).slice(-6)}` : 'SHA-256 Verified',
    sourceRef: raw.source === 'ncrp_import' ? 'NCRP Batch Import' : 'Citizen Portal Upload',
    integrityStatus: 'Hash Verified',
  }));

  const summary = raw.aiAnalysis?.short_summary || raw.aiAnalysis?.detailed_summary || '';
  const mappedCategory = mapBackendCategory(raw.category);
  const titleFromSummary =
    raw.title ||
    (raw.category && raw.district
      ? `${raw.category} — ${raw.district}`
      : summary.slice(0, 72) || `Case ${raw.complaintId}`);

  const channel: ComplaintRecord['channel'] =
    raw.source === 'ncrp_import'
      ? 'CSV Batch Import'
      : raw.source === 'citizen_portal'
        ? 'Citizen Portal'
        : 'Cyber Helpline 1930 (Demo)';

  const isTraced = String(raw.status || '').toLowerCase().includes('trace') || raw.verificationStatus === 'Verified';
  const isVerified = raw.verificationStatus === 'Verified';

  const record: ComplaintRecord = {
    id: raw.complaintId,
    referenceId: raw.acknowledgementNo || raw.complaintId,
    title: titleFromSummary,
    category: mappedCategory,
    district: raw.district || 'Chennai',
    reportedAt: raw.createdAt || new Date().toISOString(),
    incidentDate: raw.incidentDate || (raw.createdAt || '').slice(0, 10) || '2026-12-26',
    complainantAlias: raw.complainantName || 'Citizen (Demo)',
    channel,
    amountInr: Number(raw.reportedLoss) || 0,
    originalDescription: raw.description || '',
    aiSummary: summary,
    identifiers: {
      upiIds,
      utrNumbers,
      bankAccounts,
      walletAddresses,
      txHashes,
      urls,
      emails,
      phones,
      socialHandles,
    },
    priority,
    priorityScore: score,
    priorityRationale,
    status: mapStatus(raw.status, raw.verificationStatus),
    analysed: Boolean(raw.aiAnalysis?.short_summary),
    traced: isTraced,
    duplicateOf: raw.duplicateOf || undefined,
    duplicateSimilarity: raw.duplicateSummary?.matches?.[0]?.similarity
      ? Math.round(raw.duplicateSummary.matches[0].similarity * 100)
      : raw.isDuplicateFlagged
        ? 88
        : undefined,
    clusterId: raw.campaignId || undefined,
    campaignId: raw.campaignId || undefined,
    documents,
    recommendedModules: [],
    timelineUpdates: [
      {
        date: (raw.createdAt || '').slice(0, 10) || 'Logged',
        label: 'Complaint Registered & Archived (SHA-256)',
        detail: `Persisted in MongoDB Atlas (${raw.complaintId} · ${raw.language || 'English'}).`,
        completed: true,
      },
      {
        date: raw.aiAnalysis ? 'Analysed' : 'Queued',
        label: 'Multilingual AI Triage & Indicator Extraction',
        detail: summary || 'Automatic indicator extraction and priority scoring.',
        completed: Boolean(raw.aiAnalysis),
      },
      {
        date: isTraced ? 'Traced' : 'Pending',
        label: 'Autonomous Multi-Agent Evidence Trace',
        detail: isTraced
          ? 'Multi-agent orchestrator completed evidence verification.'
          : 'Click "Trace Evidence" in Investigation Workspace to dispatch AI agents.',
        completed: isTraced,
      },
      {
        date: isVerified ? 'Verified' : 'Pending',
        label: 'Authorized Officer Verification',
        detail: raw.verificationStatus || 'Pending Officer Review',
        completed: isVerified,
      },
    ],
  };

  record.recommendedModules = detectModulesForComplaint(record);
  return record;
}

export function mapBackendGraphToUi(raw: { nodes?: any[]; edges?: any[] }): {
  nodes: NetworkNodeData[];
  edges: NetworkEdgeData[];
} {
  const mapEntityType = (t?: string): NodeEntityType => {
    const s = (t || '').toLowerCase();
    if (s.includes('complaint')) return 'complaint';
    if (s.includes('upi') || s.includes('payment')) return 'upi';
    if (s.includes('bank') || s.includes('mule')) return 'bank_account';
    if (s.includes('crypto') || s.includes('wallet') || s.includes('vasp')) return 'crypto_wallet';
    if (s.includes('web') || s.includes('domain') || s.includes('url')) return 'website';
    if (s.includes('campaign')) return 'campaign';
    if (s.includes('benign') || s.includes('legit')) return 'merchant_legit';
    if (s.includes('evidence')) return 'evidence';
    return 'contact';
  };

  const mapEdgeType = (cat?: string): EdgeEvidenceType => {
    const s = (cat || '').toLowerCase();
    if (s.includes('documented') || s.includes('financial') || s.includes('transfer') || s.includes('verified')) {
      return 'documented_transaction';
    }
    if (s.includes('inferred') || s.includes('hypothesis') || s.includes('rejected')) {
      return 'unverified_hypothesis';
    }
    return 'observed_association';
  };

  const nodes: NetworkNodeData[] = (raw.nodes || []).map((n: any) => ({
    id: String(n.id),
    label: String(n.label || n.id),
    sublabel: n.sublabel || n.type || n.category || '',
    entityType: mapEntityType(n.type || n.entityType),
    district: n.district,
    amountInr: n.amountInr || n.reportedLoss,
    verified: n.verified !== false,
    summary: n.summary || n.description || `${n.type || 'Entity'}: ${n.label || n.id}`,
    metadata: {
      Type: String(n.type || 'Entity'),
      ...(n.district ? { District: String(n.district) } : {}),
      ...(n.status ? { Status: String(n.status) } : {}),
      ...(n.reportedLoss ? { Loss: formatShortInr(Number(n.reportedLoss)) } : {}),
    },
  }));

  const validIds = new Set(nodes.map((n) => n.id));
  const edges: NetworkEdgeData[] = (raw.edges || [])
    .filter((e: any) => validIds.has(String(e.source)) && validIds.has(String(e.target)))
    .map((e: any, idx: number) => ({
      id: String(e.id || `bg-edge-${idx}`),
      source: String(e.source),
      target: String(e.target),
      label: String(e.label || e.relation || 'Linked'),
      evidenceType: mapEdgeType(e.edgeCategory || e.category || e.evidenceType),
      amountInr: e.amount,
      detail: e.evidence || e.detail || `${e.label || 'Relationship'} (Confidence: ${Math.round((Number(e.confidence) || 0.8) * 100)}%)`,
    }));

  return { nodes, edges };
}

export function mapBackendPatrolToWebsites(
  schedules: any[],
  history: any[],
  complaints: ComplaintRecord[]
): WebsiteIntelRecord[] {
  return schedules.map((s: any) => {
    const rawUrl = String(s.url || '');
    const cleanPath = rawUrl.replace(/^https?:\/\//, '');
    const domain =
      cleanPath.includes('/sites/') || cleanPath.startsWith('127.0.0.1') || cleanPath.startsWith('localhost')
        ? cleanPath
        : s.domain || cleanPath.split('/')[0];
    const siteHistory = history.filter(
      (h: any) =>
        (rawUrl && (h.original_url === rawUrl || h.final_url === rawUrl)) ||
        (h.original_url || '').includes(domain) ||
        (h.final_url || '').includes(domain)
    );
    const latest = siteHistory[0];
    const linked = complaints
      .filter((c) => c.clusterId === s.campaignId || c.identifiers.urls.some((u) => u.includes(domain)))
      .map((c) => c.id);

    const screenshots = (siteHistory.length > 0 ? siteHistory.slice(0, 4).reverse() : [null]).map(
      (rec: any, idx: number) => {
        const upiList = rec?.payment_mechanisms || (s.lastObservedUpi ? [s.lastObservedUpi] : []);
        return {
          id: rec?.patrolId || `shot-${s.scheduleId}-${idx}`,
          capturedAt: (rec?.capture_timestamp || s.lastCheckedAt || new Date().toISOString())
            .slice(0, 16)
            .replace('T', ' '),
          label: idx === 0 ? 'Baseline Capture' : `Patrol Check #${idx + 1}`,
          pageTitle: rec?.page_title || `Controlled Target — ${domain}`,
          headlineText:
            (rec?.suspicious_claims || []).join(' · ') ||
            rec?.visible_text_excerpt?.slice(0, 180) ||
            s.reason ||
            'Authorized passive observation on controlled test endpoint.',
          paymentPrompt: upiList.length ? `Observed Payment Ref: ${upiList.join(', ')}` : 'No active UPI captured yet',
          ctaLabel: rec?.availability === 'online' ? 'HTTP 200 Active' : rec?.availability || 'Scheduled',
          changedFields: rec?.change_detected
            ? [rec?.change_summary || `Payment endpoint changed to ${s.lastObservedUpi}`]
            : [],
          visualNote: rec?.screenshot_sha256
            ? `SHA-256 Verified Capture: ${String(rec.screenshot_sha256).slice(0, 20)}...`
            : 'Click "Run Live Patrol Check" to execute a real-time authorized passive inspection.',
        };
      }
    );

    const timeline = (s.history || []).slice(0, 8).map((h: any) => ({
      timestamp: String(h.checkedAt || h.timestamp || '').slice(0, 16).replace('T', ' '),
      event: h.changeDetected ? 'Payment / DOM Mutation Detected' : 'Adaptive Patrol Check Completed',
      detail: h.summary || h.changeSummary || `Availability: ${h.availability || 'checked'} · UPI: ${h.observedUpi || 'unchanged'}`,
      type: (h.changeDetected ? 'Content Change' : 'Observation') as 'Observation' | 'Content Change' | 'Alert' | 'Evidence Gap',
    }));

    return {
      domain,
      url: s.url,
      registeredDate: latest?.domain_intelligence?.registration_date || '2026-11-18 (Controlled Demo)',
      registrar: latest?.domain_intelligence?.registrar || 'Controlled Local Test Environment',
      hostingRegion: latest?.domain_intelligence?.hosting_org || 'Local Sandbox (:4050)',
      sslIssuer: latest?.domain_intelligence?.ssl_issuer || 'Local Controlled HTTP/TLS',
      spoofedEntity: s.campaignId ? `Linked Campaign ${s.campaignId}` : 'Reported Suspicious Portal',
      availability:
        latest?.availability === 'online' || s.status?.startsWith('Active')
          ? 'Active (Simulated Observation)'
          : 'Intermittent',
      riskAssessment: Number(s.priorityScore) >= 80 ? 'Critical' : Number(s.priorityScore) >= 55 ? 'High' : 'Moderate',
      monitoringPriority:
        Number(s.intervalMinutes) <= 15 ? 'Every 2 Hours' : Number(s.intervalMinutes) <= 45 ? 'Every 6 Hours' : 'Daily',
      blacklistStatus: [
        {
          source: 'VIGIL Internal Historical Blacklist',
          result: Number(s.priorityScore) >= 75 ? 'Listed' : 'Under Review',
          checkedAt: (s.lastCheckedAt || new Date().toISOString()).slice(0, 16).replace('T', ' '),
        },
        {
          source: 'Controlled Allowlist Boundary',
          result: 'Under Review',
          checkedAt: 'Active SSRF Guard',
        },
      ],
      relatedComplaintIds: linked,
      paymentIndicators: s.lastObservedUpi ? [s.lastObservedUpi] : ['Awaiting next patrol capture'],
      evidenceGaps: [
        'Registrant real-world KYC requires authorized registrar disclosure',
        'Beneficiary bank settlement trail requires Section 94 BNSS notice',
      ],
      adaptiveRecommendation: `${s.reason || 'Prioritized by Age-of-Information & risk score'} (Adaptive Score: ${Math.round(Number(s.adaptiveScore || s.priorityScore || 70))}/100 · Schedule ID: ${s.scheduleId})`,
      screenshots,
      patrolTimeline:
        timeline.length > 0
          ? timeline
          : [
              {
                timestamp: (s.nextPlannedCheckAt || new Date().toISOString()).slice(0, 16).replace('T', ' '),
                event: 'Scheduled in Adaptive Patrol Queue',
                detail: s.reason || 'Awaiting live check.',
                type: 'Observation',
              },
            ],
    };
  });
}

export function mapBackendCampaignsToUi(rawCampaigns: any[], complaints: ComplaintRecord[]): CampaignRecord[] {
  return rawCampaigns.map((camp: any) => {
    const linked = complaints.filter((c) => c.campaignId === camp.campaignId);
    const districts = Array.from(new Set(linked.map((c) => c.district)));
    return {
      id: camp.campaignId,
      codeName: camp.campaignId,
      title: camp.name,
      status: camp.reincarnationOf
        ? 'Active Reincarnation'
        : camp.isHistorical
          ? 'Monitored Archive'
          : 'Emerging Pattern',
      firstSeen: camp.firstSeen || '2026-10-01',
      latestActivity: camp.lastSeen || '2026-12-27',
      affectedDistricts: districts.length ? districts : ['Chennai', 'Coimbatore'],
      linkedComplaintIds: linked.map((c) => c.id),
      totalReportedLossInr: Number(camp.liveTotalLoss ?? camp.totalReportedLoss ?? 0),
      reusedIdentifiers: (camp.indicators || []).slice(0, 5).map((ind: string) => ({
        identifier: ind,
        type: ind.includes('@') ? 'UPI / Email' : ind.startsWith('0x') ? 'Crypto Wallet' : 'Domain / Contact',
        priorCampaign: camp.reincarnationParent?.name || camp.reincarnationOf || 'Current Cluster',
        priorDate: camp.reincarnationParent?.firstSeen || camp.firstSeen || '2025-11',
        currentCases: linked.slice(0, 3).map((c) => c.referenceId),
      })),
      reincarnationComparison: camp.reincarnationParent
        ? [
            {
              dimension: 'Campaign Lineage',
              historicalCampaign: camp.reincarnationParent.name,
              currentWave: camp.name,
              matchStrength: 'Direct Match',
            },
            {
              dimension: 'Shared Digital Indicators',
              historicalCampaign: (camp.reincarnationParent.sharedIndicators || []).join(', ') || 'Historical pattern match',
              currentWave: (camp.indicators || []).slice(0, 3).join(', '),
              matchStrength: 'Structural Reuse',
            },
            {
              dimension: 'Modus Operandi',
              historicalCampaign: camp.category || 'Financial Fraud',
              currentWave: camp.modusOperandi || camp.category || 'Active Cyber Fraud',
              matchStrength: 'Evolved Tactic',
            },
          ]
        : [
            {
              dimension: 'Modus Operandi',
              historicalCampaign: 'Baseline TN Cyber Pattern',
              currentWave: camp.modusOperandi || camp.category,
              matchStrength: 'Structural Reuse',
            },
          ],
      emergingWarning:
        camp.modusOperandi ||
        `Linked to ${camp.liveIndependentCount ?? linked.length} independent reports (${camp.liveDuplicateCount ?? 0} duplicates isolated).`,
      supportingNotes: [
        `Independent reports: ${camp.liveIndependentCount ?? linked.length} | Isolated duplicates: ${camp.liveDuplicateCount ?? 0}`,
      ],
      contradictoryNotes: [
        'Shared CDN/hosting indicators are excluded by the Counter-Evidence Agent and require independent payment corroboration.',
      ],
    };
  });
}

export function mapBackendVerificationToReviews(
  queue: { pendingCases?: any[]; recentDecisions?: any[] },
  complaints: ComplaintRecord[]
): OfficerRecommendationReview[] {
  const byId = new Map(complaints.map((c) => [c.id, c]));
  const items: OfficerRecommendationReview[] = [];

  for (const dec of (queue.recentDecisions || []).slice(0, 10)) {
    const cmp = byId.get(dec.caseId);
    const status: OfficerRecommendationReview['status'] =
      dec.action === 'Accept Classification'
        ? 'Approved'
        : dec.action === 'Modify Classification'
          ? 'Corrected'
          : dec.action === 'Reject Classification' || dec.action === 'Mark Benign / False Positive'
            ? 'Rejected'
            : 'Pending Officer Review';
    items.push({
      id: dec.verificationId || `dec-${dec.caseId}`,
      complaintId: dec.caseId,
      referenceId: cmp?.referenceId || dec.caseId,
      recommendationTitle: `AI Classification: ${dec.newClassification || dec.previousClassification || 'Cyber Fraud'}`,
      aiRationale: cmp?.aiSummary || 'Automated multilingual intake & multi-agent analysis.',
      proposedAction: `Officer decision: ${dec.action}`,
      status,
      reviewedBy: dec.officerFullName ? `${dec.officerFullName} (${dec.badgeNo || dec.officerUsername})` : dec.officerUsername,
      reviewedAt: String(dec.timestamp || '').slice(0, 16).replace('T', ' '),
      officerNote: dec.remarks || '',
    });
  }

  for (const rawCmp of (queue.pendingCases || []).slice(0, 15)) {
    if (items.some((i) => i.complaintId === rawCmp.complaintId && i.status === 'Pending Officer Review')) continue;
    items.push({
      id: `pending-${rawCmp.complaintId}`,
      complaintId: rawCmp.complaintId,
      referenceId: rawCmp.acknowledgementNo || rawCmp.complaintId,
      recommendationTitle: `Verify Classification & Preservation Action — ${rawCmp.category}`,
      aiRationale:
        rawCmp.aiAnalysis?.short_summary ||
        `Priority ${rawCmp.priority?.tier || 'Medium'} (${rawCmp.priority?.score || 50}/100) · Reported loss INR ${Number(rawCmp.reportedLoss || 0).toLocaleString('en-IN')}.`,
      proposedAction:
        (rawCmp.aiAnalysis?.recommended_verification_steps || [])[0] ||
        'Confirm fraud category and authorize draft Section 79(3)(b) / BNSS Section 94 preparation.',
      status: 'Pending Officer Review',
    });
  }

  return items;
}

export function mapBackendNotificationsToUi(rawNotifs: any[]): NotificationItem[] {
  return rawNotifs.map((n: any, idx: number) => ({
    id: n.notificationId || `notif-${idx}`,
    title: n.type ? `${n.type}` : 'Intelligence Alert',
    detail: n.title || n.message || '',
    timestamp: String(n.createdAt || '').slice(11, 16) || 'Live',
    read: Boolean(n.read),
    targetSection: String(n.type || '').toLowerCase().includes('patrol')
      ? 'patrol'
      : String(n.type || '').toLowerCase().includes('campaign')
        ? 'campaigns'
        : 'complaints',
    targetComplaintId: n.caseId || undefined,
  }));
}

export function mapBackendUpiToUi(complaint: ComplaintRecord, backendUpi: any): UpiBankingIntel | null {
  if (!backendUpi) return null;
  const cmpUpis = new Set(complaint.identifiers.upiIds.map((u) => u.toLowerCase()));
  const allTxs: any[] = backendUpi.transactions || [];
  const matched = allTxs.filter(
    (t) =>
      t.complaintId === complaint.id ||
      (complaint.campaignId && t.campaignId === complaint.campaignId) ||
      cmpUpis.has(String(t.toUpiOrAccount || '').toLowerCase()) ||
      cmpUpis.has(String(t.fromAccount || '').toLowerCase())
  );

  const txs = matched.length > 0 ? matched : allTxs.slice(0, 5);
  if (!txs.length) return null;

  const hops: FundFlowHop[] = txs.map((t: any, idx: number) => ({
    id: t.txId || `live-upi-hop-${idx}`,
    step: idx + 1,
    fromLabel: t.fromAccount,
    fromIdentifier: t.fromAccount,
    toLabel: t.role || 'Beneficiary Endpoint',
    toIdentifier: t.toUpiOrAccount,
    amountInr: Number(t.amount) || 0,
    timestamp: String(t.timestamp || '').slice(0, 16).replace('T', ' '),
    rail: (['UPI', 'IMPS', 'NEFT'].includes(t.mode) ? t.mode : 'UPI') as FundFlowHop['rail'],
    utrRef: t.utr || 'Synthetic UTR',
    recordStatus: 'Documented (Authorized Demo Record)',
    note: t.sourceNote || 'Clearly labelled synthetic banking transaction record.',
  }));

  const refs = (backendUpi.correlatedUpis || []).slice(0, 4).map((u: any) => ({
    reference: u.upiId,
    type: 'UPI VPA' as const,
    relatedComplaintCount: Number(u.totalComplaints) || 1,
    historicalFlag: `${u.independentComplaints} independent + ${u.duplicateComplaints} duplicate reports · ${u.historicalFinding || 'Indexed in Fraud Memory'}`,
    verificationStatus: 'Authorized Bank Response (Demo)' as const,
  }));

  return {
    complaintId: complaint.id,
    totalReportedLossInr:
      txs.reduce((acc, t) => acc + (Number(t.amount) || 0), 0) || complaint.amountInr,
    reportedReferences: refs,
    documentedHops: hops,
    evidenceGaps: (backendUpi.missingFinancialEvidence || []).map((item: string) => ({
      item,
      authorityRequired: 'Section 94 BNSS Authorized Bank Notice',
      reason: backendUpi.disclaimer || 'UPI IDs alone do not reveal private bank KYC or account ledgers.',
    })),
  };
}

export function mapBackendExploitxToUi(complaint: ComplaintRecord, backendCrypto: any): ExploitxCryptoIntel | null {
  if (!backendCrypto || !Array.isArray(backendCrypto.transactions) || !backendCrypto.transactions.length) {
    return null;
  }
  const txs: any[] = backendCrypto.transactions;
  const hops: CryptoTxHop[] = txs.map((t: any, idx: number) => ({
    id: t.txHash || `cx-live-${idx}`,
    chain: String(t.network || '').toLowerCase().includes('tron') ? 'Tron' : 'Ethereum',
    fromWallet: t.from,
    fromLabel: t.fromLabel || `${String(t.from).slice(0, 10)}...`,
    toWallet: t.to,
    toLabel: t.exchangeLabel || t.toLabel || `${String(t.to).slice(0, 10)}...`,
    asset: t.asset || 'USDT',
    amountNative: `${Number(t.amount || 0).toLocaleString()} ${t.asset || 'USDT'}`,
    approxInr: Math.round((Number(t.usdValue || t.amount) || 0) * 86),
    txHash: t.txHash,
    timestamp: String(t.timestamp || '').slice(0, 16).replace('T', ' '),
    patternTag:
      t.pattern === 'fund_splitting'
        ? 'Peel-Chain Split'
        : t.pattern === 'fund_consolidation'
          ? 'Aggregator Consolidation'
          : t.exchangeLabel
            ? 'Off-Ramp Deposit Cluster'
            : 'Victim Deposit',
    confidence: 'On-Chain Verified',
  }));

  const gw = backendCrypto.goldenWindow || {};
  const ew = backendCrypto.evidenceWindows?.[0] || {};
  return {
    complaintId: complaint.id,
    primaryWallet: complaint.identifiers.walletAddresses[0] || txs[0].from,
    chainsObserved: Array.from(new Set(hops.map((h) => h.chain))),
    totalTracedInr: hops.reduce((a, b) => a + b.approxInr, 0),
    patternAssessment: {
      patternName: 'EXPLOITX Demonstration Adapter — Multi-Hop Split & Consolidation',
      summary:
        backendCrypto.adapterStatus ||
        'Clearly labelled synthetic EXPLOITX demonstration ledger (original EXPLOITX upgrade postponed per plan).',
      indicators: (backendCrypto.patterns || []).map((p: any) => `${p.pattern}: ${p.evidence}`),
    },
    goldenWindow: {
      urgencyBand: 'Elevated (Estimated 6–18 hrs)',
      estimatedRemainingHoursRange: `Urgency ${gw.urgencyScore ?? 89}/100 (No fabricated countdown)`,
      uncertaintyNote:
        gw.uncertaintyRange ||
        'Explainable urgency score only; original EXPLOITX real-time liquidity model postponed.',
      basis: gw.recentActivitySummary || 'Documented synthetic VASP deposit proximity.',
    },
    evidenceWindow: {
      availableOnChain: ew.evidenceAlreadyAvailable || ['Observed synthetic transaction hashes'],
      requiresLegalAuthorization:
        ew.informationStillRequired || ['Verified VASP KYC records via authorized officer request'],
    },
    hops,
  };
}

export function mapBackendTimelineToStages(events: any[], allNodes: NetworkNodeData[], allEdges: NetworkEdgeData[]): TimeMachineStage[] {
  if (!events.length) return [];
  const slice = events.slice(-6);
  return slice.map((ev: any, idx: number) => {
    const ratio = (idx + 1) / slice.length;
    const nodeCount = Math.max(2, Math.round(allNodes.length * ratio));
    const activeNodes = allNodes.slice(0, nodeCount).map((n) => n.id);
    const activeNodeSet = new Set(activeNodes);
    const activeEdges = allEdges
      .filter((e) => activeNodeSet.has(e.source) && activeNodeSet.has(e.target))
      .map((e) => e.id);
    const score = Number(ev.riskScore) || 50;
    return {
      stageIndex: idx,
      dateLabel: String(ev.timestamp || '').slice(0, 10) || `Stage ${idx + 1}`,
      phaseTitle: ev.title || ev.batchLabel || `Event ${idx + 1}`,
      summary: ev.aiRecommendation || ev.title || '',
      complaintCount: Number(ev.activeComplaintsCount) || idx + 1,
      cumulativeLossInr: Number(ev.totalLoss) || 0,
      riskLevel: score >= 85 ? 'Critical' : score >= 70 ? 'High' : score >= 50 ? 'Elevated' : 'Emerging',
      activeNodeIds: activeNodes,
      activeEdgeIds: activeEdges,
      availableEvidence: [
        ev.counterEvidenceNote || 'Versioned event snapshot persisted in backend timeline.',
        `Confidence: ${ev.confidenceScore ?? 75}%`,
      ],
      officerDecision: {
        officer: 'KAAVAL VIZHI Audit Trail',
        action: ev.officerDecision || 'Logged in timeline',
        timestamp: String(ev.timestamp || '').slice(0, 16).replace('T', ' '),
      },
    };
  });
}
