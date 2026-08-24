import { jsPDF } from 'jspdf';
import { SCHOOL_NAME, BRAND_TAGLINE } from './constants';
import { getLogoDataUrl, paletteFor } from './pdfBranding';

/**
 * Generates a branded PDF receipt/invoice for one fee payment and triggers
 * a download. Used from the owner's Fee Management page and the student's
 * Fee Status page, for both manual (cash/cheque/bank transfer) and online
 * payments — every recorded payment can produce one.
 *
 * A payment can either be a single fee head (payment.feeType/amount, as
 * before) or a combined miscellaneous bill with several line items in one
 * go (payment.items = [{ name, amount }, ...]) — e.g. "Teacher's Day
 * contribution" + "Late fee" + "Admission fee" recorded and billed together
 * as one invoice. When items are present they're itemized with a total;
 * otherwise the receipt falls back to the original single fee-head layout.
 *
 * `summaries` (optional) is a "Fee Status" block for session-based fee/
 * transport payments only — an array of { label, total, paid, due,
 * isOverdue } — showing what's due/total in addition to what was just
 * paid (due shown in orange, or red if overdue), so the invoice reflects
 * the fuller picture, not just this one transaction. Deliberately NOT used
 * for combined/miscellaneous bills (`items` present) — those stay exactly
 * as a plain itemized receipt.
 *
 * @param {'color'|'bw'} colorMode
 */
