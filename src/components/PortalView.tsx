import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calculator,
  Check,
  CheckCircle2,
  Building2,
  Upload,
  Wifi,
  Server,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ACTIVITY_PROFILES,
  ASTINET_FEATURES,
  HERO_IMAGE_URL,
  INTERNET_PACKAGES,
  calculateSpeedSimulation,
  formatRupiah,
  getPackageByName,
  recommendPackage,
} from '../data/packages';
import {
  ActivityProfileId,
  FIELD_LIMITS,
  PackageName,
  RequestType,
  WHATSAPP_PATTERN,
} from '../types';

interface PortalViewProps {
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
  onOpenResearch: () => void;
}

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  kind?: 'hero' | 'plan';
}

const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className,
  fallbackTitle,
  kind = 'plan',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200 text-slate-600 p-6 ${className ?? ''}`}
      >
        {kind === 'hero' ? (
          <Building2 className="w-10 h-10 text-blue-800/70 mb-2" />
        ) : (
          <Wifi className="w-8 h-8 text-blue-800/70 mb-2" />
        )}
        <span className="text-xs font-medium text-center">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

function generateReferenceCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `NFB-${suffix}`;
}

export const PortalView: React.FC<PortalViewProps> = ({
  onShowToast,
  onOpenResearch,
}) => {
  // Calculator state
  const [deviceCount, setDeviceCount] = useState<number>(12);
  const [activityId, setActivityId] = useState<ActivityProfileId>('videoconf');

  // Form state
  const [companyName, setCompanyName] = useState('');
  const [picName, setPicName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [installationAddress, setInstallationAddress] = useState('');
  const [requestType, setRequestType] = useState<RequestType>('Pasang Baru');
  const [selectedPackage, setSelectedPackage] = useState<PackageName>('ASTINet Fit — Dedicated 1:2');

  // Metadata carried from calculator if user clicks "Pilih Paket Ini"
  const [calcMeta, setCalcMeta] = useState<{
    estimatedMbps: number;
    deviceCount: number;
    activityProfile: string;
  } | null>(null);

  // Submission status
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{
    referenceCode: string;
    companyName: string;
    selectedPackage: PackageName;
    requestType: RequestType;
  } | null>(null);

  const selectedActivity = useMemo(
    () => ACTIVITY_PROFILES.find((a) => a.id === activityId) ?? ACTIVITY_PROFILES[1],
    [activityId]
  );

  const safeDevices = Math.max(1, Math.min(1000, Number.isFinite(deviceCount) ? deviceCount : 1));
  const totalEstimatedMbps = safeDevices * selectedActivity.mbpsPerDevice;
  const recommendation = useMemo(
    () => recommendPackage(totalEstimatedMbps),
    [totalEstimatedMbps]
  );

  const speedSim = useMemo(
    () => calculateSpeedSimulation(recommendation.pkg),
    [recommendation.pkg]
  );

  const selectedPkgInfo = useMemo(
    () => getPackageByName(selectedPackage),
    [selectedPackage]
  );

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectPackageFromCard = (pkgName: PackageName) => {
    setSelectedPackage(pkgName);
    setCalcMeta(null);
    setSubmittedRef(null);
    onShowToast(`${pkgName} dipilih pada formulir pengajuan.`, 'info');
    scrollToSection('ajukan-layanan');
  };

  const handleSelectRecommendedPackage = () => {
    setSelectedPackage(recommendation.pkg.name);
    setCalcMeta({
      estimatedMbps: totalEstimatedMbps,
      deviceCount: safeDevices,
      activityProfile: `${selectedActivity.label} (${selectedActivity.mbpsPerDevice} Mbps/perangkat)`,
    });
    setSubmittedRef(null);
    onShowToast(
      `${recommendation.pkg.name} otomatis diisikan berdasarkan estimasi ${totalEstimatedMbps} Mbps.`,
      'success'
    );
    scrollToSection('ajukan-layanan');
  };

  const handleSubmitForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const trimmedCompany = companyName.trim();
    const trimmedPic = picName.trim();
    const trimmedWa = whatsappNumber.trim();
    const trimmedAddress = installationAddress.trim();

    if (trimmedCompany.length < FIELD_LIMITS.companyName.min) {
      setFormError('Nama perusahaan minimal terdiri dari 2 karakter.');
      return;
    }
    if (trimmedPic.length < FIELD_LIMITS.picName.min) {
      setFormError('Nama PIC minimal terdiri dari 2 karakter.');
      return;
    }
    if (!WHATSAPP_PATTERN.test(trimmedWa)) {
      setFormError('Format nomor WhatsApp tidak valid. Gunakan angka seperti 081234567890.');
      return;
    }
    if (trimmedAddress.length < FIELD_LIMITS.installationAddress.min) {
      setFormError('Mohon isi alamat pemasangan lengkap minimal 10 karakter untuk verifikasi QC.');
      return;
    }

    const referenceCode = generateReferenceCode();
    const docId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const payload: Record<string, unknown> = {
      companyName: trimmedCompany.slice(0, FIELD_LIMITS.companyName.max),
      picName: trimmedPic.slice(0, FIELD_LIMITS.picName.max),
      whatsappNumber: trimmedWa.slice(0, FIELD_LIMITS.whatsappNumber.max),
      installationAddress: trimmedAddress.slice(0, FIELD_LIMITS.installationAddress.max),
      requestType,
      selectedPackage,
      status: 'Menunggu QC',
      adminNotes: '',
      referenceCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (calcMeta) {
      payload.estimatedMbps = Math.round(calcMeta.estimatedMbps);
      payload.deviceCount = Math.round(calcMeta.deviceCount);
      payload.activityProfile = calcMeta.activityProfile.slice(0, FIELD_LIMITS.activityProfile.max);
    }

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'submissions', docId), payload);
      setSubmittedRef({
        referenceCode,
        companyName: trimmedCompany,
        selectedPackage,
        requestType,
      });
      setCompanyName('');
      setPicName('');
      setWhatsappNumber('');
      setInstallationAddress('');
      setCalcMeta(null);
      onShowToast(`Pengajuan ${referenceCode} berhasil disimpan untuk verifikasi QC.`, 'success');
    } catch (err) {
      console.error('Submission write failed:', err);
      let userMessage = 'Gagal mengirim pengajuan ke database cloud. Silakan coba kembali.';
      try {
        handleFirestoreError(err, OperationType.CREATE, `submissions/${docId}`);
      } catch (wrappedErr) {
        const msg = wrappedErr instanceof Error ? wrappedErr.message : '';
        if (msg.includes('Quota exceeded')) {
          userMessage = 'Kuota database harian sementara habis. Silakan coba kembali besok.';
        } else if (msg.includes('permission-denied') || msg.includes('Missing or insufficient')) {
          userMessage = 'Data tidak lolos validasi keamanan database. Periksa kembali seluruh kolom isian.';
        }
      }
      setFormError(userMessage);
      onShowToast(userMessage, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Percentage bar scale capped visually at 240 Mbps for clean representation
  const gaugeMaxMbps = 240;
  const gaugePct = Math.min(100, Math.max(4, Math.round((totalEstimatedMbps / gaugeMaxMbps) * 100)));

  return (
    <div>
      {/* 1. Hero Section */}
      <section id="beranda" className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-blue-800 mb-3">
                Access Service To Internet · PT Telkom Indonesia
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 leading-[1.12] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.35rem)', textWrap: 'balance' }}
              >
                ASTINet, internet dedicated eksklusif untuk bisnis dan korporasi
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
                Layanan internet dedicated dari PT Telkom Indonesia yang menyediakan jalur koneksi
                eksklusif (tidak dibagi dengan pelanggan lain) dengan rasio bandwidth umumnya 1:1
                untuk menjaga kestabilan operasional perusahaan.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => scrollToSection('kalkulator')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Calculator className="w-4 h-4" />
                  Hitung Estimasi Bandwidth
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('katalog')}
                  className="inline-flex items-center gap-1.5 px-3 py-3 text-sm font-medium text-slate-700 hover:text-blue-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Lihat Katalog Paket
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/10] lg:aspect-auto lg:h-full">
                <ImageWithFallback
                  src={HERO_IMAGE_URL}
                  alt="Ruang kerja perusahaan modern dengan konektivitas fiber optik ASTINet Telkom"
                  fallbackTitle="ASTINet — Access Service To Internet Telkom"
                  kind="hero"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-column quantitative strip below the hero split */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Rasio 1:1
              </div>
              <div className="text-sm text-slate-600 mt-1">Bandwidth dedicated tidak dibagi</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                IP Static
              </div>
              <div className="text-sm text-slate-600 mt-1">Server internal, VPN &amp; cloud</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                MRTG 24/7
              </div>
              <div className="text-sm text-slate-600 mt-1">SLA tinggi &amp; pantauan trafik</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Support 24/7
              </div>
              <div className="text-sm text-slate-600 mt-1">Penanganan gangguan prioritas</div>
            </div>
          </div>
        </div>
      </section>

      {/* Fitur Utama ASTINet */}
      <section aria-labelledby="fitur-utama-heading" className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-medium text-blue-800 mb-2">Fitur Utama ASTINet</p>
            <h2
              id="fitur-utama-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
            >
              Dirancang untuk koneksi bisnis tanpa kompromi
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-8 pt-8 border-t border-slate-200">
            {ASTINET_FEATURES.map((feat) => (
              <div key={feat.number}>
                <div className="font-mono text-xs font-medium text-blue-800 mb-2">
                  {feat.number}.
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 mb-2">
                  {feat.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Katalog Produk & Tabel Perbandingan */}
      <section id="katalog" className="bg-slate-50 border-b border-slate-200 scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-blue-800 mb-2">01. Katalog Produk</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 mb-3">
              Pilihan varian layanan ASTINet
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Tiga varian koneksi dedicated Telkom Indonesia berdasarkan rasio bandwidth yang
              disesuaikan dengan skala perusahaan dan aktivitas trafik jaringan.
            </p>
          </div>

          {/* 3 Cards */}
          <div className="grid md:grid-cols-3 gap-6 lg:gap-8 mb-16">
            {INTERNET_PACKAGES.map((pkg) => (
              <article
                key={pkg.id}
                className={`bg-white rounded-xl overflow-hidden flex flex-col border transition-colors ${
                  pkg.featured ? 'border-blue-800 ring-1 ring-blue-800/15' : 'border-slate-200'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                  <ImageWithFallback
                    src={pkg.imageUrl}
                    alt={pkg.imageAlt}
                    fallbackTitle={pkg.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <div className="text-xs text-slate-500 mb-2">
                    <span>{pkg.segmentLabel}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{pkg.ratio}</span>
                    {pkg.featured && (
                      <>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="text-blue-800 font-semibold">Paling diminati</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
                    {pkg.name}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-5">
                    {pkg.tagline}
                  </p>

                  <div className="py-4 border-y border-slate-200 mb-5">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(pkg.monthlyPrice)}
                      </span>
                      <span className="text-xs text-slate-500">/ bulan</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 tabular-nums">
                      {pkg.downloadMbps.toLocaleString('id-ID')} Mbps download ·{' '}
                      {pkg.uploadMbps.toLocaleString('id-ID')} Mbps upload
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-700 mb-6 flex-1">
                    {pkg.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleSelectPackageFromCard(pkg.name)}
                    className={`w-full px-4 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      pkg.featured
                        ? 'bg-blue-800 text-white hover:bg-blue-900'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    Pilih Paket Ini
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Comparison Table */}
          <div>
            <div className="mb-5">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Tabel perbandingan spesifikasi
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Harga belum termasuk PPN 11% apabila berlaku. Promo dapat disesuaikan saat verifikasi QC.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <th className="py-3.5 px-5 text-xs font-semibold text-slate-600 w-[24%]">
                      Spesifikasi
                    </th>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <th
                        key={pkg.id}
                        className={`py-3.5 px-5 text-sm font-semibold w-[25.3%] ${
                          pkg.featured ? 'text-blue-800' : 'text-slate-900'
                        }`}
                      >
                        {pkg.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Kecepatan Download</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 font-mono tabular-nums text-slate-900">
                        {pkg.downloadMbps} Mbps
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Kecepatan Upload</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 font-mono tabular-nums text-slate-900">
                        {pkg.uploadMbps.toLocaleString('id-ID')} Mbps
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Rasio Bandwidth</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 text-slate-700">
                        {pkg.ratio}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Target Kapasitas</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 text-slate-700">
                        {pkg.recommendedFor}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Jaminan SLA</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 font-mono tabular-nums text-slate-900">
                        {pkg.sla}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Alamat IP</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 text-slate-700">
                        {pkg.ipAddress}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-5 font-medium text-slate-700">Promo Aktif</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td key={pkg.id} className="py-3.5 px-5 text-slate-700">
                        {pkg.promo}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td className="py-4 px-5 font-semibold text-slate-900">Harga Bulanan</td>
                    {INTERNET_PACKAGES.map((pkg) => (
                      <td
                        key={pkg.id}
                        className={`py-4 px-5 font-mono font-semibold tabular-nums ${
                          pkg.featured ? 'text-blue-800' : 'text-slate-900'
                        }`}
                      >
                        {formatRupiah(pkg.monthlyPrice)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Kalkulator Estimasi Bandwidth */}
      <section id="kalkulator" className="bg-white border-b border-slate-200 scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-medium text-blue-800 mb-2">02. Kalkulator Estimasi</p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 mb-3">
              Kalkulator kebutuhan bandwidth
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Masukkan jumlah perangkat atau karyawan yang terhubung bersamaan dan pilih jenis
              aktivitas utama untuk mendapatkan rekomendasi paket otomatis.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Inputs */}
            <div className="lg:col-span-7 space-y-8">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label
                    htmlFor="deviceCountInput"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Jumlah perangkat / karyawan aktif
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="deviceCountInput"
                      type="number"
                      min={1}
                      max={1000}
                      value={deviceCount}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setDeviceCount(Number.isNaN(val) ? 1 : Math.max(1, Math.min(1000, val)));
                      }}
                      className="w-20 px-3 py-1.5 text-right font-mono text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/30 focus:border-blue-800 tabular-nums"
                    />
                    <span className="text-sm text-slate-600">perangkat</span>
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="Geser jumlah perangkat aktif"
                  min={1}
                  max={80}
                  value={Math.min(80, safeDevices)}
                  onChange={(e) => setDeviceCount(parseInt(e.target.value, 10))}
                  className="w-full brand-slider cursor-pointer"
                />
                <div className="flex justify-between text-xs font-mono text-slate-500 mt-2 tabular-nums">
                  <span>1</span>
                  <span>20</span>
                  <span>40</span>
                  <span>60</span>
                  <span>80+</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-900 mb-3">
                  Jenis aktivitas utama
                </div>
                <div className="space-y-3" role="radiogroup" aria-label="Jenis aktivitas kerja">
                  {ACTIVITY_PROFILES.map((profile) => {
                    const isActive = profile.id === activityId;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => setActivityId(profile.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-blue-50/70 border-blue-800'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 mb-1">
                          <span className={`text-sm font-semibold ${isActive ? 'text-blue-900' : 'text-slate-900'}`}>
                            {profile.label}
                          </span>
                          <span className="font-mono text-xs font-semibold text-blue-800 tabular-nums whitespace-nowrap shrink-0">
                            {profile.mbpsPerDevice} Mbps / perangkat
                          </span>
                        </div>
                        <p className="text-sm text-slate-600">{profile.description}</p>
                        <p className="text-xs text-slate-500 mt-1">Contoh: {profile.examples}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Recommendation Output */}
            <div className="lg:col-span-5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8">
                <div className="text-xs text-slate-500 mb-1">Estimasi kebutuhan total</div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span
                    className="font-mono font-bold text-slate-900 tabular-nums"
                    style={{ fontSize: 'clamp(2.25rem, 3vw, 2.75rem)' }}
                  >
                    {totalEstimatedMbps}
                  </span>
                  <span className="text-base font-medium text-slate-600">Mbps</span>
                </div>
                <div className="text-xs font-mono text-slate-500 tabular-nums mb-5">
                  {safeDevices} perangkat × {selectedActivity.mbpsPerDevice} Mbps ({selectedActivity.label})
                </div>

                {/* Simple capacity threshold meter */}
                <div className="mb-6">
                  <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-800 rounded-full transition-all duration-200"
                      style={{ width: `${gaugePct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1.5 tabular-nums">
                    <span>0</span>
                    <span>50 Mbps (Lite)</span>
                    <span>100 Mbps (Fit)</span>
                    <span>200+ (1:1)</span>
                  </div>
                </div>

                {/* Visualisasi Simulasi Kecepatan (Download vs Upload) */}
                <div className="pt-5 border-t border-slate-200 mb-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Perbandingan kecepatan ({recommendation.pkg.ratio})
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      Kapasitas {speedSim.capacityMbps.toLocaleString('id-ID')} Mbps
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center gap-1 text-xs text-slate-600 mb-1">
                        <ArrowDown className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                        <span>Download</span>
                      </div>
                      <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mb-1.5">
                        {speedSim.downloadMbps.toLocaleString('id-ID')}{' '}
                        <span className="text-xs font-normal text-slate-500">Mbps</span>
                      </div>
                      <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-800 rounded-full transition-all duration-200"
                          style={{ width: '100%' }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        100% kapasitas paket
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 text-xs text-slate-600 mb-1">
                        <ArrowUp
                          className={`w-3.5 h-3.5 shrink-0 ${
                            speedSim.isSymmetric ? 'text-blue-800' : 'text-sky-600'
                          }`}
                        />
                        <span>Upload</span>
                      </div>
                      <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mb-1.5">
                        {speedSim.uploadMbps.toLocaleString('id-ID')}{' '}
                        <span className="text-xs font-normal text-slate-500">Mbps</span>
                      </div>
                      <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            speedSim.isSymmetric ? 'bg-blue-800' : 'bg-sky-600'
                          }`}
                          style={{ width: `${speedSim.uploadPercent}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {speedSim.uploadPercent}% · Rasio {speedSim.ratioLabel}
                      </div>
                    </div>
                  </div>

                  {/* Simulasi Waktu Upload File 1 GB (Callout Biru Lembut) */}
                  <div className="bg-blue-50 border border-blue-200/80 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                    <Upload className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
                    <p>
                      {speedSim.isSymmetric ? (
                        <>
                          Kecepatan upload simetris penuh! Upload file 1 GB selesai hanya dalam{' '}
                          <span className="font-mono font-semibold text-blue-900 tabular-nums">
                            {speedSim.uploadTimeLabel}
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          Simulasi Upload File 1 GB: Selesai dalam{' '}
                          <span className="font-mono font-semibold text-blue-900 tabular-nums">
                            {speedSim.uploadTimeLabel}
                          </span>{' '}
                          vs{' '}
                          <span className="font-mono font-semibold text-blue-900 tabular-nums">
                            {speedSim.symmetricTimeLabel}
                          </span>{' '}
                          pada ASTINet Dedicated 1:1.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-200">
                  <div className="text-xs text-blue-800 font-semibold mb-1">
                    Rekomendasi paket
                  </div>
                  <div className="font-display text-2xl font-bold text-slate-900 mb-2">
                    {recommendation.pkg.name}
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {recommendation.reason}
                  </p>

                  <div className="flex items-center justify-between text-sm py-3 border-y border-slate-200 mb-6">
                    <span className="text-slate-600">Estimasi biaya bulanan</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(recommendation.pkg.monthlyPrice)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSelectRecommendedPackage}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Pilih Paket Ini
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 text-xs text-slate-500 px-1">
                <Server className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p>
                  Ingin melihat perbandingan pasar terbaru di Indonesia?{' '}
                  <button
                    type="button"
                    onClick={onOpenResearch}
                    className="text-blue-800 hover:underline font-medium cursor-pointer"
                  >
                    Buka tab Riset Pasar ISP
                  </button>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Form Pengajuan Berlangganan */}
      <section id="ajukan-layanan" className="bg-slate-50 scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-blue-800 mb-2">03. Pengajuan Layanan</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 mb-4">
                Formulir pengajuan berlangganan
              </h2>
              <p className="text-base text-slate-600 leading-relaxed mb-8">
                Seluruh kolom bertanda bintang wajib diisi agar tim Quality Control dapat
                memverifikasi ketersediaan jaringan fiber di lokasi Anda dan menjadwalkan survei.
              </p>

              <div className="space-y-4 pt-6 border-t border-slate-200 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-slate-600">Paket terpilih</span>
                  <span className="font-semibold text-slate-900 text-right">{selectedPackage}</span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-slate-600">Kecepatan</span>
                  <span className="font-mono text-slate-900 tabular-nums text-right">
                    {selectedPkgInfo.downloadMbps}/{selectedPkgInfo.uploadMbps} Mbps
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-slate-600">Biaya bulanan</span>
                  <span className="font-mono font-semibold text-blue-800 tabular-nums text-right">
                    {formatRupiah(selectedPkgInfo.monthlyPrice)}
                  </span>
                </div>
                {calcMeta && (
                  <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
                    <div className="font-semibold text-slate-900 mb-1">
                      Lampiran dari kalkulator
                    </div>
                    <p className="tabular-nums">
                      Estimasi {calcMeta.estimatedMbps} Mbps · {calcMeta.deviceCount} perangkat ·{' '}
                      {calcMeta.activityProfile}
                    </p>
                    <button
                      type="button"
                      onClick={() => setCalcMeta(null)}
                      className="text-blue-800 hover:underline mt-1.5 cursor-pointer"
                    >
                      Hapus lampiran estimasi
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              {submittedRef ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8">
                  <div className="w-11 h-11 rounded-full bg-green-50 flex items-center justify-center text-green-700 mb-4">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-2xl font-bold text-slate-900 mb-2">
                    Pengajuan berhasil dikirim
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-6">
                    Data perusahaan Anda telah tersimpan permanen pada antrean Quality Control kami.
                    Simpan kode referensi berikut untuk proses konfirmasi melalui WhatsApp.
                  </p>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-sm mb-6">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">Kode Referensi</span>
                      <span className="font-mono font-semibold text-blue-800">
                        {submittedRef.referenceCode}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">Perusahaan</span>
                      <span className="font-medium text-slate-900">{submittedRef.companyName}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">Jenis / Paket</span>
                      <span className="font-medium text-slate-900">
                        {submittedRef.requestType} · {submittedRef.selectedPackage}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">Status Awal</span>
                      <span className="font-medium text-amber-700">Menunggu QC</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubmittedRef(null)}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer"
                  >
                    Kirim Pengajuan Lain
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitForm}
                  className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
                >
                  {formError && (
                    <div
                      role="alert"
                      className="p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="companyName"
                        className="block text-sm font-medium text-slate-900 mb-1.5"
                      >
                        Nama Perusahaan <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="companyName"
                        name="companyName"
                        type="text"
                        required
                        minLength={FIELD_LIMITS.companyName.min}
                        maxLength={FIELD_LIMITS.companyName.max}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Contoh: PT Nusantara Digital"
                        className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="picName"
                        className="block text-sm font-medium text-slate-900 mb-1.5"
                      >
                        Nama PIC <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="picName"
                        name="picName"
                        type="text"
                        required
                        minLength={FIELD_LIMITS.picName.min}
                        maxLength={FIELD_LIMITS.picName.max}
                        value={picName}
                        onChange={(e) => setPicName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="whatsappNumber"
                        className="block text-sm font-medium text-slate-900 mb-1.5"
                      >
                        No. WhatsApp <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="whatsappNumber"
                        name="whatsappNumber"
                        type="tel"
                        required
                        minLength={FIELD_LIMITS.whatsappNumber.min}
                        maxLength={FIELD_LIMITS.whatsappNumber.max}
                        pattern="^[+0-9][0-9\-\s]{7,19}$"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="081234567890"
                        className="w-full px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800 tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="requestType"
                        className="block text-sm font-medium text-slate-900 mb-1.5"
                      >
                        Jenis Pengajuan <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="requestType"
                        name="requestType"
                        required
                        value={requestType}
                        onChange={(e) => setRequestType(e.target.value as RequestType)}
                        className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800"
                      >
                        <option value="Pasang Baru">Pasang Baru</option>
                        <option value="Upgrade Paket">Upgrade Paket</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="selectedPackage"
                      className="block text-sm font-medium text-slate-900 mb-1.5"
                    >
                      Pilihan Paket <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="selectedPackage"
                      name="selectedPackage"
                      required
                      value={selectedPackage}
                      onChange={(e) => setSelectedPackage(e.target.value as PackageName)}
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800"
                    >
                      {INTERNET_PACKAGES.map((pkg) => (
                        <option key={pkg.id} value={pkg.name}>
                          {pkg.name} ({pkg.downloadMbps.toLocaleString('id-ID')}/
                          {pkg.uploadMbps.toLocaleString('id-ID')} Mbps — {formatRupiah(pkg.monthlyPrice)}/bln)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="installationAddress"
                      className="block text-sm font-medium text-slate-900 mb-1.5"
                    >
                      Alamat Pemasangan <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      id="installationAddress"
                      name="installationAddress"
                      required
                      rows={3}
                      minLength={FIELD_LIMITS.installationAddress.min}
                      maxLength={FIELD_LIMITS.installationAddress.max}
                      value={installationAddress}
                      onChange={(e) => setInstallationAddress(e.target.value)}
                      placeholder="Tuliskan nama gedung, lantai/unit, jalan, kecamatan, kota, dan kode pos."
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800 resize-y"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <p className="text-xs text-slate-500">
                      Data digunakan khusus untuk proses survei &amp; Quality Control pemasangan.
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {submitting ? 'Menyimpan...' : 'Kirim Pengajuan'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
