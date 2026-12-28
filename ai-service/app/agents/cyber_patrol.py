"""Modules 7, 8, 9, 10, 18: Controlled Cyber Patrol, Domain Intel, Risk Assessment & Intelligent Patrol Scheduler."""
from __future__ import annotations

import datetime as dt
import hashlib
import io
import os
import re
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup
from PIL import Image, ImageDraw

from app.agents.indicator_extract import extract_indicators

try:
    import dns.resolver
    DNS_AVAILABLE = True
except Exception:
    DNS_AVAILABLE = False

SUSPICIOUS_CLAIM_PATTERNS = [
    ("Guaranteed Unrealistic Returns", re.compile(r"(?:guaranteed|assured|fixed)\s+(?:daily|weekly|monthly)?\s*(?:profit|returns|roi|income)|200%|300%|double\s+your\s+money", re.I)),
    ("Urgency / Countdown Pressure", re.compile(r"(?:limited\s+slots|offer\s+expires|act\s+now|urgent\s+kyc|account\s+suspended)", re.I)),
    ("Regulator / Brand Impersonation Claim", re.compile(r"(?:sebi\s+approved|rbi\s+certified|govt\s+of\s+india\s+guaranteed|official\s+sbi\s+bonus|tn\s+police\s+clearance)", re.I)),
    ("Upfront Withdrawal Tax / Fee", re.compile(r"(?:withdrawal\s+tax|release\s+fee|vip\s+upgrade\s+deposit|unlock\s+balance)", re.I)),
]

PAYMENT_METHOD_KEYWORDS = {
    "UPI and UPI QR": ["upi", "gpay", "phonepe", "paytm", "qr", "@ok", "@ybl", "@ibl", "@axl", "@demobank", "@fakeupi"],
    "Bank Transfers (IMPS/NEFT/RTGS)": ["imps", "neft", "rtgs", "ifsc", "account number", "beneficiary"],
    "Debit / Credit Cards": ["card number", "cvv", "visa", "mastercard", "rupay"],
    "Payment Gateways": ["razorpay", "cashfree", "payu", "stripe", "instamojo"],
    "Net Banking": ["net banking", "internet banking"],
    "Digital Wallets": ["wallet balance", "mobikwik", "amazon pay"],
    "Cryptocurrency": ["usdt", "trc20", "erc20", "bitcoin", "btc", "eth", "wallet address", "0x"],
    "Gift Cards / Vouchers": ["gift card", "voucher code", "redeem code"],
    "International Payments": ["swift", "iban", "western union", "wire transfer"],
    "Payment Links": ["pay now link", "rzp.io", "payment link"],
}


def _render_evidence_snapshot(url: str, title: str, status_code: int, text_excerpt: str, captured_at: str) -> bytes:
    """Create a deterministic forensic visual capture image when Playwright browser binary is unavailable."""
    img = Image.new("RGB", (960, 540), color=(15, 23, 42))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, 960, 64], fill=(11, 22, 40))
    draw.rectangle([0, 64, 960, 68], fill=(13, 148, 136))
    draw.text((20, 14), "VIGIL PASSIVE CYBER PATROL — AUTHORIZED EVIDENCE CAPTURE", fill=(248, 250, 252))
    draw.text((20, 38), f"URL: {url[:95]}  |  HTTP {status_code}  |  UTC {captured_at}", fill=(148, 163, 184))
    draw.rectangle([20, 88, 940, 515], fill=(248, 250, 252), outline=(203, 213, 225))
    draw.text((36, 102), f"Page Title: {title[:80]}", fill=(15, 23, 42))
    draw.line([(36, 128), (924, 128)], fill=(203, 213, 225), width=1)
    y = 144
    clean = re.sub(r"\s+", " ", text_excerpt).strip()
    for i in range(0, min(len(clean), 1100), 92):
        draw.text((36, y), clean[i:i + 92], fill=(51, 65, 85))
        y += 22
        if y > 490:
            break
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def is_url_allowlisted(url: str, allowlist: List[str]) -> bool:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if not host:
        return False
    effective = allowlist or [
        "localhost", "127.0.0.1", "example.test", "tn-demo.test",
        "finvest-demo.test", "goldtrade-demo.test", "jobportal-demo.test",
    ]
    return any(host == d or host.endswith("." + d) for d in effective)


