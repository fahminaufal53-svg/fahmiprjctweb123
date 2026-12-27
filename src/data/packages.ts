import { ActivityProfile, InternetPackage, PackageName } from '../types';

export const HERO_IMAGE_URL = '/src/assets/images/hero_corporate_fiber_1798303898452.jpg';

export interface CoreFeatureItem {
  number: string;
  title: string;
  description: string;
}

export const ASTINET_FEATURES: CoreFeatureItem[] = [
  {
    number: '01',
    title: 'Bandwidth eksklusif & simetris',
    description:
      'Kapasitas unggah dan unduh tetap stabil dan konsisten, bahkan pada jam sibuk operasional perusahaan.',
  },
  {
    number: '02',
    title: 'IP Public Static',
    description:
      'Memudahkan pengelolaan server internal, koneksi VPN antar-cabang, remote desktop, dan integrasi layanan cloud.',
  },
  {
    number: '03',
    title: 'SLA tinggi & pemantauan',
    description:
      'Dilengkapi jaminan Service Level Agreement (SLA) serta pemantauan trafik 24/7 melalui MRTG secara transparan.',
  },
  {
    number: '04',
    title: 'Dukungan teknis 24/7',
    description:
      'Penanganan gangguan jaringan dan kebutuhan konfigurasi layanan secara prioritas setiap hari.',
  },
];

export const INTERNET_PACKAGES: InternetPackage[] = [
  {
    id: 'astinet-1-1',
    name: 'ASTINet — Dedicated 1:1',
    segmentLabel: 'Korporasi & Server Kritis',
    tagline:
      'Jalur koneksi dedicated eksklusif dari PT Telkom Indonesia dengan kapasitas upload dan download simetris murni 1:1.',
    downloadMbps: 200,
    uploadMbps: 200,
    ratio: 'Dedicated 1:1',
    sla: '99,9%',
    ipAddress: 'Subnet /29 (IP Public Static)',
    support: 'Dukungan teknis & NOC 24/7 prioritas',
    promo: 'Gratis survei lokasi, terminasi fiber, dan akses MRTG 24/7',
    monthlyPrice: 3800000,
    installationFee: 0,
    maxRecommendedMbps: Infinity,
    recommendedFor: '25+ perangkat atau server lokal',
    highlights: [
      'Bandwidth eksklusif simetris 200 Mbps download / 200 Mbps upload',
      'Jaminan uptime SLA tinggi 99,9% dengan pemantauan MRTG 24/7',
      'Alokasi IP Public Static untuk server internal, VPN, dan cloud',
    ],
    imageUrl: '/src/assets/images/plan_dedicated_datacenter_1798303900070.jpg',
    imageAlt: 'Koridor rak server pusat data modern dengan jaringan fiber optik ASTINet Telkom',
    featured: true,
  },
  {
    id: 'astinet-fit-1-2',
    name: 'ASTINet Fit — Dedicated 1:2',
    segmentLabel: 'Bisnis & Kantor Berkembang',
    tagline:
      'Varian ASTINet Telkom untuk perusahaan menengah dengan rasio bandwidth dedicated 1:2 dan kualitas koneksi stabil.',
    downloadMbps: 100,
    uploadMbps: 50,
    ratio: 'Dedicated 1:2',
    sla: '99,5%',
    ipAddress: 'IP Public Static',
    support: 'Dukungan teknis prioritas 24/7',
    promo: 'Diskon instalasi dan integrasi awal MRTG',
    monthlyPrice: 2150000,
    installationFee: 500000,
    maxRecommendedMbps: 100,
    recommendedFor: '13–25 perangkat aktif',
    highlights: [
      'Kecepatan 100 Mbps download / 50 Mbps upload (rasio 1:2)',
      'Stabil untuk video conference, CRM/ERP cloud, dan remote desktop',
      'Termasuk IP Public Static dan pemantauan trafik MRTG',
    ],
    imageUrl: '/src/assets/images/plan_pro_workspace_1798303899031.jpg',
    imageAlt: 'Ruang rapat modern perusahaan menggunakan konferensi video dengan ASTINet Fit',
  },
  {
    id: 'astinet-lite-1-4',
    name: 'ASTINet Lite — Dedicated 1:4',
    segmentLabel: 'UKM & Kantor Cabang',
    tagline:
      'Solusi internet dedicated ekonomis dengan rasio bandwidth 1:4 untuk kebutuhan operasional bisnis harian dan cloud.',
    downloadMbps: 50,
    uploadMbps: 12.5,
    ratio: 'Dedicated 1:4',
    sla: '99,0%',
    ipAddress: 'IP Public Static',
    support: 'Dukungan teknis 24/7',
    promo: 'Gratis biaya instalasi kontrak 12 bulan',
    monthlyPrice: 1250000,
    installationFee: 500000,
    maxRecommendedMbps: 50,
    recommendedFor: '1–12 perangkat aktif',
    highlights: [
      'Kecepatan 50 Mbps download / 12,5 Mbps upload (rasio 1:4)',
      'Jalur dedicated Telkom dengan jaminan SLA dan dukungan 24/7',
      'Cocok untuk kantor cabang, administrasi, dan aplikasi bisnis online',
    ],
    imageUrl: '/assets/aistudio/image_5a4975aa.png',
    imageAlt: 'Pelaku UKM dan bisnis digital menggunakan konektivitas ASTINet Lite — Dedicated 1:4',
  },
];

