# VIGIL API Reference

Base URL (Backend): `http://127.0.0.1:4000`
Base URL (Python AI Service): `http://127.0.0.1:8001`
Base URL (Controlled Test Sites): `http://127.0.0.1:4050`

All `/api/complaints`, `/api/investigations`, `/api/patrol`, `/api/financial`, `/api/graph`, `/api/verification`, `/api/evidence`, `/api/reports`, and `/api/admin` routes require `Authorization: Bearer <JWT>`.

## 1. Authentication & Portal A (Citizen)
- `POST /api/auth/login` — Authenticate police officer (`username`, `password`) → returns JWT + role profile.
- `GET /api/auth/me` — Verify active officer session.
- `POST /api/citizen/complaints` — Public multipart/JSON citizen complaint submission (supports attachments, auto-runs multilingual AI analysis, duplicate check, priority scoring, SHA-256 vault archival, and emits `complaint:new` via Socket.IO).
- `GET /api/citizen/track/:ackNo` — Public acknowledgement & investigation progress tracker.

## 2. Complaints, NCRP Ingestion & Priority Queue
- `GET /api/complaints/dashboard/summary` — Dynamically calculated KPIs, TN district counts, daily trends, category/language breakdowns, and live alerts.
- `GET /api/complaints` — Paginated, filterable (`search`, `district`, `category`, `language`, `priority`, `duplicatesOnly`, `campaignId`, `sortBy`).
- `GET /api/complaints/:id` — Full case intelligence, related complaints, Fraud Memory hits, Blacklist hits, investigations, verifications, and vault items.
- `POST /api/complaints/import-ncrp` — Multipart CSV/XLSX upload with column mapping, missing-field reporting, duplicate flagging, and original file SHA-256 preservation.
- `GET /api/complaints/import/sample/:format` — Download reusable synthetic NCRP sample (`csv` or `xlsx`).
- `POST /api/complaints/:id/priority-override` — Audited officer priority override.

## 3. One-Click Investigation & AI Assistant
- `POST /api/investigations/trace/:complaintId` — **Signature One-Click "Trace All Available Evidence"** invoking the 14-agent orchestrator with real-time Socket.IO `investigation:progress` events.
- `GET /api/investigations` / `GET /api/investigations/:id` — Retrieve persisted investigations and audit trails.
- `POST /api/investigations/assistant` — Grounded AI Investigation Assistant citing live store records.

## 4. Cyber Patrol, Domain Intel, Blacklist & Controlled Test Sites
- `POST /api/patrol/scan` — Authorized allowlisted passive website patrol + SHA-256 capture + 3-axis risk scoring + live payment-reference change detection.
- `GET /api/patrol/schedules` / `POST /api/patrol/schedules/:scheduleId/run` — Evidence-aware intelligent patrol schedule queue and on-demand execution.
- `GET /api/patrol/test-sites` / `POST /api/patrol/test-sites/:slug/mutate` / `POST /api/patrol/test-sites/reset` — Controlled test-site live UPI mutation controls for Demo Steps 13–14.
- `GET /api/patrol/blacklist` / `POST /api/patrol/blacklist` — Blacklist & historical intelligence adapter.

## 5. Financial Intelligence (UPI/Bank) & EXPLOITX Crypto
- `GET /api/financial/upi` — Correlated UPI IDs, aggregated losses, documented synthetic transactions, and interactive fund-flow graph.
- `POST /api/financial/upi/transactions` — Import an authorized documented banking/UPI transfer.
- `GET /api/financial/exploitx` — Multi-chain status, bounded 4-hop crypto graph, suspicious pattern observations, Golden Window urgency (no fabricated countdown), and Evidence Window VASP recommendation.

## 6. Graph, Campaigns, Early Warning, Time Machine & Fraud Memory
- `GET /api/graph/unified` — Cytoscape-ready Unified Fraud Knowledge Graph (`campaignId`, `search`, `edgeCategory`, `nodeType`, `untilDate`).
- `GET /api/graph/campaigns` — Active & historical campaigns with Scam Reincarnation parent linkage.
- `GET /api/graph/early-warning` / `POST /api/graph/early-warning/draft-advisory` — District/category surge analysis + Tamil & English draft public advisories.
- `GET /api/graph/timeline` — Investigation Time Machine historical snapshots.
- `GET /api/graph/memory` / `POST /api/graph/memory/:memoryId/remark` — Persistent Fraud Memory query & officer annotation.

## 7. Stress Testing, Counter-Evidence, Verification, Vault, Reports & Admin
- `POST /api/verification/stress-test` — Interactive Evidence Stress Testing (recalculates confidence & leave-one-out clue impacts while preserving original evidence).
- `POST /api/verification/counter-evidence` — Executes Counter-Evidence AI Agent against proposed relationship claims.
- `GET /api/verification/queue` / `POST /api/verification/decision` — Human Verification Centre decisions with audit & vault logging.
- `GET /api/evidence` / `POST /api/evidence/:evidenceId/verify` — Digital Evidence Vault & live SHA-256 re-verification.
- `GET /api/reports/case/:complaintId?format=json|csv|xlsx|pdf` — Evidence-linked investigation report exports.
- `POST /api/reports/notices/section79` & `GET /api/reports/notices/:noticeId/export/:format` — Officer-verified Draft Section 79(3)(b) IT Act notice generation (`pdf` / `docx`).
- `GET /api/admin/status` / `PUT /api/admin/settings` / `POST /api/admin/reset-dataset` / `GET /api/admin/audit-logs` / `GET /api/admin/evaluation/patrol-benchmark`.

## 8. Real-Time Socket.IO Events
- `complaint:new` — Broadcast to Police Command Centre when a citizen submits a complaint.
- `investigation:progress` — Streams per-agent execution progress during One-Click Tracing.
- `patrol:change_detected` — Broadcast when Cyber Patrol detects a live payment-reference mutation on a monitored site.
