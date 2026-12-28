"""Section 15: Multi-Metric Experimental Evaluation on Labelled Synthetic Data.
Measures actual observed results (never invented accuracy percentages) for:
1. Multilingual Scam Category Classification (English, Tamil, Tanglish)
2. Duplicate Detection Precision / Recall / F1
3. Evidence-Aware Adaptive Patrol Scheduling vs Fixed Monitoring (equal check budget)
4. False-Positive Relationship Detection Control (Shared-CDN Counter-Evidence)
"""
from __future__ import annotations

import asyncio
import json
import os
from typing import Any, Dict, List

from app.agents.complaint_intel import analyze_complaint
from app.agents.duplicate_detect import detect_duplicates
from app.agents.graph_campaign import run_counter_evidence_agent
from app.evaluation.benchmark_patrol import run_patrol_benchmark
from app.schemas import (
    ComplaintAnalyzeRequest,
    CounterEvidenceRequest,
    DuplicateCheckItem,
    DuplicateCheckRequest,
    EvidenceClue,
)

LABELLED_COMPLAINTS: List[Dict[str, str]] = [
    {"id": "EV-01", "lang": "English", "expected": "Fake Investment / Trading Scam", "text": "Joined VIP stock trading channel promising 200% guaranteed returns on finvest-demo.test and transferred Rs 3,00,000 via UPI apex.wealthpool@demobank."},
    {"id": "EV-02", "lang": "Tanglish", "expected": "Fake Investment / Trading Scam", "text": "Telegram-la daily 200% laabam varum nu solli Rs 1,50,000 panam trading app moolam invest panna sonnanga, apram block pannitanga."},
    {"id": "EV-03", "lang": "Tamil", "expected": "Fake Investment / Trading Scam", "text": "பங்கு சந்தையில் முதலீடு செய்தால் இரட்டிப்பு லாபம் தருவதாக கூறி ரூ 2,20,000 பணத்தை ஏமாற்றி விட்டனர்."},
    {"id": "EV-04", "lang": "English", "expected": "Part-Time Task / Job Fraud", "text": "Recruited on WhatsApp for part-time YouTube like tasks with Rs 150 initial payout, then forced into prepaid merchant tasks losing Rs 85,000."},
    {"id": "EV-05", "lang": "Tanglish", "expected": "Part-Time Task / Job Fraud", "text": "Part-time velai task mudicha commission tharen nu telegram-la solli Rs 45,000 kaasu transfer panna sonnanga."},
    {"id": "EV-06", "lang": "Tamil", "expected": "Part-Time Task / Job Fraud", "text": "பகுதி நேர வேலை என கூறி YouTube like task மூலம் ரூ 60,000 பணம் மோசடி செய்தனர்."},
    {"id": "EV-07", "lang": "English", "expected": "Digital Arrest / Impersonation Fraud", "text": "Impersonator posing as CBI and Customs officer on video call threatened digital arrest over fake FedEx parcel linked to Aadhaar and coerced RTGS transfer."},
    {"id": "EV-08", "lang": "Tanglish", "expected": "Digital Arrest / Impersonation Fraud", "text": "FedEx parcel-la drugs irukku police arrest warrant varum nu video call-la miratti Rs 5,00,000 panam anuppa sonnanga."},
    {"id": "EV-09", "lang": "Tamil", "expected": "Digital Arrest / Impersonation Fraud", "text": "காவல்துறை அதிகாரி போல் வீடியோ காலில் பேசி போலி பார்சல் வழக்கு மற்றும் கைது என மிரட்டி ரூ 4,00,000 பறித்தனர்."},
    {"id": "EV-10", "lang": "English", "expected": "UPI / Payment Link / QR Phishing", "text": "Received urgent electricity bill disconnection SMS, scanned QR code to pay Rs 15,000 via gpay UPI refund link."},
    {"id": "EV-11", "lang": "Tanglish", "expected": "UPI / Payment Link / QR Phishing", "text": "Electricity bill kattalana current cut aagum nu SMS link-a click panni QR scan panna Rs 22,000 debit aagiduchu."},
    {"id": "EV-12", "lang": "English", "expected": "Loan App / Extortion Harassment", "text": "Installed instant loan app that accessed my contacts and sent morphed photos for extortion blackmail demanding repayment."},
    {"id": "EV-13", "lang": "Tamil", "expected": "Loan App / Extortion Harassment", "text": "கடன் செயலி மூலம் தொடர்பு பட்டியலை எடுத்து மிரட்டல் விடுத்து பணம் வசூலித்தனர்."},
    {"id": "EV-14", "lang": "English", "expected": "Online Shopping / Social Media Marketplace Fraud", "text": "Ordered discounted silk saree via Instagram marketplace page, paid advance Rs 8,500 and courier delivery never arrived."},
    {"id": "EV-15", "lang": "Tanglish", "expected": "Online Shopping / Social Media Marketplace Fraud", "text": "Instagram page-la saree order panni Rs 6,500 advance payment kuduthen, delivery illa block pannitanga."},
    {"id": "EV-16", "lang": "English", "expected": "APK / Malware / Remote Access Fraud", "text": "Caller asked me to install an APK for KYC update and open AnyDesk remote screen share, after which Rs 90,000 was debited."},
    {"id": "EV-17", "lang": "English", "expected": "Fake Investment / Trading Scam", "text": "Crypto forex broker promised fixed daily USDT profit in VIP group and demanded withdrawal tax to unlock account."},
    {"id": "EV-18", "lang": "English", "expected": "Digital Arrest / Impersonation Fraud", "text": "TRAI and ED officer impersonation video call accused me of money laundering and demanded escrow verification deposit."},
]


