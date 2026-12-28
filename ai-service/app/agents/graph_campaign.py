"""Modules 14, 15, 16, 17, 19: Campaign Correlation, Scam Reincarnation, Counter-Evidence Agent,
Evidence Stress Testing, Evidence-Gap Intelligence, and Emerging Scam Early Warning.
"""
from __future__ import annotations

import math
from typing import Any, Dict, List, Optional

from app.schemas import (
    CounterEvidenceChallenge,
    CounterEvidenceRequest,
    CounterEvidenceResponse,
    EvidenceClue,
    StressTestRequest,
    StressTestResponse,
)


def _score_clues(clues: List[EvidenceClue], excluded_ids: set[str]) -> float:
    """Compute transparent weighted relationship confidence [0, 100] from active clues."""
    active = [c for c in clues if c.included and c.clue_id not in excluded_ids]
    if not active:
        return 0.0

    # Shared infrastructure alone is capped at 28% per anti-false-positive policy
    non_infra = [c for c in active if not c.is_shared_infrastructure_only and not c.is_duplicate and not c.is_verified_benign]
    pos_weight = 0.0
    neg_weight = 0.0
    for c in active:
        eff = c.weight * c.reliability
        if c.is_duplicate:
            eff *= 0.25  # discount duplicate evidence
        if c.is_shared_infrastructure_only:
            eff *= 0.35  # shared CDN/IP is weak signal alone
        if c.is_verified_benign:
            neg_weight += eff * 1.4
        elif c.supports_link:
            pos_weight += eff
        else:
            neg_weight += eff

    # Smooth saturation curve: 1 - exp(-1.6 * net)
    net = max(0.0, pos_weight - neg_weight)
    raw_score = (1.0 - math.exp(-1.55 * net)) * 100.0
    if not non_infra and pos_weight > 0:
        raw_score = min(raw_score, 28.0)
    return round(min(97.0, max(0.0, raw_score)), 1)


def _assessment_band(score: float) -> str:
    if score >= 75.0:
        return "Strong Investigative Link (Ready for Officer Verification)"
    if score >= 52.0:
        return "Moderate Probable Link (Additional Verification Recommended)"
    if score >= 30.0:
        return "Weak / Tentative Signal (Do Not Attribute Without Corroboration)"
    return "Insufficient Evidence (Link Withdrawn / Hold)"


def run_stress_test(req: StressTestRequest) -> StressTestResponse:
    """Module 16: Real interactive Evidence Stress Testing using configured decision logic."""
    prev_score = _score_clues(req.clues, set())
    excluded = set(req.excluded_clue_ids)
    updated_score = _score_clues(req.clues, excluded)

    prev_band = _assessment_band(prev_score)
    updated_band = _assessment_band(updated_score)

    # Compute leave-one-out influence of every clue
    clue_impacts: List[Dict[str, Any]] = []
    for clue in req.clues:
        score_without = _score_clues(req.clues, {clue.clue_id})
        impact = round(prev_score - score_without, 1)
        clue_impacts.append({
            "clue_id": clue.clue_id,
            "label": clue.label,
            "clue_type": clue.clue_type,
            "currently_excluded": clue.clue_id in excluded,
            "leave_one_out_drop": impact,
            "weight": clue.weight,
            "reliability": clue.reliability,
            "source_ref": clue.source_ref,
        })

    clue_impacts.sort(key=lambda x: -x["leave_one_out_drop"])
    most_influential = clue_impacts[0] if clue_impacts else None

    if most_influential and most_influential["leave_one_out_drop"] >= 15:
        rec = (
            f"Prioritize authorized verification of '{most_influential['label']}' "
            f"(single-clue removal drops confidence by {most_influential['leave_one_out_drop']} pts)."
        )
    elif updated_score < 52:
        rec = "Obtain independent bank UTR / exchange KYC records before linking this entity to the campaign."
    else:
        rec = "Multiple independent clues reinforce the link; submit to Officer Verification Centre for sign-off."

    return StressTestResponse(
        case_id=req.case_id,
        target_entity=req.target_entity,
        previous_score=prev_score,
        previous_assessment=prev_band,
        updated_score=updated_score,
        updated_assessment=updated_band,
        delta=round(updated_score - prev_score, 1),
        assessment_changed=(prev_band != updated_band) or abs(updated_score - prev_score) >= 8.0,
        most_influential_clue=most_influential,
        clue_impacts=clue_impacts,
        recommended_verification=rec,
        original_evidence_preserved=True,
    )


