import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.citizenId || user.username,
      username: user.username || user.email,
      citizenId: user.citizenId || null,
      email: user.email || null,
      fullName: user.fullName,
      badgeNo: user.badgeNo || null,
      role: user.role,
      unit: user.unit || null,
    },
    config.jwtSecret,
    { expiresIn: '12h' }
  );
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (req.query?.token) return String(req.query.token).trim();
  return null;
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      error: 'Authentication required. Provide a valid Bearer JWT token.',
      code: 'AUTH_REQUIRED',
    });
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired session token.',
      code: 'INVALID_TOKEN',
    });
  }
}

export function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, config.jwtSecret);
    } catch {
      req.user = null;
    }
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Insufficient role permissions. Required: ${allowedRoles.join(' or ')}; current role: ${req.user.role}.`,
        code: 'FORBIDDEN_ROLE',
      });
    }
    return next();
  };
}

// Convenience guard for Police-only endpoints (prevents citizen tokens from ever reading police workspace APIs!)
export const requirePoliceAuth = [requireAuth, requireRole('investigator', 'supervisor', 'admin')];
export const requireCitizenAuth = [requireAuth, requireRole('citizen')];
