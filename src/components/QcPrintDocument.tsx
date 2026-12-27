import React, { useMemo, useState } from 'react';
import { ArrowLeft, Download, Loader2, Printer } from 'lucide-react';
import { formatRupiah } from '../data/packages';
import { downloadQcPdf, resolvePackageDetails } from '../utils/generateQcPdf';
import { SubmissionRecord } from '../types';

interface QcPrintDocumentProps {
  record: SubmissionRecord;
  officerName: string;
  officerEmail: string;
  onClose: () => void;
  onShowToast?: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export const QcPrintDocument: React.FC<QcPrintDocumentProps> = ({
  record,
  officerName,
  officerEmail,
  onClose,
  onShowToast,
}) => {
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const pkgInfo = useMemo(
    () => resolvePackageDetails(record.selectedPackage),
    [record.selectedPackage]
  );

  const printDate = useMemo(() => {
    return new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const printTimestamp = useMemo(() => {
    return new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }, []);

  const handleDownloadPdf = () => {
    setGeneratingPdf(true);
    try {
      const filename = downloadQcPdf(record, officerName, officerEmail);
      onShowToast?.(`File PDF ${filename} berhasil diunduh.`, 'success');
    } catch (err) {
      console.error('PDF generation failed:', err);
      onShowToast?.('Gagal membuat file PDF. Silakan coba kembali.', 'error');
    } finally {
      window.setTimeout(() => setGeneratingPdf(false), 300);
    }
  };

  const handlePrint = () => {
    const previousTitle = document.title;
    document.title = `Berita-Acara-QC-${record.referenceCode || 'ASTINet'}`;
    try {
      window.print();
    } catch {
      onShowToast?.(
        'Dialog cetak browser diblokir di mode pratinjau. Gunakan tombol Unduh PDF.',
        'info'
      );
    }
    window.setTimeout(() => {
      document.title = previousTitle;
    }, 500);
  };

  return (
    <div className="bg-slate-100 min-h-[calc(100vh-4rem)] py-8 px-4 sm:px-6 print:bg-white print:min-h-0 print:p-0">
      {/* Screen-only Action Toolbar */}
      <div className="max-w-[800px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Dasbor QC
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
          <button
            type="button"
            disabled={generatingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {generatingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {generatingPdf ? 'Membuat PDF...' : 'Unduh PDF'}
          </button>
        </div>
      </div>

      {/* Formal A4 Printable Sheet */}
      <article className="qc-print-sheet max-w-[800px] mx-auto bg-white text-slate-900 border border-slate-200 rounded-xl p-8 sm:p-12 shadow-sm print:max-w-none print:border-0 print:rounded-none print:shadow-none print:p-0">
        {/* Letterhead / Header */}
        <header className="pb-6 mb-7 border-b-2 border-slate-900 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-lg">
            <div className="font-display text-xs font-semibold text-blue-800 tracking-wide uppercase mb-1">
              ASTINet · Access Service To Internet · PT Telkom Indonesia
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              Berita Acara Quality Control (QC) &amp; Ringkasan Penawaran Layanan ASTINet
            </h1>
          </div>
          <div className="sm:text-right text-xs text-slate-600 shrink-0 space-y-1">
            <div>
              <span className="text-slate-500">Kode Referensi:</span>{' '}
              <span className="font-mono font-semibold text-slate-900">
                {record.referenceCode || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Tanggal Cetak:</span>{' '}
              <span className="font-medium text-slate-900">{printDate}</span>
            </div>
            <div className="font-mono text-[11px] text-slate-500 tabular-nums">
              Pukul {printTimestamp} WIB
            </div>
          </div>
        </header>

        {/* Intro sentence */}
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed mb-7">
          Dokumen ini merupakan ringkasan resmi verifikasi berkas awal (Quality Control) sekaligus
          draf penawaran layanan internet dedicated <strong>ASTINet</strong> sebelum diteruskan
          kepada perusahaan mitra maupun tim teknis pusat untuk proses survei dan instalasi.
        </p>

        {/* Section 1: Identitas Perusahaan Mitra */}
        <section className="mb-7">
          <h2 className="font-display text-sm font-bold text-slate-900 pb-2 mb-3 border-b border-slate-300">
            1. Identitas Perusahaan Mitra
          </h2>
          <table className="w-full text-sm border-collapse">
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 pr-4 text-slate-600 w-[34%] align-top">Nama Perusahaan</td>
                <td className="py-2.5 font-semibold text-slate-900 align-top">
                  {record.companyName}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-slate-600 align-top">Nama PIC</td>
                <td className="py-2.5 text-slate-900 align-top">{record.picName}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-slate-600 align-top">No. WhatsApp</td>
                <td className="py-2.5 font-mono text-slate-900 tabular-nums align-top">
                  {record.whatsappNumber}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-slate-600 align-top">Alamat Pemasangan</td>
                <td className="py-2.5 text-slate-900 leading-relaxed align-top">
                  {record.installationAddress}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-slate-600 align-top">Jenis Pengajuan</td>
                <td className="py-2.5 font-medium text-slate-900 align-top">
                  {record.requestType}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-slate-600 align-top">Status Verifikasi QC</td>
                <td className="py-2.5 font-semibold text-slate-900 align-top">{record.status}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Section 2: Detail Paket & Kalkulasi Bandwidth */}
        <section className="mb-7">
          <h2 className="font-display text-sm font-bold text-slate-900 pb-2 mb-3 border-b border-slate-300">
            2. Detail Paket &amp; Kalkulasi Bandwidth
          </h2>
          <table className="w-full text-sm border border-slate-300 border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-300 text-xs font-semibold text-slate-700">
                <th className="py-2.5 px-3.5 text-left w-[40%]">Parameter Layanan</th>
                <th className="py-2.5 px-3.5 text-left">Keterangan / Spesifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">Paket ASTINet Terpilih</td>
                <td className="py-2.5 px-3.5 font-semibold text-slate-900">{pkgInfo.name}</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">Rasio Bandwidth</td>
                <td className="py-2.5 px-3.5 font-medium text-slate-900">{pkgInfo.ratio}</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">Kecepatan Download / Upload</td>
                <td className="py-2.5 px-3.5 font-mono text-slate-900 tabular-nums">
                  {pkgInfo.downloadLabel} / {pkgInfo.uploadLabel}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">Estimasi Kebutuhan Bandwidth</td>
                <td className="py-2.5 px-3.5 text-slate-900">
                  {record.estimatedMbps ? (
                    <span className="font-mono font-semibold tabular-nums">
                      {record.estimatedMbps} Mbps
                    </span>
                  ) : (
                    <span className="text-slate-500">Belum dilampirkan dari kalkulator</span>
                  )}
                  {record.deviceCount ? (
                    <span className="text-xs text-slate-600 ml-1.5">
                      ({record.deviceCount} perangkat
                      {record.activityProfile ? ` · ${record.activityProfile}` : ''})
                    </span>
                  ) : null}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">SLA &amp; IP Address</td>
                <td className="py-2.5 px-3.5 text-slate-900">
                  {pkgInfo.sla} · {pkgInfo.ipAddress}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">Estimasi Upload File 1 GB</td>
                <td className="py-2.5 px-3.5 font-mono text-slate-900 tabular-nums">
                  ± {pkgInfo.upload1GbLabel}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3.5 text-slate-600">Promo / Ketentuan Awal</td>
                <td className="py-2.5 px-3.5 text-slate-800">{pkgInfo.promo}</td>
              </tr>
              <tr className="bg-blue-50/70">
                <td className="py-3 px-3.5 font-semibold text-slate-900">
                  Estimasi Biaya Bulanan
                </td>
                <td className="py-3 px-3.5 font-mono text-base font-bold text-blue-900 tabular-nums">
                  {formatRupiah(pkgInfo.monthlyPrice)}{' '}
                  <span className="text-xs font-normal text-slate-600">/ bulan (est. belum PPN)</span>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-[11px] text-slate-500 mt-2">
            Estimasi biaya instalasi awal:{' '}
            {pkgInfo.installationFee === 0
              ? 'Gratis (sesuai promo aktif).'
              : `${formatRupiah(pkgInfo.installationFee)} (dapat disesuaikan berdasarkan hasil survei jaringan dan promo kontrak).`}
          </p>
        </section>

        {/* Section 3: Catatan Quality Control */}
        <section className="mb-8">
          <h2 className="font-display text-sm font-bold text-slate-900 pb-2 mb-3 border-b border-slate-300">
            3. Catatan Hasil Verifikasi Quality Control
          </h2>
          <div className="border border-slate-300 rounded-md p-3.5 min-h-[72px] text-sm text-slate-800 leading-relaxed bg-slate-50/40">
            {record.adminNotes && record.adminNotes.trim().length > 0
              ? record.adminNotes
              : 'Seluruh kelengkapan data administrasi mitra telah diperiksa awal. Menunggu tindak lanjut survei ketersediaan port fiber dan jadwal aktivasi dari tim teknis.'}
          </div>
        </section>

        {/* Section 4: Kolom Pengesahan */}
        <section className="pt-2 break-inside-avoid">
          <h2 className="font-display text-sm font-bold text-slate-900 pb-2 mb-5 border-b border-slate-300">
            4. Pengesahan Dokumen
          </h2>
          <div className="grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="text-xs text-slate-600 mb-1">Diterima / Disetujui oleh,</p>
              <p className="font-semibold text-slate-900 mb-20">Perwakilan Perusahaan Mitra</p>
              <div className="border-b border-slate-400 pb-1 font-medium text-slate-900">
                {record.picName}
              </div>
              <div className="text-xs text-slate-500 mt-1">{record.companyName}</div>
            </div>

            <div>
              <p className="text-xs text-slate-600 mb-1">Diperiksa &amp; Disahkan oleh,</p>
              <p className="font-semibold text-slate-900 mb-20">Petugas Quality Control</p>
              <div className="border-b border-slate-400 pb-1 font-medium text-slate-900">
                {officerName}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono">{officerEmail}</div>
            </div>
          </div>
        </section>

        {/* Quiet Document Footer */}
        <footer className="mt-10 pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Dokumen Ringkasan QC &amp; Draf Penawaran ASTINet Telkom</span>
          <span className="font-mono">{record.referenceCode || 'DRAFT'} · {printDate}</span>
        </footer>
      </article>
    </div>
  );
};