async def patrol_url(
    url: str,
    allowlist: List[str],
    evidence_dir: Optional[str] = None,
    blacklist_entries: Optional[List[Dict[str, Any]]] = None,
    timeout_sec: float = 6.0,
) -> Dict[str, Any]:
    """Authorized passive website capture with allowlist enforcement, failure transparency & SHA-256."""
    captured_at = dt.datetime.utcnow().replace(microsecond=0).isoformat() + "Z"
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()

    if parsed.scheme not in ("http", "https"):
        return {
            "original_url": url,
            "final_url": url,
            "availability": "invalid_scheme",
            "http_status": None,
            "error": "Only HTTP/HTTPS URLs are permitted for passive cyber patrol.",
            "capture_timestamp": captured_at,
            "safety_controls": "Allowlist & passive-only mode enforced.",
        }

    if not is_url_allowlisted(url, allowlist):
        return {
            "original_url": url,
            "final_url": url,
            "availability": "blocked_by_allowlist",
            "http_status": None,
            "error": f"Host '{host}' is not on the authorized patrol allowlist. Add to allowlist with officer approval.",
            "capture_timestamp": captured_at,
            "safety_controls": "Allowlist prevented unauthorized external browsing.",
        }

    redirect_chain: List[str] = [url]
    html = ""
    final_url = url
    status_code: Optional[int] = None
    availability = "online"
    error_msg: Optional[str] = None
    capture_engine = "httpx-passive-inspector"

    try:
        async with httpx.AsyncClient(follow_redirects=True, max_redirects=5, timeout=timeout_sec) as client:
            resp = await client.get(
                url,
                headers={"User-Agent": "VIGIL-Authorized-Passive-Patrol/1.0 (+TN-Police-Hackathon)"},
            )
            status_code = resp.status_code
            final_url = str(resp.url)
            redirect_chain = [str(r.url) for r in resp.history] + [final_url]
            html = resp.text[:150000]
            if status_code in (401, 403):
                availability = "access_denied_or_login_required"
            elif status_code == 404:
                availability = "not_found"
            elif status_code >= 500:
                availability = "server_error"
    except httpx.TimeoutException:
        availability = "timeout"
        error_msg = "Target website timed out during passive capture."
    except httpx.ConnectError as exc:
        availability = "unreachable_or_dns_error"
        error_msg = f"Connection/DNS error: {exc}"
    except Exception as exc:
        availability = "capture_error"
        error_msg = str(exc)

    soup = BeautifulSoup(html, "html.parser") if html else None
    title = soup.title.get_text(strip=True) if soup and soup.title else "Unavailable"
    visible_text = soup.get_text(" ", strip=True)[:4000] if soup else ""
    meta_desc = ""
    if soup:
        md = soup.find("meta", attrs={"name": "description"})
        if md and md.get("content"):
            meta_desc = str(md.get("content"))[:300]

    # Detect CAPTCHA / login walls honestly
    lower_html = (html or "").lower()
    access_barriers: List[str] = []
    if any(k in lower_html for k in ("captcha", "g-recaptcha", "turnstile", "hcaptcha")):
        access_barriers.append("CAPTCHA challenge detected (not bypassed per policy)")
    if soup and soup.find("input", attrs={"type": "password"}):
        access_barriers.append("Login/password form present (credentials never submitted)")

    # Forms detection (passive inspection only — never submit!)
    forms_found: List[Dict[str, Any]] = []
    if soup:
        for f in soup.find_all("form")[:5]:
            inputs = [inp.get("name") or inp.get("type") or "field" for inp in f.find_all("input")[:10]]
            forms_found.append({
                "action": f.get("action") or "",
                "method": (f.get("method") or "GET").upper(),
                "fields": inputs,
                "submitted": False,
            })

    # Suspicious claims & payment indicators
    suspicious_claims = [label for label, pat in SUSPICIOUS_CLAIM_PATTERNS if pat.search(visible_text)]
    extracted = extract_indicators(visible_text + "\n" + html[:15000], source_field="patrol_capture")
    payment_modes = [
        mode for mode, kws in PAYMENT_METHOD_KEYWORDS.items()
        if any(kw in visible_text.lower() for kw in kws)
    ]

    # Screenshot capture + SHA-256
    png_bytes = _render_evidence_snapshot(final_url, title, status_code or 0, visible_text or (error_msg or ""), captured_at)
    screenshot_sha256 = hashlib.sha256(png_bytes).hexdigest()
    html_sha256 = hashlib.sha256(html.encode("utf-8")).hexdigest() if html else None
    screenshot_filename = f"patrol_{screenshot_sha256[:16]}.png"
    if evidence_dir:
        os.makedirs(evidence_dir, exist_ok=True)
        with open(os.path.join(evidence_dir, screenshot_filename), "wb") as fh:
            fh.write(png_bytes)

    # Risk assessment (Module 10: 3 separate assessments)
    risk = assess_website_and_payment_risk(
        domain=host,
        availability=availability,
        redirect_count=max(0, len(redirect_chain) - 1),
        suspicious_claims=suspicious_claims,
        extracted_indicators=[i.model_dump() for i in extracted],
        payment_modes=payment_modes,
        forms_found=forms_found,
        blacklist_entries=blacklist_entries or [],
    )

    return {
        "original_url": url,
        "final_url": final_url,
        "availability": availability,
        "http_status": status_code,
        "redirect_chain": redirect_chain,
        "capture_timestamp": captured_at,
        "capture_engine": capture_engine,
        "screenshot_filename": screenshot_filename,
        "screenshot_sha256": screenshot_sha256,
        "html_sha256": html_sha256,
        "page_title": title,
        "meta_description": meta_desc,
        "visible_text_excerpt": visible_text[:1200],
        "suspicious_claims": suspicious_claims,
        "forms_detected": forms_found,
        "payment_mechanisms_detected": payment_modes,
        "extracted_indicators": [i.model_dump() for i in extracted],
        "access_barriers": access_barriers,
        "error": error_msg,
        "risk_assessment": risk,
        "safety_controls": "Passive GET only; no form submission, no credential entry, no CAPTCHA bypass.",
    }