export async function downloadInvoice({
  student, payment, className, colorMode = 'color', summaries = [],
}) {
  const pal = paletteFor(colorMode);
  const logo = await getLogoDataUrl(colorMode).catch(() => null);
  const items = Array.isArray(payment?.items) && payment.items.length > 0 ? payment.items : null;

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
  docPdf.text(items ? 'Combined Fee Receipt' : 'Fee Payment Receipt', textX, 56);
  docPdf.setFontSize(9);
  docPdf.setTextColor(...pal.brandText);
  docPdf.text(BRAND_TAGLINE.toUpperCase(), textX, 74);

  docPdf.setTextColor(...pal.bodyText);

  // ---- Receipt / student info ----
  let y = 128;
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(13);
  docPdf.text('Receipt', margin, y);
  y += 22;

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(10.5);
  const paidDate = new Date(payment?.createdAt || Date.now());
  const rows = [
    ['Receipt No.', payment?.id ? `RCPT-${payment.id.slice(0, 8).toUpperCase()}` : '-'],
    ['Student Name', student?.name || '-'],
    ['Admission No.', student?.admissionNumber || student?.admissionNo || student?.id || '-'],
    ['Class', className || student?.classId || '-'],
    ...(items ? [] : [['Fee Head', payment?.feeType || '-']]),
    ...(payment?.term ? [['Term', payment.term]] : []),
    ['Payment Method', (payment?.method || '-').replace('_', ' ').toUpperCase()],
    ...(payment?.reference ? [['Reference / Txn ID', payment.reference]] : []),
    ['Date Paid', paidDate.toLocaleDateString()],
  ];
  rows.forEach(([label, value]) => {
    docPdf.setTextColor(...pal.mutedText);
    docPdf.text(`${label}:`, margin, y);
    docPdf.setTextColor(...pal.bodyText);
    docPdf.text(String(value), margin + 150, y);
    y += 18;
  });

  y += 10;

  // ---- Itemized lines (only for a combined/miscellaneous bill) ----
  if (items) {
    docPdf.setDrawColor(...pal.line);
    docPdf.line(margin, y, pageWidth - margin, y);
    y += 18;
    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(10);
    docPdf.setTextColor(...pal.mutedText);
    docPdf.text('DESCRIPTION', margin, y);
    docPdf.text('AMOUNT', pageWidth - margin, y, { align: 'right' });
    y += 14;
    docPdf.setDrawColor(...pal.line);
    docPdf.line(margin, y, pageWidth - margin, y);
    y += 16;
    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(10.5);
    items.forEach((it) => {
      docPdf.setTextColor(...pal.bodyText);
      docPdf.text(String(it.name || 'Item'), margin, y);
      docPdf.text(`Rs. ${Number(it.amount || 0).toLocaleString('en-IN')}`, pageWidth - margin, y, { align: 'right' });
      y += 18;
    });
    y += 8;
  }

  // ---- Amount block ----
  docPdf.setFillColor(...pal.headerBg);
  docPdf.rect(margin, y, pageWidth - margin * 2, 46, 'F');
  docPdf.setTextColor(...pal.headerText);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(11);
  docPdf.text(items ? 'TOTAL PAID' : 'AMOUNT PAID', margin + 14, y + 28);
  docPdf.setFontSize(20);
  docPdf.text(`Rs. ${Number(payment?.amount || 0).toLocaleString('en-IN')}`, pageWidth - margin - 14, y + 30, { align: 'right' });
  y += 46 + 26;

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(9.5);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text(
    payment?.method === 'online'
      ? 'This payment was made online and confirmed by the payment gateway. It is a locked, unmodifiable record.'
      : 'This payment was recorded by the school office.',
    margin, y
  );
  y += 22;

  // ---- Fee status (total / paid / due, due in orange or red if overdue) —
  // skipped entirely for combined/miscellaneous bills. ----
  const validSummaries = (!items && Array.isArray(summaries)) ? summaries.filter(Boolean) : [];
  if (validSummaries.length > 0) {
    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(11);
    docPdf.setTextColor(...pal.bodyText);
    docPdf.text('Fee Status', margin, y);
    y += 16;
    docPdf.setDrawColor(...pal.line);
    docPdf.line(margin, y, pageWidth - margin, y);
    y += 16;

    docPdf.setFont('helvetica', 'bold');
    docPdf.setFontSize(8.5);
    docPdf.setTextColor(...pal.mutedText);
    docPdf.text('HEAD', margin, y);
    docPdf.text('TOTAL', margin + 250, y);
    docPdf.text('PAID', margin + 340, y);
    docPdf.text('DUE', pageWidth - margin, y, { align: 'right' });
    y += 8;
    docPdf.setDrawColor(...pal.line);
    docPdf.line(margin, y, pageWidth - margin, y);
    y += 16;

    docPdf.setFont('helvetica', 'normal');
    docPdf.setFontSize(10);
    validSummaries.forEach((s) => {
      docPdf.setTextColor(...pal.bodyText);
      docPdf.text(String(s.label || 'Fee'), margin, y);
      docPdf.text(`Rs. ${Number(s.total || 0).toLocaleString('en-IN')}`, margin + 250, y);
      docPdf.text(`Rs. ${Number(s.paid || 0).toLocaleString('en-IN')}`, margin + 340, y);
      const due = Number(s.due || 0);
      docPdf.setFont('helvetica', 'bold');
      if (due > 0) {
        docPdf.setTextColor(...(s.isOverdue ? pal.overdue : pal.due));
        docPdf.text(`Rs. ${due.toLocaleString('en-IN')}${s.isOverdue ? ' (Overdue)' : ''}`, pageWidth - margin, y, { align: 'right' });
      } else {
        docPdf.setTextColor(...pal.mutedText);
        docPdf.text('Paid up', pageWidth - margin, y, { align: 'right' });
      }
      docPdf.setFont('helvetica', 'normal');
      y += 18;
    });
    y += 4;
  }

  // ---- Footer / branding ----
  if (logo) docPdf.addImage(logo, 'PNG', margin, pageHeight - 58, 16, 16);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text(
    'This is a system-generated receipt and does not require a physical signature.',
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
  const fileName = `Receipt_${(student?.name || 'student').replace(/\s+/g, '_')}_${paidDate.toISOString().slice(0, 10)}_${modeTag}.pdf`;
  docPdf.save(fileName);
}
