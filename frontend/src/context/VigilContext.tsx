import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  AppView,
  CampaignRecord,
  ComplaintRecord,
  CounterEvidenceCase,
  FraudCategory,
  NetworkEdgeData,
  NetworkNodeData,
  NotificationItem,
  OfficerRecommendationReview,
  PoliceSection,
  TimeMachineStage,
  WebsiteIntelRecord,
} from '../types/vigil';
import {
  CAMPAIGN_RECORDS,
  COUNTER_EVIDENCE_CASES,
  CYBER_PATROL_WEBSITES,
  TIME_MACHINE_STAGES,
  UNIFIED_NETWORK_EDGES,
  UNIFIED_NETWORK_NODES,
} from '../data/syntheticDataset';
import {
  analyzeComplaintApi,
  BackendHealthStatus,
  CitizenUserSession,
  clearCitizenSession,
  clearPoliceSession,
  correlateComplaintApi,
  createSection79NoticeApi,
  DashboardSummaryResponse,
  downloadPoliceBlob,
  DraftSection79Notice,
  EvidenceVaultRecord,
  fetchCampaignsApi,
  fetchCitizenMeApi,
  fetchCitizenMyComplaintsApi,
  fetchComplaintsListApi,
  fetchDashboardSummaryApi,
  fetchDraftNoticesApi,
  fetchEvidenceVaultApi,
  fetchExploitxIntelApi,
  fetchNotificationsApi,
  fetchPatrolHistoryApi,
  fetchPatrolSchedulesApi,
  fetchPoliceMeApi,
  fetchSystemHealth,
  fetchTestSitesApi,
  fetchTimelineApi,
  fetchUnifiedGraphApi,
  fetchUpiIntelApi,
  fetchVerificationQueueApi,
  getCitizenToken,
  getPoliceToken,
  getStoredCitizenUser,
  getStoredPoliceUser,
  importNcrpFileApi,
  loginCitizenApi,
  loginPoliceApi,
  logoutPoliceApi,
  mapBackendCampaignsToUi,
  mapBackendCategory,
  mapBackendComplaintToUi,
  mapBackendGraphToUi,
  mapBackendNotificationsToUi,
  mapBackendPatrolToWebsites,
  mapBackendTimelineToStages,
  mapBackendVerificationToReviews,
  markAllNotificationsReadApi,
  mutateTestSiteApi,
  PoliceUserSession,
  registerCitizenApi,
  resetBackendDatasetApi,
  resetTestSitesApi,
  runPatrolScheduleApi,
  runPatrolTickApi,
  runStressTestApi,
  SOCKET_BASE_URL,
  submitCitizenComplaintApi,
  submitOfficerDecisionApi,
  traceComplaintEvidenceApi,
  trackCitizenComplaintApi,
  verifyEvidenceSha256Api,
} from '../services/liveBackend';
import { detectModulesForComplaint } from '../services/apiAdapter';

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface CitizenSubmissionInput {
  title: string;
  category: FraudCategory;
  district: string;
  incidentDate: string;
  complainantAlias: string;
  amountInr: number;
  description: string;
  language?: string;
  paymentMethod?: string;
  upiId?: string;
  utrNumber?: string;
  bankAccount?: string;
  walletAddress?: string;
  txHash?: string;
  suspiciousUrl?: string;
  suspiciousEmail?: string;
  suspiciousPhone?: string;
  socialHandle?: string;
  uploadedFiles: { name: string; sizeKb: number; file?: File }[];
}

export interface LiveAgentStepEvent {
  investigationId?: string;
  complaintId?: string;
  step: string;
  status: string;
  detail: string;
  timestamp: string;
}

interface VigilContextValue {
  view: AppView;
  setView: (v: AppView) => void;
  policeSection: PoliceSection;
  setPoliceSection: (s: PoliceSection) => void;
  selectedComplaintId: string;
  setSelectedComplaintId: (id: string) => void;
  selectedDistrict: string | null;
  setSelectedDistrict: (d: string | null) => void;
  networkFocusNodeId: string | null;
  setNetworkFocusNodeId: (id: string | null) => void;

  // Auth & Live Backend Status
  policeUser: PoliceUserSession | null;
  citizenUser: CitizenUserSession | null;
  citizenMyComplaints: any[];
  backendHealth: BackendHealthStatus | null;
  dashboardSummary: DashboardSummaryResponse | null;
  isSyncingPoliceData: boolean;
  socketConnected: boolean;

