/**
 * Controlled Local Test Website Server (Port 4050).
 * Provides safe, allowlisted synthetic websites for live passive Cyber Patrol demonstrations.
 * Supports live payment-reference mutation on /sites/finvest-vip for Hackathon Demo Step 13!
 */
import express from 'express';

const siteStates = {
  'finvest-vip': {
    slug: 'finvest-vip',
    title: 'Apex FinVest VIP — SEBI Approved Guaranteed 200% Trading Desk (DEMO TEST SITE)',
    upiId: 'apex.wealthpool@demobank',
    wallet: '0x71c9a2e4b8f01234567890abcdef12345678a402',
    telegram: '@apex_finvest_vip',
    version: 1,
    lastMutatedAt: '2026-12-24T09:00:00Z',
    mutationHistory: [
      { version: 1, upiId: 'apex.wealthpool@demobank', changedAt: '2026-12-24T09:00:00Z', note: 'Initial baseline payment endpoint' },
    ],
  },
  'job-task-vip': {
    slug: 'job-task-vip',
    title: 'SouthZone Instant Part-Time Tasks — Earn Daily Commission (DEMO TEST SITE)',
    upiId: 'taskpay.hr@fakeupi',
    wallet: '',
    telegram: '@tn_hr_prepaid_tasks',
    version: 1,
    lastMutatedAt: '2026-12-25T09:00:00Z',
    mutationHistory: [
      { version: 1, upiId: 'taskpay.hr@fakeupi', changedAt: '2026-12-25T09:00:00Z', note: 'Initial task deposit UPI' },
    ],
  },
  'tn-powerbill-pay': {
    slug: 'tn-powerbill-pay',
    title: 'URGENT Electricity Bill Disconnection Notice — Instant QR Pay (DEMO TEST SITE)',
    upiId: 'ebill.instant@fakeupi',
    wallet: '',
    telegram: '',
    version: 1,
    lastMutatedAt: '2026-12-25T08:00:00Z',
    mutationHistory: [
      { version: 1, upiId: 'ebill.instant@fakeupi', changedAt: '2026-12-25T08:00:00Z', note: 'Initial QR phishing UPI' },
    ],
  },
  'kovai-textiles-legit': {
    slug: 'kovai-textiles-legit',
    title: 'Kovai Heritage Textiles Pvt Ltd — GST Verified Cotton & Silk (BENIGN DEMO SITE)',
    upiId: 'kovai.silks@demobank',
    wallet: '',
    telegram: '',
    version: 1,
    lastMutatedAt: '2026-12-01T08:00:00Z',
    mutationHistory: [],
  },
};

export function getTestSiteStates() {
  return structuredClone(siteStates);
}

export function mutateTestSitePayment(slug, newUpiId) {
  const site = siteStates[slug];
  if (!site) return null;
  const oldUpi = site.upiId;
  site.version += 1;
  site.upiId = newUpiId || `nova.settlement${site.version}9@demobank`;
  site.lastMutatedAt = new Date().toISOString();
  site.mutationHistory.push({
    version: site.version,
    previousUpiId: oldUpi,
    upiId: site.upiId,
    changedAt: site.lastMutatedAt,
    note: 'Controlled test-site payment reference rotated for VIGIL live patrol change detection demo',
  });
  return structuredClone(site);
}

export function resetTestSites() {
  siteStates['finvest-vip'].upiId = 'apex.wealthpool@demobank';
  siteStates['finvest-vip'].version = 1;
  siteStates['finvest-vip'].mutationHistory = [
    { version: 1, upiId: 'apex.wealthpool@demobank', changedAt: '2026-12-24T09:00:00Z', note: 'Initial baseline payment endpoint' },
  ];
  return getTestSiteStates();
}

