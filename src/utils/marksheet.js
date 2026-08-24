import { jsPDF } from 'jspdf';
import { SCHOOL_NAME, BRAND_TAGLINE } from './constants';
import { getLogoDataUrl, paletteFor } from './pdfBranding';
import { formatResultDate } from './resultMerge';

/**
 * Generates a premium, A4-size, SparkEdge-branded marksheet PDF for one
 * student's exam result and triggers a download. `result.subjects` may
 * contain every subject published so far for this student + exam (see
 * utils/resultMerge.js) — this always renders as a SINGLE document, one
 * row per subject, rather than a separate PDF per subject.
 *
 * Only ever called for PUBLISHED results — callers must check that the
 * subjects being passed in are published, and that the current user is
 * authorized (owner/admin/teacher, or the student themself) before
 * invoking this.
 *
 * The "Result Date" shown on the document is the date the result was
 * published (`result.publishedAt`) rather than the exam's own date, since
 * one exam's subjects are often published on different days as teachers
 * finish marking — falls back to the exam's date if publishedAt is missing.
 *
 * @param {'color'|'bw'} colorMode - 'color' for the full branded version,
 *   'bw' for a black & white / greyscale print-friendly version.
 */
export async function downloadMarksheet({ student, exam, result, className, colorMode = 'color' }) {
  const pal = paletteFor(colorMode);
  const logo = await getLogoDataUrl(colorMode).catch(() => null);

  const docPdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 46;

  // ---- Header band ----
  docPdf.setFillColor(...pal.headerBg);
  docPdf.rect(0, 0, pageWidth, 96, 'F');
  if (logo) docPdf.addImage(logo, 'PNG', margin, 20, 52, 52);

  const textX = margin + 66;
  docPdf.setTextColor(...pal.headerText);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(18);
  docPdf.text(SCHOOL_NAME, textX, 38);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(10.5);
  docPdf.setTextColor(200, 205, 225);
  docPdf.text('Official Statement of Marks', textX, 56);
  docPdf.setFontSize(9);
  docPdf.setTextColor(...pal.brandText);
  docPdf.text(BRAND_TAGLINE.toUpperCase(), textX, 74);

  docPdf.setTextColor(...pal.bodyText);

  // ---- Student / exam info ----
  let y = 128;
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(13);
  docPdf.text('Marksheet', margin, y);
  y += 22;

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(10.5);
  const rows = [
    ['Student Name', student?.name || '-'],
    ['Admission No.', student?.admissionNumber || student?.admissionNo || student?.id || '-'],
    ['Class', className || student?.classId || '-'],
    ['Exam / Term', exam?.name || '-'],
    ['Result Date', formatResultDate(result?.publishedAt) || exam?.date || '-'],
  ];
  rows.forEach(([label, value]) => {
    docPdf.setTextColor(...pal.mutedText);
    docPdf.text(`${label}:`, margin, y);
    docPdf.setTextColor(...pal.bodyText);
    docPdf.text(String(value), margin + 130, y);
    y += 18;
  });

  y += 10;

  // ---- Marks table ----
  const subjects = result?.subjects || [];
  const colX = { subject: margin, marks: margin + 260, max: margin + 360, pct: margin + 440 };
  docPdf.setFillColor(...pal.headerBg);
  docPdf.rect(margin, y, pageWidth - margin * 2, 24, 'F');
  docPdf.setTextColor(...pal.headerText);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(10);
  docPdf.text('SUBJECT', colX.subject + 8, y + 16);
  docPdf.text('MARKS', colX.marks, y + 16);
  docPdf.text('MAX', colX.max, y + 16);
  docPdf.text('%', colX.pct, y + 16);
  y += 24;

  let totalMarks = 0;
  let totalMax = 0;
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(10.5);
  subjects.forEach((s, i) => {
    const marks = Number(s.marks) || 0;
    const max = Number(s.maxMarks) || 0;
    totalMarks += marks;
    totalMax += max;
    if (i % 2 === 0) {
      docPdf.setFillColor(...pal.rowStripe);
      docPdf.rect(margin, y, pageWidth - margin * 2, 22, 'F');
    }
    docPdf.setTextColor(...pal.bodyText);
    docPdf.text(String(s.name || '-'), colX.subject + 8, y + 15);
    docPdf.text(String(marks), colX.marks, y + 15);
    docPdf.text(String(max), colX.max, y + 15);
    docPdf.text(max ? `${((marks / max) * 100).toFixed(1)}%` : '-', colX.pct, y + 15);
    y += 22;
  });

  // ---- Totals ----
  y += 6;
  docPdf.setDrawColor(...pal.line);
  docPdf.line(margin, y, pageWidth - margin, y);
  y += 22;
  const overallPct = totalMax ? (totalMarks / totalMax) * 100 : 0;
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(12);
  docPdf.setTextColor(...pal.bodyText);
  docPdf.text(`Total: ${totalMarks} / ${totalMax}`, margin, y);
  docPdf.text(`Overall: ${overallPct.toFixed(2)}%`, margin + 220, y);
  docPdf.text(`Grade: ${gradeFor(overallPct)}`, margin + 400, y);

  // ---- Footer / branding ----
  if (logo) docPdf.addImage(logo, 'PNG', margin, pageHeight - 58, 16, 16);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text(
    'This is a system-generated marksheet and does not require a physical signature.',
    margin,
    pageHeight - 68
  );
  docPdf.setTextColor(...pal.accentText);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(9.5);
  docPdf.text(BRAND_TAGLINE, margin + 22, pageHeight - 48);
  docPdf.setDrawColor(...pal.line);
  docPdf.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text('A4 · ' + (colorMode === 'bw' ? 'Black & White copy' : 'Colour copy'), margin, pageHeight - 22);

  const modeTag = colorMode === 'bw' ? 'BW' : 'Colour';
  const fileName = `Marksheet_${(student?.name || 'student').replace(/\s+/g, '_')}_${(exam?.name || 'exam').replace(/\s+/g, '_')}_${modeTag}.pdf`;
  docPdf.save(fileName);
}

function gradeFor(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 33) return 'D';
  return 'F';
}