  // Core Intelligence State (Hydrated from MongoDB Atlas)
  complaints: ComplaintRecord[];
  websites: WebsiteIntelRecord[];
  rawPatrolSchedules: any[];
  testSites: any[];
  campaigns: CampaignRecord[];
  counterEvidenceCases: CounterEvidenceCase[];
  networkNodes: NetworkNodeData[];
  networkEdges: NetworkEdgeData[];
  reviews: OfficerRecommendationReview[];
  evidenceVault: EvidenceVaultRecord[];
  draftNotices: DraftSection79Notice[];
  notifications: NotificationItem[];
  backendUpiIntel: any;
  backendExploitxIntel: any;
  timeMachineStages: TimeMachineStage[];
  investigationsByComplaint: Record<string, any>;
  correlationsByComplaint: Record<string, any>;
  liveAgentSteps: LiveAgentStepEvent[];
  toasts: ToastMessage[];

  // Actions
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  refreshPoliceWorkspace: () => Promise<void>;
  refreshCitizenComplaints: () => Promise<void>;

  loginPolice: (username: string, password: string) => Promise<void>;
  logoutPolice: () => Promise<void>;
  loginCitizen: (email: string, password: string) => Promise<void>;
  registerCitizen: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    district?: string;
    preferredLanguage?: string;
  }) => Promise<void>;
  logoutCitizen: () => void;

  submitCitizenComplaint: (input: CitizenSubmissionInput) => Promise<ComplaintRecord>;
  trackCitizenComplaint: (ackNo: string) => Promise<any>;
  importCsvComplaints: (csvText: string, filename?: string) => Promise<number>;
  importNcrpFile: (file: File) => Promise<number>;
  runComplaintAnalysis: (targetIds?: string[]) => Promise<void>;
  traceComplaintEvidence: (complaintId: string) => Promise<any>;
  markComplaintTraced: (complaintId: string) => void;

  runLivePatrolSchedule: (scheduleId: string, caseId?: string) => Promise<any>;
  runLivePatrolTick: () => Promise<any>;
  mutateControlledTestSite: (slug: string, newUpiId?: string) => Promise<any>;
  resetControlledTestSites: () => Promise<void>;

  runLiveStressTest: (payload: {
    caseId: string;
    campaignId?: string;
    clues?: any[];
    excludedClueIds: string[];
  }) => Promise<any>;

  updateReviewDecision: (
    reviewId: string,
    decision: 'Approved' | 'Rejected' | 'Corrected',
    officerNote: string,
    correctedText?: string
  ) => Promise<void>;
  verifyEvidenceSha256: (evidenceId: string) => Promise<any>;
  downloadCaseReport: (complaintId: string, format: 'pdf' | 'xlsx' | 'csv') => Promise<string>;
  createAndExportSection79Notice: (
    caseId: string,
    format: 'docx' | 'pdf',
    intermediaryName?: string,
    customNotes?: string
  ) => Promise<string>;

  markAllNotificationsRead: () => Promise<void>;
  openComplaintInWorkspace: (complaintId: string) => void;
  exploreNetworkFromLanding: (focusNodeId?: string | null) => void;
  resetDemoState: () => Promise<void>;
}

const VigilContext = createContext<VigilContextValue | null>(null);

