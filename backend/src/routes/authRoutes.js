import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { store } from '../db/store.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }
  const user = store.data.users.find((u) => u.username === String(username).trim());
  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }
  const token = signToken(user);
  store.addAudit({
    actor: user.username,
    role: user.role,
    action: 'OFFICER_LOGIN',
    targetType: 'session',
    targetId: user.username,
  });
  return res.json({
    token,
    user: {
      username: user.username,
      fullName: user.fullName,
      badgeNo: user.badgeNo,
      role: user.role,
      unit: user.unit,
    },
  });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.post('/logout', requireAuth, (req, res) => {
  store.addAudit({
    actor: req.user.citizenId || req.user.username,
    role: req.user.role,
    action: 'USER_LOGOUT',
    targetType: 'session',
    targetId: req.user.citizenId || req.user.username,
  });
  return res.json({ loggedOut: true, timestamp: new Date().toISOString() });
});

router.get('/demo-accounts', (_req, res) => {
  return res.json({
    environment: store.data.meta.environment,
    accounts: [
      { username: 'inspector.arjun', role: 'investigator', unit: 'Chennai Cyber Crime Wing (Unit II)', hint: 'Vigil@2026' },
      { username: 'dsp.kavitha', role: 'supervisor', unit: 'State Cyber Crime Investigation Centre (SCCIC)', hint: 'Vigil@2026' },
      { username: 'admin.cyber', role: 'admin', unit: 'Tamil Nadu Police Cyber Command', hint: 'Admin@2026' },
    ],
  });
});

export default router;
