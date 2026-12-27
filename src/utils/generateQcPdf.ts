import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  INTERNET_PACKAGES,
  calculateSpeedSimulation,
  formatRupiah,
} from '../data/packages';
import { SubmissionRecord } from '../types';

export interface ResolvedPackageDetails {
  name: string;
  ratio: string;
  downloadLabel: string;
  uploadLabel: string;
  sla: string;
  ipAddress: string;
  promo: string;
  monthlyPrice: number;
  installationFee: number;
  upload1GbLabel: string;
}

export function resolvePackageDetails(pkgName: string): ResolvedPackageDetails {
  const exact = INTERNET_PACKAGES.find((p) => p.name === pkgName);
  if (exact) {
    const sim = calculateSpeedSimulation(exact);
    return {
      name: exact.name,
      ratio: exact.ratio,
      downloadLabel: `${sim.downloadMbps.toLocaleString('id-ID')} Mbps`,
      uploadLabel: `${sim.uploadMbps.toLocaleString('id-ID')} Mbps`,
      sla: exact.sla,
      ipAddress: exact.ipAddress,
      promo: exact.promo,
      monthlyPrice: exact.monthlyPrice,
      installationFee: exact.installationFee,
      upload1GbLabel: sim.uploadTimeLabel,
    };
  }

  // Safe fallback for legacy package names stored before ASTINet rename
  if (pkgName.includes('Hemat')) {
    return {
      name: pkgName,
      ratio: '1:2 Asymmetric',
      downloadLabel: '50 Mbps',
      uploadLabel: '25 Mbps',
      sla: '98,5%',
      ipAddress: 'Dynamic IPv4',
      promo: 'Sesuai kontrak berjalan',
      monthlyPrice: 650000,
      installationFee: 500000,
      upload1GbLabel: '5 menit 28 detik',
    };
  }
  if (pkgName.includes('Pro')) {
    return {
      name: pkgName,
      ratio: '1:1 Broadband Bisnis',
      downloadLabel: '100 Mbps',
      uploadLabel: '100 Mbps',
      sla: '99,2%',
      ipAddress: '1 IP Statis Opsional',
      promo: 'Sesuai kontrak berjalan',
      monthlyPrice: 1250000,
      installationFee: 750000,
      upload1GbLabel: '1 menit 22 detik',
    };
  }

  return {
    name: pkgName,
    ratio: 'Dedicated 1:1',
    downloadLabel: '200 Mbps',
    uploadLabel: '200 Mbps',
    sla: '99,9%',
    ipAddress: 'IP Public Static',
    promo: 'Sesuai verifikasi teknis',
    monthlyPrice: 3800000,
    installationFee: 0,
    upload1GbLabel: '41 detik',
  };
}

function sanitizePdfText(text: string): string {
  // Replace non-ASCII em-dash/middle-dot with Helvetica-safe characters inside jsPDF standard fonts
  return text
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u00b7/g, '|')
    .replace(/\u00b1/g, '+/-')
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2018|\u2019/g, "'");
}

function getLastTableFinalY(doc: jsPDF, fallback: number): number {
  const rec = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return typeof rec.lastAutoTable?.finalY === 'number' ? rec.lastAutoTable.finalY : fallback;
}

