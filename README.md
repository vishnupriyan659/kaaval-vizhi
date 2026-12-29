# PROJECT VIGIL — Agentic AI for Cyber Patrolling & Digital Intelligence

**Tamil Nadu Police Hackathon 2026–2027 · Problem Statement 2 (PS2)**  
**Tagline:** *One Complaint. Connected Intelligence. Smarter Investigations.*

---

## Overview

**VIGIL** is a full-stack, locally deployable cybercrime intelligence and autonomous cyber patrolling platform designed for Tamil Nadu Police under mandatory human-in-the-loop supervision. It unifies:

1. **Portal A — Citizen Complaint Intake & Tracker** (English, Tamil `தமிழ்`, and Tanglish intake, screenshot/QR SHA-256 archival, instant acknowledgement number, and status tracking; explicitly marked as a supplementary intake & demonstration interface, not an official NCRP replacement).
2. **Portal B — Police Intelligence Command Centre** (RBAC-authenticated workspace covering all 24 PS2 investigative modules, including NCRP CSV/XLSX ingestion, Multilingual AI Analysis, Duplicate Preservation, Explainable Priority Queue, **One-Click "Trace All Available Evidence"**, Controlled Passive Cyber Patrolling, 3-Axis Risk Assessment, UPI & Banking Fund-Flow Intelligence, **EXPLOITX** Multi-Hop Crypto Intelligence, Unified Cytoscape.js Fraud Knowledge Graph, Scam Reincarnation Detection, **Counter-Evidence AI Agent**, **Interactive Evidence Stress Testing**, Evidence-Gap Intelligence, Evidence-Aware Intelligent Patrol Scheduling, Emerging Scam Early Warning, Investigation Time Machine, Persistent Fraud Memory, Human Verification Centre, SHA-256 Digital Evidence Vault, and Reports / Draft Section 79(3)(b) Notices).

---

## Architecture & Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Cytoscape.js, Apache ECharts, MapLibre GL, Lucide Icons, Socket.IO Client |
| **Backend** | Node.js, Express.js, Socket.IO, Mongoose (MongoDB), Neo4j Driver, JWT + bcrypt RBAC, Multer, XLSX, PDFKit, DOCX, Controlled Test-Site Server |
| **Agentic AI Service** | Python 3.11, FastAPI, Pydantic v2, LangGraph-compatible Conditional StateGraph Orchestrator (14 specialized agents), Scikit-learn (TF-IDF Cosine Similarity), NetworkX, OpenCV (`QRCodeDetector`), Pillow, BeautifulSoup4, dnspython, eth-utils, base58, Optional Ollama LLM |
| **Deployment** | Local standalone execution (zero-dependency persistent store fallback), Docker Compose (MongoDB + Neo4j + Ollama + FastAPI + Backend), Vercel frontend deployment (`vercel.json`) |

---

## Quick Start (Local Development — Runs Immediately Without Docker)

### 1. Environment Configuration

Copy `.env.example` to `.env` if you want to customize ports, MongoDB, Neo4j, or Ollama settings. By default, VIGIL runs seamlessly in **Public Demonstration Mode** with 1,000 deterministic synthetic multilingual complaints and zero paid API dependencies.

### 2. Start the Python FastAPI Agentic AI Service (Port 8001)

```powershell
cd ai-service
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Or using `uv`:

```powershell
cd ai-service
uv sync
uv run uvicorn app.main:app --host 127.0.0.1 --port 8001
```

### 3. Start the Node.js Backend & Controlled Test-Site Server (Ports 4000 & 4050)

```powershell
cd backend
npm install
npm start
```

Or using `yarn`:

```powershell
cd backend
yarn install
yarn start
```

- Backend API & Socket.IO: `http://127.0.0.1:4000`
- Controlled Cyber Patrol Test Sites: `http://127.0.0.1:4050/sites/finvest-vip`

### 4. Start the React Frontend (Port 5173)

```powershell
cd frontend
npm install
npm run dev
```

Or using `yarn`:

```powershell
cd frontend
yarn install
yarn dev
```

Open `http://localhost:5173` in your browser!

### 5. Local Police Deployment via Docker Compose (MongoDB + Neo4j + Ollama)

```powershell
docker compose up --build
```

---

## Default Hackathon Demonstration Accounts (RBAC)

| Role | Username | Password | Unit |
|---|---|---|---|
| **Investigator** | `inspector.arjun` | `Vigil@2026` | Chennai Cyber Crime Wing (Unit II) |
| **Supervisor** | `dsp.kavitha` | `Vigil@2026` | State Cyber Crime Investigation Centre (SCCIC) |
| **Administrator** | `admin.cyber` | `Admin@2026` | Tamil Nadu Police Cyber Command |

---

## Automated Tests & Experimental Validation

```powershell
# Backend integration & 16-step end-to-end hackathon scenario tests
cd backend && npm test
# or: cd backend && yarn test

# Python AI Service unit & agentic tests
python -m pytest ai-service/tests/test_ai_service.py -v
# or: uv run --directory ai-service pytest tests/test_ai_service.py -v

# Frontend TypeScript & Vite production build verification
cd frontend && npm run build
# or: cd frontend && yarn build
```

---

## Documentation Index

- [System Architecture & Agentic AI Workflow Diagrams](docs/ARCHITECTURE.md)
- [REST, Socket.IO & Python AI API Reference](docs/API_REFERENCE.md)
- [Database & Graph Schemas](docs/DATABASE_SCHEMAS.md)
- [PS2 Requirements Coverage Matrix](docs/PS2_COVERAGE_MATRIX.md)
- [Implementation Status Matrix (Working / Simulated / Planned)](docs/IMPLEMENTATION_STATUS.md)
- [2–3 Minute Hackathon Demo Script & Video Recording Guide](docs/DEMO_SCRIPT.md)
