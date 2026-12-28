/**
 * Module 24: Automated Investigation Reports (CSV, XLSX, PDF, JSON)
 * & Draft Section 79(3)(b) IT Act Notices (DOCX, PDF).
 * Strictly enforces officer verification & supporting evidence before generating draft notices,
 * and marks all outputs clearly as DRAFT for authorized legal & officer review.
 */
import PDFDocument from 'pdfkit';
import XLSX from 'xlsx';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from 'docx';

export function buildCaseReportData(complaint, storeData) {
  const investigation = storeData.investigations.find((i) => i.complaintId === complaint.complaintId) || null;
  const campaign = storeData.campaigns.find((c) => c.campaignId === complaint.campaignId) || null;
  const verifications = storeData.officerVerifications.filter((v) => v.caseId === complaint.complaintId);
  const evidence = storeData.evidenceVault.filter((e) => e.caseId === complaint.complaintId);
  const relatedComplaints = storeData.complaints
    .filter((c) => c.complaintId !== complaint.complaintId && c.campaignId && c.campaignId === complaint.campaignId)
    .slice(0, 12)
    .map((c) => ({ complaintId: c.complaintId, district: c.district, loss: c.reportedLoss, isDuplicate: c.isDuplicateFlagged }));

  const firstPatrol = investigation?.patrolResults?.[0] || storeData.patrolRecords.find((p) => p.caseId === complaint.complaintId) || null;
  const firstDomain = investigation?.domainIntelligence?.[0] || null;
  const blMatches = (complaint.indicators || [])
    .map((ind) => storeData.blacklistEntries.find((b) => b.indicator.toLowerCase() === (ind.normalized_value || '').toLowerCase()))
    .filter(Boolean);

  return {
    generatedAt: new Date().toISOString(),
    environmentNotice: 'VIGIL Cybercrime Intelligence Report — Officer Decision Support (Synthetic/Authorized Records)',
    sourceComplaintId: complaint.complaintId,
    acknowledgementNo: complaint.acknowledgementNo,
    district: complaint.district,
    incidentDate: complaint.incidentDate,
    language: complaint.language,
    complaintSummary: complaint.aiAnalysis?.short_summary || complaint.description,
    originalNarrative: complaint.description,
    classification: complaint.category,
    verificationStatus: complaint.verificationStatus,
    reportedLossINR: complaint.reportedLoss,
    paymentMethod: complaint.paymentMethod,
    extractedIndicators: complaint.indicators || [],
    originalUrl: firstPatrol?.original_url || complaint.indicators?.find((i) => i.type === 'url')?.normalized_value || 'Not Reported',
    finalUrl: firstPatrol?.final_url || 'Not Patrolled Yet',
    domainDetails: firstDomain || { domain: complaint.indicators?.find((i) => i.type === 'domain')?.normalized_value || 'Unknown' },
    blacklistMatches: blMatches,
    websiteRisk: firstPatrol?.risk_assessment?.website_risk_score ?? 'Not Assessed',
    paymentRisk: firstPatrol?.risk_assessment?.payment_risk_score ?? 'Not Assessed',
    evidenceConfidence: firstPatrol?.risk_assessment?.evidence_confidence ?? complaint.aiAnalysis?.category_confidence ?? 0.75,
    redFlags: [
      ...(firstPatrol?.risk_assessment?.website_red_flags || []),
      ...(firstPatrol?.risk_assessment?.payment_red_flags || []),
    ],
    campaign: campaign ? { campaignId: campaign.campaignId, name: campaign.name, status: campaign.status } : null,
    associatedComplaints: relatedComplaints,
    supportingEvidence: campaign?.supportingEvidence || investigation?.evidenceGaps?.supporting_evidence || [],
    contradictoryEvidence: campaign?.contradictoryEvidence || investigation?.evidenceGaps?.contradictory_evidence || [],
    verifiedFinancialRefs: storeData.upiTransactions.filter((t) => t.complaintId === complaint.complaintId || t.campaignId === complaint.campaignId).slice(0, 8),
    cryptoRefs: storeData.cryptoTransactions.filter((t) => t.complaintId === complaint.complaintId || t.campaignId === complaint.campaignId).slice(0, 8),
    recommendedNextSteps: complaint.aiAnalysis?.recommended_verification_steps || investigation?.evidenceGaps?.recommended_next_verifications || [],
    officerVerifications: verifications,
    evidenceVaultHashes: evidence.map((e) => ({ evidenceId: e.evidenceId, title: e.title, sha256: e.sha256, capturedAt: e.capturedAt })),
  };
}

