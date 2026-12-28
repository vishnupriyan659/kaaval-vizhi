/**
 * Comprehensive Unit, API, Security/RBAC, Integration & Full 12-Step E2E Test Suite
 * for KAAVAL VIZHI / VIGIL Backend.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createVigilServer } from '../src/server.js';
import { createTestSiteApp } from '../src/services/testSiteServer.js';

process.env.NODE_ENV = 'test';

let apiServer;
let testSiteServer;
let baseUrl;
let policeToken;
let citizenToken;
let citizenComplaintId;
let citizenAckNo;

test.before(async () => {
  const { server } = await createVigilServer({ startScheduler: false });
  apiServer = server;
  await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
  const { port } = apiServer.address();
  baseUrl = `http://127.0.0.1:${port}`;

  const tsApp = createTestSiteApp();
  await new Promise((resolve, reject) => {
    const srv = tsApp.listen(4050, '127.0.0.1');
    srv.once('listening', () => {
      testSiteServer = srv;
      resolve();
    });
    srv.once('error', (err) => {
      if (err.code === 'EADDRINUSE' || err.code === 'EACCES') {
        testSiteServer = null;
        resolve();
      } else {
        reject(err);
      }
    });
  });
});

test.after(async () => {
  await new Promise((r) => apiServer?.close(r));
  if (testSiteServer) {
    await new Promise((r) => testSiteServer.close(r));
  }
});

async function req(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  const tok = opts.token !== undefined ? opts.token : opts.noAuth ? null : policeToken;
  if (tok) headers.Authorization = `Bearer ${tok}`;
  if (opts.json) headers['Content-Type'] = 'application/json';
  const resp = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.json ? JSON.stringify(opts.json) : opts.body,
  });
  const ct = resp.headers.get('content-type') || '';
  const body = ct.includes('application/json') ? await resp.json() : await resp.arrayBuffer();
  return { status: resp.status, body, contentType: ct };
}

test('1. Health, OpenAPI 3.1 spec & 1,000-complaint dataset loaded', async () => {
  const r = await req('/api/health', { noAuth: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.status, 'ok');
  assert.ok(r.body.complaintsLoaded >= 1000);

  const spec = await req('/api/openapi.json', { noAuth: true });
  assert.equal(spec.status, 200);
  assert.equal(spec.body.openapi, '3.1.0');
});

test('2. Citizen Auth (register/login/profile) + Strict RBAC isolation (citizen blocked from police APIs)', async () => {
  const email = `e2e.citizen.${Date.now()}@citizen.test`;
  const reg = await req('/api/citizen/auth/register', {
    method: 'POST',
    noAuth: true,
    json: { fullName: 'Anitha E2E Citizen', email, password: 'Password@123', district: 'Coimbatore', preferredLanguage: 'Tanglish' },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  assert.equal(reg.body.user.role, 'citizen');
  citizenToken = reg.body.token;

  // Citizen token MUST be blocked (403) from Police Dashboard, Patrol, Evidence Vault, and Financial APIs
  const blockedDash = await req('/api/complaints/dashboard/summary', { token: citizenToken });
  assert.equal(blockedDash.status, 403);
  assert.equal(blockedDash.body.code, 'FORBIDDEN_ROLE');

  const blockedPatrol = await req('/api/patrol/schedules', { token: citizenToken });
  assert.equal(blockedPatrol.status, 403);

  const blockedVault = await req('/api/evidence', { token: citizenToken });
  assert.equal(blockedVault.status, 403);
});

test('3. Police RBAC Auth rejects unauthenticated & authenticates supervisor', async () => {
  const unauth = await req('/api/complaints/dashboard/summary', { noAuth: true });
  assert.equal(unauth.status, 401);

  const login = await req('/api/auth/login', {
    method: 'POST',
    noAuth: true,
    json: { username: 'dsp.kavitha', password: 'Vigil@2026' },
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, 'supervisor');
  policeToken = login.body.token;
});

test('4. Authenticated Citizen submits multilingual complaint, rejects invalid file, auto-schedules patrol & appears in Police Dashboard', async () => {
  // Reject executable file upload
  const badForm = new FormData();
  badForm.append('description', 'Testing malicious file upload rejection on complaint portal.');
  badForm.append('attachments', new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], { type: 'application/octet-stream' }), 'malware.exe');
  const badResp = await req('/api/citizen/complaints', { method: 'POST', token: citizenToken, body: badForm });
  assert.equal(badResp.status, 400);
  assert.equal(badResp.body.code, 'INVALID_FILE');

  // Valid multilingual Tanglish complaint with URL + UPI + Wallet
  const sub = await req('/api/citizen/complaints', {
    method: 'POST',
    token: citizenToken,
    json: {
      district: 'Coimbatore',
      category: 'Fake Investment / Trading Scam',
      reportedLoss: 310000,
      paymentMethod: 'UPI / UPI QR',
      description:
        'Enaku Telegram @apex_finvest_vip group-la daily 200% laabam nu solli http://127.0.0.1:4050/sites/finvest-vip site-la Rs 3,10,000 apex.wealthpool@demobank UTR20261227001122 anupinen. Wallet 0x71c9a2e4b8f01234567890abcdef12345678a402.',
      upiRefs: 'apex.wealthpool@demobank',
      websiteUrls: 'http://127.0.0.1:4050/sites/finvest-vip',
    },
  });
  assert.equal(sub.status, 201);
  assert.ok(sub.body.acknowledgementNo.startsWith('VIGIL-TN-'));
  assert.ok(sub.body.scheduledPatrolIds.length >= 1);
  citizenComplaintId = sub.body.complaintId;
  citizenAckNo = sub.body.acknowledgementNo;

  // Citizen can list and view their own complaint
  const mine = await req('/api/citizen/my-complaints', { token: citizenToken });
  assert.equal(mine.status, 200);
  assert.ok(mine.body.complaints.some((c) => c.complaintId === citizenComplaintId));

  // Citizen CANNOT view another citizen's complaint (CMP-2026-DEMO-001 belongs to CIT-DEMO-001)
  const forbiddenOther = await req('/api/citizen/complaints/CMP-2026-DEMO-001', { token: citizenToken });
  assert.equal(forbiddenOther.status, 403);

  // Public tracker resolves acknowledgement
  const track = await req(`/api/citizen/track/${citizenAckNo}`, { noAuth: true });
  assert.equal(track.status, 200);
  assert.equal(track.body.complaintId, citizenComplaintId);

  // Police Dashboard immediately receives it
  const policeCmp = await req(`/api/complaints/${citizenComplaintId}`);
  assert.equal(policeCmp.status, 200);
  assert.equal(policeCmp.body.complaint.complaintId, citizenComplaintId);
});

test('5. SSRF Guard blocks metadata IP, private IPs & non-allowlisted URLs on Cyber Patrol', async () => {
  const ssrf1 = await req('/api/patrol/scan', { method: 'POST', json: { url: 'http://169.254.169.254/latest/meta-data/' } });
  assert.equal(ssrf1.status, 403);
  assert.equal(ssrf1.body.code, 'SSRF_BLOCKED');

  const ssrf2 = await req('/api/patrol/scan', { method: 'POST', json: { url: 'http://10.0.0.5/internal-admin' } });
  assert.equal(ssrf2.status, 403);

  const ssrf3 = await req('/api/patrol/scan', { method: 'POST', json: { url: 'file:///etc/passwd' } });
  assert.equal(ssrf3.status, 403);
});

test('6. Adaptive Patrol Scheduler tick + Live Controlled Test-Site Mutation & Change Detection', async () => {
  await req('/api/patrol/test-sites/reset', { method: 'POST' });
  const tick = await req('/api/patrol/scheduler/tick', { method: 'POST' });
  assert.equal(tick.status, 200);
  assert.ok(tick.body.executed?.task?.taskId);

  const uniqueUpi = `nova.settlement${Date.now().toString().slice(-3)}@demobank`;
  const mut = await req('/api/patrol/test-sites/finvest-vip/mutate', {
    method: 'POST',
    json: { newUpiId: uniqueUpi },
  });
  assert.equal(mut.status, 200);

  const patrol = await req('/api/patrol/schedules/PAT-SCHED-01/run', { method: 'POST', json: {} });
  assert.equal(patrol.status, 200);
  assert.equal(patrol.body.changeDetected, true);
  assert.ok(patrol.body.changeSummary.includes(uniqueUpi));

  await req('/api/patrol/test-sites/reset', { method: 'POST' });
});

test('7. One-Click 9-Agent Investigation Trace & Agent Progress API', async () => {
  const trace = await req(`/api/investigations/trace/${citizenComplaintId}`, { method: 'POST' });
  assert.equal(trace.status, 200);
  const inv = trace.body.investigation;
  assert.ok(inv.investigationId.startsWith('INV-'));

  const agents = await req(`/api/investigations/${inv.investigationId}/agents`);
  assert.equal(agents.status, 200);
  assert.ok(agents.body.agentSteps.length >= 5);
  assert.equal(agents.body.humanReviewRequired, true);
});

test('8. One-Click UPI Investigation (Mule-Account Patterns + Statement Import) & EXPLOITX Crypto Investigation', async () => {
  const upiInv = await req('/api/financial/upi/investigate', {
    method: 'POST',
    json: { complaintId: 'CMP-2026-DEMO-001' },
  });
  assert.equal(upiInv.status, 200);
  assert.ok(upiInv.body.documentedTransactionsCount >= 4);
  assert.ok(upiInv.body.muleAccountPatterns.length >= 1);

  const stmt = await req('/api/financial/upi/import-statement', {
    method: 'POST',
    json: {
      transactions: [
        { fromAccount: 'MULE-ACCT-8821-SYNTH', toUpiOrAccount: 'LAYER3-TEST-SYNTH', amount: 50000, mode: 'IMPS', utr: 'UTR20261227TEST99' },
      ],
    },
  });
  assert.equal(stmt.status, 201);
  assert.equal(stmt.body.importedCount, 1);

  const val = await req('/api/financial/exploitx/validate', {
    method: 'POST',
    json: { value: '0x71c9a2e4b8f01234567890abcdef12345678a402' },
  });
  assert.equal(val.status, 200);
  assert.equal(val.body.valid, true);
  assert.equal(val.body.kind, 'wallet_address');

  const cryptoInv = await req('/api/financial/exploitx/investigate', {
    method: 'POST',
    json: { complaintId: 'CMP-2026-DEMO-001' },
  });
  assert.equal(cryptoInv.status, 200);
  assert.ok(cryptoInv.body.observedTransactions.length >= 4);
  assert.equal(cryptoInv.body.goldenWindow.validatedCountdownAvailable, false);
});

test('9. Unified Knowledge Graph, Counter-Evidence & Interactive Stress Testing', async () => {
  const g = await req('/api/graph/unified?campaignId=CAMP-FINVEST-2026');
  assert.equal(g.status, 200);
  assert.ok(g.body.stats.edgeBreakdown.documented_transfer > 0);
  assert.ok(g.body.stats.edgeBreakdown.rejected_link >= 1);

  const stress = await req('/api/verification/stress-test', {
    method: 'POST',
    json: { caseId: citizenComplaintId, campaignId: 'CAMP-FINVEST-2026', excludedClueIds: ['clue-upi-pool', 'clue-exploitx-hop'] },
  });
  assert.equal(stress.status, 200);
  assert.ok(stress.body.updated_score < stress.body.previous_score);

  const ce = await req('/api/verification/counter-evidence', {
    method: 'POST',
    json: {
      caseId: 'CMP-2026-BENIGN-003',
      proposedConfidence: 64,
      clues: [{ clue_id: 'cdn', label: 'Shared CDN', clue_type: 'infra', weight: 0.35, reliability: 0.45, supports_link: true, is_shared_infrastructure_only: true }],
      sharedCdnDetected: true,
    },
  });
  assert.equal(ce.status, 200);
  assert.ok(ce.body.recommendation_status.includes('Withdrawn'));
});

test('10. Evidence Upload, Chain-of-Custody, Investigator Notes, Notifications, Verification Gate & Report/Notice Exports', async () => {
  const fd = new FormData();
  fd.append('caseId', citizenComplaintId);
  fd.append('category', 'payment_record');
  fd.append('title', 'Officer Uploaded Bank UTR Note');
  fd.append('file', new Blob(['UTR20261227001122 synthetic receipt'], { type: 'text/plain' }), 'utr_receipt.txt');
  const up = await req('/api/evidence/upload', { method: 'POST', body: fd });
  assert.equal(up.status, 201);
  const evId = up.body.evidence.evidenceId;

  const note = await req(`/api/evidence/${evId}/notes`, {
    method: 'POST',
    json: { note: 'Confirmed UTR matches citizen complaint narrative.' },
  });
  assert.equal(note.status, 201);

  const detail = await req(`/api/evidence/${evId}`);
  assert.equal(detail.status, 200);
  assert.ok(detail.body.evidence.custodyHistory.length >= 2);
  assert.equal(detail.body.evidence.investigatorNotes.length, 1);

  const verHash = await req(`/api/evidence/${evId}/verify`, { method: 'POST' });
  assert.equal(verHash.status, 200);
  assert.equal(verHash.body.integrityValid, true);

  // Notifications check
  const notifs = await req('/api/notifications');
  assert.equal(notifs.status, 200);
  assert.ok(notifs.body.notifications.length >= 1);

  // Section 79(3)(b) blocked BEFORE officer verification
  const blockedNotice = await req('/api/reports/notices/section79', { method: 'POST', json: { caseId: citizenComplaintId } });
  assert.equal(blockedNotice.status, 409);

  // Officer Verification -> Draft Notice + Report Exports
  const dec = await req('/api/verification/decision', {
    method: 'POST',
    json: { caseId: citizenComplaintId, action: 'Accept Classification', remarks: 'Verified all indicators and SHA-256 vault.' },
  });
  assert.equal(dec.status, 201);

  const notice = await req('/api/reports/notices/section79', {
    method: 'POST',
    json: { caseId: citizenComplaintId, intermediaryName: 'DemoReg Services' },
  });
  assert.equal(notice.status, 201);
  assert.equal(notice.body.notice.autoSent, false);

  const docx = await req(`/api/reports/notices/${notice.body.notice.noticeId}/export/docx`);
  assert.equal(docx.status, 200);
  assert.ok(docx.body.byteLength > 1000);

  const pdf = await req(`/api/reports/case/${citizenComplaintId}?format=pdf`);
  assert.equal(pdf.status, 200);
  assert.ok(pdf.body.byteLength > 1000);
});