def assess_website_and_payment_risk(
    domain: str,
    availability: str,
    redirect_count: int,
    suspicious_claims: List[str],
    extracted_indicators: List[Dict[str, Any]],
    payment_modes: List[str],
    forms_found: List[Dict[str, Any]],
    blacklist_entries: List[Dict[str, Any]],
    domain_age_days: Optional[int] = None,
) -> Dict[str, Any]:
    """Module 10: Separate Website Risk, Payment Risk, and Evidence Confidence."""
    website_flags: List[Dict[str, Any]] = []
    payment_flags: List[Dict[str, Any]] = []
    unavailable_criteria: List[str] = []

    if availability != "online":
        unavailable_criteria.append(f"Live page inspection unavailable ({availability}); NOT treated as proof of fraud.")

    if suspicious_claims:
        website_flags.append({"rule": "Misleading / Unrealistic Claims", "weight": 28, "evidence": ", ".join(suspicious_claims)})
    if redirect_count >= 2:
        website_flags.append({"rule": "Suspicious Multi-Hop Redirect Chain", "weight": 15, "evidence": f"{redirect_count} redirects observed"})
    if any(t in domain for t in ("sbi-", "sebi-", "rbi-", "hdfc-", "zerodha-", "groww-", "tnpolice-")):
        website_flags.append({"rule": "Potential Brand / Look-alike Domain Pattern", "weight": 25, "evidence": f"Domain '{domain}' resembles institutional brand"})
    if domain_age_days is not None:
        if domain_age_days < 45:
            website_flags.append({"rule": "Recently Registered Domain (<45 days)", "weight": 20, "evidence": f"Estimated age: {domain_age_days} days"})
    else:
        unavailable_criteria.append("Authoritative WHOIS registration age unavailable in offline mode.")

    bl_match = next((b for b in blacklist_entries if b.get("indicator", "").lower() == domain.lower()), None)
    if bl_match and bl_match.get("status") in ("Confirmed Blacklisted", "Suspected", "Previously Reported"):
        website_flags.append({
            "rule": f"Historical / Blacklist Match ({bl_match.get('status')})",
            "weight": 25 if bl_match.get("status") == "Confirmed Blacklisted" else 15,
            "evidence": f"Source: {bl_match.get('source', 'Internal Memory')} — requires human verification.",
        })

    upi_ids = [i["normalized_value"] for i in extracted_indicators if i.get("type") == "upi_id"]
    crypto_wallets = [i["normalized_value"] for i in extracted_indicators if i.get("type") == "crypto_wallet"]
    if len(upi_ids) >= 2:
        payment_flags.append({"rule": "Multiple Rotating UPI Payment References", "weight": 30, "evidence": f"{len(upi_ids)} UPI IDs exposed: {', '.join(upi_ids[:3])}"})
    elif len(upi_ids) == 1:
        payment_flags.append({"rule": "Direct Personal/Unverified UPI Collection on Web Page", "weight": 18, "evidence": f"UPI ID displayed: {upi_ids[0]}"})
    if crypto_wallets:
        payment_flags.append({"rule": "Cryptocurrency Deposit Wallet Solicited", "weight": 32, "evidence": f"Wallet(s): {', '.join(crypto_wallets[:2])}"})
    if "Gift Cards / Vouchers" in payment_modes:
        payment_flags.append({"rule": "Unusual Payment Mode (Gift Cards/Vouchers)", "weight": 25, "evidence": "Gift card payment demand detected"})
    if len(forms_found) > 0 and ("UPI and UPI QR" in payment_modes or "Cryptocurrency" in payment_modes):
        payment_flags.append({"rule": "Unverified Deposit/Registration Form Combined with Direct Payment", "weight": 15, "evidence": f"{len(forms_found)} form(s) present"})

    w_score = min(100, sum(f["weight"] for f in website_flags))
    p_score = min(100, sum(f["weight"] for f in payment_flags))
    total_criteria = 9
    applicable = total_criteria - len(unavailable_criteria)
    evidence_conf = round(min(0.95, 0.35 + (applicable / total_criteria) * 0.45 + (0.15 if availability == "online" else 0.0)), 2)

    all_flags = website_flags + payment_flags
    return {
        "website_risk_score": w_score,
        "website_risk_level": "High" if w_score >= 60 else ("Medium" if w_score >= 30 else "Low"),
        "payment_risk_score": p_score,
        "payment_risk_level": "High" if p_score >= 55 else ("Medium" if p_score >= 25 else "Low"),
        "evidence_confidence": evidence_conf,
        "evidence_confidence_label": "High" if evidence_conf >= 0.75 else ("Medium" if evidence_conf >= 0.5 else "Low"),
        "red_flag_count": len(all_flags),
        "applicable_criteria_count": applicable,
        "red_flag_percentage": round((len(all_flags) / max(1, applicable)) * 100, 1),
        "website_red_flags": website_flags,
        "payment_red_flags": payment_flags,
        "unavailable_evidence": unavailable_criteria,
        "payment_categories_observed": payment_modes or ["Unknown / Not Displayed"],
        "disclaimer": "Risk scores are investigative decision-support signals; missing evidence is never treated as proof of fraud.",
    }