export const VigilProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [view, setView] = useState<AppView>('landing');
  const [policeSection, setPoliceSection] = useState<PoliceSection>('command');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string>('');
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [networkFocusNodeId, setNetworkFocusNodeId] = useState<string | null>(null);

  const [policeUser, setPoliceUser] = useState<PoliceUserSession | null>(() =>
    getPoliceToken() ? getStoredPoliceUser() : null
  );
  const [citizenUser, setCitizenUser] = useState<CitizenUserSession | null>(() =>
    getCitizenToken() ? getStoredCitizenUser() : null
  );
  const [citizenMyComplaints, setCitizenMyComplaints] = useState<any[]>([]);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummaryResponse | null>(null);
  const [isSyncingPoliceData, setIsSyncingPoliceData] = useState<boolean>(false);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [websites, setWebsites] = useState<WebsiteIntelRecord[]>(CYBER_PATROL_WEBSITES);
  const [rawPatrolSchedules, setRawPatrolSchedules] = useState<any[]>([]);
  const [testSites, setTestSites] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(CAMPAIGN_RECORDS);
  const [reviews, setReviews] = useState<OfficerRecommendationReview[]>([]);
  const [evidenceVault, setEvidenceVault] = useState<EvidenceVaultRecord[]>([]);
  const [draftNotices, setDraftNotices] = useState<DraftSection79Notice[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [networkNodes, setNetworkNodes] = useState<NetworkNodeData[]>(UNIFIED_NETWORK_NODES);
  const [networkEdges, setNetworkEdges] = useState<NetworkEdgeData[]>(UNIFIED_NETWORK_EDGES);
  const [backendUpiIntel, setBackendUpiIntel] = useState<any>(null);
  const [backendExploitxIntel, setBackendExploitxIntel] = useState<any>(null);
  const [timeMachineStages, setTimeMachineStages] = useState<TimeMachineStage[]>(TIME_MACHINE_STAGES);
  const [investigationsByComplaint, setInvestigationsByComplaint] = useState<Record<string, any>>({});
  const [correlationsByComplaint, setCorrelationsByComplaint] = useState<Record<string, any>>({});
  const [liveAgentSteps, setLiveAgentSteps] = useState<LiveAgentStepEvent[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const socketRef = useRef<Socket | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await fetchSystemHealth();
      setBackendHealth(h);
    } catch {
      // backend unreachable
    }
  }, []);

  const refreshCitizenComplaints = useCallback(async () => {
    if (!getCitizenToken()) {
      setCitizenMyComplaints([]);
      return;
    }
    try {
      const res = await fetchCitizenMyComplaintsApi();
      setCitizenMyComplaints(res.complaints || []);
    } catch {
      // session may have expired
    }
  }, []);

  const refreshPoliceWorkspace = useCallback(async () => {
    if (!getPoliceToken()) return;
    setIsSyncingPoliceData(true);
    try {
      const [
        summaryRes,
        complaintsRes,
        campaignsRes,
        graphRes,
        schedulesRes,
        historyRes,
        testSitesRes,
        queueRes,
        evidenceRes,
        notifsRes,
        upiRes,
        cryptoRes,
        timelineRes,
        noticesRes,
      ] = await Promise.allSettled([
        fetchDashboardSummaryApi(),
        fetchComplaintsListApi(100),
        fetchCampaignsApi(),
        fetchUnifiedGraphApi(),
        fetchPatrolSchedulesApi(),
        fetchPatrolHistoryApi(),
        fetchTestSitesApi(),
        fetchVerificationQueueApi(),
        fetchEvidenceVaultApi(),
        fetchNotificationsApi(),
        fetchUpiIntelApi(),
        fetchExploitxIntelApi(),
        fetchTimelineApi(),
        fetchDraftNoticesApi(),
      ]);

      let mappedComplaints: ComplaintRecord[] = [];
      if (complaintsRes.status === 'fulfilled') {
        mappedComplaints = (complaintsRes.value.items || []).map(mapBackendComplaintToUi);
        setComplaints(mappedComplaints);
        setSelectedComplaintId((prev) =>
          prev && mappedComplaints.some((c) => c.id === prev)
            ? prev
            : mappedComplaints[0]?.id || ''
        );
      }

      if (summaryRes.status === 'fulfilled') {
        setDashboardSummary(summaryRes.value);
      }

      if (campaignsRes.status === 'fulfilled' && campaignsRes.value.campaigns?.length) {
        setCampaigns(mapBackendCampaignsToUi(campaignsRes.value.campaigns, mappedComplaints));
      }

      let liveNodes: NetworkNodeData[] = UNIFIED_NETWORK_NODES;
      let liveEdges: NetworkEdgeData[] = UNIFIED_NETWORK_EDGES;
      if (graphRes.status === 'fulfilled' && graphRes.value.nodes?.length) {
        const mappedGraph = mapBackendGraphToUi(graphRes.value);
        liveNodes = mappedGraph.nodes;
        liveEdges = mappedGraph.edges;
        setNetworkNodes(liveNodes);
        setNetworkEdges(liveEdges);
      }

      if (schedulesRes.status === 'fulfilled') {
        const scheds = schedulesRes.value.schedules || [];
        const hist = historyRes.status === 'fulfilled' ? historyRes.value.records || [] : [];
        setRawPatrolSchedules(scheds);
        if (scheds.length > 0) {
          setWebsites(mapBackendPatrolToWebsites(scheds, hist, mappedComplaints));
        }
      }

      if (testSitesRes.status === 'fulfilled') {
        setTestSites(testSitesRes.value.sites || []);
      }

      if (queueRes.status === 'fulfilled') {
        setReviews(mapBackendVerificationToReviews(queueRes.value, mappedComplaints));
      }

      if (evidenceRes.status === 'fulfilled') {
        setEvidenceVault(evidenceRes.value.items || []);
      }

      if (notifsRes.status === 'fulfilled') {
        setNotifications(mapBackendNotificationsToUi(notifsRes.value.notifications || []));
      }

      if (upiRes.status === 'fulfilled') {
        setBackendUpiIntel(upiRes.value);
      }

      if (cryptoRes.status === 'fulfilled') {
        setBackendExploitxIntel(cryptoRes.value);
      }

      if (timelineRes.status === 'fulfilled' && timelineRes.value.events?.length) {
        const stages = mapBackendTimelineToStages(timelineRes.value.events, liveNodes, liveEdges);
        if (stages.length > 0) setTimeMachineStages(stages);
      }

      if (noticesRes.status === 'fulfilled') {
        setDraftNotices(noticesRes.value.notices || []);
      }

      refreshHealth();
    } finally {
      setIsSyncingPoliceData(false);
    }
  }, [refreshHealth]);

  // Initial bootstrap: health + validate stored sessions
  useEffect(() => {
    refreshHealth();

    if (getPoliceToken()) {
      fetchPoliceMeApi()
        .then((res) => {
          setPoliceUser(res.user);
          refreshPoliceWorkspace();
        })
        .catch(() => {
          clearPoliceSession();
          setPoliceUser(null);
        });
    }

    if (getCitizenToken()) {
      fetchCitizenMeApi()
        .then((res) => {
          setCitizenUser(res.user);
          refreshCitizenComplaints();
        })
        .catch(() => {
          clearCitizenSession();
          setCitizenUser(null);
        });
    }
  }, [refreshHealth, refreshPoliceWorkspace, refreshCitizenComplaints]);

  // Real-time Socket.IO connection for authorized Police Workspace
  useEffect(() => {
    if (!policeUser) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketConnected(false);
      return;
    }

    const socket = io(SOCKET_BASE_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('complaint:new', (evt: any) => {
      pushToast({
        tone: 'info',
        title: `New Citizen Complaint: ${evt.complaintId}`,
        detail: `${evt.district} · ${evt.category} (${evt.priorityTier}) persisted in MongoDB Atlas.`,
      });
      refreshPoliceWorkspace();
    });

    socket.on('investigation:progress', (evt: LiveAgentStepEvent) => {
      setLiveAgentSteps((prev) => [...prev.slice(-24), evt]);
    });

    socket.on('patrol:change_detected', (evt: any) => {
      pushToast({
        tone: 'warning',
        title: `Cyber Patrol Mutation Detected`,
        detail: evt.changeSummary || `${evt.url} changed payment indicator.`,
      });
      refreshPoliceWorkspace();
    });

    socket.on('patrol:recurrence_detected', (evt: any) => {
      pushToast({
        tone: 'warning',
        title: `Recurring Scam Pattern Detected`,
        detail: evt.summary || `Matched prior fraud campaign on ${evt.url}.`,
      });
      refreshPoliceWorkspace();
    });

    socket.on('patrol:task_completed', () => {
      refreshPoliceWorkspace();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [policeUser, pushToast, refreshPoliceWorkspace]);

  // ---------- Auth Actions ----------

  const loginPolice = async (username: string, password: string) => {
    const res = await loginPoliceApi(username, password);
    await refreshPoliceWorkspace();
    setPoliceUser(res.user);
    pushToast({
      tone: 'success',
      title: `Signed in as ${res.user.fullName}`,
      detail: `Role: ${res.user.role} · Live MongoDB Atlas workspace synchronized.`,
    });
  };

  const logoutPolice = async () => {
    await logoutPoliceApi();
    setPoliceUser(null);
    setComplaints([]);
    setReviews([]);
    setEvidenceVault([]);
    setNotifications([]);
    setDashboardSummary(null);
    pushToast({
      tone: 'info',
      title: 'Signed out of Police Workspace',
      detail: 'Officer session cleared securely.',
    });
  };

  const loginCitizen = async (email: string, password: string) => {
    const res = await loginCitizenApi(email, password);
    setCitizenUser(res.user);
    pushToast({
      tone: 'success',
      title: `Welcome, ${res.user.fullName}`,
      detail: 'Authenticated citizen session active (RBAC: citizen).',
    });
    await refreshCitizenComplaints();
  };

  const registerCitizen = async (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    district?: string;
    preferredLanguage?: string;
  }) => {
    const res = await registerCitizenApi(payload);
    setCitizenUser(res.user);
    pushToast({
      tone: 'success',
      title: `Citizen Account Created`,
      detail: `ID: ${res.user.citizenId} · You can now file and track complaints.`,
    });
    await refreshCitizenComplaints();
  };

  const logoutCitizen = () => {
    clearCitizenSession();
    setCitizenUser(null);
    setCitizenMyComplaints([]);
    pushToast({
      tone: 'info',
      title: 'Citizen signed out',
    });
  };

  // ---------- Citizen & Complaint Actions ----------

  const submitCitizenComplaint = async (input: CitizenSubmissionInput): Promise<ComplaintRecord> => {
    const fd = new FormData();
    fd.append('complainantName', input.complainantAlias || citizenUser?.fullName || `Citizen Demo (${input.district})`);
    fd.append('category', input.category);
    fd.append('district', input.district);
    fd.append('incidentDate', input.incidentDate || new Date().toISOString().slice(0, 10));
    fd.append('reportedLoss', String(Number(input.amountInr) || 0));
    fd.append('language', input.language || 'English');
    fd.append('paymentMethod', input.paymentMethod || (input.walletAddress ? 'Cryptocurrency' : 'UPI'));
    fd.append(
      'description',
      `${input.title ? `${input.title}. ` : ''}${input.description}`.trim()
    );
    if (input.upiId) fd.append('upiRefs', input.upiId);
    if (input.utrNumber || input.bankAccount) {
      fd.append('bankRefs', [input.utrNumber, input.bankAccount].filter(Boolean).join(', '));
    }
    if (input.walletAddress) fd.append('cryptoWallets', input.walletAddress);
    if (input.txHash) fd.append('txHashes', input.txHash);
    if (input.suspiciousUrl) fd.append('websiteUrls', input.suspiciousUrl);
    if (input.socialHandle || input.suspiciousEmail || input.suspiciousPhone) {
      fd.append(
        'socialHandles',
        [input.socialHandle, input.suspiciousEmail, input.suspiciousPhone].filter(Boolean).join(', ')
      );
    }

    for (const item of input.uploadedFiles || []) {
      if (item.file) {
        fd.append('attachments', item.file);
      }
    }

    const res = await submitCitizenComplaintApi(fd);
    const nowIso = new Date().toISOString();
    const created: ComplaintRecord = {
      id: res.complaintId,
      referenceId: res.acknowledgementNo || res.complaintId,
      title: input.title.trim() || `${input.category} — ${input.district}`,
      category: mapBackendCategory(res.probableCategory || input.category),
      district: input.district,
      reportedAt: nowIso,
      incidentDate: input.incidentDate || nowIso.slice(0, 10),
      complainantAlias: input.complainantAlias || citizenUser?.fullName || `Citizen Demo (${input.district})`,
      channel: 'Citizen Portal',
      amountInr: Number(input.amountInr) || 0,
      originalDescription: input.description,
      aiSummary: `Detected ${res.detectedLanguage || 'English'} · ${res.extractedIndicatorCount || 0} indicator(s) extracted · Priority ${res.priorityTier || 'Medium'} (${res.priorityScore || 60}/100).`,
      identifiers: {
        upiIds: input.upiId ? [input.upiId] : [],
        utrNumbers: input.utrNumber ? [input.utrNumber] : [],
        bankAccounts: input.bankAccount ? [input.bankAccount] : [],
        walletAddresses: input.walletAddress ? [input.walletAddress] : [],
        txHashes: input.txHash ? [input.txHash] : [],
        urls: input.suspiciousUrl ? [input.suspiciousUrl] : [],
        emails: input.suspiciousEmail ? [input.suspiciousEmail] : [],
        phones: input.suspiciousPhone ? [input.suspiciousPhone] : [],
        socialHandles: input.socialHandle ? [input.socialHandle] : [],
      },
      priority: res.priorityTier || 'Medium',
      priorityScore: Number(res.priorityScore) || 60,
      priorityRationale: [
        {
          factor: 'Automated Intake AI Priority',
          impact: `${res.priorityScore || 60}/100`,
          evidenceRef: `Persisted in ${res.storageMode || 'mongodb-atlas'} · ${res.extractedIndicatorCount || 0} digital indicators extracted.`,
        },
      ],
      status: 'Triage Complete',
      analysed: true,
      traced: false,
      documents: (input.uploadedFiles || []).map((f, idx) => ({
        id: `doc-cit-${idx}`,
        name: f.name,
        type: 'Receipt',
        sizeKb: f.sizeKb,
        uploadedAt: nowIso,
        sha256Short: 'SHA-256 Archived',
        sourceRef: 'Citizen Portal Upload',
        integrityStatus: 'Hash Verified',
      })),
      recommendedModules: [],
      timelineUpdates: [
        {
          date: 'Just now',
          label: 'Complaint Registered & Archived (SHA-256)',
          detail: `Stored in MongoDB Atlas (${res.complaintId} / ${res.acknowledgementNo}).`,
          completed: true,
        },
        {
          date: 'Completed',
          label: 'Automatic Multilingual AI Triage',
          detail: `Language: ${res.detectedLanguage || 'English'} · Priority: ${res.priorityTier} (${res.priorityScore}/100).`,
          completed: true,
        },
        {
          date: 'Queued',
          label: 'Police Investigation & Evidence Trace',
          detail: 'Synchronized in real time with Police Intelligence Workspace.',
          completed: false,
        },
      ],
    };
    created.recommendedModules = detectModulesForComplaint(created);

    setSelectedComplaintId(created.id);
    if (getCitizenToken()) await refreshCitizenComplaints();
    if (getPoliceToken()) await refreshPoliceWorkspace();

    pushToast({
      tone: 'success',
      title: `Registered ${created.referenceId}`,
      detail: `Persisted to MongoDB Atlas (${res.complaintId}) and synced to Police Queue.`,
    });
    return created;
  };

  const trackCitizenComplaint = async (ackNo: string) => {
    return trackCitizenComplaintApi(ackNo);
  };

  const importNcrpFile = async (file: File): Promise<number> => {
    const res = await importNcrpFileApi(file);
    const count = Number(res.batch?.importedCount) || 0;
    await refreshPoliceWorkspace();
    pushToast({
      tone: 'success',
      title: `Imported ${count} NCRP complaint(s)`,
      detail: `${res.batch?.duplicateFlaggedCount || 0} duplicate(s) flagged & preserved in MongoDB Atlas.`,
    });
    return count;
  };

  const importCsvComplaints = async (csvText: string, filename = 'ncrp_batch.csv'): Promise<number> => {
    const file = new File([csvText], filename, { type: 'text/csv' });
    return importNcrpFile(file);
  };

  const runComplaintAnalysis = async (targetIds?: string[]) => {
    const ids = targetIds?.length
      ? targetIds
      : selectedComplaintId
        ? [selectedComplaintId]
        : complaints.slice(0, 3).map((c) => c.id);

    for (const cid of ids.slice(0, 3)) {
      const [, corr] = await Promise.all([
        analyzeComplaintApi(cid),
        correlateComplaintApi(cid).catch(() => null),
      ]);
      if (corr) {
        setCorrelationsByComplaint((prev) => ({ ...prev, [cid]: corr }));
      }
    }
    await refreshPoliceWorkspace();
    pushToast({
      tone: 'success',
      title: 'Live AI Complaint Analysis Complete',
      detail: `Analysed & correlated ${Math.min(ids.length, 3)} complaint(s) via FastAPI AI & MongoDB Atlas.`,
    });
  };

  const traceComplaintEvidence = async (complaintId: string) => {
    setLiveAgentSteps([]);
    const res = await traceComplaintEvidenceApi(complaintId);
    const inv = res.investigation;
    setInvestigationsByComplaint((prev) => ({ ...prev, [complaintId]: inv }));
    pushToast({
      tone: 'success',
      title: `Autonomous Trace ${inv.investigationId} Completed`,
      detail: `${(inv.routed_workflows || []).length} AI agents executed; evidence archived with SHA-256.`,
    });
    // Refresh workspace data in background so the UI displays trace results immediately
    refreshPoliceWorkspace().catch(() => {});
    return inv;
  };

  const markComplaintTraced = (complaintId: string) => {
    setComplaints((prev) =>
      prev.map((c) => (c.id === complaintId ? { ...c, traced: true, status: 'Active Investigation' } : c))
    );
  };

  // ---------- Cyber Patrol Actions ----------

  const runLivePatrolSchedule = async (scheduleId: string, caseId?: string) => {
    const res = await runPatrolScheduleApi(scheduleId, caseId);
    await refreshPoliceWorkspace();
    if (res.changeDetected) {
      pushToast({
        tone: 'warning',
        title: 'Live Patrol Change Detected!',
        detail: res.changeSummary || 'Website payment/content changed and archived with SHA-256.',
      });
    } else {
      pushToast({
        tone: 'success',
        title: `Live Patrol Check Completed`,
        detail: `${res.schedule?.url || scheduleId} inspected passively.`,
      });
    }
    return res;
  };

  const runLivePatrolTick = async () => {
    const res = await runPatrolTickApi();
    await refreshPoliceWorkspace();
    pushToast({
      tone: 'info',
      title: 'Adaptive Patrol Tick Executed',
      detail: res.executed?.schedule?.url
        ? `Checked ${res.executed.schedule.url}`
        : 'All schedules currently up to date.',
    });
    return res;
  };

  const mutateControlledTestSite = async (slug: string, newUpiId?: string) => {
    const res = await mutateTestSiteApi(slug, newUpiId);
    await refreshPoliceWorkspace();
    pushToast({
      tone: 'warning',
      title: `Controlled Test Site '${slug}' Mutated`,
      detail: `Now displays UPI '${res.site?.upiId}'. Run Live Patrol Check to detect mutation.`,
    });
    return res;
  };

  const resetControlledTestSites = async () => {
    await resetTestSitesApi();
    await refreshPoliceWorkspace();
    pushToast({
      tone: 'info',
      title: 'Controlled test sites reset to baseline',
    });
  };

  // ---------- Verification, Stress Test, Evidence & Reports ----------

  const runLiveStressTest = async (payload: {
    caseId: string;
    campaignId?: string;
    clues?: any[];
    excludedClueIds: string[];
  }) => {
    return runStressTestApi(payload);
  };

  const updateReviewDecision = async (
    reviewId: string,
    decision: 'Approved' | 'Rejected' | 'Corrected',
    officerNote: string,
    correctedText?: string
  ) => {
    const target = reviews.find((r) => r.id === reviewId);
    const caseId = target?.complaintId || selectedComplaintId;
    if (!caseId) return;

    const actionMap: Record<'Approved' | 'Rejected' | 'Corrected', string> = {
      Approved: 'Accept Classification',
      Rejected: 'Reject Classification',
      Corrected: 'Modify Classification',
    };

    await submitOfficerDecisionApi({
      caseId,
      action: actionMap[decision],
      newClassification: decision === 'Corrected' ? correctedText : undefined,
      remarks: officerNote,
    });
    await refreshPoliceWorkspace();
    pushToast({
      tone: decision === 'Rejected' ? 'warning' : 'success',
      title: `Officer Decision Saved (${decision})`,
      detail: `${caseId} persisted to MongoDB Atlas & Evidence Vault.`,
    });
  };

  const verifyEvidenceSha256 = async (evidenceId: string) => {
    const res = await verifyEvidenceSha256Api(evidenceId);
    await refreshPoliceWorkspace();
    const isOk = Boolean(res.integrityValid);
    pushToast({
      tone: isOk ? 'success' : 'error',
      title: isOk ? 'SHA-256 Integrity Verified' : 'SHA-256 Integrity Mismatch!',
      detail: `${evidenceId} · ${String(res.recomputedSha256 || '').slice(0, 18)}...`,
    });
    return res;
  };

  const downloadCaseReport = async (complaintId: string, format: 'pdf' | 'xlsx' | 'csv') => {
    const fname = await downloadPoliceBlob(
      `/api/reports/case/${encodeURIComponent(complaintId)}?format=${format}`,
      `KAAVAL_VIZHI_Report_${complaintId}.${format}`
    );
    pushToast({
      tone: 'success',
      title: `Exported ${format.toUpperCase()} Report`,
      detail: fname,
    });
    return fname;
  };

  const createAndExportSection79Notice = async (
    caseId: string,
    format: 'docx' | 'pdf',
    intermediaryName?: string,
    customNotes?: string
  ) => {
    const created = await createSection79NoticeApi({
      caseId,
      intermediaryName,
      customNotes,
    });
    await refreshPoliceWorkspace();
    const fname = await downloadPoliceBlob(
      `/api/reports/notices/${encodeURIComponent(created.notice.noticeId)}/export/${format}`,
      `${created.notice.noticeId}_DRAFT.${format}`
    );
    pushToast({
      tone: 'success',
      title: `Draft Section 79(3)(b) ${format.toUpperCase()} Downloaded`,
      detail: `${fname} — Draft only, requires legal & officer authorization.`,
    });
    return fname;
  };

  const markAllNotificationsRead = async () => {
    try {
      await markAllNotificationsReadApi();
    } catch {
      // ignore
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast({ title: 'Alerts cleared', detail: 'All intelligence notifications marked as read.', tone: 'info' });
  };

  const openComplaintInWorkspace = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
    setView('police');
    setPoliceSection('investigations');
  };

  const exploreNetworkFromLanding = (focusNodeId?: string | null) => {
    setNetworkFocusNodeId(focusNodeId || null);
    setView('police');
    setPoliceSection('network');
  };

  const resetDemoState = async () => {
    if (getPoliceToken()) {
      await resetBackendDatasetApi();
      await refreshPoliceWorkspace();
    }
    setSelectedDistrict(null);
    setNetworkFocusNodeId(null);
    pushToast({
      title: 'Demonstration dataset reset',
      detail: 'Restored baseline synthetic Tamil Nadu cybercrime records in MongoDB Atlas.',
      tone: 'info',
    });
  };

  const value: VigilContextValue = {
    view,
    setView,
    policeSection,
    setPoliceSection,
    selectedComplaintId,
    setSelectedComplaintId,
    selectedDistrict,
    setSelectedDistrict,
    networkFocusNodeId,
    setNetworkFocusNodeId,
    policeUser,
    citizenUser,
    citizenMyComplaints,
    backendHealth,
    dashboardSummary,
    isSyncingPoliceData,
    socketConnected,
    complaints,
    websites,
    rawPatrolSchedules,
    testSites,
    campaigns,
    counterEvidenceCases: COUNTER_EVIDENCE_CASES,
    networkNodes,
    networkEdges,
    reviews,
    evidenceVault,
    draftNotices,
    notifications,
    backendUpiIntel,
    backendExploitxIntel,
    timeMachineStages,
    investigationsByComplaint,
    correlationsByComplaint,
    liveAgentSteps,
    toasts,
    pushToast,
    dismissToast,
    refreshPoliceWorkspace,
    refreshCitizenComplaints,
    loginPolice,
    logoutPolice,
    loginCitizen,
    registerCitizen,
    logoutCitizen,
    submitCitizenComplaint,
    trackCitizenComplaint,
    importCsvComplaints,
    importNcrpFile,
    runComplaintAnalysis,
    traceComplaintEvidence,
    markComplaintTraced,
    runLivePatrolSchedule,
    runLivePatrolTick,
    mutateControlledTestSite,
    resetControlledTestSites,
    runLiveStressTest,
    updateReviewDecision,
    verifyEvidenceSha256,
    downloadCaseReport,
    createAndExportSection79Notice,
    markAllNotificationsRead,
    openComplaintInWorkspace,
    exploreNetworkFromLanding,
    resetDemoState,
  };

  return <VigilContext.Provider value={value}>{children}</VigilContext.Provider>;
};

export function useVigil() {
  const ctx = useContext(VigilContext);
  if (!ctx) {
    throw new Error('useVigil must be used within VigilProvider');
  }
  return ctx;
}