def run_counter_evidence_agent(req: CounterEvidenceRequest) -> CounterEvidenceResponse:
    """Module 15: Counter-Evidence AI Agent actively challenges investigative hypotheses."""
    challenges: List[CounterEvidenceChallenge] = []
    penalty_total = 0.0

    # 1. Check shared CDN / shared hosting fallacy
    infra_only_clues = [c for c in req.clues if c.is_shared_infrastructure_only]
    non_infra_supporting = [c for c in req.clues if c.supports_link and not c.is_shared_infrastructure_only and not c.is_duplicate]
    if req.shared_cdn_or_host_detected or infra_only_clues:
        pen = 32.0 if not non_infra_supporting else 10.0
        penalty_total += pen
        challenges.append(
            CounterEvidenceChallenge(
                challenge_id="CE-SHARED-INFRA",
                category="Shared Infrastructure / CDN Ambiguity",
                severity="High" if not non_infra_supporting else "Medium",
                finding="Shared CDN, SSL SAN certificate, or shared hosting IP is common to hundreds of unrelated legitimate websites.",
                confidence_penalty=pen,
                alternative_explanation="Target site may simply be hosted on the same commercial cloud/CDN provider as a fraudulent site.",
            )
        )

    # 2. Check duplicate complaint inflation
    dup_clues = [c for c in req.clues if c.is_duplicate]
    if req.duplicate_complaint_ratio >= 0.35 or dup_clues:
        pen = 16.0
        penalty_total += pen
        challenges.append(
            CounterEvidenceChallenge(
                challenge_id="CE-DUP-INFLATION",
                category="Duplicate Evidence Inflation",
                severity="Medium",
                finding=f"Duplicate or repeated reports detected ({int(req.duplicate_complaint_ratio * 100)}% ratio); apparent volume may be overstated.",
                confidence_penalty=pen,
                alternative_explanation="A single complainant may have re-submitted across NCRP and local station intake.",
            )
        )

    # 3. Check verified benign / false positive overlap
    benign_clues = [c for c in req.clues if c.is_verified_benign]
    if benign_clues or req.known_benign_entities:
        pen = 35.0
        penalty_total += pen
        challenges.append(
            CounterEvidenceChallenge(
                challenge_id="CE-BENIGN-RECORD",
                category="Previously Verified Benign Entity",
                severity="High",
                finding=f"Entity matches previously verified legitimate/benign record(s): {', '.join(req.known_benign_entities[:3]) or benign_clues[0].label}.",
                confidence_penalty=pen,
                alternative_explanation="Legitimate merchant or payment gateway falsely implicated by a look-alike scammer.",
            )
        )

    # 4. Check single-source / missing independent confirmation
    if len(non_infra_supporting) <= 1:
        pen = 18.0
        penalty_total += pen
        challenges.append(
            CounterEvidenceChallenge(
                challenge_id="CE-SINGLE-SOURCE",
                category="Missing Independent Corroboration",
                severity="Medium",
                finding="Hypothesis rests on at most one non-infrastructure clue without independent financial or multi-victim confirmation.",
                confidence_penalty=pen,
                alternative_explanation="Unverified single narrative may contain typographical errors in UPI/URL transcription.",
            )
        )

    # 5. Check contradictory clues explicitly present
    for idx, c in enumerate([cl for cl in req.clues if not cl.supports_link]):
        pen = round(c.weight * 25.0, 1)
        penalty_total += pen
        challenges.append(
            CounterEvidenceChallenge(
                challenge_id=f"CE-CONTRA-{idx + 1}",
                category="Direct Contradictory Evidence",
                severity="High" if pen >= 15 else "Medium",
                finding=f"Contradictory observation: {c.label}",
                confidence_penalty=pen,
                alternative_explanation="Observed evidence conflicts with the proposed campaign linkage.",
            )
        )

    adjusted = round(max(0.0, req.proposed_confidence - penalty_total), 1)
    if adjusted < 30.0 or (req.shared_cdn_or_host_detected and not non_infra_supporting):
        status = "Withdrawn — Insufficient Independent Evidence"
    elif penalty_total >= 12.0:
        status = "Downgraded"
    else:
        status = "Maintained"

    summary = (
        f"Counter-Evidence Agent reviewed {len(req.clues)} clue(s), raised {len(challenges)} challenge(s), "
        f"and adjusted confidence from {req.proposed_confidence:.1f}% to {adjusted:.1f}% ({status})."
    )

    return CounterEvidenceResponse(
        case_id=req.case_id,
        original_confidence=round(req.proposed_confidence, 1),
        adjusted_confidence=adjusted,
        recommendation_status=status,  # type: ignore[arg-type]
        challenges=challenges,
        summary=summary,
    )


