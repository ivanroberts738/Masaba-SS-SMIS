/**
 * Robust Printing Engine for School Report Cards
 * Creates an isolated printable document ensuring proper A4 page formatting,
 * logos, school stamps, signatures, and crisp typography without app UI interference.
 */

export interface PrintableReportData {
  school: {
    name: string;
    motto?: string;
    address?: string;
    phone?: string;
    email?: string;
    logo?: string;
    stamp?: string;
    signature?: string;
    headTeacherName?: string;
  };
  student: {
    name: string;
    admission: string;
    className: string;
    stream: string;
    gender: string;
    status: string;
    photo?: string;
    combination?: string;
  };
  academic: {
    year: string;
    term: string;
    nextTermStartDate?: string;
  };
  isALevel: boolean;
  subjects: Array<{
    subject: string;
    caContribution: number;
    examScore: number | null;
    finalMark: number;
    grade: string;
    points?: number;
    remark: string;
    teacherInitial?: string;
  }>;
  summary: {
    totalMarks: number;
    overallAverage: number;
    totalPoints?: number;
    division: string;
    position: number | string;
    streamPosition?: number | string;
    totalStudents: number;
    totalInStream?: number;
  };
}

export function generateReportCardHtml(data: PrintableReportData): string {
  const { school, student, academic, isALevel, subjects, summary } = data;

  const subjectRows = subjects.map(s => `
    <tr>
      <td style="padding: 7px 10px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${s.subject}</td>
      <td style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-weight: bold; color: #1e3a8a; background: #f8fafc;">${s.caContribution.toFixed(1)}</td>
      <td style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-weight: bold; color: #065f46; background: #f0fdf4;">${s.examScore !== null ? s.examScore : '—'}</td>
      <td style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-weight: 900; color: #0f172a; background: #fffbeb;">${s.finalMark}</td>
      <td style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #e2e8f0; font-weight: 800; color: #0f172a;">${s.grade}</td>
      ${isALevel ? `<td style="padding: 7px 10px; text-align: center; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-weight: bold; color: #334155;">${s.points !== undefined ? s.points : '—'}</td>` : ''}
      <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-style: italic; color: #334155; font-size: 11px;">${s.remark}</td>
      <td style="padding: 7px 8px; text-align: center; border-bottom: 1px solid #e2e8f0; font-family: monospace; font-weight: bold; color: #64748b; font-size: 10px;">${s.teacherInitial || 'TR'}</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${student.name} - Report Card (${academic.term} ${academic.year})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.35;
    }
    .sheet {
      width: 100%;
      max-width: 800px;
      margin: 0 auto;
      padding: 10px;
      background: #ffffff;
    }
    .header-table {
      width: 100%;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 12px;
    }
    .logo-box {
      width: 80px;
      height: 80px;
      text-align: center;
      vertical-align: middle;
    }
    .logo-img {
      max-width: 80px;
      max-height: 80px;
      object-fit: contain;
    }
    .photo-box {
      width: 80px;
      height: 80px;
      text-align: center;
      vertical-align: middle;
    }
    .photo-img {
      width: 72px;
      height: 72px;
      object-fit: cover;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
    }
    .title-box {
      text-align: center;
      vertical-align: middle;
      padding: 0 10px;
    }
    .school-name {
      font-size: 18px;
      font-weight: 900;
      color: #020617;
      text-transform: uppercase;
      letter-spacing: -0.5px;
      margin: 0 0 2px 0;
    }
    .school-motto {
      font-size: 11px;
      font-weight: 700;
      font-style: italic;
      color: #334155;
      margin: 0 0 4px 0;
    }
    .school-contact {
      font-size: 10px;
      color: #64748b;
      margin: 0 0 6px 0;
    }
    .report-badge {
      display: inline-block;
      padding: 3px 12px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 20px;
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #0f172a;
    }
    .particulars-table {
      width: 100%;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      margin-bottom: 12px;
      border-collapse: separate;
      border-spacing: 0;
    }
    .particulars-cell {
      padding: 8px 12px;
      vertical-align: top;
      width: 25%;
    }
    .particulars-label {
      display: block;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 2px;
    }
    .particulars-val {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
    }
    .results-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
    }
    .results-table th {
      background: #f1f5f9;
      padding: 8px 10px;
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid #cbd5e1;
      color: #1e293b;
    }
    .summary-grid {
      width: 100%;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      border-radius: 8px;
      margin-bottom: 12px;
      border-collapse: collapse;
    }
    .summary-cell {
      padding: 8px;
      text-align: center;
      border-right: 1px solid #cbd5e1;
    }
    .summary-cell:last-child {
      border-right: none;
    }
    .summary-lbl {
      display: block;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 2px;
    }
    .summary-val {
      font-size: 15px;
      font-weight: 900;
      font-family: monospace;
      color: #0f172a;
    }
    .legend-box {
      padding: 6px 10px;
      border: 1px solid #e2e8f0;
      background: #fafafa;
      border-radius: 6px;
      font-size: 9.5px;
      color: #475569;
      margin-bottom: 12px;
    }
    .remark-box {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 8px;
    }
    .remark-title {
      display: block;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      color: #1e293b;
      margin-bottom: 3px;
    }
    .remark-text {
      font-style: italic;
      color: #334155;
      font-size: 11px;
      margin: 0;
    }
    .footer-table {
      width: 100%;
      border-top: 1px solid #cbd5e1;
      padding-top: 10px;
      margin-top: 8px;
    }
    .stamp-img {
      max-width: 70px;
      max-height: 70px;
      object-fit: contain;
    }
    .sig-img {
      max-width: 110px;
      max-height: 50px;
      object-fit: contain;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <!-- Header -->
    <table class="header-table">
      <tr>
        <td class="logo-box">
          ${school.logo ? `<img src="${school.logo}" class="logo-img" alt="Crest">` : '<div style="width:60px;height:60px;background:#1e3a8a;color:#fbbf24;font-weight:bold;line-height:60px;margin:auto;border-radius:8px;">MSS</div>'}
        </td>
        <td class="title-box">
          <h1 class="school-name">${school.name || 'MASABA SECONDARY SCHOOL'}</h1>
          ${school.motto ? `<p class="school-motto">"${school.motto}"</p>` : ''}
          <p class="school-contact">${school.address || 'P.O. Box 224, Mbale - Budadiri, Uganda'} &bull; Tel: ${school.phone || '+256 772 123456'} &bull; Email: ${school.email || 'info@masaba.sc.ug'}</p>
          <div class="report-badge">Official Terminal Academic Report &bull; ${academic.term} ${academic.year}</div>
        </td>
        <td class="photo-box">
          ${student.photo ? `<img src="${student.photo}" class="photo-img" alt="${student.name}">` : `<div style="width:64px;height:64px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;line-height:64px;margin:auto;color:#94a3b8;font-size:10px;">[Photo]</div>`}
        </td>
      </tr>
    </table>

    <!-- Learner Details -->
    <table class="particulars-table">
      <tr>
        <td class="particulars-cell">
          <span class="particulars-label">Learner Name</span>
          <span class="particulars-val">${student.name}</span>
        </td>
        <td class="particulars-cell">
          <span class="particulars-label">Admission No.</span>
          <span class="particulars-val" style="font-family:monospace;">${student.admission}</span>
        </td>
        <td class="particulars-cell">
          <span class="particulars-label">Class & Stream</span>
          <span class="particulars-val">${student.className} &bull; Stream ${student.stream}</span>
        </td>
        ${isALevel ? `
        <td class="particulars-cell">
          <span class="particulars-label">Combination</span>
          <span class="particulars-val" style="color:#6b21a8; font-weight:800;">${student.combination || '—'}</span>
        </td>
        ` : `
        <td class="particulars-cell">
          <span class="particulars-label">Marks Saved</span>
          <span class="particulars-val" style="color:#047857;">${subjects.length} Subjects Evaluated</span>
        </td>
        `}
      </tr>
    </table>

    <!-- Subject Table -->
    <table class="results-table">
      <thead>
        <tr>
          <th style="text-align:left;">Curriculum Subject</th>
          <th style="text-align:center; background:#eff6ff; color:#1e3a8a;">Continuous Assessment (20%)</th>
          <th style="text-align:center; background:#ecfdf5; color:#065f46;">End of Term Exam (80%)</th>
          <th style="text-align:center; background:#fffbeb; color:#92400e;">Final Mark (100%)</th>
          <th style="text-align:center;">Grade</th>
          ${isALevel ? '<th style="text-align:center; background:#faf5ff; color:#6b21a8;">Points</th>' : ''}
          <th style="text-align:left;">Subject Teacher Remark</th>
          <th style="text-align:center;">Init.</th>
        </tr>
      </thead>
      <tbody>
        ${subjectRows.length > 0 ? subjectRows : `
          <tr>
            <td colspan="${isALevel ? 8 : 7}" style="padding: 20px; text-align: center; color: #64748b; font-style: italic;">
              No saved marks recorded for this learner in ${academic.term} ${academic.year}.
            </td>
          </tr>
        `}
      </tbody>
    </table>

    <!-- Performance Summary (Strictly no total marks; Class Rank & Stream Rank; Points for A-Level) -->
    <table class="summary-grid">
      <tr>
        <td class="summary-cell">
          <span class="summary-lbl">Average Score</span>
          <span class="summary-val" style="color:#1e3a8a;">${summary.overallAverage.toFixed(1)}%</span>
        </td>
        ${isALevel ? `
        <td class="summary-cell">
          <span class="summary-lbl">Total Points</span>
          <span class="summary-val" style="color:#6b21a8;">${summary.totalPoints !== undefined ? summary.totalPoints : '—'}</span>
        </td>
        ` : ''}
        <td class="summary-cell">
          <span class="summary-lbl">Class Rank</span>
          <span class="summary-val" style="color:#b45309;">${summary.position !== '—' ? `#${summary.position} of ${summary.totalStudents}` : '—'}</span>
        </td>
        <td class="summary-cell">
          <span class="summary-lbl">Stream Rank</span>
          <span class="summary-val" style="color:#0f766e;">${summary.streamPosition && summary.streamPosition !== '—' ? `#${summary.streamPosition}${summary.totalInStream ? ' of ' + summary.totalInStream : ''}` : '—'}</span>
        </td>
        <td class="summary-cell">
          <span class="summary-lbl">Division</span>
          <span class="summary-val" style="color:#1e293b;">${summary.division}</span>
        </td>
      </tr>
    </table>

    <!-- Grading Scale Legend (No F Grade in A-Level) -->
    <div class="legend-box">
      <strong>Grading Scale: </strong>
      ${isALevel
        ? 'Principal Subjects: A = 5 pts (Distinction) &bull; B = 4 pts (Very Good) &bull; C = 3 pts (Good) &bull; D = 2 pts (Credit) &bull; E = 1 pt (Pass) | Subsidiary Subjects (General Paper, Sub ICT, Sub Maths): A–E = 1 pt (Pass). Lowest grade is E. No F grade.'
        : 'A (80–100% - Distinction) &bull; B (70–79% - Very Good) &bull; C (60–69% - Good) &bull; D (50–59% - Fair) &bull; E (0–49% - Elementary / Remedial)'
      }
    </div>

    <!-- Teacher Remarks -->
    <div class="remark-box">
      <span class="remark-title">Class Teacher's General Assessment & Conduct:</span>
      <p class="remark-text">
        ${summary.overallAverage >= 70
          ? 'An outstanding and consistent performance this term. Continues to demonstrate disciplined academic commitment.'
          : summary.overallAverage >= 50
          ? 'Satisfactory progress demonstrated. With increased consistency in Continuous Assessment assignments, higher achievements are within reach.'
          : 'Needs close academic supervision and consistent remedial support in revision areas.'}
      </p>
    </div>

    <div class="remark-box">
      <span class="remark-title">Head Teacher's Directive & Official Endorsement:</span>
      <p class="remark-text">
        ${summary.division.includes('I') || summary.division.includes('1')
          ? 'Excellent results. Promoted with commendable standing. Keep the banner of excellence flying.'
          : summary.division.includes('II') || summary.division.includes('2')
          ? 'Good performance with room for distinction. Urged to invest more effort in examination problem solving.'
          : 'Advised to dedicate adequate time for vacation revision and complete all CA requirements.'}
      </p>
    </div>

    <!-- Next Term & Signatures -->
    <table class="footer-table">
      <tr>
        <td style="vertical-align: middle; width: 50%;">
          <strong style="color: #0f172a; font-size: 11px;">Next Term Begins: ${academic.nextTermStartDate || 'To be communicated'}</strong>
          <p style="font-size: 10px; color: #64748b; margin: 2px 0 0 0;">All requirements and dues must be completed by opening day.</p>
        </td>
        <td style="text-align: center; vertical-align: bottom; width: 25%;">
          <span style="font-size: 8.5px; font-weight: bold; color: #94a3b8; text-transform: uppercase; display: block; margin-bottom: 2px;">School Stamp</span>
          ${school.stamp ? `<img src="${school.stamp}" class="stamp-img" alt="Stamp">` : '<div style="width:60px;height:60px;border:1px dashed #cbd5e1;border-radius:50%;margin:auto;line-height:60px;font-size:9px;color:#94a3b8;">[Stamp]</div>'}
        </td>
        <td style="text-align: center; vertical-align: bottom; width: 25%;">
          <span style="font-size: 8.5px; font-weight: bold; color: #94a3b8; text-transform: uppercase; display: block; margin-bottom: 2px;">Head Teacher</span>
          ${school.signature ? `<img src="${school.signature}" class="sig-img" alt="Signature">` : '<div style="width:90px;height:35px;border-bottom:1px solid #0f172a;margin:auto;"></div>'}
          <span style="font-size: 9.5px; font-weight: bold; color: #0f172a; display: block; margin-top: 2px;">${school.headTeacherName || 'Head Teacher'}</span>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

/**
 * Triggers printing using an invisible isolated iframe
 * ensuring 100% reliable printing without browser iframe sandboxing interference.
 */
export function printReportCard(data: PrintableReportData): void {
  const html = generateReportCardHtml(data);

  // Create an invisible iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    // Fallback: main window print
    window.focus();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  // Wait for images and fonts to settle then print
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (e) {
      console.warn('Iframe print failed, falling back to window.print', e);
      window.focus();
      window.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }
  }, 350);
}

