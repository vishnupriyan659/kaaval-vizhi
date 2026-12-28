"""Strict Pydantic v2 schemas for VIGIL Agentic AI outputs."""
from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class EvidenceCitation(BaseModel):
    claim: str
    quote: str
    start_offset: Optional[int] = None
    end_offset: Optional[int] = None
    source_field: str = "description"


class ExtractedIndicator(BaseModel):
    type: Literal[
        "url",
        "domain",
        "upi_id",
        "bank_ref",
        "crypto_wallet",
        "tx_hash",
        "phone",
        "email",
        "instagram",
        "facebook",
        "telegram",
        "whatsapp",
        "payment_link",
        "qr_reference",
        "app_id",
        "other_id",
    ]
    raw_value: str
    normalized_value: str
    source_field: str = "description"
    quote: str = ""
    confidence: float = Field(ge=0.0, le=1.0, default=0.9)
    valid_format: bool = True
    network: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class ComplaintAnalyzeRequest(BaseModel):
    complaint_id: str
    description: str
    suspect_details: Optional[str] = ""
    category_hint: Optional[str] = None
    reported_loss: Optional[float] = None
    payment_method: Optional[str] = None
    district: Optional[str] = None
    incident_date: Optional[str] = None
    extra_fields: Dict[str, Any] = Field(default_factory=dict)


class ComplaintAnalyzeResponse(BaseModel):
    complaint_id: str
    detected_language: Literal["Tamil", "English", "Tanglish", "Mixed (Tamil + English)", "Unknown"]
    short_summary: str
    structured_summary: Dict[str, Any]
    probable_fraud_category: str
    category_confidence: float
    reported_financial_loss: Optional[float]
    reported_loss_text: str
    payment_mechanism: str
    relevant_dates: List[str]
    manipulation_techniques: List[str]
    extracted_indicators: List[ExtractedIndicator]
    missing_information: List[str]
    recommended_verification_steps: List[str]
    citations: List[EvidenceCitation]
    prompt_injection_detected: bool = False
    engine_used: str = "deterministic-local-nlp"
    uncertainty_notes: List[str] = Field(default_factory=list)


class DuplicateCheckItem(BaseModel):
    complaint_id: str
    description: str
    indicators: List[str] = Field(default_factory=list)
    reported_loss: Optional[float] = None
    district: Optional[str] = None
    created_at: Optional[str] = None


class DuplicateCheckRequest(BaseModel):
    target: DuplicateCheckItem
    corpus: List[DuplicateCheckItem] = Field(default_factory=list)
    near_duplicate_threshold: float = 0.72
    related_threshold: float = 0.42


class DuplicateMatch(BaseModel):
    complaint_id: str
    match_type: Literal["exact_duplicate", "near_duplicate", "shared_indicator_related", "similar_modus_operandi"]
    similarity_score: float
    shared_indicators: List[str] = Field(default_factory=list)
    reason: str


class DuplicateCheckResponse(BaseModel):
    target_complaint_id: str
    total_related_complaints: int
    possible_duplicates_count: int
    independent_supporting_reports: int
    matches: List[DuplicateMatch]
    action_policy: str = "Flagged for officer verification; original records preserved intact."


class PriorityWeights(BaseModel):
    independent_complaints: float = 0.20
    financial_loss: float = 0.20
    recent_growth: float = 0.12
    current_activity: float = 0.12
    evidence_reliability: float = 0.10
    campaign_association: float = 0.10
    preservation_urgency: float = 0.08
    golden_window: float = 0.08


class PriorityRequest(BaseModel):
    complaint_id: str
    independent_complaint_count: int = 1
    reported_loss: float = 0.0
    recent_7d_growth_ratio: float = 0.0
    site_active: bool = False
    evidence_reliability_score: float = 0.5
    known_campaign_match: bool = False
    time_sensitive_preservation: bool = False
    golden_window_urgency: float = 0.0
    missing_critical_evidence_count: int = 0
    weights: Optional[PriorityWeights] = None


class PriorityFactor(BaseModel):
    factor: str
    raw_value: Any
    normalized_score: float
    weight: float
    contribution: float
    explanation: str