def collect_domain_intelligence(domain: str) -> Dict[str, Any]:
    """Module 8: Authorized Domain & Infrastructure Intelligence (live DNS when available + safe test-domain metadata)."""
    d = domain.lower().strip()
    is_test_domain = d in ("localhost", "127.0.0.1") or d.endswith(".test") or d.endswith(".example")
    dns_records: Dict[str, List[str]] = {"A": [], "NS": [], "MX": []}
    live_dns_queried = False

    if DNS_AVAILABLE and not is_test_domain:
        for rtype in ("A", "NS", "MX"):
            try:
                ans = dns.resolver.resolve(d, rtype, lifetime=2.0)
                dns_records[rtype] = [str(r) for r in ans][:5]
                live_dns_queried = True
            except Exception:
                pass

    if is_test_domain:
        # Deterministic synthetic infrastructure profile for reserved .test / localhost demo domains
        h = int(hashlib.sha256(d.encode()).hexdigest()[:8], 16)
        shared_cdn = "CloudEdge-Demo-CDN (Shared Public CDN — NOT proof of common ownership)"
        return {
            "domain": d,
            "data_source": "synthetic-test-domain-registry",
            "registrar": "DemoReg Internet Services (Test Registry)",
            "registration_date": "2026-11-18",
            "expiry_date": "2027-11-18",
            "domain_age_days": 39,
            "domain_status": "clientTransferProhibited",
            "abuse_contact": "abuse@demoreg.test",
            "dns_records": {
                "A": [f"198.51.100.{(h % 200) + 10}"],
                "NS": ["ns1.cloudedge-demo.test", "ns2.cloudedge-demo.test"],
                "MX": [f"mail.{d}"],
            },
            "resolved_ip": f"198.51.100.{(h % 200) + 10}",
            "asn": f"AS645{(h % 40) + 12}",
            "hosting_org": "DemoCloud Shared Hosting Pvt Ltd",
            "cdn": shared_cdn,
            "ssl_certificate": {
                "issuer": "Let's Encrypt Demo Authority X3",
                "valid_from": "2026-11-19",
                "valid_to": "2027-02-17",
                "san_shared": True,
            },
            "shared_infra_caution": "Shared CDN/hosting IP is common among unrelated legitimate sites and MUST NOT be treated as standalone proof of common criminal ownership.",
        }

    return {
        "domain": d,
        "data_source": "live-dns-resolver" if live_dns_queried else "unavailable-offline-sandbox",
        "registrar": "Unavailable (configure authorized WHOIS/RDAP connector)",
        "registration_date": "Unknown",
        "expiry_date": "Unknown",
        "domain_age_days": None,
        "domain_status": "Unknown",
        "abuse_contact": "Unknown",
        "dns_records": dns_records,
        "resolved_ip": dns_records["A"][0] if dns_records["A"] else "Unknown",
        "asn": "Unavailable without authorized IP-ASN feed",
        "hosting_org": "Unavailable",
        "cdn": "Unknown",
        "ssl_certificate": {"issuer": "Unavailable in offline check"},
        "shared_infra_caution": "Shared hosting or CDN infrastructure is never sufficient evidence of common ownership.",
    }
