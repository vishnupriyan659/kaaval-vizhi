"""Central Agentic AI Orchestrator (LangGraph-compatible conditional StateGraph).
Coordinates all 9 required KAAVAL VIZHI / VIGIL specialized agents:
1. Complaint Intelligence Agent
2. Cyber Patrol Agent
3. Website Intelligence Agent
4. Payment Intelligence Agent
5. Cryptocurrency Intelligence Agent (EXPLOITX)
6. Pattern Correlation Agent
7. Evidence Verification Agent (Counter-Evidence + Provenance)
8. Risk Assessment Agent
9. Investigation Reporting Agent
"""
from __future__ import annotations

import os
import time
from typing import Any, Dict, List

from app.agents.complaint_intel import analyze_complaint
from app.agents.cyber_patrol import collect_domain_intelligence, patrol_url
from app.agents.duplicate_detect import detect_duplicates
from app.agents.graph_campaign import (
    build_evidence_gaps,
    detect_scam_reincarnation,
    run_counter_evidence_agent,
)
from app.agents.priority_engine import compute_priority
from app.schemas import (
    AgentExecutionStep,
    CounterEvidenceRequest,
    DuplicateCheckItem,
    DuplicateCheckRequest,
    EvidenceClue,
    OrchestratorRequest,
    OrchestratorResponse,
    PriorityRequest,
)