def detect_scam_reincarnation(
    complaint_text: str,
    extracted_indicators: List[Dict[str, Any]],
    category: str,
    known_campaigns: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Module 14: Compare new complaint evidence against historical investigated campaigns."""
    ind_set = {i["normalized_value"].lower() for i in extracted_indicators}
    text_tokens = set(complaint_text.lower().split())

    best_match: Optional[Dict[str, Any]] = None
    best_score = 0.0

    for camp in known_campaigns:
        camp_inds = {str(x).lower() for x in camp.get("indicators", [])}
        camp_tokens = set(str(camp.get("modus_operandi", "")).lower().split())
        shared_inds = sorted(ind_set & camp_inds)
        jaccard = len(text_tokens & camp_tokens) / max(1, len(text_tokens | camp_tokens))
        cat_match = 1.0 if camp.get("category", "").lower() == category.lower() else 0.0

        score = min(96.0, len(shared_inds) * 34.0 + jaccard * 42.0 + cat_match * 20.0)
        if score > best_score:
            best_score = score
            supporting: List[str] = []
            contradictory: List[str] = []
            if shared_inds:
                supporting.append(f"Recurring documented indicator(s): {', '.join(shared_inds[:4])}")
            if cat_match:
                supporting.append(f"Matching fraud modus operandi category: {category}")
            if jaccard >= 0.12:
                supporting.append(f"Semantic narrative overlap score: {jaccard:.2f}")
            if not shared_inds:
                contradictory.append("No identical payment or wallet identifier observed yet (new infrastructure or unrelated actor).")
            if camp.get("status") == "Closed — Historical":
                supporting.append("Matches historical investigated campaign signature — possible scam reincarnation under rotated domain/UPI.")

            best_match = {
                "reincarnation_suspected": score >= 45.0,
                "matched_campaign_id": camp.get("campaign_id"),
                "matched_campaign_name": camp.get("name"),
                "historical_status": camp.get("status", "Historical"),
                "match_score": round(score, 1),
                "shared_indicators": shared_inds,
                "supporting_evidence": supporting,
                "contradictory_evidence": contradictory,
                "explanation": (
                    f"Compared against historical campaign '{camp.get('name')}' ({camp.get('campaign_id')}); "
                    f"combined recurrence signal is {score:.1f}/100."
                ),
            }

    if not best_match:
        return {
            "reincarnation_suspected": False,
            "matched_campaign_id": None,
            "matched_campaign_name": None,
            "match_score": 0.0,
            "supporting_evidence": [],
            "contradictory_evidence": ["No historical campaign signatures loaded."],
            "explanation": "No matching historical campaign found.",
        }
    return best_match


def build_evidence_gaps(
    complaint_analysis: Dict[str, Any],
    patrol_results: List[Dict[str, Any]],
    payment_intel: Dict[str, Any],
    exploitx_intel: Dict[str, Any],
    counter_evidence: Dict[str, Any],
) -> Dict[str, Any]:
    """Module 17: Evidence-Gap Intelligence (Known vs Uncertain vs Missing + Service Provider + Patrol Link)."""
    confirmed: List[str] = []
    supporting: List[str] = []
    unverified: List[str] = []
    contradictory: List[str] = [c["finding"] for c in counter_evidence.get("challenges", [])]
    missing: List[str] = list(complaint_analysis.get("missing_information", []))
    providers: List[str] = []

    for ind in complaint_analysis.get("extracted_indicators", []):
        confirmed.append(f"Reported {ind['type']}: {ind['normalized_value']} (from {ind['source_field']})")

    for pr in patrol_results:
        if pr.get("availability") == "online":
            confirmed.append(f"Live passive patrol captured {pr['final_url']} (HTTP {pr['http_status']}, SHA-256: {pr['screenshot_sha256'][:12]}...)")
        else:
            unverified.append(f"Website {pr['original_url']} could not be passively fetched ({pr.get('availability')}).")

    if payment_intel.get("matched_upi_count", 0) > 0:
        supporting.append(f"UPI reference appears across {payment_intel['total_linked_complaints']} complaint(s) totaling INR {payment_intel.get('total_reported_loss', 0):,.0f}.")
        unverified.append("Beneficiary bank KYC identity cannot be inferred from UPI ID alone — requires authorized bank/NPCI notice.")
        providers.append("Originating/Beneficiary Bank Nodal Officer & NPCI (via Authorized Police Notice)")

    if exploitx_intel.get("has_crypto_evidence"):
        supporting.append(f"EXPLOITX traced {exploitx_intel.get('hop_count', 0)} documented hop(s) across {exploitx_intel.get('network', 'EVM')}.")
        unverified.append("Wallet addresses do not establish real-world identity without verified VASP/exchange KYC records.")
        if exploitx_intel.get("evidence_window", {}).get("service_provider"):
            providers.append(exploitx_intel["evidence_window"]["service_provider"])

    next_actions = list(complaint_analysis.get("recommended_verification_steps", []))
    if not next_actions:
        next_actions.append("Collect bank UTR statements and re-verify reported website payment endpoints.")

    return {
        "confirmed_observations": confirmed[:10],
        "supporting_evidence": supporting,
        "unverified_assumptions": unverified,
        "contradictory_evidence": contradictory,
        "missing_records": missing,
        "recommended_next_verifications": next_actions[:6],
        "associated_service_providers": sorted(set(providers)),
        "patrol_priority_signal": (
            "HIGH — Active site displays mutable payment reference; prioritize evidence-aware re-patrol."
            if any(p.get("availability") == "online" for p in patrol_results)
            else "STANDARD — Schedule periodic availability & DNS/registrar check."
        ),
    }
