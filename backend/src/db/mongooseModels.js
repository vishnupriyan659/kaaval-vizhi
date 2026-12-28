/**
 * Complete Mongoose Schemas for KAAVAL VIZHI / VIGIL MongoDB Atlas & Local MongoDB Persistence.
 */
import mongoose from 'mongoose';

const { Schema } = mongoose;

const IndicatorSchema = new Schema(
  {
    type: { type: String, required: true, index: true },
    raw_value: String,
    normalized_value: { type: String, required: true, index: true },
    source_field: String,
    quote: String,
    confidence: Number,
    valid_format: Boolean,
    network: String,
    metadata: Schema.Types.Mixed,
  },
  { _id: false }
);

export const CitizenUserSchema = new Schema(
  {
    citizenId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    phone: String,
    district: String,
    preferredLanguage: { type: String, default: 'English' },
    role: { type: String, default: 'citizen' },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

export const ComplaintSchema = new Schema(
  {
    complaintId: { type: String, required: true, unique: true, index: true },
    acknowledgementNo: { type: String, index: true },
    citizenId: { type: String, index: true },
    source: { type: String, enum: ['citizen_portal', 'ncrp_import', 'demo_seed'], default: 'citizen_portal' },
    complainantName: String,
    language: String,
    category: { type: String, index: true },
    description: { type: String, required: true },
    suspectDetails: String,
    district: { type: String, index: true },
    incidentDate: String,
    reportedLoss: { type: Number, default: 0 },
    paymentMethod: String,
    status: { type: String, default: 'Received' },
    isDuplicateFlagged: { type: Boolean, default: false },
    duplicateOf: String,
    campaignId: { type: String, index: true },
    priority: Schema.Types.Mixed,
    aiAnalysis: Schema.Types.Mixed,
    indicators: [IndicatorSchema],
    attachments: [Schema.Types.Mixed],
    verificationStatus: { type: String, default: 'Pending Officer Review' },
    originalRecord: Schema.Types.Mixed,
    createdAt: String,
  },
  { timestamps: true, strict: false }
);

export const InvestigationSchema = new Schema(
  {
    investigationId: { type: String, required: true, unique: true, index: true },
    complaintId: { type: String, required: true, index: true },
    initiatedBy: String,
    initiatedAt: String,
    status: String,
  },
  { timestamps: true, strict: false }
);

export const CampaignSchema = new Schema(
  {
    campaignId: { type: String, required: true, unique: true, index: true },
    name: String,
    category: String,
    status: String,
  },
  { timestamps: true, strict: false }
);

export const EvidenceItemSchema = new Schema(
  {
    evidenceId: { type: String, required: true, unique: true, index: true },
    caseId: { type: String, index: true },
    category: String,
    isOriginalEvidence: { type: Boolean, default: true },
    title: String,
    filename: String,
    mimeType: String,
    sha256: { type: String, required: true },
    capturedBy: String,
    sourceUrl: String,
    custodyHistory: [Schema.Types.Mixed],
    investigatorNotes: [Schema.Types.Mixed],
    verifiedIntegrity: { type: Boolean, default: true },
  },
  { timestamps: true, strict: false }
);

export const PatrolScheduleSchema = new Schema(
  {
    scheduleId: { type: String, required: true, unique: true, index: true },
    url: String,
    domain: String,
  },
  { timestamps: true, strict: false }
);

export const OfficerVerificationSchema = new Schema(
  {
    verificationId: { type: String, required: true, unique: true },
    caseId: { type: String, index: true },
    action: String,
    officerUsername: String,
  },
  { timestamps: true, strict: false }
);

export const UserSchema = new Schema(
  {
    username: { type: String, required: true, unique: true },
    fullName: String,
    badgeNo: String,
    role: { type: String, enum: ['investigator', 'supervisor', 'admin'], default: 'investigator' },
    unit: String,
    passwordHash: String,
  },
  { timestamps: true }
);

export const AuditLogSchema = new Schema(
  {
    auditId: { type: String, index: true },
    timestamp: String,
    actor: String,
    role: String,
    action: String,
    targetType: String,
    targetId: String,
    details: Schema.Types.Mixed,
  },
  { timestamps: true, strict: false }
);

export const StateSnapshotSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    payload: Schema.Types.Mixed,
    updatedAtIso: String,
  },
  { timestamps: true }
);

export function getMongooseModels() {
  return {
    CitizenUser: mongoose.models.CitizenUser || mongoose.model('CitizenUser', CitizenUserSchema),
    Complaint: mongoose.models.Complaint || mongoose.model('Complaint', ComplaintSchema),
    Investigation: mongoose.models.Investigation || mongoose.model('Investigation', InvestigationSchema),
    Campaign: mongoose.models.Campaign || mongoose.model('Campaign', CampaignSchema),
    EvidenceItem: mongoose.models.EvidenceItem || mongoose.model('EvidenceItem', EvidenceItemSchema),
    PatrolSchedule: mongoose.models.PatrolSchedule || mongoose.model('PatrolSchedule', PatrolScheduleSchema),
    OfficerVerification: mongoose.models.OfficerVerification || mongoose.model('OfficerVerification', OfficerVerificationSchema),
    User: mongoose.models.User || mongoose.model('User', UserSchema),
    AuditLog: mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema),
    StateSnapshot: mongoose.models.StateSnapshot || mongoose.model('StateSnapshot', StateSnapshotSchema),
  };
}
