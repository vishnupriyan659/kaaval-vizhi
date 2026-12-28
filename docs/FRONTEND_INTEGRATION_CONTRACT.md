# KAAVAL VIZHI / VIGIL — Frontend Integration Contract

This contract is designed for the frontend team developing the Citizen and Police UIs independently. All responses follow consistent JSON structures, standardized error payloads, and explicit RBAC separation.

- **Live OpenAPI 3.1 Spec:** `GET {API_BASE_URL}/api/openapi.json` ([docs/openapi.json](./openapi.json))
- **Postman Collection v2.1:** [docs/KAAVAL_VIZHI_Postman_Collection.json](./KAAVAL_VIZHI_Postman_Collection.json)

---

## 1. Frontend Environment Variables (Vercel / Local `.env`)

```env
VITE_API_BASE_URL=http://127.0.0.1:4000
VITE_SOCKET_URL=http://127.0.0.1:4000
```
*(In production on Vercel, point both to your deployed Render/Railway backend HTTPS URL, e.g. `https://vigil-backend.onrender.com`, with no trailing slash.)*

---

## 2. Authentication & RBAC Rules

Send JWT tokens on protected endpoints via header:
```http
Authorization: Bearer <JWT_TOKEN>
```
*(For file downloads opened via `<a href>`, `?token=<JWT_TOKEN>` is also accepted.)*

| Role | Token Source | Allowed API Namespaces | Blocked With `403 FORBIDDEN_ROLE` |
|---|---|---|---|
| `citizen` | `POST /api/citizen/auth/register` or `/login` | `/api/citizen/*` (only own complaints) | All police namespaces (`/api/complaints`, `/api/investigations`, `/api/patrol`, `/api/financial`, `/api/graph`, `/api/verification`, `/api/evidence`, `/api/reports`, `/api/notifications`, `/api/admin`) |
| `investigator` / `supervisor` / `admin` | `POST /api/auth/login` | All Police Dashboard & Intelligence APIs | Citizen-only `/api/citizen/my-complaints` |

**Seeded Demo Credentials:**
- Citizen: `karthik.demo@citizen.test` / `Citizen@2026`
- Investigator: `inspector.arjun` / `Vigil@2026`
- Supervisor: `dsp.kavitha` / `Vigil@2026`
- Admin: `admin.cyber` / `Admin@2026`

---

## 3. Standardized Error Format

Every 4xx/5xx API error returns consistent JSON (never HTML):
```json
{
  "error": "Human-readable explanation of what failed",
  "code": "VALIDATION_ERROR | AUTH_REQUIRED | INVALID_TOKEN | FORBIDDEN_ROLE | FORBIDDEN_OWNERSHIP | INVALID_FILE | SSRF_BLOCKED | NOT_ALLOWLISTED | RATE_LIMIT_EXCEEDED | NOT_FOUND",
  "timestamp": "2026-12-27T13:30:00.000Z"
}
```

---

## 4. Core Endpoint Reference & Example Payloads