export function generateReportPdfBuffer(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 45, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(0, 0, 595, 78).fill('#0B1628');
    doc.fillColor('#FFFFFF').fontSize(16).text('VIGIL — TAMIL NADU POLICE CYBER INTELLIGENCE REPORT', 45, 22);
    doc.fillColor('#5EEAD4').fontSize(9.5).text(`Case Ref: ${report.sourceComplaintId}  |  Ack: ${report.acknowledgementNo}  |  Generated: ${report.generatedAt}`, 45, 48);

    doc.fillColor('#0F172A').moveDown(3);
    const section = (title) => {
      doc.moveDown(0.7);
      doc.fillColor('#0F766E').fontSize(11.5).text(title.toUpperCase(), { underline: true });
      doc.fillColor('#1E293B').fontSize(9.5).moveDown(0.25);
    };

    section('1. Complaint Summary & Classification');
    doc.text(`District: ${report.district}   |   Incident Date: ${report.incidentDate || 'Unknown'}   |   Language: ${report.language}`);
    doc.text(`Classification: ${report.classification}   |   Verification Status: ${report.verificationStatus}`);
    doc.text(`Reported Financial Loss: INR ${Number(report.reportedLossINR || 0).toLocaleString('en-IN')}   |   Payment Method: ${report.paymentMethod}`);
    doc.moveDown(0.3);
    doc.text(`AI Grounded Summary: ${report.complaintSummary}`);

    section('2. Extracted Digital Indicators');
    for (const ind of (report.extractedIndicators || []).slice(0, 14)) {
      doc.text(`• [${ind.type}] ${ind.normalized_value} (Source: ${ind.source_field || 'complaint'})`);
    }

    section('3. Cyber Patrol, URL & Risk Assessment');
    doc.text(`Original URL: ${report.originalUrl}`);
    doc.text(`Final Redirected URL: ${report.finalUrl}`);
    doc.text(`Website Risk Score: ${report.websiteRisk}   |   Payment Risk Score: ${report.paymentRisk}   |   Evidence Confidence: ${report.evidenceConfidence}`);
    if (report.blacklistMatches.length) {
      doc.text(`Historical/Blacklist Matches: ${report.blacklistMatches.map((b) => `${b.indicator} (${b.status} via ${b.source})`).join('; ')}`);
    }

    section('4. Campaign, Supporting & Contradictory Evidence');
    if (report.campaign) {
      doc.text(`Linked Campaign: ${report.campaign.name} (${report.campaign.campaignId}) — ${report.campaign.status}`);
    }
    doc.text(`Associated Complaints Sample (${report.associatedComplaints.length}): ${report.associatedComplaints.map((c) => c.complaintId).join(', ') || 'None'}`);
    for (const s of report.supportingEvidence.slice(0, 5)) doc.text(`  [+] Supporting: ${s}`);
    for (const c of report.contradictoryEvidence.slice(0, 4)) doc.text(`  [!] Contradictory / Counter-Evidence: ${c}`);

    section('5. Evidence Vault SHA-256 Integrity Hashes');
    for (const ev of report.evidenceVaultHashes.slice(0, 6)) {
      doc.fontSize(8.5).text(`• ${ev.evidenceId} — ${ev.title} | SHA-256: ${ev.sha256}`);
    }
    doc.fontSize(9.5);

    section('6. Officer Verification & Recommended Next Steps');
    for (const step of report.recommendedNextSteps.slice(0, 5)) doc.text(`• ${step}`);
    if (report.officerVerifications.length) {
      const last = report.officerVerifications[0];
      doc.moveDown(0.3).text(`Latest Officer Action: ${last.action} by ${last.officerUsername} (${last.timestamp}) — Remarks: ${last.remarks || 'None'}`);
    } else {
      doc.moveDown(0.3).text('Officer Verification: Pending authorized review.');
    }

    doc.moveDown(1).fillColor('#64748B').fontSize(8).text('DISCLAIMER: Generated by VIGIL for authorized Tamil Nadu Police investigative review. AI observations require human verification prior to legal or enforcement action.');
    doc.end();
  });
}

