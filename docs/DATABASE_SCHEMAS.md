# VIGIL Database & Property Graph Schemas

VIGIL uses a **dual-mode persistence architecture**:
- **Local Police Deployment:** MongoDB (Mongoose schemas defined in `backend/src/db/mongooseModels.js`) + Neo4j (Bolt driver in `backend/src/db/graphStore.js`).
- **Public Demo / Zero-Dependency Local Run:** Atomic persistent JSON file store (`data/runtime/vigil_store.json`) + Built-in Property Graph Engine, maintaining identical document shapes and full persistence across restarts.

## 1. Core Collections (MongoDB / Local Store)

1. **`complaints`**: `complaintId` (unique), `acknowledgementNo`, `source` (`citizen_portal | ncrp_import | demo_seed`), `language`, `category`, `description`, `suspectDetails`, `district`, `incidentDate`, `reportedLoss`, `paymentMethod`, `status`, `isDuplicateFlagged`, `duplicateOf`, `campaignId`, `priority { score, tier, factors[], overriddenBy, overrideReason }`, `aiAnalysis`, `indicators[]`, `attachments[]`, `verificationStatus`, `originalRecord`.
2. **`investigations`**: `investigationId`, `complaintId`, `initiatedBy`, `routedWorkflows[]`, `skippedWorkflows[]`, `agentSteps[]`, `patrolResults[]`, `domainIntelligence[]`, `paymentIntelligence`, `exploitxIntelligence`, `recurrenceAssessment`, `counterEvidence`, `evidenceGaps`, `patrolScheduleRecommendation`, `auditTrail[]`.
3. **`campaigns`**: `campaignId`, `name`, `category`, `status`, `isHistorical`, `reincarnationOf`, `modusOperandi`, `districts[]`, `indicators[]`, `complaintCount`, `independentCount`, `duplicateCount`, `totalReportedLoss`, `confidenceScore`, `supportingEvidence[]`, `contradictoryEvidence[]`, `stressTestClues[]`, `firstSeen`, `lastSeen`.
4. **`evidenceVault`**: `evidenceId`, `caseId`, `category`, `isOriginalEvidence` (boolean separating raw artifacts from AI summaries), `title`, `filename`, `mimeType`, `sha256`, `capturedAt`, `capturedBy`, `sourceUrl`, `verifiedIntegrity`, `lastIntegrityCheckAt`.
5. **`patrolSchedules` & `patrolRecords`**: `scheduleId`, `url`, `domain`, `campaignId`, `priorityScore`, `intervalMinutes`, `lastObservedUpi`, `changeAlertsCount`, `history[]` (with `htmlSha256`, `previousUpi`, `changeDetected`).
6. **`upiTransactions`**: `txId`, `complaintId`, `campaignId`, `fromAccount`, `toUpiOrAccount`, `amount`, `mode`, `utr`, `timestamp`, `role`, `sourceNote`.
7. **`cryptoTransactions` (EXPLOITX)**: `txHash`, `campaignId`, `complaintId`, `network`, `asset`, `amount`, `usdValue`, `from`, `to`, `hop`, `pattern`, `timestamp`, `exchangeLabel`, `synthetic`.
8. **`fraudMemory` & `blacklistEntries`**: Persistent indicator tracking (`firstReported`, `lastReported`, `associatedComplaints[]`, `historicalObservations[]`, `officerRemarks`, `currentAssessment`).
9. **`timelineEvents`**: Versioned investigation state snapshots powering the Investigation Time Machine.
10. **`officerVerifications`, `draftNotices`, `users`, `auditLogs`, `importHistory`, `settings`**.

## 2. Unified Fraud Knowledge Graph Schema (Neo4j / Local Property Graph)

- **Node Labels:** `campaign`, `complaint`, `website`, `domain`, `payment`, `wallet`, `transaction`, `social`, `contact`.
- **Edge Categories (`edgeKind`) — Visually & Semantically Separated:**
  - `observed_reference` — Direct indicator cited inside a complaint or passive capture.
  - `documented_transfer` — Verified/documented synthetic bank UTR or on-chain crypto transfer.
  - `inferred_association` — AI-inferred campaign link, possible duplicate, or scam reincarnation hypothesis.
  - `rejected_link` — Explicitly withdrawn hypothesis (e.g., Counter-Evidence Agent rejecting shared-CDN link to `kovai-textiles.test`).
  - `verified_finding` — Officer-verified link confirmed in the Human Verification Centre.