async def evaluate_all() -> Dict[str, Any]:
    # 1. Classification Evaluation
    correct = 0
    per_lang: Dict[str, Dict[str, int]] = {}
    for row in LABELLED_COMPLAINTS:
        res = await analyze_complaint(ComplaintAnalyzeRequest(complaint_id=row["id"], description=row["text"]))
        hit = res.probable_fraud_category == row["expected"]
        if hit:
            correct += 1
        bucket = per_lang.setdefault(row["lang"], {"correct": 0, "total": 0})
        bucket["total"] += 1
        if hit:
            bucket["correct"] += 1

    cls_accuracy = round((correct / len(LABELLED_COMPLAINTS)) * 100.0, 2)

    # 2. Duplicate Detection Evaluation (10 pairs: 5 true duplicates, 5 independent non-duplicates)
    dup_pairs = [
        ("Invested Rs 2,50,000 on finvest-demo.test via UPI apex.wealthpool@demobank promised double returns.", "Invested Rs 2,50,000 on finvest-demo.test via UPI apex.wealthpool@demobank promised double returns.", True),
        ("Invested Rs 2,50,000 on finvest-demo.test via UPI apex.wealthpool@demobank promised double returns.", "Invested Rs 2,50,000 on finvest-demo.test via UPI apex.wealthpool@demobank promised double returns today.", True),
        ("Caller claiming CBI and Customs officer threatened digital arrest over FedEx parcel and took Rs 5 lakh.", "Caller claiming CBI and Customs officer threatened digital arrest over FedEx parcel and took Rs 5 lakh via RTGS.", True),
        ("Part-time YouTube like task fraud via @tn_hr_prepaid_tasks lost Rs 65,000 to taskpay.hr@fakeupi.", "Part-time YouTube like task fraud via @tn_hr_prepaid_tasks lost Rs 65,000 to taskpay.hr@fakeupi today.", True),
        ("Electricity bill disconnection SMS link tn-powerbill.test scanned QR code and lost Rs 18,000.", "Electricity bill disconnection SMS link tn-powerbill.test scanned QR code and lost Rs 18,000 immediately.", True),
        ("Invested Rs 2,50,000 on finvest-demo.test via UPI apex.wealthpool@demobank.", "Ordered silk saree from Instagram page and paid Rs 4,500 advance, never delivered.", False),
        ("Part-time YouTube like task fraud lost Rs 65,000 in Coimbatore.", "Installed instant loan app which harassed my contacts with morphed images.", False),
        ("Digital arrest FedEx parcel scam over Skype video call.", "Electricity bill disconnection QR phishing link drained Rs 12,000 from GPay.", False),
        ("Crypto USDT trading scam on finvest-demo.test.", "RTO challan APK file installed and AnyDesk screen share emptied bank account.", False),
        ("Victim from Madurai lost Rs 50,000 in fake IPO stock group.", "Victim from Salem lost Rs 75,000 to fake customs officer parcel arrest call.", False),
    ]
    tp = fp = tn = fn = 0
    for idx, (t1, t2, is_dup) in enumerate(dup_pairs):
        r = detect_duplicates(
            DuplicateCheckRequest(
                target=DuplicateCheckItem(complaint_id=f"T-{idx}", description=t1),
                corpus=[DuplicateCheckItem(complaint_id=f"C-{idx}", description=t2)],
            )
        )
        pred_dup = r.possible_duplicates_count > 0
        if pred_dup and is_dup:
            tp += 1
        elif pred_dup and not is_dup:
            fp += 1
        elif not pred_dup and not is_dup:
            tn += 1
        else:
            fn += 1

    precision = round((tp / max(1, tp + fp)) * 100.0, 2)
    recall = round((tp / max(1, tp + fn)) * 100.0, 2)
    f1 = round((2 * precision * recall) / max(1e-9, precision + recall), 2)

    # 3. Patrol Scheduling Benchmark
    patrol_bm = run_patrol_benchmark()

    # 4. Counter-Evidence False-Positive Relationship Detection Benchmark (8 synthetic hypotheses: 4 shared-CDN/benign traps, 4 corroborated links)
    fp_cases = 0
    tp_links = 0
    for i in range(4):
        ce_trap = run_counter_evidence_agent(
            CounterEvidenceRequest(
                case_id=f"FP-TRAP-{i}",
                proposed_claim="Link benign site via shared CloudEdge CDN",
                proposed_confidence=66.0,
                clues=[EvidenceClue(clue_id="cdn", label="Shared CDN IP", clue_type="infra", weight=0.35, reliability=0.45, is_shared_infrastructure_only=True)],
                shared_cdn_or_host_detected=True,
            )
        )
        if not ce_trap.recommendation_status.startswith("Withdrawn"):
            fp_cases += 1

    for i in range(4):
        ce_true = run_counter_evidence_agent(
            CounterEvidenceRequest(
                case_id=f"TP-LINK-{i}",
                proposed_claim="Link active campaign via repeated UPI + EXPLOITX trail",
                proposed_confidence=86.0,
                clues=[
                    EvidenceClue(clue_id="upi", label="Repeated UPI", clue_type="payment", weight=0.9, reliability=0.95),
                    EvidenceClue(clue_id="tx", label="EXPLOITX Hop", clue_type="crypto", weight=0.85, reliability=0.92),
                ],
                shared_cdn_or_host_detected=False,
            )
        )
        if ce_true.recommendation_status == "Maintained":
            tp_links += 1

    return {
        "disclaimer": "Measured experimental evaluation on labelled synthetic hackathon dataset (NOT live production claims).",
        "classification_evaluation": {
            "sample_size": len(LABELLED_COMPLAINTS),
            "correct": correct,
            "accuracy_pct": cls_accuracy,
            "by_language": per_lang,
        },
        "duplicate_detection_evaluation": {
            "pairs_evaluated": len(dup_pairs),
            "tp": tp,
            "fp": fp,
            "tn": tn,
            "fn": fn,
            "precision_pct": precision,
            "recall_pct": recall,
            "f1_pct": f1,
        },
        "patrol_scheduling_evaluation": patrol_bm,
        "false_positive_relationship_evaluation": {
            "shared_cdn_benign_traps_tested": 4,
            "vigil_false_positives": fp_cases,
            "corroborated_links_tested": 4,
            "vigil_true_links_maintained": tp_links,
        },
    }


def save_labelled_complaints(path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(LABELLED_COMPLAINTS, fh, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    save_labelled_complaints("data/evaluation/labelled_complaints_eval.json")
    report = asyncio.run(evaluate_all())
    print(json.dumps(report, indent=2))