export function downloadQcPdf(
  record: SubmissionRecord,
  officerName: string,
  officerEmail: string
): string {
  const pkgInfo = resolvePackageDetails(record.selectedPackage);
  const now = new Date();
  const printDate = now.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const printTime = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  let y = 18;

  // Brand kicker
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 64, 175); // blue-800
  doc.text('ASTINet  |  Access Service To Internet  |  PT Telkom Indonesia', marginX, y);

  // Right-aligned reference metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Kode Referensi: ${sanitizePdfText(record.referenceCode || '-')}`, pageWidth - marginX, y, {
    align: 'right',
  });
  doc.text(`Tanggal Cetak: ${printDate}`, pageWidth - marginX, y + 4.5, { align: 'right' });
  doc.text(`Pukul ${printTime} WIB`, pageWidth - marginX, y + 9, { align: 'right' });

  // Main Document Title
  y += 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(
    'Berita Acara Quality Control (QC) & Ringkasan Penawaran Layanan ASTINet',
    contentWidth - 54
  );
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 6.2 + 3.5;

  // Strong header rule
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 7;

  // Intro paragraph
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(51, 65, 85);
  const introText =
    'Dokumen ini merupakan ringkasan resmi verifikasi berkas awal (Quality Control) sekaligus draf penawaran layanan internet dedicated ASTINet sebelum diteruskan kepada perusahaan mitra maupun tim teknis pusat untuk proses survei dan instalasi.';
  const introLines = doc.splitTextToSize(introText, contentWidth);
  doc.text(introLines, marginX, y);
  y += introLines.length * 4.5 + 6;

  // Section 1: Identitas Perusahaan Mitra
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Identitas Perusahaan Mitra', marginX, y);
  y += 2.2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 9.2,
      cellPadding: { top: 2.6, bottom: 2.6, left: 1.5, right: 3 },
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.25 },
    },
    columnStyles: {
      0: { cellWidth: 54, textColor: [71, 85, 105], fontStyle: 'normal' },
      1: { cellWidth: contentWidth - 54, fontStyle: 'normal' },
    },
    body: [
      ['Nama Perusahaan', { content: sanitizePdfText(record.companyName), styles: { fontStyle: 'bold' } }],
      ['Nama PIC', sanitizePdfText(record.picName)],
      ['No. WhatsApp', sanitizePdfText(record.whatsappNumber)],
      ['Alamat Pemasangan', sanitizePdfText(record.installationAddress)],
      ['Jenis Pengajuan', sanitizePdfText(record.requestType)],
      ['Status Verifikasi QC', { content: sanitizePdfText(record.status), styles: { fontStyle: 'bold' } }],
    ],
  });

  y = getLastTableFinalY(doc, y + 40) + 9;

  // Section 2: Detail Paket & Kalkulasi Bandwidth
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Detail Paket & Kalkulasi Bandwidth', marginX, y);
  y += 2.2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 3;

  const estBandwidthText = record.estimatedMbps
    ? `${record.estimatedMbps} Mbps${
        record.deviceCount
          ? ` (${record.deviceCount} perangkat${
              record.activityProfile ? ` | ${sanitizePdfText(record.activityProfile)}` : ''
            })`
          : ''
      }`
    : 'Belum dilampirkan dari kalkulator';

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    head: [['Parameter Layanan', 'Keterangan / Spesifikasi']],
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.6,
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      cellPadding: { top: 2.8, bottom: 2.8, left: 3.5, right: 3.5 },
    },
    styles: {
      font: 'helvetica',
      fontSize: 9.1,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      cellPadding: { top: 2.7, bottom: 2.7, left: 3.5, right: 3.5 },
    },
    columnStyles: {
      0: { cellWidth: 66, textColor: [71, 85, 105] },
      1: { cellWidth: contentWidth - 66 },
    },
    body: [
      ['Paket ASTINet Terpilih', { content: sanitizePdfText(pkgInfo.name), styles: { fontStyle: 'bold' } }],
      ['Rasio Bandwidth', sanitizePdfText(pkgInfo.ratio)],
      ['Kecepatan Download / Upload', `${pkgInfo.downloadLabel} / ${pkgInfo.uploadLabel}`],
      ['Estimasi Kebutuhan Bandwidth', estBandwidthText],
      ['SLA & IP Address', `${pkgInfo.sla} | ${sanitizePdfText(pkgInfo.ipAddress)}`],
      ['Estimasi Upload File 1 GB', `+/- ${pkgInfo.upload1GbLabel}`],
      ['Promo / Ketentuan Awal', sanitizePdfText(pkgInfo.promo)],
      [
        {
          content: 'Estimasi Biaya Bulanan',
          styles: { fillColor: [239, 246, 255], fontStyle: 'bold', textColor: [15, 23, 42] },
        },
        {
          content: `${sanitizePdfText(formatRupiah(pkgInfo.monthlyPrice))} / bulan (est. belum PPN)`,
          styles: { fillColor: [239, 246, 255], fontStyle: 'bold', textColor: [30, 58, 138], fontSize: 10 },
        },
      ],
    ],
  });

  y = getLastTableFinalY(doc, y + 60) + 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const installNote =
    pkgInfo.installationFee === 0
      ? 'Estimasi biaya instalasi awal: Gratis (sesuai promo aktif).'
      : `Estimasi biaya instalasi awal: ${sanitizePdfText(
          formatRupiah(pkgInfo.installationFee)
        )} (dapat disesuaikan berdasarkan hasil survei jaringan dan promo kontrak).`;
  const installLines = doc.splitTextToSize(installNote, contentWidth);
  doc.text(installLines, marginX, y);
  y += installLines.length * 4 + 7;

  // Section 3: Catatan Hasil Verifikasi QC
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Catatan Hasil Verifikasi Quality Control', marginX, y);
  y += 2.2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  const qcNoteText =
    record.adminNotes && record.adminNotes.trim().length > 0
      ? sanitizePdfText(record.adminNotes.trim())
      : 'Seluruh kelengkapan data administrasi mitra telah diperiksa awal. Menunggu tindak lanjut survei ketersediaan port fiber dan jadwal aktivasi dari tim teknis.';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const noteLines = doc.splitTextToSize(qcNoteText, contentWidth - 7);
  const noteBoxHeight = Math.max(20, noteLines.length * 4.5 + 8);

  if (y + noteBoxHeight + 65 > pageHeight - 16) {
    doc.addPage();
    y = 20;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, noteBoxHeight, 1.5, 1.5, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.text(noteLines, marginX + 3.5, y + 6);
  y += noteBoxHeight + 11;

  // Section 4: Pengesahan Dokumen
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Pengesahan Dokumen', marginX, y);
  y += 2.2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 7;

  const colGap = 18;
  const colWidth = (contentWidth - colGap) / 2;
  const rightColX = marginX + colWidth + colGap;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Diterima / Disetujui oleh,', marginX, y);
  doc.text('Diperiksa & Disahkan oleh,', rightColX, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Perwakilan Perusahaan Mitra', marginX, y + 5);
  doc.text('Petugas Quality Control', rightColX, y + 5);

  const signLineY = y + 30;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(marginX, signLineY, marginX + colWidth, signLineY);
  doc.line(rightColX, signLineY, rightColX + colWidth, signLineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(record.picName), marginX, signLineY + 5);
  doc.text(sanitizePdfText(officerName), rightColX, signLineY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(sanitizePdfText(record.companyName), marginX, signLineY + 9.5);
  doc.text(sanitizePdfText(officerEmail), rightColX, signLineY + 9.5);

  // Quiet Footer
  const footerY = pageHeight - 12;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.line(marginX, footerY - 4, pageWidth - marginX, footerY - 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Dokumen Ringkasan QC & Draf Penawaran ASTINet Telkom', marginX, footerY);
  doc.text(`${sanitizePdfText(record.referenceCode || 'DRAFT')}  |  ${printDate}`, pageWidth - marginX, footerY, {
    align: 'right',
  });

  const safeRef = (record.referenceCode || 'ASTINet').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `Berita-Acara-QC-${safeRef}.pdf`;
  doc.save(filename);
  return filename;
}
