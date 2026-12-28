export type FraudCategory =
  | 'UPI Payment Fraud'
  | 'Cryptocurrency Investment Fraud'
  | 'Phishing & Spoofed Website'
  | 'Banking & KYC Impersonation'
  | 'Task & Job Recruitment Scam'
  | 'Digital Arrest & Extortion';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ComplaintStatus =
  | 'Submitted'
  | 'Triage Complete'
  | 'Active Investigation'
  | 'Evidence Verified'
  | 'Draft Notice Ready';

export type InvestigationModuleId =
  | 'upi_banking'
  | 'exploitx_crypto'
  | 'website_intel'
  | 'email_phishing'
  | 'social_media'
  | 'historical_fraud';

export type EdgeEvidenceType =
  | 'documented_transaction'
  | 'observed_association'
  | 'unverified_hypothesis';

export type NodeEntityType =
  | 'complaint'
  | 'upi'
  | 'bank_account'
  | 'crypto_wallet'
  | 'transaction'
  | 'website'
  | 'contact'
  | 'evidence'
  | 'campaign'
  | 'merchant_legit';

export interface DigitalIdentifiers {
  upiIds: string[];
  utrNumbers: string[];
  bankAccounts: string[];
  walletAddresses: string[];
  txHashes: string[];
  urls: string[];
  emails: string[];
  phones: string[];
  socialHandles: string[];
}

export interface SupportingDocument {
  id: string;
  name: string;
  type: 'Receipt' | 'Screenshot' | 'Bank Statement' | 'Chat Export' | 'Email Header';
  sizeKb: number;
  uploadedAt: string;
  sha256Short: string;
  sourceRef: string;
  integrityStatus: 'Hash Verified' | 'Pending Hash Verification';
}

export interface PriorityRationale {
  factor: string;
  impact: string;
  evidenceRef: string;
}

export interface ComplaintRecord {
  id: string;
  referenceId: string;
  title: string;
  category: FraudCategory;
  district: string;
  reportedAt: string;
  incidentDate: string;
  complainantAlias: string;
  channel: 'Citizen Portal' | 'CSV Batch Import' | 'Cyber Helpline 1930 (Demo)';
  amountInr: number;
  originalDescription: string;
  aiSummary: string;
  identifiers: DigitalIdentifiers;
  priority: PriorityLevel;
  priorityScore: number;
  priorityRationale: PriorityRationale[];
  status: ComplaintStatus;
  analysed: boolean;
  traced: boolean;
  duplicateOf?: string;
  duplicateSimilarity?: number;
  clusterId?: string;
  campaignId?: string;
  documents: SupportingDocument[];
  recommendedModules: InvestigationModuleId[];
  timelineUpdates: {
    date: string;
    label: string;
    detail: string;
    completed: boolean;
  }[];
}

export interface FundFlowHop {
  id: string;
  step: number;
  fromLabel: string;
  fromIdentifier: string;
  toLabel: string;
  toIdentifier: string;
  amountInr: number;
  timestamp: string;
  rail: 'UPI' | 'IMPS' | 'NEFT' | 'Card Settlement';
  utrRef: string;
  recordStatus: 'Documented (Authorized Demo Record)' | 'Citizen Receipt Provided' | 'Requires Bank Legal Authorization';
  note: string;
}

export interface UpiBankingIntel {
  complaintId: string;
  reportedReferences: {
    reference: string;
    type: 'UPI VPA' | 'UTR' | 'Account Reference';
    relatedComplaintCount: number;
    historicalFlag: string;
    verificationStatus: 'Verified via Complainant Receipt' | 'Authorized Bank Response (Demo)' | 'Pending Section 94 BNSS Request';
  }[];
  totalReportedLossInr: number;
  documentedHops: FundFlowHop[];
  evidenceGaps: {
    item: string;
    authorityRequired: string;
    reason: string;
  }[];
}

export interface CryptoTxHop {
  id: string;
  chain: 'Ethereum' | 'Tron' | 'Polygon' | 'BNB Smart Chain';
  fromWallet: string;
  fromLabel: string;
  toWallet: string;
  toLabel: string;
  asset: string;
  amountNative: string;
  approxInr: number;
  txHash: string;
  timestamp: string;
  patternTag: 'Victim Deposit' | 'Peel-Chain Split' | 'Cross-Chain Bridge' | 'Aggregator Consolidation' | 'Off-Ramp Deposit Cluster';
  confidence: 'On-Chain Verified' | 'Heuristic Cluster';
}

export interface ExploitxCryptoIntel {
  complaintId: string;
  primaryWallet: string;
  chainsObserved: ('Ethereum' | 'Tron' | 'Polygon' | 'BNB Smart Chain')[];
  totalTracedInr: number;
  patternAssessment: {
    patternName: string;
    summary: string;
    indicators: string[];
  };
  goldenWindow: {
    urgencyBand: 'Elevated (Estimated 6–18 hrs)' | 'Narrowing (Estimated 18–48 hrs)' | 'Extended Dissipation Window';
    estimatedRemainingHoursRange: string;
    uncertaintyNote: string;
    basis: string;
  };
  evidenceWindow: {
    availableOnChain: string[];
    requiresLegalAuthorization: string[];
  };
  hops: CryptoTxHop[];
}