### A. Citizen Portal
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/citizen/auth/register` | Public | Register citizen (`fullName`, `email`, `password`, `phone`, `district`, `preferredLanguage`) |
| `POST` | `/api/citizen/auth/login` | Public | Citizen login (`email`, `password`) → `{ token, user }` |
| `GET` | `/api/citizen/auth/me` | Citizen JWT | Active citizen profile |
| `POST` | `/api/citizen/complaints` | Optional Citizen JWT | Submit complaint (`multipart/form-data` with up to 5 validated `attachments`, or JSON). Automatically runs multilingual AI pipeline, duplicate detection, priority scoring, SHA-256 archival, and adaptive patrol queue enqueue! |
| `GET` | `/api/citizen/my-complaints` | Citizen JWT | List only complaints submitted by the authenticated citizen |
| `GET` | `/api/citizen/complaints/:complaintId` | Citizen JWT | Sanitized single-complaint view (strict ownership check) |
| `GET` | `/api/citizen/track/:ackNo` | Public | Track complaint progress milestones by Acknowledgement No |

**Example `POST /api/citizen/complaints` Response (`201 Created`):**
```json
{
  "acknowledgementNo": "VIGIL-TN-2026-101002",
  "complaintId": "CMP-2026-1002",
  "status": "Received — Queued for Investigation",
  "detectedLanguage": "Tanglish",
  "probableCategory": "Fake Investment / Trading Scam",
  "priorityTier": "Critical",
  "priorityScore": 91.4,
  "extractedIndicatorCount": 7,
  "scheduledPatrolIds": ["PAT-SCHED-01"],
  "historicalMemoryHits": 2,
  "attachmentsSaved": 1,
  "storageMode": "mongodb-atlas",
  "portalNotice": "Submitted to KAAVAL VIZHI / VIGIL NCRP-style demonstration portal (NOT an official NCRP submission)."
}
```

### B. Police Dashboard, Complaints & Multi-Agent Investigation
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Officer sign-in (`username`, `password`) → `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer JWT | Active session user profile (works for both Police and Citizen JWTs) |
| `POST` | `/api/auth/logout` | Bearer JWT | Audited stateless logout acknowledgement |
| `GET` | `/api/complaints/dashboard/summary` | Police JWT | Dynamic KPIs, district trends, 21-day trend, language/category breakdown, recent alerts |
| `GET` | `/api/complaints` | Police JWT | Filterable queue (`search`, `district`, `category`, `language`, `priority`, `duplicatesOnly`, `campaignId`, `sortBy=priority\|loss\|recent`, `page`, `limit`) |
| `GET` | `/api/complaints/:id` | Police JWT | Full complaint dossier + related complaints + Fraud Memory + Blacklist + investigations + vault |
| `GET` | `/api/complaints/:id/correlate` | Police JWT | **Cross-Complaint Correlation & Duplicate Analysis** (shared indicators, TF-IDF duplicates, matching campaigns, recurring historical matches, Persistent Fraud Memory hits) |
| `POST` | `/api/complaints/:id/analyze` | Police JWT | Re-run multilingual AI summarization & indicator extraction (persists to MongoDB Atlas) |
| `PATCH` | `/api/complaints/:id/status` | Police JWT | Update complaint workflow status `{ status, remarks? }` (persists to MongoDB Atlas) |
| `POST` | `/api/complaints/import-ncrp` | Police JWT | Multipart `file` CSV/XLSX NCRP ingestion + optional JSON `columnMapping` |
| `POST` | `/api/complaints/:id/priority-override` | Police JWT | Body `{ tier, reason }` — audited officer priority override (persists to MongoDB Atlas) |
| `POST` | `/api/investigations/trace/:complaintId` | Police JWT | **One-Click 9-Agent Autonomous Investigation** (streams Socket.IO `investigation:progress`, persists to MongoDB Atlas) |
| `GET` | `/api/investigations/complaint/:complaintId` | Police JWT | List all investigations recorded for a complaint |
| `GET` | `/api/investigations/:id/agents` | Police JWT | Per-agent execution steps, timings, findings, and `humanReviewRequired` flag |
| `POST` | `/api/investigations/assistant` | Police JWT | Grounded AI assistant `{ question, caseId }` returning citation-backed answer |

### C. Autonomous Cyber Patrolling & Controlled Test Sites
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/patrol/scan` | Police JWT | SSRF/allowlist-guarded passive patrol `{ url, caseId }` → SHA-256 capture, 3-axis risk, `domainIntelligence`, and `recurrenceDetection` |
| `GET` | `/api/patrol/domain/:domain` | Police JWT | Permitted public domain & infrastructure intelligence (live DNS / synthetic `.test` registry + shared-CDN guard) |
| `GET` | `/api/patrol/schedules` | Police JWT | Adaptive Weighted-AoI ranked patrol queue + scheduler status |
| `POST` | `/api/patrol/schedules` | Police JWT | Enqueue permitted URL `{ url, intervalMinutes, priorityScore, reason }` |
| `POST` | `/api/patrol/schedules/:scheduleId/run` | Police JWT | Execute specific scheduled patrol immediately (returns `patrol`, `domainIntelligence`, `recurrenceDetection`, `changeDetected`) |
| `GET` | `/api/patrol/tasks` | Police JWT | Completed patrol task execution log |
| `POST` | `/api/patrol/scheduler/tick` | Police JWT | Run 1 adaptive scheduler verification tick immediately |
| `POST` | `/api/patrol/scheduler/toggle` | Police JWT | Pause/resume periodic background patrol scheduler `{ enabled: true\|false }` |
| `POST` | `/api/patrol/test-sites/:slug/mutate` | Police JWT | Rotate displayed UPI on controlled demo site (`finvest-vip`) for live change-detection demo |
| `POST` | `/api/patrol/test-sites/reset` | Police JWT | Reset controlled demo sites & baseline schedule UPI back to `apex.wealthpool@demobank` |

### D. Payment (UPI/Bank) & EXPLOITX Cryptocurrency Intelligence
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/financial/upi` | Police JWT | Recurring UPIs, fund-flow graph, transaction timeline & potential mule-account patterns |
| `POST` | `/api/financial/upi/investigate` | Police JWT | **One-Click Payment Investigation** `{ complaintId?, upiId?, utr? }` (3-hop BFS + mule indicators) |
| `POST` | `/api/financial/upi/import-statement` | Police JWT | Batch CSV/XLSX `file` or JSON `{ transactions: [...] }` statement import |
| `GET` | `/api/financial/exploitx` | Police JWT | Multi-hop crypto graph, Golden Window urgency, Evidence Window VASP request |
| `POST` | `/api/financial/exploitx/validate` | Police JWT | Validate EVM/TRON/BTC wallet or TxHash `{ value }` |
| `POST` | `/api/financial/exploitx/investigate` | Police JWT | **One-Click EXPLOITX Investigation** `{ complaintId?, walletOrHash? }` (separates observed txs vs inferred associations) |