export const ACTIVITY_PROFILES: ActivityProfile[] = [
  {
    id: 'browsing',
    label: 'Browsing Ringan',
    mbpsPerDevice: 2,
    description: 'Email, dokumen online, aplikasi kasir/POS, dan riset web standar.',
    examples: 'Administrasi, retail, klinik kecil',
  },
  {
    id: 'videoconf',
    label: 'Video Conference & Cloud',
    mbpsPerDevice: 4,
    description: 'Meeting HD rutin, sinkronisasi Google Drive/OneDrive, CRM dan ERP berbasis web.',
    examples: 'Agensi, konsultan, kantor cabang',
  },
  {
    id: 'server',
    label: 'Server / Upload Berat',
    mbpsPerDevice: 6,
    description: 'Backup database berkala, transfer aset besar, VPN antar-cabang, atau server lokal.',
    examples: 'Studio media, manufaktur, IT & e-commerce',
  },
];

export const RESEARCH_PRESETS: string[] = [
  'Perbandingan layanan ASTINet Telkom (Dedicated 1:1, Fit 1:2, Lite 1:4) dengan ISP bisnis lain di Indonesia tahun 2026',
  'Standar SLA, pemantauan MRTG, dan kebutuhan minimum bandwidth dedicated untuk aplikasi cloud dan server perusahaan',
  'Tren adopsi internet dedicated fiber optik Telkom Indonesia di kawasan bisnis dan industri',
];

export function recommendPackage(totalMbps: number): {
  pkg: InternetPackage;
  reason: string;
} {
  const astinetFull = INTERNET_PACKAGES[0]; // Dedicated 1:1 (200 Mbps)
  const astinetFit = INTERNET_PACKAGES[1]; // Dedicated 1:2 (100 Mbps)
  const astinetLite = INTERNET_PACKAGES[2]; // Dedicated 1:4 (50 Mbps)

  if (totalMbps <= 50) {
    return {
      pkg: astinetLite,
      reason: `Kebutuhan ${totalMbps} Mbps masih tercakup nyaman oleh kapasitas 50 Mbps download pada ASTINet Lite (Dedicated 1:4) dengan dukungan SLA dan IP Public Static.`,
    };
  }
  if (totalMbps <= 100) {
    return {
      pkg: astinetFit,
      reason: `Kebutuhan ${totalMbps} Mbps melampaui kapasitas ASTINet Lite. ASTINet Fit (Dedicated 1:2, 100/50 Mbps) menjaga kestabilan meeting dan aplikasi cloud perusahaan.`,
    };
  }
  return {
    pkg: astinetFull,
    reason: `Kebutuhan ${totalMbps} Mbps membutuhkan jalur eksklusif simetris penuh 1:1 agar server internal, VPN, dan trafik kritikal tetap lancar tanpa penurunan pada jam sibuk.`,
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getPackageByName(name: PackageName): InternetPackage {
  return INTERNET_PACKAGES.find((p) => p.name === name) ?? INTERNET_PACKAGES[0];
}

export interface SpeedSimulationResult {
  capacityMbps: number;
  downloadMbps: number;
  uploadMbps: number;
  uploadPercent: number;
  ratioLabel: string;
  isSymmetric: boolean;
  uploadTimeLabel: string;
  symmetricTimeLabel: string;
}

const ONE_GB_IN_MEGABITS = 8192;

export function formatDurationId(totalSeconds: number): string {
  const rounded = Math.max(1, Math.round(totalSeconds));
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded % 60;
  if (minutes === 0) {
    return `${seconds} detik`;
  }
  if (seconds === 0) {
    return `${minutes} menit`;
  }
  return `${minutes} menit ${seconds} detik`;
}

export function calculateSpeedSimulation(pkg: InternetPackage): SpeedSimulationResult {
  const capacityMbps = pkg.downloadMbps;
  let divisor = 1;
  let ratioLabel = '1:1';

  if (pkg.id === 'astinet-lite-1-4' || pkg.ratio.includes('1:4')) {
    divisor = 4;
    ratioLabel = '1:4';
  } else if (pkg.id === 'astinet-fit-1-2' || pkg.ratio.includes('1:2')) {
    divisor = 2;
    ratioLabel = '1:2';
  }

  const downloadMbps = capacityMbps;
  const uploadMbps = capacityMbps / divisor;
  const uploadPercent = Math.round((uploadMbps / downloadMbps) * 100);
  const isSymmetric = divisor === 1;

  const uploadSeconds = ONE_GB_IN_MEGABITS / uploadMbps;
  const symmetricSeconds = ONE_GB_IN_MEGABITS / downloadMbps;

  return {
    capacityMbps,
    downloadMbps,
    uploadMbps,
    uploadPercent,
    ratioLabel,
    isSymmetric,
    uploadTimeLabel: formatDurationId(uploadSeconds),
    symmetricTimeLabel: formatDurationId(symmetricSeconds),
  };
}
