/**
 * Deterministic Fictional Demonstration Dataset Generator (1,000 Multilingual Complaints).
 * - Strictly fictional identities, reserved .test domains, synthetic @demobank/@fakeupi UPIs,
 *   synthetic EVM/TRON demo wallets, and controlled localhost test websites.
 * - Includes the complete Flagship End-to-End Hackathon Demonstration Scenario (Apex FinVest VIP),
 *   6 distinct fraud campaigns (including historical reincarnated campaign), duplicate clusters,
 *   misleading shared-CDN benign website, emerging Coimbatore/Chengalpattu surges, and Time Machine snapshots.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import XLSX from 'xlsx';

// Mulberry32 deterministic PRNG so every reset produces identical reproducible figures
function createRng(seed = 20260227) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TN_DISTRICTS = [
  'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli',
  'Erode', 'Vellore', 'Thanjavur', 'Tiruppur', 'Chengalpattu', 'Kanchipuram',
  'Kanniyakumari', 'Thoothukudi', 'Dindigul', 'Namakkal', 'Cuddalore', 'Villupuram',
  'Krishnagiri', 'Dharmapuri', 'Karur', 'Sivaganga', 'Virudhunagar', 'Ranipet',
  'Tiruvallur', 'Nagapattinam', 'Pudukkottai', 'Theni', 'Ramanathapuram', 'Kallakurichi',
];

const FICTIONAL_NAMES = [
  'Aravindhan K', 'Meenakshi S', 'Karthikeyan R', 'Priyadharshini M', 'Senthil Nathan V',
  'Divya Bharathi P', 'Muruganandam T', 'Lakshmi Narayanan G', 'Revathi D', 'Prabhu Shankar B',
  'Anitha Rajendran', 'Vigneshwaran N', 'Subramanian A', 'Deepika Selvam', 'Harish Kumar J',
  'Nandhini Balaji', 'Suresh Babu C', 'Gayathri Mohan', 'Rajeshwari K', 'Saravanan E',
];

export function buildSeedDataset() {
  const rng = createRng(20260314);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;

  // 1. Authorized Police Accounts (RBAC)
  const users = [
    {
      username: 'inspector.arjun',
      fullName: 'Insp. Arjun Sundaram',
      badgeNo: 'TN-CYB-4012',
      role: 'investigator',
      unit: 'Chennai Cyber Crime Wing (Unit II)',
      passwordHash: bcrypt.hashSync('Vigil@2026', 8),
    },
    {
      username: 'dsp.kavitha',
      fullName: 'DSP Kavitha Rajan',
      badgeNo: 'TN-CYB-2009',
      role: 'supervisor',
      unit: 'State Cyber Crime Investigation Centre (SCCIC)',
      passwordHash: bcrypt.hashSync('Vigil@2026', 8),
    },
    {
      username: 'admin.cyber',
      fullName: 'SP Vikramaditya Rao (Admin)',
      badgeNo: 'TN-CYB-1001',
      role: 'admin',
      unit: 'Tamil Nadu Police Cyber Command',
      passwordHash: bcrypt.hashSync('Admin@2026', 8),
    },
  ];

  // 2. Fraud Campaigns (Active + Historical for Scam Reincarnation Detection)
  const campaigns = [
    {
      campaignId: 'CAMP-HIST-2025-01',
      name: 'CrownWealth VIP Trading 2025 (Historical)',
      category: 'Fake Investment / Trading Scam',
      status: 'Closed — Historical',
      isHistorical: true,
      reincarnationOf: null,
      modusOperandi: 'Telegram VIP stock mentorship group promising 200% guaranteed returns, routing UPI deposits through pooled handles before USDT off-ramping.',
      districts: ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
      indicators: [
        'crownwealth-2025.test',
        'apex.wealthpool@demobank',
        '@vip_stock_mentor_tn',
        '0x71c9a2e4b8f01234567890abcdef12345678a402',
      ],
      complaintCount: 48,
      independentCount: 41,
      duplicateCount: 7,
      totalReportedLoss: 14250000,
      confidenceScore: 91,
      supportingEvidence: [
        'Officer-verified 2025 investigation archive (Case SCCIC-2025-114)',
        'Historical UPI beneficiary cluster confirmed via bank nodal response',
      ],
      contradictoryEvidence: [],
      firstSeen: '2025-06-12',
      lastSeen: '2025-11-30',
    },
    {
      campaignId: 'CAMP-FINVEST-2026',
      name: 'Apex FinVest VIP Investment Syndicate',
      category: 'Fake Investment / Trading Scam',
      status: 'Active — Under Priority Investigation',
      isHistorical: false,
      reincarnationOf: 'CAMP-HIST-2025-01',
      modusOperandi: 'Reincarnated VIP trading portal (finvest-vip) luring Tamil Nadu investors via Telegram/WhatsApp with fake SEBI registration claims, rotating UPI IDs (apex.wealthpool@demobank), and multi-hop EVM USDT conversion via DemoVASP-Exchange-Alpha.',
      districts: ['Chennai', 'Coimbatore', 'Chengalpattu', 'Tiruchirappalli', 'Madurai'],
      indicators: [
        'http://127.0.0.1:4050/sites/finvest-vip',
        'finvest-demo.test',
        'apex.wealthpool@demobank',
        'finvest.vip@fakeupi',
        '@apex_finvest_vip',
        '0x71c9a2e4b8f01234567890abcdef12345678a402',
        '0x88b4e1190c334567890abcdef12345678900d911',
      ],
      complaintCount: 182,
      independentCount: 158,
      duplicateCount: 24,
      totalReportedLoss: 42850000,
      confidenceScore: 87.5,
      supportingEvidence: [
        'Repeated UPI handle apex.wealthpool@demobank across 15+ independent complaints',
        'EXPLOITX 4-hop USDT trail terminating at labelled synthetic exchange DemoVASP-Exchange-Alpha',
        'Controlled test website displays matching VIP profit lure and rotating UPI collection banner',
        'Historical wallet overlap with closed 2025 CrownWealth campaign',
      ],
      contradictoryEvidence: [
        'Shared CloudEdge-Demo-CDN IP also hosts legitimate kovai-textiles.test — Counter-Evidence Agent withdrew infrastructure-only link',
      ],
      stressTestClues: [
        {
          clue_id: 'clue-upi-pool',
          label: 'Repeated UPI Payment Reference (apex.wealthpool@demobank)',
          clue_type: 'payment_identifier',
          weight: 0.90,
          reliability: 0.94,
          supports_link: true,
          is_shared_infrastructure_only: false,
          source_ref: 'UPI-CLUSTER-001 (15 independent complaints)',
          included: true,
        },
        {
          clue_id: 'clue-exploitx-hop',
          label: 'EXPLOITX 4-Hop Crypto Trail to DemoVASP-Exchange-Alpha',
          clue_type: 'blockchain_transfer',
          weight: 0.85,
          reliability: 0.92,
          supports_link: true,
          is_shared_infrastructure_only: false,
          source_ref: 'TX 0x99a1...f710 → 0x44d2...e812',
          included: true,
        },
        {
          clue_id: 'clue-narrative-sim',
          label: 'Multilingual Narrative & VIP Profit Script Similarity (0.86)',
          clue_type: 'semantic_similarity',
          weight: 0.50,
          reliability: 0.74,
          supports_link: true,
          is_shared_infrastructure_only: false,
          source_ref: 'TF-IDF Corpus Match vs CAMP-HIST-2025-01',
          included: true,
        },
        {
          clue_id: 'clue-site-visual',
          label: 'Passive Patrol Website Claims & Deposit Form Signature',
          clue_type: 'website_observation',
          weight: 0.55,
          reliability: 0.82,
          supports_link: true,
          is_shared_infrastructure_only: false,
          source_ref: 'http://127.0.0.1:4050/sites/finvest-vip',
          included: true,
        },
        {
          clue_id: 'clue-shared-cdn',
          label: 'Shared CloudEdge-Demo-CDN Hosting IP (198.51.100.42)',
          clue_type: 'shared_infrastructure',
          weight: 0.35,
          reliability: 0.45,
          supports_link: true,
          is_shared_infrastructure_only: true,
          source_ref: 'DNS/ASN Lookup — Shared Public CDN',
          included: true,
        },
      ],
      firstSeen: '2026-10-05',
      lastSeen: '2026-12-27',
    },
    {
      campaignId: 'CAMP-TASKJOB-2026',
      name: 'SouthZone Telegram Prepaid Task Ring',
      category: 'Part-Time Task / Job Fraud',
      status: 'Active — Escalating (Coimbatore Surge)',
      isHistorical: false,
      reincarnationOf: null,
      modusOperandi: 'WhatsApp/Telegram recruitment offering Rs 150 per YouTube video like, transitioning to prepaid merchant tasks on jobportal-demo.test with escalating withdrawal fees.',
      districts: ['Coimbatore', 'Tiruppur', 'Erode', 'Salem', 'Chennai'],
      indicators: [
        'http://127.0.0.1:4050/sites/job-task-vip',
        'jobportal-demo.test',
        'taskpay.hr@fakeupi',
        'merchant.task77@demobank',
        '@tn_hr_prepaid_tasks',
      ],
      complaintCount: 215,
      independentCount: 192,
      duplicateCount: 23,
      totalReportedLoss: 19600000,
      confidenceScore: 84,
      supportingEvidence: [
        'Sharp 3.1x 7-day surge in Coimbatore and Tiruppur districts',
        'Consistent taskpay.hr@fakeupi collection reference across Tanglish & Tamil reports',
      ],
      contradictoryEvidence: [],
      firstSeen: '2026-11-01',
      lastSeen: '2026-12-27',
    },
    {
      campaignId: 'CAMP-DIGIARREST-2026',
      name: 'FedEx / Customs Digital Arrest Syndicate',
      category: 'Digital Arrest / Impersonation Fraud',
      status: 'Active — High Severity',
      isHistorical: false,
      reincarnationOf: null,
      modusOperandi: 'Impersonators posing as TRAI/CBI/Customs officers over video calls claiming Aadhaar-linked illegal parcels and coercing RTGS/IMPS verification transfers.',
      districts: ['Chennai', 'Chengalpattu', 'Madurai', 'Vellore', 'Thanjavur'],
      indicators: [
        'verify-clearance-portal.test',
        'escrow.clearance@demobank',
        'customs.desk@tn-demo.test',
      ],
      complaintCount: 144,
      independentCount: 132,
      duplicateCount: 12,
      totalReportedLoss: 51400000,
      confidenceScore: 88,
      supportingEvidence: [
        'High average single-victim RTGS transfer (INR 3.5L+)',
        'Repeated spoofed clearance portal wording across senior citizen complaints',
      ],
      contradictoryEvidence: [],
      firstSeen: '2026-09-18',
      lastSeen: '2026-12-26',
    },
    {
      campaignId: 'CAMP-EBILL-QR-2026',
      name: 'TANGEDCO Look-alike Bill Disconnection QR Phishing',
      category: 'UPI / Payment Link / QR Phishing',
      status: 'Active — Monitoring',
      isHistorical: false,
      reincarnationOf: null,
      modusOperandi: 'SMS warning of tonight electricity disconnection linking to tn-powerbill.test with malicious UPI collect QR codes and remote-access APK prompts.',
      districts: ['Chennai', 'Kanchipuram', 'Chengalpattu', 'Tiruvallur', 'Cuddalore'],
      indicators: [
        'http://127.0.0.1:4050/sites/tn-powerbill-pay',
        'tn-powerbill.test',
        'ebill.instant@fakeupi',
        'com.tneb.quickpay.fakeapk',
      ],
      complaintCount: 168,
      independentCount: 150,
      duplicateCount: 18,
      totalReportedLoss: 6820000,
      confidenceScore: 82,
      supportingEvidence: [
        'Multiple SMS captures referencing identical tn-powerbill.test domain',
      ],
      contradictoryEvidence: [],
      firstSeen: '2026-10-19',
      lastSeen: '2026-12-27',
    },
    {
      campaignId: 'CAMP-LOANAPP-2026',
      name: 'QuickRupee Instant Loan Extortion Network',
      category: 'Loan App / Extortion Harassment',
      status: 'Under Review',
      isHistorical: false,
      reincarnationOf: null,
      modusOperandi: 'Sideloaded APK granting contact permissions followed by 7-day extortion threats and UPI repayment demands.',
      districts: ['Madurai', 'Tirunelveli', 'Thoothukudi', 'Dindigul', 'Virudhunagar'],
      indicators: [
        'quickrupee-fast.test',
        'repay.fastloan@fakeupi',
        'com.quickrupee.cashdemo',
      ],
      complaintCount: 129,
      independentCount: 118,
      duplicateCount: 11,
      totalReportedLoss: 4180000,
      confidenceScore: 76,
      supportingEvidence: ['Repeated APK package identifier com.quickrupee.cashdemo'],
      contradictoryEvidence: [],
      firstSeen: '2026-08-22',
      lastSeen: '2026-12-25',
    },
    {
      campaignId: 'CAMP-INSTASHOP-2026',
      name: 'Instagram Silk Saree & Gadget Advance Fraud',
      category: 'Online Shopping / Social Media Marketplace Fraud',
      status: 'Active — Monitoring',
      isHistorical: false,
      reincarnationOf: null,
      modusOperandi: 'Sponsored Instagram reels advertising heavy discounts on Kanchipuram silk sarees and smartphones, collecting advance UPI payments and blocking buyers.',
      districts: ['Salem', 'Erode', 'Coimbatore', 'Thanjavur', 'Kanniyakumari'],
      indicators: [
        '@kanchi_silk_factory_direct_demo',
        'silkfactory.pay@fakeupi',
        'shop-silks-demo.test',
      ],
      complaintCount: 162,
      independentCount: 147,
      duplicateCount: 15,
      totalReportedLoss: 2940000,
      confidenceScore: 79,
      supportingEvidence: ['147 independent victims reporting @kanchi_silk_factory_direct_demo'],
      contradictoryEvidence: [],
      firstSeen: '2026-09-10',
      lastSeen: '2026-12-27',
    },
  ];

  // 3. Generate 1,000 Deterministic Multilingual Complaints
  const complaints = [];

  // Flagship Demo Complaint #1 (Always CMP-2026-DEMO-001)
  const demoComplaint = {
    complaintId: 'CMP-2026-DEMO-001',
    acknowledgementNo: 'VIGIL-TN-2026-000101',
    source: 'citizen_portal',
    complainantName: 'Karthikeyan Subramanian (Fictional Demo)',
    language: 'Tanglish',
    category: 'Fake Investment / Trading Scam',
    description:
      'Enaku Telegram-la @apex_finvest_vip group-la SEBI approved daily 200% laabam varum nu solli http://127.0.0.1:4050/sites/finvest-vip (finvest-demo.test) website-la account open panna sonnanga. First time Rs 5,000 profit vanthuchu. Apram Rs 4,85,000 panam apex.wealthpool@demobank UPI-ku UTR20261224009812 moolam anupinen. Withdrawal panna tax kattunga nu solli 0x71c9a2e4b8f01234567890abcdef12345678a402 wallet-ku USDT send panna sonnanga (tx 0x99a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789af710). Apram block pannitanga.',
    suspectDetails:
      'Website: http://127.0.0.1:4050/sites/finvest-vip | UPI: apex.wealthpool@demobank | Telegram: @apex_finvest_vip | Wallet: 0x71c9a2e4b8f01234567890abcdef12345678a402 | Phone: +919840100999',
    district: 'Chennai',
    incidentDate: '2026-12-24',
    reportedLoss: 485000,
    paymentMethod: 'UPI / UPI QR & Cryptocurrency',
    status: 'Under Active Investigation',
    isDuplicateFlagged: false,
    duplicateOf: null,
    campaignId: 'CAMP-FINVEST-2026',
    verificationStatus: 'Pending Officer Review',
    createdAt: '2026-12-26T09:15:00.000Z',
    priority: {
      score: 91.4,
      tier: 'Critical',
      factors: [
        { factor: 'Independent Supporting Complaints', raw_value: 15, normalized_score: 0.96, weight: 0.2, contribution: 19.2, explanation: '15 independent complaints cite apex.wealthpool@demobank.' },
        { factor: 'Reported Financial Loss', raw_value: 'INR 4,85,000', normalized_score: 0.92, weight: 0.2, contribution: 18.4, explanation: 'High reported loss plus multi-victim pool exposure.' },
        { factor: 'Active Infrastructure / Website', raw_value: 'Active', normalized_score: 1.0, weight: 0.12, contribution: 12.0, explanation: 'Controlled test website finvest-vip is live and collecting UPI payments.' },
        { factor: 'EXPLOITX Golden Window Urgency', raw_value: '89.0/100', normalized_score: 0.89, weight: 0.08, contribution: 7.1, explanation: 'Recent multi-hop USDT movement toward labelled DemoVASP-Exchange-Alpha.' },
        { factor: 'Campaign Association', raw_value: 'Matched (Reincarnation)', normalized_score: 1.0, weight: 0.1, contribution: 10.0, explanation: 'Matches historical CrownWealth 2025 syndicate signature.' },
      ],
    },
    indicators: [
      { type: 'url', raw_value: 'http://127.0.0.1:4050/sites/finvest-vip', normalized_value: 'http://127.0.0.1:4050/sites/finvest-vip', source_field: 'description', quote: 'http://127.0.0.1:4050/sites/finvest-vip (finvest-demo.test)', confidence: 0.98, valid_format: true },
      { type: 'domain', raw_value: 'finvest-demo.test', normalized_value: 'finvest-demo.test', source_field: 'description', quote: '(finvest-demo.test) website-la', confidence: 0.95, valid_format: true },
      { type: 'upi_id', raw_value: 'apex.wealthpool@demobank', normalized_value: 'apex.wealthpool@demobank', source_field: 'description', quote: 'apex.wealthpool@demobank UPI-ku', confidence: 0.98, valid_format: true },
      { type: 'bank_ref', raw_value: 'UTR20261224009812', normalized_value: '20261224009812', source_field: 'description', quote: 'UTR20261224009812 moolam anupinen', confidence: 0.94, valid_format: true },
      { type: 'telegram', raw_value: '@apex_finvest_vip', normalized_value: '@apex_finvest_vip', source_field: 'description', quote: 'Telegram-la @apex_finvest_vip group-la', confidence: 0.95, valid_format: true },
      { type: 'crypto_wallet', raw_value: '0x71c9a2e4b8f01234567890abcdef12345678a402', normalized_value: '0x71c9a2e4b8f01234567890abcdef12345678a402', source_field: 'description', quote: '0x71c9a2e4b8f01234567890abcdef12345678a402 wallet-ku USDT', confidence: 0.97, valid_format: true, network: 'Ethereum/EVM' },
      { type: 'tx_hash', raw_value: '0x99a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789af710', normalized_value: '0x99a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789af710', source_field: 'description', quote: 'tx 0x99a1b2c3...af710', confidence: 0.97, valid_format: true, network: 'Ethereum/EVM' },
      { type: 'phone', raw_value: '+919840100999', normalized_value: '+919840100999', source_field: 'suspect_details', quote: 'Phone: +919840100999', confidence: 0.91, valid_format: true },
    ],
    aiAnalysis: {
      detected_language: 'Tanglish',
      short_summary: 'Complainant from Chennai (Tanglish) reports suspected Fake Investment / Trading Scam with INR 4,85,000 loss via UPI (apex.wealthpool@demobank) and EVM USDT transfer after being lured on Telegram (@apex_finvest_vip) to finvest-demo.test.',
      probable_fraud_category: 'Fake Investment / Trading Scam',
      category_confidence: 0.94,
      reported_financial_loss: 485000,
      payment_mechanism: 'UPI / UPI QR, Cryptocurrency',
      manipulation_techniques: ['Guaranteed High-Return / Greed Lure', 'Small Initial Payout Trust-Building', 'Sunk-Cost / Withdrawal Fee Trap'],
      missing_information: ['Official bank-stamped debit statement for UTR20261224009812', 'Beneficiary KYC from Demobank nodal officer'],
      recommended_verification_steps: [
        'Run authorized passive Cyber Patrol on http://127.0.0.1:4050/sites/finvest-vip and monitor displayed UPI reference.',
        'Correlate apex.wealthpool@demobank across historical complaints and request authorized NPCI/bank beneficiary records.',
        'Review EXPLOITX 4-hop crypto trace and prepare Evidence Window request for DemoVASP-Exchange-Alpha.',
      ],
    },
    attachments: [],
  };
  complaints.push(demoComplaint);

  // Flagship Duplicate Submission of Demo #1 (to show duplicate preservation)
  complaints.push({
    ...structuredClone(demoComplaint),
    complaintId: 'CMP-2026-DEMO-002',
    acknowledgementNo: 'VIGIL-TN-2026-000102',
    source: 'ncrp_import',
    status: 'Flagged Possible Duplicate (Preserved)',
    isDuplicateFlagged: true,
    duplicateOf: 'CMP-2026-DEMO-001',
    createdAt: '2026-12-26T10:02:00.000Z',
    priority: { ...demoComplaint.priority, score: 42.0, tier: 'Medium' },
  });

  // Legitimate comparison case (misleading shared CDN)
  complaints.push({
    complaintId: 'CMP-2026-BENIGN-003',
    acknowledgementNo: 'VIGIL-TN-2026-000103',
    source: 'citizen_portal',
    complainantName: 'Senthil Nathan V (Fictional Demo)',
    language: 'English',
    category: 'Online Shopping / Social Media Marketplace Fraud',
    description:
      'Delayed cotton saree courier delivery from http://127.0.0.1:4050/sites/kovai-textiles-legit (kovai-textiles.test). Merchant responded with valid GST invoice and refund reference UTR20261220112233 of Rs 3,400. Shared CloudEdge CDN IP initially raised automated flag.',
    suspectDetails: 'http://127.0.0.1:4050/sites/kovai-textiles-legit | support@kovai-textiles.test',
    district: 'Coimbatore',
    incidentDate: '2026-12-20',
    reportedLoss: 3400,
    paymentMethod: 'UPI / UPI QR',
    status: 'Verified Benign / Commercial Dispute',
    isDuplicateFlagged: false,
    duplicateOf: null,
    campaignId: null,
    verificationStatus: 'Marked Benign / False Positive',
    createdAt: '2026-12-22T11:30:00.000Z',
    priority: {
      score: 18.5,
      tier: 'Low',
      factors: [
        { factor: 'Counter-Evidence Verification', raw_value: 'Verified Benign', normalized_score: 0.1, weight: 0.5, contribution: 5.0, explanation: 'Valid GST merchant; shared CDN IP is NOT evidence of fraud.' },
      ],
    },
    indicators: [
      { type: 'url', raw_value: 'http://127.0.0.1:4050/sites/kovai-textiles-legit', normalized_value: 'http://127.0.0.1:4050/sites/kovai-textiles-legit', source_field: 'description', quote: 'kovai-textiles-legit', confidence: 0.96, valid_format: true },
      { type: 'domain', raw_value: 'kovai-textiles.test', normalized_value: 'kovai-textiles.test', source_field: 'description', quote: 'kovai-textiles.test', confidence: 0.96, valid_format: true },
      { type: 'email', raw_value: 'support@kovai-textiles.test', normalized_value: 'support@kovai-textiles.test', source_field: 'suspect_details', quote: 'support@kovai-textiles.test', confidence: 0.95, valid_format: true },
    ],
    aiAnalysis: {
      detected_language: 'English',
      short_summary: 'Commercial delivery delay report involving kovai-textiles.test (INR 3,400); merchant provided invoice and refund reference. Verified benign.',
      probable_fraud_category: 'Online Shopping / Social Media Marketplace Fraud',
      category_confidence: 0.42,
      reported_financial_loss: 3400,
      payment_mechanism: 'UPI / UPI QR',
      manipulation_techniques: ['None — Counter-Evidence indicates commercial shipping delay'],
      missing_information: [],
      recommended_verification_steps: ['Maintain whitelisted/benign record in Persistent Fraud Memory to prevent shared-CDN false positives.'],
    },
    attachments: [],
  });

  // Templates for remaining 997 multilingual synthetic complaints
  const templates = [
    {
      campaignId: 'CAMP-FINVEST-2026',
      category: 'Fake Investment / Trading Scam',
      paymentMethod: 'UPI / UPI QR',
      url: 'http://127.0.0.1:4050/sites/finvest-vip',
      domain: 'finvest-demo.test',
      upi: 'apex.wealthpool@demobank',
      altUpi: 'finvest.vip@fakeupi',
      social: '@apex_finvest_vip',
      wallet: '0x71c9a2e4b8f01234567890abcdef12345678a402',
      lossRange: [45000, 650000],
      en: (amt, upi, utr, dist) => `Victim from ${dist} joined Telegram @apex_finvest_vip VIP stock channel promising 200% guaranteed returns on finvest-demo.test. Transferred Rs ${amt.toLocaleString('en-IN')} to UPI ${upi} (UTR${utr}). Withdrawal blocked demanding 20% tax.`,
      ta: (amt, upi, utr, dist) => `${dist} பகுதியைச் சேர்ந்த புகார்தாரர் Telegram @apex_finvest_vip குழுவில் முதலீடு செய்தால் இரட்டிப்பு லாபம் தருவதாக நம்பி finvest-demo.test வழியாக ரூ ${amt.toLocaleString('en-IN')} பணத்தை ${upi} (UTR${utr}) அனுப்பி ஏமாற்றப்பட்டார்.`,
      tanglish: (amt, upi, utr, dist) => `${dist}-la irunthu @apex_finvest_vip telegram group-la daily laabam varum nu solli finvest-demo.test site-la Rs ${amt.toLocaleString('en-IN')} panam ${upi} (UTR${utr}) anupinen. Apram account freeze pannitanga.`,
    },
    {
      campaignId: 'CAMP-TASKJOB-2026',
      category: 'Part-Time Task / Job Fraud',
      paymentMethod: 'UPI / UPI QR',
      url: 'http://127.0.0.1:4050/sites/job-task-vip',
      domain: 'jobportal-demo.test',
      upi: 'taskpay.hr@fakeupi',
      altUpi: 'merchant.task77@demobank',
      social: '@tn_hr_prepaid_tasks',
      wallet: null,
      lossRange: [12000, 240000],
      en: (amt, upi, utr, dist) => `Part-time YouTube like task fraud reported in ${dist}. Received Rs 150 initially, then forced into prepaid merchant tasks on jobportal-demo.test via @tn_hr_prepaid_tasks. Paid Rs ${amt.toLocaleString('en-IN')} to ${upi} (UTR${utr}).`,
      ta: (amt, upi, utr, dist) => `${dist} மாவட்டத்தில் பகுதி நேர வேலை (YouTube like task) என கூறி முதலில் ரூ 150 கொடுத்து பின்னர் jobportal-demo.test தளத்தில் ரூ ${amt.toLocaleString('en-IN')} பணத்தை ${upi} (UTR${utr}) வழியாக மோசடி செய்தனர்.`,
      tanglish: (amt, upi, utr, dist) => `Part-time velai task mudicha commission tharen nu @tn_hr_prepaid_tasks telegram-la solli jobportal-demo.test-la Rs ${amt.toLocaleString('en-IN')} kaasu ${upi} (UTR${utr}) transfer pannen. Withdrawal illa.`,
    },
    {
      campaignId: 'CAMP-DIGIARREST-2026',
      category: 'Digital Arrest / Impersonation Fraud',
      paymentMethod: 'Bank Transfer (IMPS/NEFT/RTGS)',
      url: 'https://verify-clearance-portal.test/case',
      domain: 'verify-clearance-portal.test',
      upi: 'escrow.clearance@demobank',
      altUpi: 'escrow.clearance@demobank',
      social: null,
      wallet: null,
      lossRange: [120000, 1250000],
      en: (amt, upi, utr, dist) => `Caller impersonating CBI & Customs officer threatened digital arrest over fake FedEx parcel linked to Aadhaar in ${dist}. Coerced RTGS/IMPS transfer of Rs ${amt.toLocaleString('en-IN')} via verify-clearance-portal.test (UTR${utr}) to ${upi}.`,
      ta: (amt, upi, utr, dist) => `${dist} பகுதியில் காவல்துறை மற்றும் சுங்க அதிகாரி போல் வீடியோ காலில் பேசி போலி பார்சல் வழக்கு என மிரட்டி ரூ ${amt.toLocaleString('en-IN')} பணத்தை UTR${utr} மூலம் ${upi} கணக்கிற்கு மாற்ற வைத்தனர்.`,
      tanglish: (amt, upi, utr, dist) => `FedEx parcel-la drugs irukku police arrest warrant varum nu video call-la miratti verify-clearance-portal.test kaati Rs ${amt.toLocaleString('en-IN')} panam UTR${utr} (${upi}) anuppa sonnanga.`,
    },
    {
      campaignId: 'CAMP-EBILL-QR-2026',
      category: 'UPI / Payment Link / QR Phishing',
      paymentMethod: 'UPI / UPI QR',
      url: 'http://127.0.0.1:4050/sites/tn-powerbill-pay',
      domain: 'tn-powerbill.test',
      upi: 'ebill.instant@fakeupi',
      altUpi: 'ebill.instant@fakeupi',
      social: null,
      wallet: null,
      lossRange: [5000, 95000],
      en: (amt, upi, utr, dist) => `Urgent electricity bill disconnection SMS received in ${dist}. Clicked tn-powerbill.test and scanned UPI QR code paying Rs ${amt.toLocaleString('en-IN')} to ${upi} (UTR${utr}) after installing com.tneb.quickpay.fakeapk.`,
      ta: (amt, upi, utr, dist) => `${dist} பகுதியில் மின்சார இணைப்பு துண்டிக்கப்படும் என்ற குறுஞ்செய்தி மூலம் tn-powerbill.test கியூஆர் ஸ்கேன் செய்து ரூ ${amt.toLocaleString('en-IN')} பணத்தை ${upi} (UTR${utr}) இழந்தார்.`,
      tanglish: (amt, upi, utr, dist) => `Electricity bill kattalana innaiku night current cut aagum nu SMS vanthuchu. tn-powerbill.test link-a click panni QR scan panna Rs ${amt.toLocaleString('en-IN')} ${upi} (UTR${utr}) debit aagiduchu.`,
    },
    {
      campaignId: 'CAMP-LOANAPP-2026',
      category: 'Loan App / Extortion Harassment',
      paymentMethod: 'UPI / UPI QR',
      url: 'https://quickrupee-fast.test/app',
      domain: 'quickrupee-fast.test',
      upi: 'repay.fastloan@fakeupi',
      altUpi: 'repay.fastloan@fakeupi',
      social: null,
      wallet: null,
      lossRange: [8000, 68000],
      en: (amt, upi, utr, dist) => `Installed instant loan app com.quickrupee.cashdemo from quickrupee-fast.test in ${dist}. Harassed with morphed photos to contacts demanding Rs ${amt.toLocaleString('en-IN')} via ${upi} (UTR${utr}).`,
      ta: (amt, upi, utr, dist) => `${dist} பகுதியில் கடன் செயலி com.quickrupee.cashdemo மூலம் தொடர்பு பட்டியலை எடுத்து மிரட்டல் விடுத்து ரூ ${amt.toLocaleString('en-IN')} பணத்தை ${upi} (UTR${utr}) வசூலித்தனர்.`,
      tanglish: (amt, upi, utr, dist) => `Instant loan app quickrupee-fast.test install pannen. Contacts-ku morphed photo anupuvom nu miratti Rs ${amt.toLocaleString('en-IN')} ${upi} (UTR${utr}) vaangitanga.`,
    },
    {
      campaignId: 'CAMP-INSTASHOP-2026',
      category: 'Online Shopping / Social Media Marketplace Fraud',
      paymentMethod: 'UPI / UPI QR',
      url: 'https://shop-silks-demo.test/offer',
      domain: 'shop-silks-demo.test',
      upi: 'silkfactory.pay@fakeupi',
      altUpi: 'silkfactory.pay@fakeupi',
      social: '@kanchi_silk_factory_direct_demo',
      wallet: null,
      lossRange: [2500, 42000],
      en: (amt, upi, utr, dist) => `Ordered discounted Kanchipuram sarees via Instagram @kanchi_silk_factory_direct_demo and shop-silks-demo.test in ${dist}. Paid Rs ${amt.toLocaleString('en-IN')} to ${upi} (UTR${utr}), then blocked.`,
      ta: (amt, upi, utr, dist) => `${dist} பகுதியில் இன்ஸ்டாகிராம் @kanchi_silk_factory_direct_demo பக்கத்தில் பட்டுப்புடவை ஆர்டர் செய்து ரூ ${amt.toLocaleString('en-IN')} பணத்தை ${upi} (UTR${utr}) செலுத்தி ஏமாற்றப்பட்டார்.`,
      tanglish: (amt, upi, utr, dist) => `Instagram @kanchi_silk_factory_direct_demo page-la saree order panni Rs ${amt.toLocaleString('en-IN')} ${upi} (UTR${utr}) kuduthen. Delivery illa block pannitanga.`,
    },
  ];

  // Weighted district distribution (with an emerging 7-day surge in Coimbatore & Chengalpattu)
  const hotDistricts = ['Chennai', 'Coimbatore', 'Chengalpattu', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tiruppur', 'Erode'];

  for (let i = 4; i <= 1000; i++) {
    const tpl = templates[(i + Math.floor(rng() * 3)) % templates.length];
    const daysAgo = i > 840 ? randInt(0, 6) : randInt(7, 88); // Last 160 complaints represent recent 7-day surge
    const createdDate = new Date(Date.UTC(2026, 11, 27, randInt(6, 22), randInt(0, 59), 0) - daysAgo * 86400000);
    const incidentDate = createdDate.toISOString().slice(0, 10);

    // Create intentional Coimbatore/Chengalpattu recent surge for Early Warning module
    let district;
    if (daysAgo <= 6 && tpl.campaignId === 'CAMP-TASKJOB-2026' && rng() < 0.65) {
      district = rng() < 0.7 ? 'Coimbatore' : 'Tiruppur';
    } else if (daysAgo <= 6 && tpl.campaignId === 'CAMP-FINVEST-2026' && rng() < 0.6) {
      district = rng() < 0.55 ? 'Chengalpattu' : 'Chennai';
    } else {
      district = rng() < 0.58 ? pick(hotDistricts) : pick(TN_DISTRICTS);
    }

    const langRoll = rng();
    const language = langRoll < 0.45 ? 'English' : langRoll < 0.74 ? 'Tanglish' : 'Tamil';
    const amt = Math.round(randInt(tpl.lossRange[0], tpl.lossRange[1]) / 100) * 100;
    const upi = rng() < 0.78 ? tpl.upi : tpl.altUpi;
    const utr = `2026${String(randInt(1000000000, 9999999999))}`;

    const description =
      language === 'English'
        ? tpl.en(amt, upi, utr, district)
        : language === 'Tamil'
        ? tpl.ta(amt, upi, utr, district)
        : tpl.tanglish(amt, upi, utr, district);

    const isDup = i % 13 === 0 && complaints.length > 10;
    const dupTarget = isDup ? complaints[complaints.length - 2].complaintId : null;

    const scoreBase =
      tpl.campaignId === 'CAMP-FINVEST-2026'
        ? randInt(66, 89)
        : tpl.campaignId === 'CAMP-DIGIARREST-2026'
        ? randInt(62, 86)
        : tpl.campaignId === 'CAMP-TASKJOB-2026'
        ? randInt(48, 79)
        : randInt(24, 68);
    const finalScore = isDup ? Math.min(44, scoreBase - 22) : scoreBase;
    const tier = finalScore >= 75 ? 'Critical' : finalScore >= 55 ? 'High' : finalScore >= 35 ? 'Medium' : 'Low';

    const inds = [
      { type: 'domain', raw_value: tpl.domain, normalized_value: tpl.domain, source_field: 'description', quote: tpl.domain, confidence: 0.94, valid_format: true },
      { type: 'upi_id', raw_value: upi, normalized_value: upi, source_field: 'description', quote: upi, confidence: 0.96, valid_format: true },
      { type: 'bank_ref', raw_value: `UTR${utr}`, normalized_value: utr, source_field: 'description', quote: `UTR${utr}`, confidence: 0.92, valid_format: true },
    ];
    if (tpl.url) {
      inds.push({ type: 'url', raw_value: tpl.url, normalized_value: tpl.url, source_field: 'description', quote: tpl.url, confidence: 0.95, valid_format: true });
    }
    if (tpl.social) {
      const sType = tpl.social.includes('silk') ? 'instagram' : 'telegram';
      inds.push({ type: sType, raw_value: tpl.social, normalized_value: tpl.social, source_field: 'description', quote: tpl.social, confidence: 0.93, valid_format: true });
    }
    if (tpl.wallet && i % 4 === 0) {
      inds.push({ type: 'crypto_wallet', raw_value: tpl.wallet, normalized_value: tpl.wallet, source_field: 'suspect_details', quote: tpl.wallet, confidence: 0.95, valid_format: true, network: 'Ethereum/EVM' });
    }

    const verifRoll = rng();
    const verificationStatus =
      verifRoll < 0.14 ? 'Verified' : verifRoll < 0.20 ? 'Requires Further Examination' : 'Pending Officer Review';

    complaints.push({
      complaintId: `CMP-2026-${String(i).padStart(4, '0')}`,
      acknowledgementNo: `VIGIL-TN-2026-${String(100 + i).padStart(6, '0')}`,
      source: i % 3 === 0 ? 'ncrp_import' : 'citizen_portal',
      complainantName: `${pick(FICTIONAL_NAMES)} (Synthetic)`,
      language,
      category: tpl.category,
      description,
      suspectDetails: `UPI: ${upi} | Domain: ${tpl.domain}${tpl.social ? ` | Handle: ${tpl.social}` : ''}`,
      district,
      incidentDate,
      reportedLoss: amt,
      paymentMethod: tpl.paymentMethod,
      status: isDup ? 'Flagged Possible Duplicate (Preserved)' : verificationStatus === 'Verified' ? 'Verified & Linked' : 'Queued for Review',
      isDuplicateFlagged: isDup,
      duplicateOf: dupTarget,
      campaignId: tpl.campaignId,
      verificationStatus,
      createdAt: createdDate.toISOString(),
      priority: {
        score: finalScore,
        tier,
        factors: [
          { factor: 'Reported Financial Loss', raw_value: `INR ${amt.toLocaleString('en-IN')}`, normalized_score: Number((amt / 1200000).toFixed(2)), weight: 0.25, contribution: Number((finalScore * 0.3).toFixed(1)), explanation: 'Log-scaled loss weight.' },
          { factor: 'Campaign Association', raw_value: tpl.campaignId, normalized_score: 0.85, weight: 0.2, contribution: Number((finalScore * 0.25).toFixed(1)), explanation: 'Linked to active multi-complaint cluster.' },
          { factor: 'Duplicate Check Adjustment', raw_value: isDup ? 'Possible Duplicate' : 'Independent', normalized_score: isDup ? 0.2 : 0.9, weight: 0.2, contribution: Number((finalScore * 0.2).toFixed(1)), explanation: isDup ? 'Flagged duplicate preserved without inflating priority.' : 'Independent victim report.' },
        ],
      },
      indicators: inds,
      aiAnalysis: {
        detected_language: language,
        short_summary: `${district} (${language}) report of suspected ${tpl.category} totaling INR ${amt.toLocaleString('en-IN')} involving ${upi} and ${tpl.domain}.`,
        probable_fraud_category: tpl.category,
        category_confidence: 0.88,
        reported_financial_loss: amt,
        payment_mechanism: tpl.paymentMethod,
        manipulation_techniques: [tpl.campaignId === 'CAMP-DIGIARREST-2026' ? 'Authority Impersonation / Fear' : 'Guaranteed High-Return / Greed Lure'],
        missing_information: ['Authorized bank KYC for beneficiary handle'],
        recommended_verification_steps: ['Verify UTR reference with nodal bank', 'Check Persistent Fraud Memory for recurring handle'],
      },
      attachments: [],
    });
  }

  // 4. Synthetic Documented UPI & Banking Fund-Flow Records (Module 11)
  const upiTransactions = [
    { txId: 'UPI-TX-001', complaintId: 'CMP-2026-DEMO-001', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'victim.karthik@demobank', toUpiOrAccount: 'apex.wealthpool@demobank', amount: 485000, mode: 'UPI', utr: 'UTR20261224009812', timestamp: '2026-12-24T11:12:00Z', role: 'Layer-1 Mule Pool (Synthetic)', sourceNote: 'Documented Synthetic Bank Record' },
    { txId: 'UPI-TX-002', complaintId: 'CMP-2026-0010', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'victim.meena@demobank', toUpiOrAccount: 'apex.wealthpool@demobank', amount: 310000, mode: 'UPI', utr: 'UTR20261224014422', timestamp: '2026-12-24T12:05:00Z', role: 'Layer-1 Mule Pool (Synthetic)', sourceNote: 'Documented Synthetic Bank Record' },
    { txId: 'UPI-TX-003', complaintId: 'CMP-2026-0022', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'victim.suresh@demobank', toUpiOrAccount: 'apex.wealthpool@demobank', amount: 275000, mode: 'IMPS', utr: 'UTR20261224019931', timestamp: '2026-12-24T13:18:00Z', role: 'Layer-1 Mule Pool (Synthetic)', sourceNote: 'Documented Synthetic Bank Record' },
    { txId: 'UPI-TX-004', complaintId: 'CMP-2026-0034', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'victim.priya@demobank', toUpiOrAccount: 'finvest.vip@fakeupi', amount: 195000, mode: 'UPI', utr: 'UTR20261224022105', timestamp: '2026-12-24T14:40:00Z', role: 'Layer-1 Secondary UPI (Synthetic)', sourceNote: 'Documented Synthetic Bank Record' },
    { txId: 'UPI-TX-005', complaintId: 'CMP-2026-DEMO-001', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'apex.wealthpool@demobank', toUpiOrAccount: 'MULE-ACCT-8821-SYNTH', amount: 940000, mode: 'IMPS', utr: 'UTR20261224035519', timestamp: '2026-12-24T15:02:00Z', role: 'Layer-2 Consolidation Account (Synthetic)', sourceNote: 'Authorized Synthetic Bank Statement' },
    { txId: 'UPI-TX-006', complaintId: 'CMP-2026-0034', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'finvest.vip@fakeupi', toUpiOrAccount: 'MULE-ACCT-8821-SYNTH', amount: 185000, mode: 'IMPS', utr: 'UTR20261224038840', timestamp: '2026-12-24T15:19:00Z', role: 'Layer-2 Consolidation Account (Synthetic)', sourceNote: 'Authorized Synthetic Bank Statement' },
    { txId: 'UPI-TX-007', complaintId: 'CMP-2026-DEMO-001', campaignId: 'CAMP-FINVEST-2026', fromAccount: 'MULE-ACCT-8821-SYNTH', toUpiOrAccount: 'OTC-DESK-P2P-SYNTH', amount: 1090000, mode: 'RTGS', utr: 'UTR20261224041290', timestamp: '2026-12-24T16:10:00Z', role: 'Layer-3 P2P Crypto On-Ramp (Synthetic)', sourceNote: 'Authorized Synthetic Bank Statement' },
    { txId: 'UPI-TX-008', complaintId: 'CMP-2026-0015', campaignId: 'CAMP-TASKJOB-2026', fromAccount: 'victim.divya@demobank', toUpiOrAccount: 'taskpay.hr@fakeupi', amount: 88000, mode: 'UPI', utr: 'UTR20261225008111', timestamp: '2026-12-25T09:42:00Z', role: 'Layer-1 Task Collector (Synthetic)', sourceNote: 'Documented Synthetic Bank Record' },
    { txId: 'UPI-TX-009', complaintId: 'CMP-2026-0029', campaignId: 'CAMP-TASKJOB-2026', fromAccount: 'victim.harish@demobank', toUpiOrAccount: 'taskpay.hr@fakeupi', amount: 134000, mode: 'UPI', utr: 'UTR20261225101222', timestamp: '2026-12-25T10:15:00Z', role: 'Layer-1 Task Collector (Synthetic)', sourceNote: 'Documented Synthetic Bank Record' },
    { txId: 'UPI-TX-010', complaintId: 'CMP-2026-0015', campaignId: 'CAMP-TASKJOB-2026', fromAccount: 'taskpay.hr@fakeupi', toUpiOrAccount: 'merchant.task77@demobank', amount: 215000, mode: 'NEFT', utr: 'UTR20261225124510', timestamp: '2026-12-25T12:45:00Z', role: 'Layer-2 Aggregator (Synthetic)', sourceNote: 'Authorized Synthetic Bank Statement' },
    { txId: 'UPI-TX-011', complaintId: 'CMP-2026-0041', campaignId: 'CAMP-DIGIARREST-2026', fromAccount: 'victim.subbu@demobank', toUpiOrAccount: 'escrow.clearance@demobank', amount: 740000, mode: 'RTGS', utr: 'UTR20261225151009', timestamp: '2026-12-25T15:10:00Z', role: 'Digital Arrest Mule (Synthetic)', sourceNote: 'Authorized Synthetic Bank Statement' },
  ];

  // 5. EXPLOITX Synthetic Multi-Hop Cryptocurrency Transactions (Module 12)
  const cryptoTransactions = [
    {
      txHash: '0x99a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789af710',
      campaignId: 'CAMP-FINVEST-2026',
      complaintId: 'CMP-2026-DEMO-001',
      network: 'Ethereum/EVM (Synthetic Demo)',
      asset: 'USDT',
      amount: 5820,
      usdValue: 5820,
      from: '0x11aa22bb33cc44dd55ee66ff77889900aabbcc01',
      fromLabel: 'Victim / P2P On-Ramp Wallet',
      to: '0x71c9a2e4b8f01234567890abcdef12345678a402',
      toLabel: 'Apex FinVest Collection Wallet (Hop 0)',
      hop: 1,
      pattern: 'initial_deposit',
      timestamp: '2026-12-24T16:40:00Z',
      exchangeLabel: null,
      synthetic: true,
    },
    {
      txHash: '0x77b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789be1122',
      campaignId: 'CAMP-FINVEST-2026',
      complaintId: 'CMP-2026-DEMO-001',
      network: 'Ethereum/EVM (Synthetic Demo)',
      asset: 'USDT',
      amount: 14500,
      usdValue: 14500,
      from: '0x71c9a2e4b8f01234567890abcdef12345678a402',
      fromLabel: 'Apex FinVest Collection Wallet (Hop 0)',
      to: '0x88b4e1190c334567890abcdef12345678900d911',
      toLabel: 'Rapid Split Relay A (Hop 1)',
      hop: 2,
      pattern: 'fund_splitting',
      timestamp: '2026-12-24T17:04:00Z',
      exchangeLabel: null,
      synthetic: true,
    },
    {
      txHash: '0x66c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789cf3344',
      campaignId: 'CAMP-FINVEST-2026',
      complaintId: 'CMP-2026-DEMO-001',
      network: 'Ethereum/EVM (Synthetic Demo)',
      asset: 'USDT',
      amount: 11200,
      usdValue: 11200,
      from: '0x71c9a2e4b8f01234567890abcdef12345678a402',
      fromLabel: 'Apex FinVest Collection Wallet (Hop 0)',
      to: '0x55f0a91234567890abcdef1234567890abcdef22',
      toLabel: 'Rapid Split Relay B (Hop 1)',
      hop: 2,
      pattern: 'fund_splitting',
      timestamp: '2026-12-24T17:09:00Z',
      exchangeLabel: null,
      synthetic: true,
    },
    {
      txHash: '0x55d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789da5566',
      campaignId: 'CAMP-FINVEST-2026',
      complaintId: 'CMP-2026-DEMO-001',
      network: 'Ethereum/EVM (Synthetic Demo)',
      asset: 'USDT',
      amount: 14480,
      usdValue: 14480,
      from: '0x88b4e1190c334567890abcdef12345678900d911',
      fromLabel: 'Rapid Split Relay A (Hop 1)',
      to: '0x44d2e81234567890abcdef12345678901234e812',
      toLabel: 'Consolidation Vault (Hop 2)',
      hop: 3,
      pattern: 'fund_consolidation',
      timestamp: '2026-12-25T08:15:00Z',
      exchangeLabel: null,
      synthetic: true,
    },
    {
      txHash: '0x44e5f60718293a4b5c6d7e8f90123456789abcdef0123456789eb7788',
      campaignId: 'CAMP-FINVEST-2026',
      complaintId: 'CMP-2026-DEMO-001',
      network: 'Ethereum/EVM (Synthetic Demo)',
      asset: 'USDT',
      amount: 11180,
      usdValue: 11180,
      from: '0x55f0a91234567890abcdef1234567890abcdef22',
      fromLabel: 'Rapid Split Relay B (Hop 1)',
      to: '0x44d2e81234567890abcdef12345678901234e812',
      toLabel: 'Consolidation Vault (Hop 2)',
      hop: 3,
      pattern: 'fund_consolidation',
      timestamp: '2026-12-25T08:22:00Z',
      exchangeLabel: null,
      synthetic: true,
    },
    {
      txHash: '0x33f60718293a4b5c6d7e8f90123456789abcdef0123456789fc9900',
      campaignId: 'CAMP-FINVEST-2026',
      complaintId: 'CMP-2026-DEMO-001',
      network: 'Ethereum/EVM (Synthetic Demo)',
      asset: 'USDT',
      amount: 25600,
      usdValue: 25600,
      from: '0x44d2e81234567890abcdef12345678901234e812',
      fromLabel: 'Consolidation Vault (Hop 2)',
      to: '0xee990011223344556677889900aabbccddeeff99',
      toLabel: 'DemoVASP-Exchange-Alpha Hot Deposit (Hop 3)',
      hop: 4,
      pattern: 'rapid_vasp_deposit',
      timestamp: '2026-12-26T22:45:00Z',
      exchangeLabel: 'DemoVASP-Exchange-Alpha (Synthetic Labelled VASP)',
      synthetic: true,
    },
    {
      txHash: '0x220718293a4b5c6d7e8f90123456789abcdef0123456789ad1122',
      campaignId: 'CAMP-DIGIARREST-2026',
      complaintId: 'CMP-2026-0041',
      network: 'TRON TRC-20 (Synthetic Demo)',
      asset: 'USDT-TRC20',
      amount: 8900,
      usdValue: 8900,
      from: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
      fromLabel: 'OTC Conversion Relay',
      to: 'TVj7RNVHy6thbM7BWdSe9G6gXwKhjhdNZS',
      toLabel: 'Cross-Border Off-Ramp Cluster',
      hop: 1,
      pattern: 'rapid_transfer',
      timestamp: '2026-12-26T18:10:00Z',
      exchangeLabel: 'DemoVASP-Global-Beta (Synthetic Labelled VASP)',
      synthetic: true,
    },
  ];

  // 6. Blacklist & Historical Intelligence Adapter Entries (Module 9)
  const blacklistEntries = [
    { id: 'BL-01', indicator: 'finvest-demo.test', type: 'domain', status: 'Suspected', source: 'TN Cyber Patrol Internal Feed', reliability: 0.88, verified: false, reason: 'Multiple investment scam reports & misleading SEBI claim', timestamp: '2026-12-24T12:00:00Z' },
    { id: 'BL-02', indicator: 'apex.wealthpool@demobank', type: 'upi_id', status: 'Previously Reported', source: 'VIGIL Persistent Fraud Memory', reliability: 0.94, verified: true, reason: 'Linked to closed 2025 CrownWealth campaign and 2026 Apex FinVest complaints', timestamp: '2026-12-25T09:00:00Z' },
    { id: 'BL-03', indicator: 'crownwealth-2025.test', type: 'domain', status: 'Previously Actioned', source: 'SCCIC 2025 Case Archive', reliability: 0.97, verified: true, reason: 'Section 79(3)(b) takedown advisory issued Nov 2025', timestamp: '2025-11-28T15:00:00Z' },
    { id: 'BL-04', indicator: 'tn-powerbill.test', type: 'domain', status: 'Confirmed Blacklisted', source: 'CERT-Demo Phishing Feed (Synthetic)', reliability: 0.95, verified: true, reason: 'TANGEDCO brand impersonation & fake APK distribution', timestamp: '2026-12-20T08:30:00Z' },
    { id: 'BL-05', indicator: 'jobportal-demo.test', type: 'domain', status: 'Under Monitoring', source: 'VIGIL Intelligent Patrol Scheduler', reliability: 0.82, verified: false, reason: 'Active Coimbatore prepaid task surge under passive patrol', timestamp: '2026-12-26T14:20:00Z' },
    { id: 'BL-06', indicator: 'kovai-textiles.test', type: 'domain', status: 'Whitelisted or Benign', source: 'Officer Verification Centre (DSP Kavitha)', reliability: 0.99, verified: true, reason: 'Verified legitimate GST-registered Tiruppur textile business sharing public CDN', timestamp: '2026-12-23T16:10:00Z' },
  ];

  // 7. Persistent Fraud Memory (Module 21)
  const fraudMemory = [
    {
      memoryId: 'MEM-001',
      indicator: 'apex.wealthpool@demobank',
      indicatorType: 'upi_id',
      firstReported: '2025-07-14',
      lastReported: '2026-12-26',
      associatedComplaints: ['CMP-2026-DEMO-001', 'CMP-2026-0010', 'CMP-2026-0022', 'SCCIC-2025-114'],
      historicalObservations: [
        '2025-07-14: First reported in CrownWealth VIP Trading investigation (Chennai).',
        '2025-11-30: Went dormant following takedown advisory on crownwealth-2025.test.',
        '2026-12-24: Reappeared on controlled portal finvest-vip (reincarnation alert triggered).',
      ],
      previousVerification: 'Confirmed Suspicious Payment Collector (2025)',
      officerRemarks: 'Request fresh beneficiary freeze/KYC notice via nodal bank officer; do not assume identical mule holder without fresh KYC.',
      relatedCampaigns: ['CAMP-HIST-2025-01', 'CAMP-FINVEST-2026'],
      currentAssessment: 'High Risk — Recurring Campaign Collector',
      recentChanges: 'Re-emerged after 12-month dormancy with elevated transaction volume.',
    },
    {
      memoryId: 'MEM-002',
      indicator: '0x71c9a2e4b8f01234567890abcdef12345678a402',
      indicatorType: 'crypto_wallet',
      firstReported: '2025-09-02',
      lastReported: '2026-12-26',
      associatedComplaints: ['CMP-2026-DEMO-001', 'CMP-2026-0008', 'CMP-2026-0016'],
      historicalObservations: [
        '2025-09-02: Received USDT deposits linked to CrownWealth victims.',
        '2026-12-24: Split 25,700 USDT across two relay wallets within 30 minutes.',
        '2026-12-26: Consolidated funds deposited into DemoVASP-Exchange-Alpha hot wallet.',
      ],
      previousVerification: 'Under Active EXPLOITX Monitoring',
      officerRemarks: 'Evidence Window open for DemoVASP-Exchange-Alpha KYC preservation request.',
      relatedCampaigns: ['CAMP-HIST-2025-01', 'CAMP-FINVEST-2026'],
      currentAssessment: 'Critical Urgency — Active On-Chain Consolidation',
      recentChanges: 'Consolidated 25,600 USDT to VASP deposit cluster.',
    },
    {
      memoryId: 'MEM-003',
      indicator: 'kovai-textiles.test',
      indicatorType: 'domain',
      firstReported: '2026-12-22',
      lastReported: '2026-12-22',
      associatedComplaints: ['CMP-2026-BENIGN-003'],
      historicalObservations: [
        '2026-12-22: Automated DNS scan flagged shared CloudEdge-Demo-CDN IP (198.51.100.42).',
        '2026-12-23: Counter-Evidence Agent & DSP Kavitha verified legitimate GST business.',
      ],
      previousVerification: 'Whitelisted / Benign',
      officerRemarks: 'Legitimate textile exporter. Preserved in memory to suppress shared-CDN false positives.',
      relatedCampaigns: [],
      currentAssessment: 'Whitelisted or Benign',
      recentChanges: 'None — Verified Benign status locked.',
    },
    {
      memoryId: 'MEM-004',
      indicator: 'taskpay.hr@fakeupi',
      indicatorType: 'upi_id',
      firstReported: '2026-11-04',
      lastReported: '2026-12-27',
      associatedComplaints: ['CMP-2026-0015', 'CMP-2026-0029', 'CMP-2026-0891'],
      historicalObservations: [
        '2026-11-04: Initial Coimbatore YouTube task scam reports.',
        '2026-12-22 to 2026-12-27: 3.1x surge across Coimbatore and Tiruppur districts.',
      ],
      previousVerification: 'Escalated to Early Warning Desk',
      officerRemarks: 'Draft Tamil/English public awareness advisory prepared for DSP approval.',
      relatedCampaigns: ['CAMP-TASKJOB-2026'],
      currentAssessment: 'High Risk — Emerging District Surge',
      recentChanges: 'Complaint velocity exceeded 2.5-sigma regional threshold.',
    },
  ];

  // 8. Intelligent Patrol Schedules (Module 18)
  const patrolSchedules = [
    {
      scheduleId: 'PAT-SCHED-01',
      url: 'http://127.0.0.1:4050/sites/finvest-vip',
      domain: 'finvest-demo.test',
      campaignId: 'CAMP-FINVEST-2026',
      priorityScore: 94,
      intervalMinutes: 15,
      status: 'Active — High Priority',
      reason: 'Most influential campaign clue (displayed UPI reference) is live & volatile; evidence-aware scheduler prioritized frequent check.',
      lastCheckedAt: '2026-12-26T18:00:00Z',
      lastObservedUpi: 'apex.wealthpool@demobank',
      changeAlertsCount: 0,
      history: [
        {
          timestamp: '2026-12-26T18:00:00Z',
          httpStatus: 200,
          availability: 'online',
          displayedUpi: 'apex.wealthpool@demobank',
          pageTitle: 'Apex FinVest VIP — SEBI-Style Guaranteed Trading Desk (Demo Test Site)',
          htmlSha256: crypto.createHash('sha256').update('finvest-v1-apex.wealthpool@demobank').digest('hex'),
          changeDetected: false,
          note: 'Initial baseline passive patrol capture preserved in Evidence Vault.',
        },
      ],
    },
    {
      scheduleId: 'PAT-SCHED-02',
      url: 'http://127.0.0.1:4050/sites/job-task-vip',
      domain: 'jobportal-demo.test',
      campaignId: 'CAMP-TASKJOB-2026',
      priorityScore: 81,
      intervalMinutes: 30,
      status: 'Active — Escalating Surge',
      reason: 'Coimbatore complaint velocity jumped 3.1x in past 7 days.',
      lastCheckedAt: '2026-12-26T17:45:00Z',
      lastObservedUpi: 'taskpay.hr@fakeupi',
      changeAlertsCount: 0,
      history: [],
    },
    {
      scheduleId: 'PAT-SCHED-03',
      url: 'http://127.0.0.1:4050/sites/tn-powerbill-pay',
      domain: 'tn-powerbill.test',
      campaignId: 'CAMP-EBILL-QR-2026',
      priorityScore: 72,
      intervalMinutes: 60,
      status: 'Active — Monitoring',
      reason: 'Confirmed phishing template impersonating utility billing portal.',
      lastCheckedAt: '2026-12-26T16:30:00Z',
      lastObservedUpi: 'ebill.instant@fakeupi',
      changeAlertsCount: 0,
      history: [],
    },
    {
      scheduleId: 'PAT-SCHED-04',
      url: 'http://127.0.0.1:4050/sites/kovai-textiles-legit',
      domain: 'kovai-textiles.test',
      campaignId: null,
      priorityScore: 12,
      intervalMinutes: 1440,
      status: 'Paused — Verified Benign',
      reason: 'Officer-verified legitimate merchant; de-prioritized to conserve patrol capacity.',
      lastCheckedAt: '2026-12-23T16:10:00Z',
      lastObservedUpi: 'kovai.silks@demobank',
      changeAlertsCount: 0,
      history: [],
    },
  ];

  // 9. Historical Investigation Time Machine Events (Module 20)
  const timelineEvents = [
    {
      eventId: 'EVT-HIST-01',
      stepIndex: 1,
      timestamp: '2026-12-20T10:00:00Z',
      batchLabel: 'Batch 1 — Initial Intake',
      title: 'Early Investment Scam Complaints Imported (NCRP Batch #1)',
      campaignId: 'CAMP-FINVEST-2026',
      riskScore: 48,
      confidenceScore: 54,
      aiRecommendation: 'Monitor finvest-demo.test; single UPI pattern emerging.',
      counterEvidenceNote: 'Insufficient independent complaints to confirm wider syndicate.',
      officerDecision: 'Insp. Arjun queued for passive patrol.',
      activeComplaintsCount: 4,
      totalLoss: 920000,
    },
    {
      eventId: 'EVT-HIST-02',
      stepIndex: 2,
      timestamp: '2026-12-23T16:10:00Z',
      batchLabel: 'Batch 2 — Shared CDN Challenge',
      title: 'Counter-Evidence Agent Challenged False Link to kovai-textiles.test',
      campaignId: 'CAMP-FINVEST-2026',
      riskScore: 58,
      confidenceScore: 61,
      aiRecommendation: 'Withdrew kovai-textiles.test association (shared CloudEdge CDN IP only).',
      counterEvidenceNote: 'Confidence in infrastructure-only link reduced from 64% to 18% (Withdrawn).',
      officerDecision: 'DSP Kavitha marked kovai-textiles.test as Verified Benign in Fraud Memory.',
      activeComplaintsCount: 9,
      totalLoss: 2350000,
    },
    {
      eventId: 'EVT-HIST-03',
      stepIndex: 3,
      timestamp: '2026-12-25T09:30:00Z',
      batchLabel: 'Batch 3 — EXPLOITX & Reincarnation',
      title: 'Scam Reincarnation Alert + EXPLOITX 4-Hop USDT Consolidation',
      campaignId: 'CAMP-FINVEST-2026',
      riskScore: 84,
      confidenceScore: 82,
      aiRecommendation: 'High likelihood of CrownWealth 2025 reincarnation; Golden Window urgency 89/100.',
      counterEvidenceNote: 'Two near-duplicate NCRP submissions isolated so count reflects independent victims.',
      officerDecision: 'Escalated to Critical Priority Queue.',
      activeComplaintsCount: 15,
      totalLoss: 4850000,
    },
    {
      eventId: 'EVT-HIST-04',
      stepIndex: 4,
      timestamp: '2026-12-26T09:15:00Z',
      batchLabel: 'Batch 4 — Flagship Citizen Report',
      title: 'Citizen Complaint CMP-2026-DEMO-001 Received & Correlated',
      campaignId: 'CAMP-FINVEST-2026',
      riskScore: 91,
      confidenceScore: 87.5,
      aiRecommendation: 'Run One-Click Trace All Available Evidence and prioritize live UPI endpoint patrol.',
      counterEvidenceNote: 'Verified independent UTR + on-chain TxID reinforce link; KYC still required from bank/VASP.',
      officerDecision: 'Pending final officer verification & draft Section 79(3)(b) notice approval.',
      activeComplaintsCount: 16,
      totalLoss: 5335000,
    },
  ];

  // 10. Pre-seeded Evidence Vault Items (Module 23)
  const samplePayload1 = JSON.stringify({ complaintId: 'CMP-2026-DEMO-001', narrative: demoComplaint.description });
  const samplePayload2 = JSON.stringify({ url: 'http://127.0.0.1:4050/sites/finvest-vip', upi: 'apex.wealthpool@demobank', status: 200 });
  const evidenceVault = [
    {
      evidenceId: 'EVD-2026-0001',
      caseId: 'CMP-2026-DEMO-001',
      category: 'original_complaint',
      isOriginalEvidence: true,
      title: 'Original Citizen Complaint Record (Tanglish Narrative)',
      filename: 'CMP-2026-DEMO-001_original.json',
      mimeType: 'application/json',
      sha256: crypto.createHash('sha256').update(samplePayload1).digest('hex'),
      capturedAt: '2026-12-26T09:15:00Z',
      capturedBy: 'Citizen Portal Intake',
      sourceUrl: 'portal://citizen/CMP-2026-DEMO-001',
      rawContentPreview: samplePayload1,
      verifiedIntegrity: true,
    },
    {
      evidenceId: 'EVD-2026-0002',
      caseId: 'CMP-2026-DEMO-001',
      category: 'website_capture',
      isOriginalEvidence: true,
      title: 'Baseline Passive Patrol Capture — finvest-vip',
      filename: 'finvest_vip_baseline_capture.json',
      mimeType: 'application/json',
      sha256: crypto.createHash('sha256').update(samplePayload2).digest('hex'),
      capturedAt: '2026-12-26T18:00:00Z',
      capturedBy: 'VIGIL Cyber Patrol Agent',
      sourceUrl: 'http://127.0.0.1:4050/sites/finvest-vip',
      rawContentPreview: samplePayload2,
      verifiedIntegrity: true,
    },
    {
      evidenceId: 'EVD-2026-0003',
      caseId: 'CMP-2026-DEMO-001',
      category: 'crypto_record',
      isOriginalEvidence: true,
      title: 'EXPLOITX Documented 4-Hop USDT Ledger Export (Synthetic)',
      filename: 'exploitx_hop_ledger_demo.json',
      mimeType: 'application/json',
      sha256: crypto.createHash('sha256').update(JSON.stringify(cryptoTransactions.slice(0, 6))).digest('hex'),
      capturedAt: '2026-12-26T22:50:00Z',
      capturedBy: 'EXPLOITX Blockchain Adapter (Synthetic)',
      sourceUrl: 'exploitx://evm/0x71c9a2e4b8f01234567890abcdef12345678a402',
      rawContentPreview: JSON.stringify(cryptoTransactions.slice(0, 6)),
      verifiedIntegrity: true,
    },
  ];

  // 11. Configurable System Settings
  const settings = {
    priorityWeights: {
      independent_complaints: 0.20,
      financial_loss: 0.20,
      recent_growth: 0.12,
      current_activity: 0.12,
      evidence_reliability: 0.10,
      campaign_association: 0.10,
      preservation_urgency: 0.08,
      golden_window: 0.08,
    },
    riskThresholds: {
      websiteHigh: 60,
      websiteMedium: 30,
      paymentHigh: 55,
      paymentMedium: 25,
    },
    patrolAllowlist: [
      'localhost', '127.0.0.1', 'example.test', 'tn-demo.test',
      'finvest-demo.test', 'goldtrade-demo.test', 'jobportal-demo.test',
      'kovai-textiles.test', 'tn-powerbill.test',
    ],
  };

  return {
    meta: {
      datasetName: 'VIGIL Deterministic Fictional Tamil Nadu Cybercrime Dataset (v1.0)',
      environment: 'Public Demonstration (100% Synthetic Records)',
      generatedAt: '2026-12-27T09:00:00.000Z',
    },
    users,
    campaigns,
    complaints,
    investigations: [],
    patrolRecords: [],
    patrolSchedules,
    upiTransactions,
    cryptoTransactions,
    blacklistEntries,
    fraudMemory,
    timelineEvents,
    evidenceVault,
    officerVerifications: [],
    importHistory: [
      {
        batchId: 'IMP-2026-0001',
        filename: 'ncrp_tn_dec2026_synthetic_batch.xlsx',
        uploadedBy: 'inspector.arjun',
        uploadedAt: '2026-12-25T11:20:00Z',
        totalRows: 330,
        importedCount: 318,
        duplicateFlaggedCount: 24,
        failedCount: 12,
        status: 'Completed',
      },
    ],
    draftNotices: [],
    alerts: [
      {
        alertId: 'ALT-001',
        severity: 'Critical',
        type: 'Scam Reincarnation',
        title: 'Apex FinVest VIP matches closed 2025 CrownWealth Trading syndicate',
        caseId: 'CMP-2026-DEMO-001',
        timestamp: '2026-12-26T09:20:00Z',
        acknowledged: false,
      },
      {
        alertId: 'ALT-002',
        severity: 'High',
        type: 'Emerging Surge',
        title: 'Coimbatore & Tiruppur Part-Time Task Fraud up 3.1x in last 7 days',
        caseId: 'CAMP-TASKJOB-2026',
        timestamp: '2026-12-26T14:15:00Z',
        acknowledged: false,
      },
      {
        alertId: 'ALT-003',
        severity: 'High',
        type: 'EXPLOITX Golden Window',
        title: '25,600 USDT consolidated to DemoVASP-Exchange-Alpha deposit cluster',
        caseId: 'CMP-2026-DEMO-001',
        timestamp: '2026-12-26T22:50:00Z',
        acknowledged: false,
      },
    ],
    auditLogs: [
      {
        auditId: 'AUD-INIT-01',
        timestamp: '2026-12-27T09:00:00Z',
        actor: 'system',
        role: 'system',
        action: 'DATASET_INITIALIZED',
        targetType: 'system',
        targetId: 'vigil_demo_dataset',
        details: { complaints: 1000, campaigns: campaigns.length },
      },
    ],
    settings,
  };
}

/**
 * Create reusable fictional NCRP-style CSV & XLSX sample datasets in data/samples/
 */