/**
 * Bulk prints all learners in a class/stream with automatic page breaks
 */
export function printBulkReportCards(reports: PrintableReportData[]): void {
  if (reports.length === 0) return;

  const combinedPages = reports.map(r => {
    const singleHtml = generateReportCardHtml(r);
    // Extract inner sheet HTML
    const match = singleHtml.match(/<div class="sheet">([\s\S]*?)<\/div>\s*<\/body>/);
    const inner = match ? match[1] : '';
    return `<div class="sheet" style="page-break-after: always; break-after: page;">${inner}</div>`;
  }).join('');

  const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Class Report Cards Batch</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 12mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.35;
    }
    .sheet {
      width: 100%;
      max-width: 800px;
      margin: 0 auto;
      padding: 10px;
      background: #ffffff;
    }
    .header-table { width: 100%; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 12px; }
    .logo-box, .photo-box { width: 80px; height: 80px; text-align: center; vertical-align: middle; }
    .logo-img { max-width: 80px; max-height: 80px; object-fit: contain; }
    .photo-img { width: 72px; height: 72px; object-fit: cover; border: 1px solid #cbd5e1; border-radius: 6px; }
    .title-box { text-align: center; vertical-align: middle; padding: 0 10px; }
    .school-name { font-size: 18px; font-weight: 900; color: #020617; text-transform: uppercase; margin: 0 0 2px 0; }
    .school-motto { font-size: 11px; font-weight: 700; font-style: italic; color: #334155; margin: 0 0 4px 0; }
    .school-contact { font-size: 10px; color: #64748b; margin: 0 0 6px 0; }
    .report-badge { display: inline-block; padding: 3px 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 20px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; }
    .particulars-table { width: 100%; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 12px; border-collapse: separate; border-spacing: 0; }
    .particulars-cell { padding: 8px 12px; vertical-align: top; width: 25%; }
    .particulars-label { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
    .particulars-val { font-size: 12px; font-weight: 800; color: #0f172a; }
    .results-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; }
    .results-table th { background: #f1f5f9; padding: 8px 10px; font-size: 9.5px; font-weight: 800; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; }
    .summary-grid { width: 100%; border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 8px; margin-bottom: 12px; border-collapse: collapse; }
    .summary-cell { padding: 8px; text-align: center; border-right: 1px solid #cbd5e1; }
    .summary-cell:last-child { border-right: none; }
    .summary-lbl { display: block; font-size: 9px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 2px; }
    .summary-val { font-size: 15px; font-weight: 900; font-family: monospace; color: #0f172a; }
    .legend-box { padding: 6px 10px; border: 1px solid #e2e8f0; background: #fafafa; border-radius: 6px; font-size: 9.5px; color: #475569; margin-bottom: 12px; }
    .remark-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; }
    .remark-title { display: block; font-size: 10px; font-weight: 800; text-transform: uppercase; color: #1e293b; margin-bottom: 3px; }
    .remark-text { font-style: italic; color: #334155; font-size: 11px; margin: 0; }
    .footer-table { width: 100%; border-top: 1px solid #cbd5e1; padding-top: 10px; margin-top: 8px; }
    .stamp-img { max-width: 70px; max-height: 70px; object-fit: contain; }
    .sig-img { max-width: 110px; max-height: 50px; object-fit: contain; }
  </style>
</head>
<body>
  ${combinedPages}
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    window.focus();
    window.print();
    return;
  }

  doc.open();
  doc.write(fullHtml);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (e) {
      window.focus();
      window.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }
  }, 400);
}