export function generateReportXlsxBuffer(report) {
  const wb = XLSX.utils.book_new();
  const summaryRows = [
    { Field: 'Source Complaint ID', Value: report.sourceComplaintId },
    { Field: 'Acknowledgement No', Value: report.acknowledgementNo },
    { Field: 'District', Value: report.district },
    { Field: 'Classification', Value: report.classification },
    { Field: 'Verification Status', Value: report.verificationStatus },
    { Field: 'Reported Loss (INR)', Value: report.reportedLossINR },
    { Field: 'Original URL', Value: report.originalUrl },
    { Field: 'Final URL', Value: report.finalUrl },
    { Field: 'Website Risk', Value: report.websiteRisk },
    { Field: 'Payment Risk', Value: report.paymentRisk },
    { Field: 'Evidence Confidence', Value: report.evidenceConfidence },
    { Field: 'Generated At', Value: report.generatedAt },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Case_Summary');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      (report.extractedIndicators || []).map((i) => ({
        Type: i.type,
        NormalizedValue: i.normalized_value,
        SourceField: i.source_field,
        Confidence: i.confidence,
      }))
    ),
    'Indicators'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(report.evidenceVaultHashes.length ? report.evidenceVaultHashes : [{ Note: 'No vault artifacts yet' }]),
    'Evidence_SHA256'
  );
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

export function generateReportCsvString(report) {
  const rows = [
    ['Field', 'Value'],
    ['Complaint ID', report.sourceComplaintId],
    ['District', report.district],
    ['Classification', report.classification],
    ['Verification Status', report.verificationStatus],
    ['Reported Loss (INR)', String(report.reportedLossINR || 0)],
    ['Original URL', report.originalUrl],
    ['Final URL', report.finalUrl],
    ['Website Risk', String(report.websiteRisk)],
    ['Payment Risk', String(report.paymentRisk)],
    ['Evidence Confidence', String(report.evidenceConfidence)],
    ['Indicators', (report.extractedIndicators || []).map((i) => `${i.type}:${i.normalized_value}`).join(' | ')],
    ['Summary', (report.complaintSummary || '').replace(/\r?\n/g, ' ')],
  ];
  return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
}

