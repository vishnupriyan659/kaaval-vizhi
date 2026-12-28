"""Module 5: Explainable AI Priority Engine with configurable weights."""
from __future__ import annotations

import math
from typing import List

from app.schemas import PriorityFactor, PriorityRequest, PriorityResponse, PriorityWeights


def compute_priority(req: PriorityRequest) -> PriorityResponse:
    w = req.weights or PriorityWeights()
    total_w = (
        w.independent_complaints
        + w.financial_loss
        + w.recent_growth
        + w.current_activity
        + w.evidence_reliability
        + w.campaign_association
        + w.preservation_urgency
        + w.golden_window
    ) or 1.0

    # Normalize each factor to [0, 1] transparently
    indep_norm = min(1.0, math.log1p(max(0, req.independent_complaint_count)) / math.log1p(15))
    loss_norm = min(1.0, math.log1p(max(0.0, req.reported_loss)) / math.log1p(1500000.0))
    growth_norm = min(1.0, max(0.0, req.recent_7d_growth_ratio / 2.5))
    active_norm = 1.0 if req.site_active else 0.2
    rel_norm = min(1.0, max(0.0, req.evidence_reliability_score))
    camp_norm = 1.0 if req.known_campaign_match else 0.15
    pres_norm = 1.0 if req.time_sensitive_preservation else 0.25
    gw_norm = min(1.0, max(0.0, req.golden_window_urgency / 100.0))

    raw_factors = [
        (
            "Independent Supporting Complaints",
            req.independent_complaint_count,
            indep_norm,
            w.independent_complaints / total_w,
            f"{req.independent_complaint_count} distinct supporting complaint(s) excluding flagged duplicates.",
        ),
        (
            "Reported Financial Loss",
            f"INR {req.reported_loss:,.0f}",
            loss_norm,
            w.financial_loss / total_w,
            f"Log-scaled severity for reported financial loss of INR {req.reported_loss:,.0f}.",
        ),
        (
            "Recent Complaint Velocity (7d)",
            f"{req.recent_7d_growth_ratio:.2f}x",
            growth_norm,
            w.recent_growth / total_w,
            "Measures recent surge compared to historical district/category baseline.",
        ),
        (
            "Active Infrastructure / Website",
            "Active" if req.site_active else "Inactive/Unknown",
            active_norm,
            w.current_activity / total_w,
            "Active sites increase ongoing citizen exposure and require timely evidence capture.",
        ),
        (
            "Evidence Reliability",
            f"{req.evidence_reliability_score:.2f}",
            rel_norm,
            w.evidence_reliability / total_w,
            "Reflects availability of verifiable payment, domain, or on-chain artifacts.",
        ),
        (
            "Campaign Association",
            "Matched" if req.known_campaign_match else "Unlinked",
            camp_norm,
            w.campaign_association / total_w,
            "Boosted when indicators align with active or previously investigated fraud campaigns.",
        ),
        (
            "Evidence Preservation Urgency",
            "Urgent" if req.time_sensitive_preservation else "Standard",
            pres_norm,
            w.preservation_urgency / total_w,
            "Prioritizes volatile pages, short-lived domains, or mutable payment endpoints.",
        ),
        (
            "EXPLOITX Golden Window Urgency",
            f"{req.golden_window_urgency:.1f}/100",
            gw_norm,
            w.golden_window / total_w,
            "Reflects recency of documented on-chain activity where applicable.",
        ),
    ]

    factors: List[PriorityFactor] = []
    score = 0.0
    for name, raw_val, norm, norm_w, exp in raw_factors:
        contrib = round(norm * norm_w * 100.0, 2)
        score += contrib
        factors.append(
            PriorityFactor(
                factor=name,
                raw_value=raw_val,
                normalized_score=round(norm, 3),
                weight=round(norm_w, 3),
                contribution=contrib,
                explanation=exp,
            )
        )

    score = round(min(100.0, max(0.0, score)), 1)
    if score >= 75.0:
        tier = "Critical"
    elif score >= 55.0:
        tier = "High"
    elif score >= 35.0:
        tier = "Medium"
    else:
        tier = "Low"

    missing_note = (
        f"{req.missing_critical_evidence_count} critical evidence field(s) missing; "
        "missing data is tracked as an evidence gap, NOT treated as proof of innocence or guilt."
        if req.missing_critical_evidence_count > 0
        else "Core complaint identifiers present; ready for officer verification."
    )

    return PriorityResponse(
        complaint_id=req.complaint_id,
        score=score,
        tier=tier,  # type: ignore[arg-type]
        factors=factors,
        missing_evidence_note=missing_note,
    )
