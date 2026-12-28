"""VIGIL Python FastAPI Service — Agentic AI, Multilingual NLP, Cyber Patrol, Stress Testing & Benchmark."""
from __future__ import annotations

import os
from typing import Any, Dict, List

import httpx
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.agents.complaint_intel import analyze_complaint
from app.agents.cyber_patrol import collect_domain_intelligence, patrol_url
from app.agents.duplicate_detect import detect_duplicates
from app.agents.graph_campaign import run_counter_evidence_agent, run_stress_test
from app.agents.indicator_extract import decode_qr_from_bytes, extract_indicators
from app.agents.priority_engine import compute_priority
from app.evaluation.benchmark_patrol import run_patrol_benchmark
from app.orchestrator import run_investigation_orchestrator
from app.schemas import (
    ComplaintAnalyzeRequest,
    CounterEvidenceRequest,
    DuplicateCheckRequest,
    OrchestratorRequest,
    PriorityRequest,
    StressTestRequest,
)

app = FastAPI(
    title="VIGIL Agentic AI & Cyber Intelligence Service",
    version="1.0.0",
    description="Tamil Nadu Police Hackathon PS2 — Multilingual NLP, Indicator Extraction, Multi-Agent Orchestrator, Cyber Patrol & Evidence Stress Testing.",
)

_raw_cors = os.getenv("CORS_ORIGINS", "*").strip()
_cors_origins = ["*"] if _raw_cors == "*" else [o.strip().rstrip("/") for o in _raw_cors.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> Dict[str, Any]:
    ollama_url = os.getenv("OLLAMA_BASE_URL", "").strip()
    ollama_status = "not_configured"
    if ollama_url:
        try:
            async with httpx.AsyncClient(timeout=1.0) as client:
                r = await client.get(f"{ollama_url.rstrip('/')}/api/tags")
                ollama_status = "connected" if r.status_code == 200 else "unreachable"
        except Exception:
            ollama_status = "offline_fallback_active"
    return {
        "status": "ok",
        "service": "vigil-ai-service",
        "ollama_status": ollama_status,
        "nlp_engine": "deterministic-multilingual-nlp + scikit-learn-tfidf",
        "qr_decoder": "opencv-qr-detector",
    }


@app.post("/api/ai/analyze-complaint")
async def api_analyze_complaint(req: ComplaintAnalyzeRequest):
    return await analyze_complaint(req)


class ExtractRequest(BaseModel):
    text: str
    source_field: str = "description"
    extra_fields: Dict[str, Any] = {}


@app.post("/api/ai/extract-indicators")
async def api_extract_indicators(req: ExtractRequest):
    inds = extract_indicators(req.text, req.source_field, req.extra_fields)
    return {"count": len(inds), "indicators": [i.model_dump() for i in inds]}


@app.post("/api/ai/decode-qr")
async def api_decode_qr(file: UploadFile = File(...)):
    content = await file.read()
    return decode_qr_from_bytes(content)


@app.post("/api/ai/detect-duplicates")
async def api_detect_duplicates(req: DuplicateCheckRequest):
    return detect_duplicates(req)


@app.post("/api/ai/priority")
async def api_priority(req: PriorityRequest):
    return compute_priority(req)


class PatrolRequest(BaseModel):
    url: str
    allowlist: List[str] = []
    blacklist_entries: List[Dict[str, Any]] = []


@app.post("/api/ai/patrol")
async def api_patrol(req: PatrolRequest):
    ev_dir = os.getenv("EVIDENCE_VAULT_DIR")
    return await patrol_url(req.url, req.allowlist, evidence_dir=ev_dir, blacklist_entries=req.blacklist_entries)


class DomainRequest(BaseModel):
    domain: str


@app.post("/api/ai/domain-intel")
async def api_domain_intel(req: DomainRequest):
    return collect_domain_intelligence(req.domain)


@app.post("/api/ai/stress-test")
async def api_stress_test(req: StressTestRequest):
    return run_stress_test(req)


@app.post("/api/ai/counter-evidence")
async def api_counter_evidence(req: CounterEvidenceRequest):
    return run_counter_evidence_agent(req)


@app.post("/api/ai/investigate")
async def api_investigate(req: OrchestratorRequest):
    return await run_investigation_orchestrator(req)


@app.get("/api/ai/evaluation/patrol-benchmark")
async def api_patrol_benchmark():
    return run_patrol_benchmark()
