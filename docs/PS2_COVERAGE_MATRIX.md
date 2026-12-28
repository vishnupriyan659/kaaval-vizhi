# PS2 Requirements Coverage Matrix — PROJECT VIGIL

| Requirement / Module | Implementation Files | Status | Verification Method |
|---|---|---|---|
| **Two-Portal Architecture (Portal A Citizen + Portal B Police)** | `frontend/src/pages/CitizenPortal.tsx`, `frontend/src/components/Layout.tsx`, `backend/src/routes/citizenRoutes.js` | Implemented | E2E API test #3 & Frontend build |
| **Module 1: NCRP CSV/XLSX Ingestion Pipeline** | `backend/src/routes/complaintRoutes.js`, `frontend/src/pages/ComplaintIntelligence.tsx`, `data/samples/` | Implemented | Sample CSV/XLSX generation + upload endpoint |
| **Module 2: Multilingual AI Complaint Intelligence (Tamil/English/Tanglish)** | `ai-service/app/agents/complaint_intel.py` | Implemented | Pytest `test_multilingual_tamil_and_tanglish_analysis` |
| **Module 3: Hybrid Digital Indicator Extraction (16 Types + QR)** | `ai-service/app/agents/indicator_extract.py` | Implemented | Pytest indicator extraction + OpenCV `QRCodeDetector` |
| **Module 4: Duplicate Detection & Preservation** | `ai-service/app/agents/duplicate_detect.py` | Implemented | Pytest `test_duplicate_detection_preserves_counts` |
| **Module 5: Explainable AI Priority Engine + Overrides** | `ai-service/app/agents/priority_engine.py`, `frontend/src/pages/InvestigationQueue.tsx` | Implemented | Priority factor breakdown + audited override |
| **Module 6: One-Click "Trace All Available Evidence"** | `ai-service/app/orchestrator.py`, `backend/src/routes/investigationRoutes.js`, `frontend/src/pages/InvestigationWorkspace.tsx` | Implemented | E2E API test #5 + live Socket.IO progress |
| **Module 7: Autonomous Passive Cyber Patrolling + SHA-256** | `ai-service/app/agents/cyber_patrol.py`, `backend/src/routes/patrolRoutes.js`, `backend/src/services/testSiteServer.js` | Implemented | E2E API test #9 + allowlist block pytest |
| **Module 8: Domain & Infrastructure Intelligence + Shared-CDN Guard** | `ai-service/app/agents/cyber_patrol.py` (`collect_domain_intelligence`) | Implemented | Live DNS (`dnspython`) + synthetic `.test` registry |
| **Module 9: Blacklist & Historical Intelligence Adapter** | `backend/src/routes/patrolRoutes.js`, `frontend/src/pages/CyberPatrolPage.tsx` | Implemented | All 9 status states supported |
| **Module 10: 3-Axis Website & Payment Risk Assessment** | `ai-service/app/agents/cyber_patrol.py` (`assess_website_and_payment_risk`) | Implemented | Separate Website Risk, Payment Risk, Evidence Confidence |
| **Module 11: UPI & Banking Fraud Intelligence + Fund-Flow Graph** | `backend/src/routes/financialRoutes.js`, `frontend/src/pages/FinancialIntelPage.tsx` | Implemented | E2E API test #6 + Cytoscape fund-flow graph |
| **Module 12: EXPLOITX Cryptocurrency Intelligence (Multi-Hop, Golden & Evidence Window)** | `backend/src/routes/financialRoutes.js`, `frontend/src/pages/ExploitxCryptoPage.tsx` | Implemented | E2E API test #6 (no fabricated countdown verified) |
| **Module 13: Unified Fraud Knowledge Graph (Cytoscape + Neo4j/Local)** | `backend/src/db/graphStore.js`, `frontend/src/pages/FraudNetworkPage.tsx` | Implemented | E2E API test #7 (distinct edge styles + rejected link) |
| **Module 14: Scam Reincarnation Detection** | `ai-service/app/agents/graph_campaign.py`, `frontend/src/pages/CampaignReincarnationPage.tsx` | Implemented | Links `CAMP-FINVEST-2026` to closed `CAMP-HIST-2025-01` |
| **Module 15: Counter-Evidence AI Agent** | `ai-service/app/agents/graph_campaign.py`, `backend/src/routes/verificationRoutes.js` | Implemented | Pytest & E2E test #8 (withdraws shared-CDN-only claim) |
| **Module 16: Interactive Evidence Stress Testing** | `ai-service/app/agents/graph_campaign.py`, `frontend/src/pages/CampaignReincarnationPage.tsx` | Implemented | Pytest & E2E test #8 (live recalculation on clue toggle) |
| **Module 17: Evidence-Gap Intelligence** | `ai-service/app/agents/graph_campaign.py`, `frontend/src/pages/InvestigationWorkspace.tsx` | Implemented | Confirmed / Uncertain / Missing / Providers displayed |
| **Module 18: Intelligent Patrol Scheduling + Live Mutation Detection** | `backend/src/routes/patrolRoutes.js`, `ai-service/app/evaluation/benchmark_patrol.py` | Implemented | E2E test #9 + equal-budget benchmark |
| **Module 19: Emerging Scam Early Warning + Bilingual Drafts** | `backend/src/routes/graphRoutes.js`, `frontend/src/pages/CampaignReincarnationPage.tsx` | Implemented | TN district surges + Tamil/English drafts |
| **Module 20: Investigation Time Machine (Historical Replay)** | `backend/src/routes/graphRoutes.js`, `frontend/src/pages/TimeMachinePage.tsx` | Implemented | Interactive snapshot slider reproducing state history |
| **Module 21: Persistent Fraud Memory** | `backend/src/routes/graphRoutes.js`, `frontend/src/pages/TimeMachinePage.tsx` | Implemented | Recurring indicator history + benign locks |
| **Module 22: Human Verification Centre (RBAC + Audit Trail)** | `backend/src/routes/verificationRoutes.js`, `frontend/src/pages/VerificationCentrePage.tsx` | Implemented | E2E test #10 (strictly gates Section 79(3)(b) drafts) |
| **Module 23: Digital Evidence Vault (SHA-256)** | `backend/src/services/evidenceVault.js`, `frontend/src/pages/EvidenceVaultPage.tsx` | Implemented | E2E test #10 (live SHA-256 re-verification) |
| **Module 24: Automated Reports (PDF/XLSX/CSV) & Draft Section 79(3)(b) Notices (DOCX/PDF)** | `backend/src/services/reportGenerator.js`, `frontend/src/pages/ReportsNoticesPage.tsx` | Implemented | E2E test #10 (409 before verify, valid PDF/DOCX after) |
