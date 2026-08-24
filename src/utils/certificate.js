import { jsPDF } from 'jspdf';
import { SCHOOL_NAME, BRAND_TAGLINE } from './constants';
import { getLogoDataUrl, paletteFor } from './pdfBranding';

const TYPE_LABELS = {
  bonafide: 'Bonafide Certificate',
  transfer: 'Transfer Certificate',
  character: 'Character Certificate',
  achievement: 'Certificate of Achievement',
};

const TYPE_BODY = {
  bonafide: (name, cls) => `This is to certify that ${name}, a student of ${cls}, is a bonafide student of this institution for the current academic session.`,
  transfer: (name, cls) => `This is to certify that ${name}, a student of ${cls}, has been granted a transfer from this institution. All dues have been cleared as per school records.`,
  character: (name, cls) => `This is to certify that ${name}, a student of ${cls}, has borne a good moral character during their time at this institution.`,
  achievement: (name, cls) => `This certificate is proudly awarded to ${name} of ${cls} in recognition of outstanding achievement and dedication.`,
};

/**
 * Generates a premium, A4-size (landscape), SparkEdge-branded certificate
 * PDF and triggers a download. Authorization (owner/admin issuing, or the
 * student downloading their own issued certificate) is the caller's
 * responsibility — this function only renders what it's given.
 *
 * @param {'color'|'bw'} colorMode
 */
export async function downloadCertificate({ student, certificate, className, colorMode = 'color' }) {
  const pal = paletteFor(colorMode);
  const logo = await getLogoDataUrl(colorMode).catch(() => null);

  const docPdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 40;

  // ---- Decorative border ----
  docPdf.setDrawColor(...pal.accentText);
  docPdf.setLineWidth(2.2);
  docPdf.rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2);
  docPdf.setLineWidth(0.7);
  docPdf.setDrawColor(...pal.line);
  docPdf.rect(margin + 10, margin + 10, pageWidth - (margin + 10) * 2, pageHeight - (margin + 10) * 2);

  // ---- Header: logo + school name ----
  const centerX = pageWidth / 2;
  if (logo) docPdf.addImage(logo, 'PNG', centerX - 26, margin + 26, 52, 52);
  docPdf.setTextColor(...pal.bodyText);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(22);
  docPdf.text(SCHOOL_NAME, centerX, margin + 100, { align: 'center' });
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(10.5);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text(BRAND_TAGLINE, centerX, margin + 118, { align: 'center' });

  // ---- Certificate title ----
  const type = certificate?.type || 'bonafide';
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(28);
  docPdf.setTextColor(...pal.accentText);
  docPdf.text((TYPE_LABELS[type] || 'Certificate').toUpperCase(), centerX, margin + 160, { align: 'center' });

  docPdf.setDrawColor(...pal.accentText);
  docPdf.setLineWidth(1.2);
  docPdf.line(centerX - 90, margin + 172, centerX + 90, margin + 172);

  // ---- Body text ----
  const bodyFn = TYPE_BODY[type] || TYPE_BODY.bonafide;
  const bodyText = bodyFn(student?.name || 'the student', className || student?.classId || '-');
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(13);
  docPdf.setTextColor(...pal.bodyText);
  const wrapped = docPdf.splitTextToSize(bodyText, pageWidth - margin * 2 - 140);
  docPdf.text(wrapped, centerX, margin + 220, { align: 'center' });

  let y = margin + 220 + wrapped.length * 18 + 20;
  if (certificate?.remarks) {
    docPdf.setFont('helvetica', 'italic');
    docPdf.setFontSize(11.5);
    docPdf.setTextColor(...pal.mutedText);
    const remarkWrapped = docPdf.splitTextToSize(`Remarks: ${certificate.remarks}`, pageWidth - margin * 2 - 160);
    docPdf.text(remarkWrapped, centerX, y, { align: 'center' });
    y += remarkWrapped.length * 15 + 10;
  }

  // ---- Footer: certificate no., date, signature lines ----
  const footerY = pageHeight - margin - 60;
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(10);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text(`Certificate No: ${certificate?.certificateNumber || '-'}`, margin + 30, footerY);
  docPdf.text(
    `Issued: ${certificate?.issuedAt ? new Date(certificate.issuedAt).toLocaleDateString() : '-'}`,
    margin + 30,
    footerY + 16
  );

  docPdf.setDrawColor(...pal.line);
  docPdf.line(pageWidth - margin - 200, footerY + 10, pageWidth - margin - 30, footerY + 10);
  docPdf.setFontSize(10);
  docPdf.text('Authorized Signatory', pageWidth - margin - 200, footerY + 24);

  // ---- Brand strip ----
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(9);
  docPdf.setTextColor(...pal.accentText);
  docPdf.text(`⚡ ${BRAND_TAGLINE}`, centerX, pageHeight - margin - 16, { align: 'center' });
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(7.5);
  docPdf.setTextColor(...pal.mutedText);
  docPdf.text(
    'A4 (landscape) · ' + (colorMode === 'bw' ? 'Black & White copy' : 'Colour copy'),
    centerX,
    pageHeight - margin - 4,
    { align: 'center' }
  );

  const modeTag = colorMode === 'bw' ? 'BW' : 'Colour';
  const fileName = `Certificate_${(student?.name || 'student').replace(/\s+/g, '_')}_${type}_${modeTag}.pdf`;
  docPdf.save(fileName);
}
