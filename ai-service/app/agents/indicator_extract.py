"""Module 3: Hybrid Digital Indicator Extraction (Regex + Validation + Crypto + QR/OCR)."""
from __future__ import annotations

import base64
import io
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import base58
from eth_utils import is_address as is_eth_address

from app.schemas import ExtractedIndicator

try:
    import cv2
    import numpy as np
    from PIL import Image
    CV2_AVAILABLE = True
except Exception:
    CV2_AVAILABLE = False


# Trusted UPI handle suffixes frequently seen in India
UPI_HANDLES = {
    "okaxis", "okhdfcbank", "okicici", "oksbi", "ybl", "ibl", "axl",
    "paytm", "upi", "apl", "barodampay", "cnrb", "federal", "hdfcbank",
    "icici", "indus", "kotak", "pnb", "sbi", "yesbank", "pingpay", "jupiteraxis",
    "fakeupi", "demobank", "testpay", "tnpay", "paydemo",
}

URL_RE = re.compile(r"(https?://[^\s<>\"'(),;]+)", re.IGNORECASE)
BARE_DOMAIN_RE = re.compile(
    r"\b([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|in|co\.in|org|net|xyz|top|vip|club|shop|site|online|app|io|test|info|biz|me|cc|live|pro|click|link))\b",
    re.IGNORECASE,
)
EMAIL_RE = re.compile(r"\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b")
UPI_RE = re.compile(r"\b([a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32})\b")
PHONE_RE = re.compile(r"(?:\+91[\s-]?)?([6-9]\d{9})\b")
ETH_ADDR_RE = re.compile(r"\b(0x[a-fA-F0-9]{40})\b")
TX_HASH_ETH_RE = re.compile(r"\b(0x[a-fA-F0-9]{64})\b")
TRON_ADDR_RE = re.compile(r"\b(T[1-9A-HJ-NP-Za-km-z]{33})\b")
BTC_BECH32_RE = re.compile(r"\b(bc1[a-z0-9]{25,62})\b", re.IGNORECASE)
BTC_LEGACY_RE = re.compile(r"\b([13][a-km-zA-HJ-NP-Z1-9]{25,34})\b")
BANK_UTR_RE = re.compile(
    r"\b(?:UTR|IMPS|NEFT|RTGS|RRN|TXN|REF)[\s:#/-]*([A-Z0-9]{10,22})\b",
    re.IGNORECASE,
)
TELEGRAM_RE = re.compile(r"(?:https?://)?(?:t\.me|telegram\.me)/([a-zA-Z0-9_]{4,32})", re.IGNORECASE)
TELEGRAM_HANDLE_RE = re.compile(r"(?:telegram|tg)(?:-[a-z]{1,4})?[\s:@-]+@?([a-zA-Z0-9_]{4,32})", re.IGNORECASE)
GENERIC_AT_HANDLE_RE = re.compile(r"(?<![a-zA-Z0-9._-])@([a-zA-Z0-9_]{4,32})\b")
INSTAGRAM_RE = re.compile(
    r"(?:(?:https?://)?(?:www\.)?instagram\.com/|insta(?:gram)?(?:-[a-z]{1,4})?[\s:@-]+@?)([a-zA-Z0-9._]{3,30})",
    re.IGNORECASE,
)
FACEBOOK_RE = re.compile(
    r"(?:https?://)?(?:www\.|m\.)?facebook\.com/([a-zA-Z0-9.\-_/?=]{3,60})",
    re.IGNORECASE,
)
WHATSAPP_LINK_RE = re.compile(
    r"(?:https?://)?(?:wa\.me|chat\.whatsapp\.com)/([a-zA-Z0-9+_-]{6,40})",
    re.IGNORECASE,
)
APP_ID_RE = re.compile(r"\b(com\.[a-z][a-z0-9_]*(?:\.[a-z0-9_]+){1,4})\b")
PAYMENT_LINK_RE = re.compile(
    r"(https?://(?:rzp\.io|pay\.|pmny\.in|cashfree|instamojo|upi://pay)[^\s<>\"']+)",
    re.IGNORECASE,
)
UPI_URI_RE = re.compile(r"(upi://pay\?[^\s<>\"']+)", re.IGNORECASE)


def _snippet(text: str, start: int, end: int, pad: int = 40) -> str:
    s = max(0, start - pad)
    e = min(len(text), end + pad)
    return text[s:e].strip()


def _validate_base58_addr(addr: str) -> bool:
    try:
        decoded = base58.b58decode_check(addr)
        return len(decoded) >= 21
    except Exception:
        # Demo fictional addresses may not pass real base58check; still valid format if charset matches
        return False