export interface WebsiteIntelRecord {
  domain: string;
  url: string;
  registeredDate: string;
  registrar: string;
  hostingRegion: string;
  sslIssuer: string;
  spoofedEntity: string;
  availability: 'Active (Simulated Observation)' | 'Intermittent' | 'Suspended / Sinkholed';
  riskAssessment: 'Critical' | 'High' | 'Moderate';
  monitoringPriority: 'Every 2 Hours' | 'Every 6 Hours' | 'Daily';
  blacklistStatus: {
    source: string;
    result: 'Listed' | 'Not Listed' | 'Under Review';
    checkedAt: string;
  }[];
  relatedComplaintIds: string[];
  paymentIndicators: string[];
  evidenceGaps: string[];
  adaptiveRecommendation: string;
  screenshots: {
    id: string;
    capturedAt: string;
    label: string;
    pageTitle: string;
    headlineText: string;
    paymentPrompt: string;
    ctaLabel: string;
    changedFields: string[];
    visualNote: string;
  }[];
  patrolTimeline: {
    timestamp: string;
    event: string;
    detail: string;
    type: 'Observation' | 'Content Change' | 'Alert' | 'Evidence Gap';
  }[];
}

export interface EmailPhishingIntel {
  senderAddress: string;
  replyTo: string;
  subjectLine: string;
  spf: 'Fail' | 'SoftFail' | 'Pass';
  dkim: 'Fail' | 'Missing' | 'Pass';
  dmarc: 'Fail (None Policy)' | 'Quarantine' | 'Pass';
  originatingIp: string;
  spoofTarget: string;
  suspiciousLinks: string[];
  verdictNote: string;
}

export interface SocialIndicatorIntel {
  platform: 'Telegram' | 'WhatsApp' | 'Instagram' | 'X / Ads';
  handleOrNumber: string;
  reportedRole: string;
  linkedComplaints: string[];
  observationStatus: 'Reported by Complainant' | 'Corroborated in 2+ Cases';
  note: string;
}

export interface NetworkNodeData {
  id: string;
  label: string;
  sublabel?: string;
  entityType: NodeEntityType;
  district?: string;
  amountInr?: number;
  verified: boolean;
  summary: string;
  metadata: Record<string, string>;
  campaignStage?: number;
  expandedGroup?: string;
}

export interface NetworkEdgeData {
  id: string;
  source: string;
  target: string;
  label: string;
  evidenceType: EdgeEvidenceType;
  weight?: number;
  amountInr?: number;
  detail: string;
  campaignStage?: number;
  clueId?: string;
}

export interface CounterEvidenceCase {
  id: string;
  title: string;
  subjectEntity: string;
  subjectType: string;
  initiallyProposedLink: string;
  outcome: 'Withdrawn' | 'Weakened' | 'Strengthened';
  initialConfidence: number;
  revisedConfidence: number;
  executiveSummary: string;
  supportingEvidence: {
    id: string;
    title: string;
    detail: string;
    source: string;
    weightLabel: string;
  }[];
  contradictoryEvidence: {
    id: string;
    title: string;
    detail: string;
    source: string;
    weightLabel: string;
  }[];
  reasoningSteps: string[];
  officerGuidance: string;
}

export interface StressTestClue {
  id: string;
  label: string;
  category: 'Financial' | 'Infrastructure' | 'Behavioral' | 'Historical' | 'Document';
  sourceType: 'Documented' | 'Observed' | 'AI Hypothesis';
  influenceWeight: number; // points contribution out of 100
  summary: string;
  edgeIdToAffect: string;
  missingVerificationIfExcluded: string;
  recommendedActionIfExcluded: string;
}

export interface CampaignRecord {
  id: string;
  codeName: string;
  title: string;
  status: 'Active Reincarnation' | 'Emerging Pattern' | 'Monitored Archive';
  firstSeen: string;
  latestActivity: string;
  affectedDistricts: string[];
  linkedComplaintIds: string[];
  totalReportedLossInr: number;
  reusedIdentifiers: {
    identifier: string;
    type: string;
    priorCampaign: string;
    priorDate: string;
    currentCases: string[];
  }[];
  reincarnationComparison: {
    dimension: string;
    historicalCampaign: string;
    currentWave: string;
    matchStrength: 'Direct Match' | 'Structural Reuse' | 'Evolved Tactic';
  }[];
  emergingWarning: string;
  supportingNotes: string[];
  contradictoryNotes: string[];
}

export interface TimeMachineStage {
  stageIndex: number;
  dateLabel: string;
  phaseTitle: string;
  summary: string;
  complaintCount: number;
  cumulativeLossInr: number;
  riskLevel: 'Emerging' | 'Elevated' | 'High' | 'Critical';
  activeNodeIds: string[];
  activeEdgeIds: string[];
  availableEvidence: string[];
  officerDecision: {
    officer: string;
    action: string;
    timestamp: string;
  };
}

export interface OfficerRecommendationReview {
  id: string;
  complaintId: string;
  referenceId: string;
  recommendationTitle: string;
  aiRationale: string;
  proposedAction: string;
  status: 'Pending Officer Review' | 'Approved' | 'Rejected' | 'Corrected';
  reviewedBy?: string;
  reviewedAt?: string;
  officerNote?: string;
  correctedText?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  targetSection: PoliceSection;
  targetComplaintId?: string;
}

export type AppView = 'landing' | 'citizen' | 'police';

export type PoliceSection =
  | 'command'
  | 'complaints'
  | 'patrol'
  | 'investigations'
  | 'network'
  | 'campaigns'
  | 'evidence';