async def run_investigation_orchestrator(req: OrchestratorRequest) -> OrchestratorResponse:
    """Execute coordinated 9-agent conditional investigation workflow on a complaint."""
    steps: List[AgentExecutionStep] = []
    routed: List[str] = []
    skipped: List[str] = []

    # 1. Complaint Intelligence Agent (NLP + Indicator Extraction)
    t0 = time.perf_counter()
    analysis = await analyze_complaint(req.complaint)
    dt_ms = int((time.perf_counter() - t0) * 1000)
    routed.append("Complaint Intelligence Agent")
    steps.append(
        AgentExecutionStep(
            agent_name="Complaint Intelligence Agent",
            status="completed",
            triggered_by=["complaint_narrative", "structured_fields"],
            duration_ms=dt_ms,
            summary=f"Detected {analysis.detected_language}; classified as {analysis.probable_fraud_category} (conf {analysis.category_confidence}); extracted {len(analysis.extracted_indicators)} indicator(s).",
            findings={
                "language": analysis.detected_language,
                "category": analysis.probable_fraud_category,
                "category_confidence": analysis.category_confidence,
                "indicator_count": len(analysis.extracted_indicators),
                "engine": analysis.engine_used,
                "prompt_injection_detected": analysis.prompt_injection_detected,
            },
        )
    )

    indicators = analysis.extracted_indicators
    by_type: Dict[str, List[str]] = {}
    for ind in indicators:
        by_type.setdefault(ind.type, []).append(ind.normalized_value)

    # 2. Cyber Patrol Agent (Conditional: URLs present)
    patrol_results: List[Dict[str, Any]] = []
    urls = by_type.get("url", [])
    if urls and req.execute_live_patrol:
        t0 = time.perf_counter()
        routed.append("Cyber Patrol Agent")
        ev_dir = os.getenv("EVIDENCE_VAULT_DIR")
        for u in urls[:3]:
            res = await patrol_url(
                u,
                allowlist=req.allowlist_domains,
                evidence_dir=ev_dir,
                blacklist_entries=req.blacklist_entries,
            )
            patrol_results.append(res)
        steps.append(
            AgentExecutionStep(
                agent_name="Cyber Patrol Agent",
                status="completed",
                triggered_by=urls[:3],
                duration_ms=int((time.perf_counter() - t0) * 1000),
                summary=f"Executed authorized passive patrol on {len(patrol_results)} URL(s); statuses: {[p['availability'] for p in patrol_results]}.",
                findings={"patrol_count": len(patrol_results), "statuses": [p["availability"] for p in patrol_results]},
                unavailable_items=[p["error"] for p in patrol_results if p.get("error")],
            )
        )
    else:
        skipped.append("Cyber Patrol Agent")
        steps.append(
            AgentExecutionStep(
                agent_name="Cyber Patrol Agent",
                status="skipped",
                triggered_by=[],
                duration_ms=0,
                summary="No URL indicators present in complaint (or live patrol disabled).",
                unavailable_items=["No target URL provided for passive website capture."],
            )
        )

    # 3. Website Intelligence Agent (Conditional: Domains or Patrolled Websites)
    domain_intel: List[Dict[str, Any]] = []
    domains = by_type.get("domain", [])
    if domains or patrol_results:
        t0 = time.perf_counter()
        routed.append("Website Intelligence Agent")
        for d in domains[:3]:
            domain_intel.append(collect_domain_intelligence(d))
        website_risk_scores = [p.get("risk_assessment", {}).get("website_risk_score") for p in patrol_results if p.get("risk_assessment")]
        steps.append(
            AgentExecutionStep(
                agent_name="Website Intelligence Agent",
                status="completed",
                triggered_by=(domains or urls)[:3],
                duration_ms=int((time.perf_counter() - t0) * 1000),
                summary=f"Collected infrastructure & website risk intel for {len(domain_intel)} domain(s) with shared-CDN caution enforced.",
                findings={"domains": domains[:3], "website_risk_scores": website_risk_scores},
            )
        )
    else:
        skipped.append("Website Intelligence Agent")
        steps.append(
            AgentExecutionStep(
                agent_name="Website Intelligence Agent",
                status="skipped",
                summary="No domain or website indicators extracted.",
            )
        )

    # 4. Payment Intelligence Agent (Conditional: UPI / bank_ref / payment_link / qr_reference)
    upi_list = by_type.get("upi_id", [])
    bank_refs = by_type.get("bank_ref", [])
    payment_intel: Dict[str, Any] = {
        "has_payment_evidence": False,
        "upi_ids": upi_list,
        "bank_refs": bank_refs,
        "matched_upi_count": 0,
        "total_linked_complaints": 1,
        "total_reported_loss": analysis.reported_financial_loss or 0.0,
        "linked_records": [],
        "disclaimer": "UPI IDs alone cannot expose private bank transactions or account-holder identity; authorized bank/NPCI records required.",
    }
    if upi_list or bank_refs or by_type.get("payment_link") or by_type.get("qr_reference"):
        t0 = time.perf_counter()
        routed.append("Payment Intelligence Agent")
        matched_recs = [
            r for r in req.known_upi_records
            if str(r.get("upi_id", "")).lower() in upi_list or str(r.get("utr", "")).upper() in bank_refs
        ]
        total_loss = (analysis.reported_financial_loss or 0.0) + sum(float(r.get("amount", 0)) for r in matched_recs)
        linked_cids = sorted({str(r.get("complaint_id", "")) for r in matched_recs if r.get("complaint_id")})
        payment_intel.update({
            "has_payment_evidence": True,
            "matched_upi_count": len(matched_recs),
            "total_linked_complaints": max(1, len(linked_cids) + 1),
            "total_reported_loss": round(total_loss, 2),
            "linked_records": matched_recs[:15],
        })
        steps.append(
            AgentExecutionStep(
                agent_name="Payment Intelligence Agent",
                status="completed",
                triggered_by=(upi_list + bank_refs)[:4],
                duration_ms=int((time.perf_counter() - t0) * 1000),
                summary=f"Correlated {len(upi_list)} UPI ID(s) and {len(bank_refs)} bank ref(s); matched {len(matched_recs)} documented synthetic record(s).",
                findings={"matched_records": len(matched_recs), "aggregated_loss": round(total_loss, 2)},
            )
        )
    else:
        skipped.append("Payment Intelligence Agent")
        steps.append(
            AgentExecutionStep(
                agent_name="Payment Intelligence Agent",
                status="skipped",
                summary="No UPI, bank UTR, QR, or payment link indicators extracted.",
            )
        )

    # 5. Cryptocurrency Intelligence Agent (EXPLOITX — Conditional: crypto_wallet or tx_hash)
    wallets = by_type.get("crypto_wallet", [])
    tx_hashes = by_type.get("tx_hash", [])
    exploitx_intel: Dict[str, Any] = {
        "has_crypto_evidence": False,
        "wallets": wallets,
        "tx_hashes": tx_hashes,
        "golden_window_urgency": 0.0,
        "hop_count": 0,
        "patterns_observed": [],
        "evidence_window": {},
    }
    if wallets or tx_hashes:
        t0 = time.perf_counter()
        routed.append("Cryptocurrency Intelligence Agent")
        matched_txs = [
            tx for tx in req.known_crypto_records
            if str(tx.get("from", "")).lower() in [w.lower() for w in wallets]
            or str(tx.get("to", "")).lower() in [w.lower() for w in wallets]
            or str(tx.get("tx_hash", "")).lower() in [h.lower() for h in tx_hashes]
        ]
        patterns: List[str] = []
        if len(matched_txs) >= 2:
            patterns.append("Rapid multi-hop transfer sequence observed (investigative observation)")
        if any(tx.get("pattern") == "fund_splitting" for tx in matched_txs):
            patterns.append("Fund splitting across intermediate wallets observed")
        if any(tx.get("exchange_label") for tx in matched_txs):
            patterns.append("Documented transfer toward labelled VASP/exchange deposit cluster")
        gw_score = min(94.0, 48.0 + len(matched_txs) * 11.0) if matched_txs else 35.0
        ex_label = next((tx.get("exchange_label") for tx in matched_txs if tx.get("exchange_label")), None)
        exploitx_intel.update({
            "has_crypto_evidence": True,
            "network": matched_txs[0].get("network", "Ethereum/EVM") if matched_txs else "Ethereum/EVM",
            "hop_count": len(matched_txs),
            "matched_transactions": matched_txs[:12],
            "patterns_observed": patterns or ["Wallet reference recorded; awaiting on-chain tx hash confirmation"],
            "golden_window_urgency": round(gw_score, 1),
            "golden_window_note": "Explainable urgency score derived from transfer recency & liquidity proximity (no fabricated countdown).",
            "evidence_window": {
                "service_provider": ex_label or "Unknown — requires authorized blockchain attribution check",
                "records_to_request": [
                    "Account holder KYC and verified phone/email for deposit address",
                    "Deposit/withdrawal ledger timestamps and linked fiat off-ramp bank accounts",
                    "Login IP logs during transaction window",
                ],
                "identity_disclaimer": "Wallet addresses do not establish personal identity; verified VASP KYC records are mandatory.",
            },
        })
        steps.append(
            AgentExecutionStep(
                agent_name="Cryptocurrency Intelligence Agent",
                status="completed",
                triggered_by=(wallets + tx_hashes)[:4],
                duration_ms=int((time.perf_counter() - t0) * 1000),
                summary=f"EXPLOITX traced {len(matched_txs)} documented synthetic/public transfer(s); Golden Window urgency {gw_score:.1f}/100.",
                findings={"hop_count": len(matched_txs), "golden_window_urgency": gw_score, "vasp": ex_label},
            )
        )
    else:
        skipped.append("Cryptocurrency Intelligence Agent")
        steps.append(
            AgentExecutionStep(
                agent_name="Cryptocurrency Intelligence Agent",
                status="skipped",
                summary="No cryptocurrency wallet address or transaction hash found.",
            )
        )

    # 6. Pattern Correlation Agent (Duplicate Detection + Campaign & Scam Reincarnation Correlation)
    t0 = time.perf_counter()
    routed.append("Pattern Correlation Agent")
    dup_resp = detect_duplicates(
        DuplicateCheckRequest(
            target=DuplicateCheckItem(
                complaint_id=req.complaint.complaint_id,
                description=req.complaint.description,
                indicators=[i.normalized_value for i in indicators],
                reported_loss=analysis.reported_financial_loss,
                district=req.complaint.district,
            ),
            corpus=req.corpus,
        )
    )
    recurrence = detect_scam_reincarnation(
        req.complaint.description,
        [i.model_dump() for i in indicators],
        analysis.probable_fraud_category,
        req.known_campaigns,
    )
    steps.append(
        AgentExecutionStep(
            agent_name="Pattern Correlation Agent",
            status="completed",
            triggered_by=["extracted_indicators", "complaint_corpus", "historical_campaigns"],
            duration_ms=int((time.perf_counter() - t0) * 1000),
            summary=f"Found {dup_resp.possible_duplicates_count} possible duplicate(s), {dup_resp.independent_supporting_reports} independent report(s); {recurrence['explanation']}",
            findings={
                "possible_duplicates": dup_resp.possible_duplicates_count,
                "independent_reports": dup_resp.independent_supporting_reports,
                "reincarnation_suspected": recurrence["reincarnation_suspected"],
                "recurrence_score": recurrence["match_score"],
            },
        )
    )

    # 7. Evidence Verification Agent (Counter-Evidence + Contradiction & Evidence-Gap Check)
    t0 = time.perf_counter()
    routed.append("Evidence Verification Agent")
    clues: List[EvidenceClue] = []
    if payment_intel["matched_upi_count"] > 0:
        clues.append(EvidenceClue(
            clue_id="clue-upi",
            label=f"Repeated UPI reference ({upi_list[0]}) across {payment_intel['total_linked_complaints']} complaints",
            clue_type="payment_identifier",
            weight=0.85,
            reliability=0.90,
            source_ref=upi_list[0],
        ))
    if exploitx_intel["hop_count"] > 0:
        clues.append(EvidenceClue(
            clue_id="clue-crypto",
            label=f"EXPLOITX documented crypto trail ({exploitx_intel['hop_count']} hop(s))",
            clue_type="blockchain_transfer",
            weight=0.82,
            reliability=0.92,
            source_ref=(wallets or tx_hashes)[0],
        ))
    if recurrence["match_score"] >= 40:
        clues.append(EvidenceClue(
            clue_id="clue-narrative",
            label=f"Modus operandi & narrative overlap with {recurrence.get('matched_campaign_name')}",
            clue_type="semantic_similarity",
            weight=0.55,
            reliability=0.72,
            source_ref=str(recurrence.get("matched_campaign_id")),
        ))
    if domain_intel:
        clues.append(EvidenceClue(
            clue_id="clue-shared-cdn",
            label=f"Shared CDN/hosting observation on {domain_intel[0]['domain']}",
            clue_type="shared_infrastructure",
            weight=0.35,
            reliability=0.50,
            is_shared_infrastructure_only=True,
            source_ref=domain_intel[0]["domain"],
        ))

    proposed_conf = min(92.0, 35.0 + len(clues) * 16.0)
    dup_ratio = dup_resp.possible_duplicates_count / max(1, dup_resp.total_related_complaints + 1)
    ce_resp = run_counter_evidence_agent(
        CounterEvidenceRequest(
            case_id=req.complaint.complaint_id,
            proposed_claim=f"Potential campaign association ({recurrence.get('matched_campaign_name') or 'New Cluster'})",
            proposed_confidence=proposed_conf,
            clues=clues,
            shared_cdn_or_host_detected=bool(domain_intel),
            duplicate_complaint_ratio=dup_ratio,
        )
    )
    gaps = build_evidence_gaps(
        analysis.model_dump(),
        patrol_results,
        payment_intel,
        exploitx_intel,
        ce_resp.model_dump(),
    )
    steps.append(
        AgentExecutionStep(
            agent_name="Evidence Verification Agent",
            status="completed",
            triggered_by=["proposed_campaign_links", "patrol_results", "domain_intelligence"],
            duration_ms=int((time.perf_counter() - t0) * 1000),
            summary=f"{ce_resp.summary} Confirmed: {len(gaps['confirmed_observations'])}, Missing: {len(gaps['missing_records'])}.",
            findings={
                "original_confidence": ce_resp.original_confidence,
                "adjusted_confidence": ce_resp.adjusted_confidence,
                "counter_evidence_status": ce_resp.recommendation_status,
                "missing_records_count": len(gaps["missing_records"]),
            },
        )
    )

    # 8. Risk Assessment Agent (Explainable Priority & Uncertainty Scoring)
    t0 = time.perf_counter()
    routed.append("Risk Assessment Agent")
    priority_resp = compute_priority(
        PriorityRequest(
            complaint_id=req.complaint.complaint_id,
            independent_complaint_count=max(dup_resp.independent_supporting_reports, payment_intel["total_linked_complaints"]),
            reported_loss=payment_intel["total_reported_loss"] or (analysis.reported_financial_loss or 0.0),
            recent_7d_growth_ratio=1.6 if recurrence["reincarnation_suspected"] else 0.7,
            site_active=any(p.get("availability") == "online" for p in patrol_results),
            evidence_reliability_score=min(0.95, 0.45 + 0.1 * len(indicators)),
            known_campaign_match=bool(recurrence["reincarnation_suspected"]),
            time_sensitive_preservation=any(p.get("availability") == "online" for p in patrol_results) or bool(wallets),
            golden_window_urgency=float(exploitx_intel["golden_window_urgency"]),
            missing_critical_evidence_count=len(analysis.missing_information),
        )
    )
    steps.append(
        AgentExecutionStep(
            agent_name="Risk Assessment Agent",
            status="completed",
            triggered_by=["pattern_correlation", "payment_intelligence", "exploitx", "evidence_verification"],
            duration_ms=int((time.perf_counter() - t0) * 1000),
            summary=f"Assigned {priority_resp.tier} priority ({priority_resp.score}/100) with factor-level explanation and uncertainty notes.",
            findings={"tier": priority_resp.tier, "score": priority_resp.score, "missing_note": priority_resp.missing_evidence_note},
        )
    )

    # 9. Investigation Reporting Agent (Next Patrol Plan + Human Approval Gate)
    t0 = time.perf_counter()
    routed.append("Investigation Reporting Agent")
    patrol_sched = {
        "recommended_interval_minutes": 15 if any(p.get("availability") == "online" for p in patrol_results) else 180,
        "priority_reason": gaps["patrol_priority_signal"],
        "target_urls": urls[:3],
        "focus_artifact": "Displayed UPI/payment reference & redirect chain change detection",
    }
    steps.append(
        AgentExecutionStep(
            agent_name="Investigation Reporting Agent",
            status="awaiting_human_review",
            triggered_by=["all_agent_findings"],
            duration_ms=int((time.perf_counter() - t0) * 1000),
            summary="Compiled structured case dossier and next verification plan. Awaiting authorized officer sign-off before any draft notice or enforcement action.",
            findings={
                "officer_approval_required": True,
                "recommended_next_verifications": gaps["recommended_next_verifications"][:4],
                "associated_service_providers": gaps["associated_service_providers"],
            },
        )
    )

    return OrchestratorResponse(
        investigation_id=req.investigation_id,
        complaint_id=req.complaint.complaint_id,
        routed_workflows=routed,
        skipped_workflows=skipped,
        agent_steps=steps,
        complaint_analysis=analysis,
        duplicate_analysis=dup_resp,
        priority_assessment=priority_resp,
        patrol_results=patrol_results,
        domain_intelligence=domain_intel,
        payment_intelligence=payment_intel,
        exploitx_intelligence=exploitx_intel,
        recurrence_assessment=recurrence,
        counter_evidence=ce_resp,
        evidence_gaps=gaps,
        patrol_schedule_recommendation=patrol_sched,
        human_review_required=True,
        prompt_injection_guarded=True,
    )