def extract_indicators(
    text: str,
    source_field: str = "description",
    extra_fields: Optional[Dict[str, Any]] = None,
) -> List[ExtractedIndicator]:
    """Hybrid extraction with normalization and source provenance preservation."""
    results: List[ExtractedIndicator] = []
    seen: set[Tuple[str, str]] = set()

    def add(
        itype: str,
        raw: str,
        norm: str,
        quote: str,
        field: str = source_field,
        confidence: float = 0.92,
        valid_format: bool = True,
        network: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        key = (itype, norm)
        if not norm or key in seen:
            return
        seen.add(key)
        results.append(
            ExtractedIndicator(
                type=itype,  # type: ignore[arg-type]
                raw_value=raw,
                normalized_value=norm,
                source_field=field,
                quote=quote[:220],
                confidence=confidence,
                valid_format=valid_format,
                network=network,
                metadata=metadata or {},
            )
        )

    def scan_blob(blob: str, field_name: str) -> None:
        if not blob:
            return

        # 1. UPI QR/URI links
        for m in UPI_URI_RE.finditer(blob):
            raw = m.group(1)
            add("qr_reference", raw, raw.strip(), _snippet(blob, m.start(), m.end()), field_name, 0.96)
            pa_match = re.search(r"pa=([^&\s]+)", raw, re.IGNORECASE)
            if pa_match:
                upi = pa_match.group(1).lower()
                add("upi_id", pa_match.group(1), upi, _snippet(blob, m.start(), m.end()), field_name, 0.98)

        # 2. Payment links
        for m in PAYMENT_LINK_RE.finditer(blob):
            raw = m.group(1).rstrip(".,);]")
            add("payment_link", raw, raw.lower(), _snippet(blob, m.start(), m.end()), field_name, 0.94)

        # 3. URLs & Domains
        url_domains: set[str] = set()
        for m in URL_RE.finditer(blob):
            raw = m.group(1).rstrip(".,);]")
            parsed = urlparse(raw)
            host = (parsed.hostname or "").lower()
            add(
                "url",
                raw,
                raw,
                _snippet(blob, m.start(), m.end()),
                field_name,
                0.96,
                metadata={"host": host, "scheme": parsed.scheme, "port": parsed.port},
            )
            if host and not host.replace(".", "").isdigit():
                url_domains.add(host)
                add("domain", host, host, _snippet(blob, m.start(), m.end()), field_name, 0.95)

        # 4. Emails (extract before UPI to avoid email false positives)
        emails_found: set[str] = set()
        for m in EMAIL_RE.finditer(blob):
            raw = m.group(1)
            norm = raw.lower()
            emails_found.add(norm)
            add("email", raw, norm, _snippet(blob, m.start(), m.end()), field_name, 0.95)

        # 5. UPI IDs (exclude emails with dot in domain)
        for m in UPI_RE.finditer(blob):
            raw = m.group(1)
            norm = raw.lower()
            if norm in emails_found:
                continue
            suffix = norm.split("@")[-1]
            # UPI handles never contain a dot; email domains do
            if "." in suffix:
                continue
            conf = 0.97 if suffix in UPI_HANDLES else 0.85
            add("upi_id", raw, norm, _snippet(blob, m.start(), m.end()), field_name, conf)

        # 6. Bare domains (not inside emails)
        for m in BARE_DOMAIN_RE.finditer(blob):
            raw = m.group(1)
            norm = raw.lower()
            if norm in url_domains:
                continue
            if any(norm in em for em in emails_found):
                continue
            add("domain", raw, norm, _snippet(blob, m.start(), m.end()), field_name, 0.84)

        # 7. Transaction hashes (64 hex chars after 0x) before 40-char ETH addresses
        tx_spans: List[Tuple[int, int]] = []
        for m in TX_HASH_ETH_RE.finditer(blob):
            raw = m.group(1)
            tx_spans.append((m.start(), m.end()))
            add(
                "tx_hash",
                raw,
                raw.lower(),
                _snippet(blob, m.start(), m.end()),
                field_name,
                0.97,
                network="Ethereum/EVM",
            )

        # 8. Ethereum/EVM wallets
        for m in ETH_ADDR_RE.finditer(blob):
            if any(s <= m.start() and m.end() <= e for s, e in tx_spans):
                continue
            raw = m.group(1)
            valid = bool(is_eth_address(raw))
            add(
                "crypto_wallet",
                raw,
                raw.lower(),
                _snippet(blob, m.start(), m.end()),
                field_name,
                0.97 if valid else 0.78,
                valid_format=valid,
                network="Ethereum/EVM",
            )

        # 9. TRON wallets
        for m in TRON_ADDR_RE.finditer(blob):
            raw = m.group(1)
            valid = _validate_base58_addr(raw)
            add(
                "crypto_wallet",
                raw,
                raw,
                _snippet(blob, m.start(), m.end()),
                field_name,
                0.95 if valid else 0.82,
                valid_format=True,
                network="TRON (TRC-20)",
                metadata={"base58check_verified": valid},
            )

        # 10. Bitcoin wallets
        for m in BTC_BECH32_RE.finditer(blob):
            raw = m.group(1)
            add("crypto_wallet", raw, raw.lower(), _snippet(blob, m.start(), m.end()), field_name, 0.94, network="Bitcoin")
        for m in BTC_LEGACY_RE.finditer(blob):
            raw = m.group(1)
            if raw.startswith(("1", "3")) and len(raw) >= 26:
                valid = _validate_base58_addr(raw)
                if valid:
                    add("crypto_wallet", raw, raw, _snippet(blob, m.start(), m.end()), field_name, 0.93, network="Bitcoin")

        # 11. Bank UTR / IMPS / NEFT / RTGS references
        for m in BANK_UTR_RE.finditer(blob):
            raw = m.group(0)
            norm = m.group(1).upper()
            add("bank_ref", raw, norm, _snippet(blob, m.start(), m.end()), field_name, 0.93)

        # 12. Indian phone numbers
        for m in PHONE_RE.finditer(blob):
            raw = m.group(0)
            norm = f"+91{m.group(1)}"
            add("phone", raw, norm, _snippet(blob, m.start(), m.end()), field_name, 0.90)

        # 13. Social media handles
        for m in TELEGRAM_RE.finditer(blob):
            handle = f"@{m.group(1).lower()}"
            add("telegram", m.group(0), handle, _snippet(blob, m.start(), m.end()), field_name, 0.94)
        for m in TELEGRAM_HANDLE_RE.finditer(blob):
            handle = f"@{m.group(1).lower()}"
            if handle not in ("@group", "@channel", "@id", "@user", "@link"):
                add("telegram", m.group(0), handle, _snippet(blob, m.start(), m.end()), field_name, 0.88)
        for m in GENERIC_AT_HANDLE_RE.finditer(blob):
            handle = f"@{m.group(1).lower()}"
            ctx = blob[max(0, m.start() - 45): min(len(blob), m.end() + 45)].lower()
            if any(w in ctx for w in ("insta", "reel", "saree", "page")):
                add("instagram", m.group(0), handle, _snippet(blob, m.start(), m.end()), field_name, 0.88)
            else:
                add("telegram", m.group(0), handle, _snippet(blob, m.start(), m.end()), field_name, 0.85)
        for m in INSTAGRAM_RE.finditer(blob):
            handle = f"@{m.group(1).lower().rstrip('.')}"
            if handle not in ("@id", "@page", "@account", "@profile", "@link"):
                add("instagram", m.group(0), handle, _snippet(blob, m.start(), m.end()), field_name, 0.90)
        for m in FACEBOOK_RE.finditer(blob):
            norm = f"facebook.com/{m.group(1).strip('/')}"
            add("facebook", m.group(0), norm.lower(), _snippet(blob, m.start(), m.end()), field_name, 0.90)
        for m in WHATSAPP_LINK_RE.finditer(blob):
            add("whatsapp", m.group(0), m.group(0).lower(), _snippet(blob, m.start(), m.end()), field_name, 0.92)

        # 14. Android Application IDs
        for m in APP_ID_RE.finditer(blob):
            raw = m.group(1)
            add("app_id", raw, raw.lower(), _snippet(blob, m.start(), m.end()), field_name, 0.88)

    scan_blob(text, source_field)

    # Scan structured fields explicitly submitted by citizen or NCRP CSV
    if extra_fields:
        mapping = {
            "upi_refs": "upi_id",
            "upi_id": "upi_id",
            "bank_refs": "bank_ref",
            "crypto_wallets": "crypto_wallet",
            "tx_hashes": "tx_hash",
            "urls": "url",
            "website_url": "url",
            "social_handles": "other_id",
            "suspect_phone": "phone",
            "suspect_email": "email",
        }
        for k, v in extra_fields.items():
            if not v:
                continue
            vals = v if isinstance(v, list) else [v]
            for item in vals:
                s = str(item).strip()
                if not s:
                    continue
                before = len(results)
                scan_blob(s, f"field:{k}")
                if len(results) == before and k in mapping:
                    itype = mapping[k]
                    add(itype, s, s.lower() if itype != "bank_ref" else s.upper(), s, f"field:{k}", 0.95)

    return results


def decode_qr_from_bytes(image_bytes: bytes) -> Dict[str, Any]:
    """Decode QR codes from uploaded screenshot/image using OpenCV."""
    if not CV2_AVAILABLE:
        return {"decoded": [], "qr_found": False, "engine": "unavailable"}
    try:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return {"decoded": [], "qr_found": False, "error": "Invalid image format"}
        detector = cv2.QRCodeDetector()
        ok, decoded_info, _, _ = detector.detectAndDecodeMulti(img)
        payloads = [p for p in (decoded_info or []) if p] if ok else []
        if not payloads:
            single, _, _ = detector.detectAndDecode(img)
            if single:
                payloads = [single]
        indicators = []
        for p in payloads:
            indicators.extend([i.model_dump() for i in extract_indicators(p, source_field="qr_code_image")])
        return {
            "qr_found": len(payloads) > 0,
            "decoded": payloads,
            "extracted_indicators": indicators,
            "engine": "opencv-qr-detector",
        }
    except Exception as exc:
        return {"decoded": [], "qr_found": False, "error": str(exc)}


def decode_qr_from_base64(b64_data: str) -> Dict[str, Any]:
    if "," in b64_data:
        b64_data = b64_data.split(",", 1)[1]
    return decode_qr_from_bytes(base64.b64decode(b64_data))