export function generateSampleNcrpFiles(samplesDir) {
  fs.mkdirSync(samplesDir, { recursive: true });
  const rows = [
    {
      'Acknowledgement No': 'NCRP-TN-2026-990101',
      'Incident Date': '2026-12-26',
      'District': 'Chennai',
      'Category': 'Fake Investment / Trading Scam',
      'Reported Loss (INR)': 320000,
      'Payment Method': 'UPI / UPI QR',
      'Crime Additional Information': 'Enaku Telegram @apex_finvest_vip group-la SEBI approved profit varum nu solli http://127.0.0.1:4050/sites/finvest-vip website-la Rs 3,20,000 panam apex.wealthpool@demobank UPI-ku UTR20261226991100 anupinen.',
      'Suspect Details': 'UPI: apex.wealthpool@demobank; URL: http://127.0.0.1:4050/sites/finvest-vip; Phone: +919840100999',
    },
    {
      'Acknowledgement No': 'NCRP-TN-2026-990102',
      'Incident Date': '2026-12-26',
      'District': 'Coimbatore',
      'Category': 'Part-Time Task / Job Fraud',
      'Reported Loss (INR)': 74500,
      'Payment Method': 'UPI / UPI QR',
      'Crime Additional Information': 'கோயம்புத்தூரில் பகுதி நேர வேலை (YouTube like task) என கூறி @tn_hr_prepaid_tasks வழியாக http://127.0.0.1:4050/sites/job-task-vip தளத்தில் ரூ 74,500 பணத்தை taskpay.hr@fakeupi (UTR20261226882211) செலுத்தி ஏமாற்றப்பட்டார்.',
      'Suspect Details': 'UPI: taskpay.hr@fakeupi; Telegram: @tn_hr_prepaid_tasks',
    },
    {
      'Acknowledgement No': 'NCRP-TN-2026-990103',
      'Incident Date': '2026-12-25',
      'District': 'Madurai',
      'Category': 'Digital Arrest / Impersonation Fraud',
      'Reported Loss (INR)': 610000,
      'Payment Method': 'Bank Transfer (IMPS/NEFT/RTGS)',
      'Crime Additional Information': 'Caller claiming to be Mumbai Customs & CBI officer placed victim under video-call digital arrest for fake FedEx parcel and forced RTGS transfer of Rs 6,10,000 via verify-clearance-portal.test to escrow.clearance@demobank (UTR20261225773344).',
      'Suspect Details': 'Domain: verify-clearance-portal.test; UPI/Escrow: escrow.clearance@demobank',
    },
    {
      'Acknowledgement No': 'NCRP-TN-2026-990104',
      'Incident Date': '2026-12-26',
      'District': 'Chengalpattu',
      'Category': 'Fake Investment / Trading Scam',
      'Reported Loss (INR)': 485000,
      'Payment Method': 'Cryptocurrency',
      'Crime Additional Information': 'Invested Rs 4,85,000 in USDT on finvest-demo.test to wallet 0x71c9a2e4b8f01234567890abcdef12345678a402 after Telegram mentor @apex_finvest_vip promised 200% monthly returns.',
      'Suspect Details': 'Wallet: 0x71c9a2e4b8f01234567890abcdef12345678a402; Domain: finvest-demo.test',
    },
    {
      'Acknowledgement No': 'NCRP-TN-2026-990105',
      'Incident Date': '2026-12-26',
      'District': 'Tiruchirappalli',
      'Category': 'UPI / Payment Link / QR Phishing',
      'Reported Loss (INR)': 28500,
      'Payment Method': 'UPI / UPI QR',
      'Crime Additional Information': 'Received SMS threatening power disconnection tonight. Opened http://127.0.0.1:4050/sites/tn-powerbill-pay and scanned QR paying Rs 28,500 to ebill.instant@fakeupi (UTR20261226664455).',
      'Suspect Details': 'URL: http://127.0.0.1:4050/sites/tn-powerbill-pay; UPI: ebill.instant@fakeupi',
    },
    {
      'Acknowledgement No': 'NCRP-TN-2026-990106',
      'Incident Date': '',
      'District': 'Salem',
      'Category': '',
      'Reported Loss (INR)': '',
      'Payment Method': '',
      'Crime Additional Information': 'Incomplete test row with missing loss and date to demonstrate missing-field validation. Suspect handle @unknown_demo_handle.',
      'Suspect Details': '',
    },
  ];

  const csvPath = path.join(samplesDir, 'ncrp_sample_complaints.csv');
  const xlsxPath = path.join(samplesDir, 'ncrp_sample_complaints.xlsx');

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'NCRP_Complaints');
  XLSX.writeFile(wb, xlsxPath);
  const csvContent = XLSX.utils.sheet_to_csv(ws);
  fs.writeFileSync(csvPath, csvContent, 'utf-8');
}