class PriorityResponse(BaseModel):
    complaint_id: str
    score: float
    tier: Literal["Critical", "High", "Medium", "Low"]
    factors: List[PriorityFactor]
    missing_evidence_note: str
    review_queue_guarantee: str = "Lower-priority cases remain scheduled in the rolling review queue."


class EvidenceClue(BaseModel):
    clue_id: str
    label: str
    clue_type: str
    weight: float = Field(ge=0.0, le=1.0)
    reliability: float = Field(ge=0.0, le=1.0, default=0.8)
    supports_link: bool = True
    is_shared_infrastructure_only: bool = False
    is_duplicate: bool = False
    is_verified_benign: bool = False
    source_ref: str = ""
    included: bool = True


class StressTestRequest(BaseModel):
    case_id: str
    target_entity: str
    clues: List[EvidenceClue]
    excluded_clue_ids: List[str] = Field(default_factory=list)


class StressTestResponse(BaseModel):
    case_id: str
    target_entity: str
    previous_score: float
    previous_assessment: str
    updated_score: float
    updated_assessment: str
    delta: float
    assessment_changed: bool
    most_influential_clue: Optional[Dict[str, Any]]
    clue_impacts: List[Dict[str, Any]]
    recommended_verification: str
    original_evidence_preserved: bool = True


class CounterEvidenceRequest(BaseModel):
    case_id: str
    proposed_claim: str
    proposed_confidence: float
    clues: List[EvidenceClue]
    known_benign_entities: List[str] = Field(default_factory=list)
    shared_cdn_or_host_detected: bool = False
    duplicate_complaint_ratio: float = 0.0


class CounterEvidenceChallenge(BaseModel):
    challenge_id: str
    category: str
    severity: Literal["High", "Medium", "Low"]
    finding: str
    confidence_penalty: float
    alternative_explanation: str


class CounterEvidenceResponse(BaseModel):
    case_id: str
    original_confidence: float
    adjusted_confidence: float
    recommendation_status: Literal["Maintained", "Downgraded", "Withdrawn — Insufficient Independent Evidence"]
    challenges: List[CounterEvidenceChallenge]
    summary: str


class AgentExecutionStep(BaseModel):
    agent_name: str
    status: Literal["completed", "skipped", "degraded", "failed", "awaiting_human_review"]
    triggered_by: List[str] = Field(default_factory=list)
    duration_ms: int = 0
    summary: str
    findings: Dict[str, Any] = Field(default_factory=dict)
    unavailable_items: List[str] = Field(default_factory=list)


class OrchestratorRequest(BaseModel):
    investigation_id: str
    complaint: ComplaintAnalyzeRequest
    corpus: List[DuplicateCheckItem] = Field(default_factory=list)
    known_campaigns: List[Dict[str, Any]] = Field(default_factory=list)
    known_upi_records: List[Dict[str, Any]] = Field(default_factory=list)
    known_crypto_records: List[Dict[str, Any]] = Field(default_factory=list)
    blacklist_entries: List[Dict[str, Any]] = Field(default_factory=list)
    allowlist_domains: List[str] = Field(default_factory=list)
    patrol_test_site_base: Optional[str] = None
    execute_live_patrol: bool = True


class OrchestratorResponse(BaseModel):
    investigation_id: str
    complaint_id: str
    routed_workflows: List[str]
    skipped_workflows: List[str]
    agent_steps: List[AgentExecutionStep]
    complaint_analysis: ComplaintAnalyzeResponse
    duplicate_analysis: DuplicateCheckResponse
    priority_assessment: PriorityResponse
    patrol_results: List[Dict[str, Any]]
    domain_intelligence: List[Dict[str, Any]]
    payment_intelligence: Dict[str, Any]
    exploitx_intelligence: Dict[str, Any]
    recurrence_assessment: Dict[str, Any]
    counter_evidence: CounterEvidenceResponse
    evidence_gaps: Dict[str, Any]
    patrol_schedule_recommendation: Dict[str, Any]
    human_review_required: bool = True
    prompt_injection_guarded: bool = True