export function createTestSiteApp() {
  const app = express();

  app.get('/sites/finvest-vip', (_req, res) => {
    const s = siteStates['finvest-vip'];
    res.setHeader('X-Demo-CDN', 'CloudEdge-Demo-CDN');
    res.setHeader('X-Site-Version', String(s.version));
    res.send(`<!doctype html>
<html>
<head>
  <title>${s.title}</title>
  <meta name="description" content="Synthetic controlled hackathon demonstration site simulating a fake investment trading portal." />
</head>
<body style="font-family:sans-serif;max-width:720px;margin:2rem auto;padding:1.5rem;border:2px solid #dc2626">
  <div style="background:#fef2f2;padding:8px 12px;font-size:12px;color:#991b1b;margin-bottom:12px">
    SYNTHETIC CONTROLLED TEST SITE — VIGIL HACKATHON CYBER PATROL TARGET (VERSION ${s.version})
  </div>
  <h1>Apex FinVest VIP Institutional Trading Desk</h1>
  <p><strong>SEBI Approved — Guaranteed 200% Daily Profit Returns!</strong> Limited slots available — act now before offer expires.</p>
  <p>Join our VIP Telegram Mentor Group: <strong>${s.telegram}</strong></p>
  <h2>Instant Deposit Instructions</h2>
  <p>Transfer your investment deposit via UPI / GPay / PhonePe to our official pool ID:</p>
  <p id="active-upi" style="font-size:20px;font-weight:bold">UPI ID: ${s.upiId}</p>
  <p>Or deposit USDT (ERC-20 / EVM) directly to wallet: <code>${s.wallet}</code></p>
  <p>Note: Withdrawal tax / VIP upgrade deposit required to unlock profits.</p>
  <form action="/deposit" method="POST">
    <input type="text" name="phone" placeholder="Mobile Number" />
    <input type="password" name="pin" placeholder="Account Password" />
    <input type="number" name="amount" placeholder="Deposit Amount INR" />
  </form>
</body>
</html>`);
  });

  app.get('/sites/job-task-vip', (_req, res) => {
    const s = siteStates['job-task-vip'];
    res.setHeader('X-Demo-CDN', 'CloudEdge-Demo-CDN');
    res.send(`<!doctype html>
<html>
<head><title>${s.title}</title></head>
<body>
  <h1>SouthZone Part-Time YouTube Task Portal (SYNTHETIC TEST SITE)</h1>
  <p>Guaranteed daily income! Complete prepaid merchant tasks via Telegram ${s.telegram}.</p>
  <p>Deposit prepaid task balance via UPI: <strong>${s.upiId}</strong></p>
  <form action="/register" method="POST"><input type="text" name="mobile" /><input type="password" name="pass" /></form>
</body>
</html>`);
  });

  app.get('/sites/tn-powerbill-pay', (_req, res) => {
    const s = siteStates['tn-powerbill-pay'];
    res.setHeader('X-Demo-CDN', 'CloudEdge-Demo-CDN');
    res.send(`<!doctype html>
<html>
<head><title>${s.title}</title></head>
<body>
  <h1>Urgent Electricity Bill Disconnection Warning (SYNTHETIC TEST SITE)</h1>
  <p>Account suspended tonight unless urgent KYC & bill paid immediately! Scan QR or pay UPI: <strong>${s.upiId}</strong></p>
  <p>UPI URI: upi://pay?pa=${s.upiId}&pn=PowerBillQuickPay&cu=INR</p>
</body>
</html>`);
  });

  app.get('/sites/kovai-textiles-legit', (_req, res) => {
    const s = siteStates['kovai-textiles-legit'];
    res.setHeader('X-Demo-CDN', 'CloudEdge-Demo-CDN');
    res.send(`<!doctype html>
<html>
<head><title>${s.title}</title></head>
<body>
  <h1>Kovai Heritage Textiles Pvt Ltd (VERIFIED BENIGN TEST SITE)</h1>
  <p>GSTIN: 33AABCK0000A1Z5 (Fictional Demo) | Tiruppur & Coimbatore Cotton Exporters since 1998.</p>
  <p>Customer Care: support@kovai-textiles.test | Official Merchant UPI: ${s.upiId}</p>
  <p>Standard 7-day courier shipping and full GST invoices provided on all orders.</p>
</body>
</html>`);
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', sites: Object.keys(siteStates) });
  });

  return app;
}
