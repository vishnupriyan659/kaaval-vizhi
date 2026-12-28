# VIGIL System Architecture & Agentic AI Workflow

## 1. End-to-End Platform Architecture

```mermaid
flowchart LR
    subgraph Portals["Two-Portal React + TypeScript UI (Vite / Vercel)"]
        PA["Portal A: Citizen Intake & Tracker\n(English / Tamil / Tanglish)"]
        PB["Portal B: Police Intelligence Workspace\n(Command Centre, Patrol, EXPLOITX, Graph, Stress Test)"]
    end

    subgraph Backend["Node.js + Express + Socket.IO API (:4000)"]
        AUTH["JWT Auth + RBAC + Audit Log"]
        API["REST Controllers (11 Route Modules)"]
        VAULT["SHA-256 Digital Evidence Vault"]
        REPORT["Report & Draft Sec 79(3)(b) Generator\n(PDF / DOCX / XLSX / CSV)"]
        TESTSITES["Controlled Test-Site Server (:4050)\n(Supports Live UPI Rotation)"]
    end

    subgraph AI["Python FastAPI Agentic AI Service (:8001)"]
        ORCH["Central Agentic Orchestrator\n(Conditional StateGraph, 14 Agents)"]
        NLP["Multilingual NLP + Scikit-learn TF-IDF\n(+ Optional Local Ollama LLM)"]
        PATROL["Allowlisted Passive Cyber Patrol\n+ DNS/SSL + 3-Axis Risk Scorer"]
        CE["Counter-Evidence & Stress-Test Engine"]
        QR["OpenCV QR Decoder"]
    end

    subgraph Storage["Dual-Mode Local & Production Storage"]
        DB["MongoDB (Mongoose)\nor Local Persistent Store"]
        GRAPH["Neo4j Property Graph\nor Built-in Graph Engine"]
        FS["Local Evidence Vault Filesystem"]
    end

    PA --> API
    PB --> AUTH --> API
    API <--> ORCH
    ORCH --> NLP
    ORCH --> PATROL
    ORCH --> CE
    ORCH --> QR
    PATROL -. "Allowlisted Passive GET" .-> TESTSITES
    API --> DB
    API --> GRAPH
    API --> VAULT --> FS
    API --> REPORT
```

---

## 2. Agentic AI Conditional Orchestration Workflow (14 Agents)

```mermaid
flowchart TD
    START["Citizen Complaint / NCRP Record\n(Untrusted Input Sandboxed)"] --> A1["1. Complaint Intelligence Agent\n(Tamil/English/Tanglish + Verbatim Citations)"]
    A1 --> A2["2. Indicator Extraction Agent\n(16 Types: URL, Domain, UPI, UTR, Crypto, Social, QR)"]
    A2 --> A3["3. Duplicate Detection Agent\n(Scikit-learn TF-IDF + Identifier Overlap)"]

    A3 --> ROUTE{"Conditional Evidence Router"}

    ROUTE -- "URL Present" --> A5["5. Cyber Patrol Agent\n(Passive GET, Allowlist, SHA-256, 3-Axis Risk)"]
    ROUTE -- "Domain Present" --> A6["6. Domain Intelligence Agent\n(DNS/ASN/SSL + Shared-CDN Guard)"]
    ROUTE -- "UPI / UTR / QR Present" --> A7["7. Payment Intelligence Agent\n(Pool Correlation + Documented Fund Flow)"]
    ROUTE -- "Wallet / TxHash Present" --> A8["8. EXPLOITX Crypto Agent\n(Multi-Hop, Patterns, Golden & Evidence Window)"]

    A5 --> A9["9. Campaign Correlation Agent"]
    A6 --> A9
    A7 --> A9
    A8 --> A9

    A9 --> A10["10. Scam Reincarnation Agent\n(Compare vs Historical Campaigns)"]
    A10 --> A11["11. Counter-Evidence AI Agent\n(Challenges Shared CDN, Duplicates, Benign Entities)"]
    A11 --> A4["4. Explainable Priority Agent\n(Weighted Score + Golden Window)"]
    A4 --> A12["12. Evidence-Gap Agent\n(Known / Uncertain / Missing + Patrol Priority)"]
    A12 --> A13["13. Early Warning Agent\n(TN District Surge + Bilingual Drafts)"]
    A13 --> HUMAN["MANDATORY HUMAN REVIEW CHECKPOINT\n(Officer Verification Centre + Stress Testing)"]
    HUMAN -- "Verified Only" --> A14["14. Reporting & Draft Sec 79(3)(b) Agent\n(Never Auto-Transmitted)"]
```

## 3. Core Safety & Epistemic Design Guarantees

- **Prompt Injection Defense:** Complaint text and webpage HTML are strictly segregated as untrusted data; injection patterns are detected, logged, and never permitted to alter routing, authorization, or verdicts.
- **Zero Autonomous Enforcement:** VIGIL never blocks websites, freezes bank accounts, or sends intermediary notices automatically.
- **Anti-False-Positive Architecture:** Shared hosting/CDN IPs are capped at ≤28% confidence when unsupported by independent financial or victim evidence, and the Counter-Evidence Agent explicitly withdraws unsupported links (demonstrated live on `kovai-textiles.test`).
- **Missing Evidence ≠ Proof of Fraud:** Unavailable WHOIS, offline sites, or missing bank KYC are surfaced cleanly in the Evidence-Gap panel rather than inflating risk scores.