### E. Knowledge Graph, Stress Testing, Evidence Vault, Notifications & Reports
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/graph/unified` | Police JWT | Cytoscape-ready nodes & edges (`campaignId`, `search`, `edgeCategory`, `nodeType`, `untilDate`) |
| `GET` | `/api/graph/campaigns` | Police JWT | Campaigns & Scam Reincarnation detection |
| `GET` | `/api/graph/timeline` | Police JWT | Investigation Time Machine snapshots |
| `GET` | `/api/graph/memory` | Police JWT | Persistent Fraud Memory (`?search=`) |
| `POST` | `/api/verification/stress-test` | Police JWT | Clue ablation simulator `{ caseId, campaignId, excludedClueIds: [...] }` |
| `POST` | `/api/verification/counter-evidence` | Police JWT | Counter-Evidence AI challenge `{ caseId, proposedConfidence, clues, sharedCdnDetected }` |
| `POST` | `/api/verification/decision` | Police JWT | Signed officer decision `{ caseId, action, newClassification?, remarks }` |
| `GET` | `/api/evidence` | Police JWT | Digital Evidence Vault listing (`?caseId=&originalOnly=true|false`) |
| `POST` | `/api/evidence/upload` | Police JWT | Validated officer evidence upload (`multipart/form-data` field `file`) |
| `GET` | `/api/evidence/:evidenceId` | Police JWT | Evidence metadata + **chain-of-custody history** + **investigator notes** |
| `POST` | `/api/evidence/:evidenceId/notes` | Police JWT | Append investigator note `{ note }` |
| `POST` | `/api/evidence/:evidenceId/verify` | Police JWT | Live SHA-256 integrity re-verification |
| `GET` | `/api/evidence/:evidenceId/download` | Police JWT | Audited evidence file download |
| `GET` | `/api/notifications` | Police JWT | Police notifications feed (`?unreadOnly=true`) + `unreadCount` |
| `POST` | `/api/notifications/:id/read` | Police JWT | Mark notification read (`POST /api/notifications/read-all` for all) |
| `GET` | `/api/reports/case/:complaintId?format=pdf|xlsx|csv|json` | Police JWT | Evidence-linked investigation report export |
| `POST` | `/api/reports/notices/section79` | Police JWT | Generate DRAFT Section 79(3)(b) notice (requires `Verified` case; `409` otherwise) |
| `GET` | `/api/reports/notices/:noticeId/export/pdf|docx` | Police JWT | Download Draft Section 79(3)(b) notice |

---

## 5. Real-Time Socket.IO Events

Connect with `io(VITE_SOCKET_URL, { transports: ['websocket', 'polling'] })`:

| Event | Direction | Payload |
|---|---|---|
| `vigil:connected` | Server → Client | `{ mode, storageMode, patrolSchedulerRunning, timestamp }` |
| `complaint:new` | Server → Police | `{ notificationId, complaintId, acknowledgementNo, district, category, reportedLoss, priorityTier, priorityScore, scheduledPatrols }` |
| `investigation:progress` | Server → Police | `{ investigationId, complaintId, step, status, detail, timestamp }` |
| `patrol:task_completed` | Server → Police | `{ taskId, scheduleId, url, status, changeDetected, recurrenceDetection, evidenceId, sha256, nextPlannedCheckAt }` |
| `patrol:change_detected` | Server → Police | `{ notificationId, scheduleId, url, previousUpi, newUpi, sha256, summary }` |
| `patrol:recurrence_detected` | Server → Police | `{ taskId, scheduleId, url, matchedCampaigns, matchedMemoryIndicators }` |

---

## 6. Integration Status Disclosure (Functional vs. Simulated vs. Postponed)

- **Functional & Live:** Citizen/Police RBAC Auth, MongoDB Atlas (`kaaval_vizhi`) persistence, Multilingual AI Summarization/Classification (Tamil/English/Tanglish via Python FastAPI + Scikit-learn), Duplicate Detection, Cross-Complaint Correlation, Explainable Priority Queue, Adaptive Cyber Patrol Scheduler & Controlled Test-Site Change/Recurrence Detection, Counter-Evidence & Stress Testing, SHA-256 Evidence Vault & Custody, Notifications, and PDF/DOCX/XLSX/CSV Reports & Draft Section 79(3)(b) Notices.
- **Simulated (Clearly Labelled):** NCRP intake demo portal, Synthetic UPI/Banking ledger, `.test` WHOIS metadata, and EXPLOITX demonstration adapter (original EXPLOITX integration intentionally postponed per team priority).
- **Optional / Offline Unless Configured:** Local Ollama LLM (`OLLAMA_BASE_URL`), Neo4j Bolt (`NEO4J_URI`), live Ethereum RPC (`ETH_RPC_URL`).