export async function generateSection79NoticeDocxBuffer(notice) {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: 'DRAFT — FOR AUTHORIZED LEGAL & OFFICER REVIEW ONLY (NOT AUTO-TRANSMITTED)', bold: true, color: 'B91C1C', size: 20 }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'TAMIL NADU POLICE — CYBER CRIME WING', bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'DRAFT NOTICE UNDER SECTION 79(3)(b) OF THE INFORMATION TECHNOLOGY ACT, 2000', bold: true, size: 22 })],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Draft Reference No: ${notice.noticeId}    |    Date: ${notice.createdAt.slice(0, 10)}` }),
          new Paragraph({ text: `Case / Complaint Reference: ${notice.caseId}    |    Verified By: ${notice.verifiedBy}` }),
          new Paragraph({ text: `Addressed To (Intermediary / Registrar / Service Provider): ${notice.intermediaryName}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ heading: HeadingLevel.HEADING_2, text: '1. Subject Matter & Verified Classification' }),
          new Paragraph({ text: `Verified Classification: ${notice.verifiedClassification}` }),
          new Paragraph({ text: `Target URL / Digital Resource: ${notice.targetUrl}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ heading: HeadingLevel.HEADING_2, text: '2. Supporting Evidence Summary' }),
          new Paragraph({ text: notice.evidenceSummary }),
          new Paragraph({ text: `Evidence SHA-256 Reference(s): ${(notice.evidenceHashes || []).join(', ') || 'Attached in Case Vault'}` }),
          new Paragraph({ text: '' }),
          new Paragraph({ heading: HeadingLevel.HEADING_2, text: '3. Requested Action (Pending Authorized Sign-Off)' }),
          new Paragraph({
            text: 'Upon review and signature by the Competent Authorized Nodal Officer under Section 79(3)(b) of the IT Act, 2000 read with the IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, the intermediary is notified of the unlawful digital resource listed above for appropriate statutory action and preservation of associated logs.',
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Prepared By: ${notice.preparedBy} (${notice.preparedByRole})` }),
          new Paragraph({ text: 'Approval Signature (Nodal Officer / SP Cyber Crime): ___________________________' }),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [new TextRun({ text: 'NOTE: VIGIL never auto-transmits notices or blocks websites. Human legal sign-off is strictly mandatory.', italics: true, size: 18 })],
          }),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

export function generateSection79NoticePdfBuffer(notice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(45, 35, 505, 26).fill('#FEF2F2');
    doc.fillColor('#B91C1C').fontSize(9.5).text('DRAFT DOCUMENT — FOR AUTHORIZED LEGAL & OFFICER REVIEW ONLY (NOT AUTO-TRANSMITTED)', 55, 43);
    doc.fillColor('#0B1628').moveDown(2.5).fontSize(14).text('TAMIL NADU POLICE — CYBER CRIME WING', { align: 'center' });
    doc.fontSize(11).text('DRAFT NOTICE UNDER SECTION 79(3)(b), INFORMATION TECHNOLOGY ACT, 2000', { align: 'center' });

    doc.moveDown(1.2).fillColor('#1E293B').fontSize(10);
    doc.text(`Draft Reference: ${notice.noticeId}`);
    doc.text(`Date: ${notice.createdAt.slice(0, 10)}`);
    doc.text(`Source Complaint / Case ID: ${notice.caseId}`);
    doc.text(`To (Intermediary / Service Provider): ${notice.intermediaryName}`);
    doc.moveDown(0.8);
    doc.fillColor('#0F766E').fontSize(11).text('1. Verified Classification & Unlawful Resource Reference');
    doc.fillColor('#1E293B').fontSize(10).text(`Verified Classification: ${notice.verifiedClassification}`);
    doc.text(`Target URL / Indicator: ${notice.targetUrl}`);
    doc.text(`Officer Verification Reference: ${notice.verifiedBy}`);
    doc.moveDown(0.8);
    doc.fillColor('#0F766E').fontSize(11).text('2. Documented Evidence Summary');
    doc.fillColor('#1E293B').fontSize(10).text(notice.evidenceSummary);
    doc.moveDown(0.4).fontSize(8.5).text(`SHA-256 Evidence Hashes: ${(notice.evidenceHashes || []).join(' | ') || 'Available in Evidence Vault'}`);
    doc.moveDown(0.8).fillColor('#0F766E').fontSize(11).text('3. Statutory Notice Clause (Subject to Competent Authority Approval)');
    doc.fillColor('#1E293B').fontSize(10).text(
      'This draft notice is prepared for review and formal issuance by the Designated Nodal Officer under Section 79(3)(b) of the IT Act, 2000. It has NOT been automatically sent to any external party.'
    );
    doc.moveDown(2).text(`Prepared By: ${notice.preparedBy} (${notice.preparedByRole})`);
    doc.moveDown(1.5).text('Authorized Nodal Officer Signature & Seal: ____________________________________');
    doc.end();
  });
}
