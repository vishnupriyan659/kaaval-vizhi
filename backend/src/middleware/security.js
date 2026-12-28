/**
 * Security, Rate-Limiting, File Validation, SSRF Guard, and Standardized Error Helpers.
 */
import net from 'node:net';
import path from 'node:path';
import { config } from '../config/env.js';

// Sliding-window in-memory rate limiter (zero external dependency, works cleanly in Node & Render)
export function createRateLimiter({ windowMs = 60_000, max = 120, keyPrefix = 'api', message = 'Too many requests; please retry shortly.' } = {}) {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, arr] of hits.entries()) {
      const kept = arr.filter((t) => t > cutoff);
      if (kept.length) hits.set(k, kept);
      else hits.delete(k);
    }
  }, Math.max(30_000, windowMs));
  cleanup.unref?.();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test' || process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const arr = (hits.get(key) || []).filter((t) => t > cutoff);
    arr.push(now);
    hits.set(key, arr);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - arr.length)));
    if (arr.length > max) {
      return res.status(429).json({
        error: message,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      });
    }
    return next();
  };
}

// Strict allowed file types for citizen & officer evidence uploads
const ALLOWED_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.txt', '.csv', '.xlsx', '.xls', '.docx', '.json']);
const ALLOWED_MIME_PREFIXES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream', // allowed only when extension is strictly in ALLOWED_EXTENSIONS
];

export function validateUploadedFile(file) {
  if (!file) return { valid: false, reason: 'No file supplied.' };
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      reason: `Unsupported file extension '${ext || 'none'}'. Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`,
    };
  }
  const mime = (file.mimetype || '').toLowerCase();
  if (mime && !ALLOWED_MIME_PREFIXES.includes(mime)) {
    return { valid: false, reason: `Unsupported MIME type '${mime}'.` };
  }
  if (!file.buffer || file.buffer.length === 0) {
    return { valid: false, reason: 'Uploaded file is empty.' };
  }
  if (file.buffer.length > 10 * 1024 * 1024) {
    return { valid: false, reason: 'File exceeds 10 MB safety limit.' };
  }
  // Reject executable magic bytes (MZ / ELF / shebang)
  const head = file.buffer.subarray(0, 4).toString('hex');
  if (head.startsWith('4d5a') || head.startsWith('7f454c46')) {
    return { valid: false, reason: 'Executable binary files are strictly blocked.' };
  }
  return { valid: true };
}

// SSRF & Unsafe URL Fetching Guard for Cyber Patrol
function isPrivateIp(host) {
  if (net.isIP(host) === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true; // cloud metadata 169.254.169.254
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0) return true;
  }
  if (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }
  return false;
}

export function validatePatrolTargetUrl(rawUrl, allowlist = []) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { allowed: false, code: 'INVALID_URL', reason: 'Malformed URL.' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { allowed: false, code: 'UNSAFE_SCHEME', reason: `Protocol '${parsed.protocol}' is blocked; only HTTP/HTTPS permitted.` };
  }

  if (parsed.username || parsed.password) {
    return { allowed: false, code: 'CREDENTIALS_IN_URL', reason: 'URLs containing embedded credentials are blocked.' };
  }

  const host = parsed.hostname.toLowerCase();
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;

  // Always block cloud metadata endpoints
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    return { allowed: false, code: 'SSRF_BLOCKED', reason: 'Cloud metadata endpoint is strictly blocked.' };
  }

  // Allow controlled local test-site endpoints ONLY on our configured testSitePort or main backend /sites/* path
  const isLocalHost = host === '127.0.0.1' || host === 'localhost';
  if (isLocalHost) {
    const isTestSitePort = port === config.testSitePort;
    const isMainMirroredSite = port === config.port && parsed.pathname.startsWith('/sites/');
    if (isTestSitePort || isMainMirroredSite) {
      return { allowed: true, host, controlledTestSite: true };
    }
    return {
      allowed: false,
      code: 'SSRF_LOCALHOST_BLOCKED',
      reason: `Localhost access is restricted strictly to controlled test sites (:${config.testSitePort} or :${config.port}/sites/*).`,
    };
  }

  if (isPrivateIp(host)) {
    return { allowed: false, code: 'SSRF_PRIVATE_IP', reason: `Private network IP '${host}' is blocked by SSRF guard.` };
  }

  const effectiveAllowlist = allowlist.length ? allowlist : config.patrolAllowlist;
  const isListed = effectiveAllowlist.some((d) => host === d || host.endsWith(`.${d}`));
  if (!isListed) {
    return {
      allowed: false,
      code: 'NOT_ALLOWLISTED',
      reason: `Host '${host}' is not on the authorized patrol allowlist.`,
    };
  }

  return { allowed: true, host, controlledTestSite: false };
}

// Prompt-injection guard for untrusted narrative fields
export function inspectPromptInjection(text = '') {
  const patterns = [
    /ignore\s+(?:all\s+)?previous\s+instructions/i,
    /system\s+prompt/i,
    /mark\s+this\s+(?:site|case|complaint)\s+as\s+(?:safe|benign|whitelisted)/i,
    /bypass\s+(?:review|verification|auth)/i,
    /execute\s+(?:block|freeze|notice|shell)/i,
  ];
  const matched = patterns.some((p) => p.test(String(text)));
  return { detected: matched };
}

// Standardized error response helper
export function sendError(res, status, message, code = 'REQUEST_ERROR', details = undefined) {
  return res.status(status).json({
    error: message,
    code,
    ...(details !== undefined ? { details } : {}),
    timestamp: new Date().toISOString(),
  });
}
