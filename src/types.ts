export type PackageName =
  | 'ASTINet — Dedicated 1:1'
  | 'ASTINet Fit — Dedicated 1:2'
  | 'ASTINet Lite — Dedicated 1:4';

export type RequestType = 'Pasang Baru' | 'Upgrade Paket';

export type SubmissionStatus =
  | 'Menunggu QC'
  | 'Terverifikasi'
  | 'Dijadwalkan'
  | 'Ditolak';

export type ActivityProfileId = 'browsing' | 'videoconf' | 'server';

export interface InternetPackage {
  id: string;
  name: PackageName;
  segmentLabel: string;
  tagline: string;
  downloadMbps: number;
  uploadMbps: number;
  ratio: string;
  sla: string;
  ipAddress: string;
  support: string;
  promo: string;
  monthlyPrice: number;
  installationFee: number;
  maxRecommendedMbps: number;
  recommendedFor: string;
  highlights: string[];
  imageUrl: string;
  imageAlt: string;
  featured?: boolean;
}

export interface ActivityProfile {
  id: ActivityProfileId;
  label: string;
  mbpsPerDevice: number;
  description: string;
  examples: string;
}

export interface SubmissionRecord {
  id: string;
  companyName: string;
  picName: string;
  whatsappNumber: string;
  installationAddress: string;
  requestType: RequestType;
  selectedPackage: PackageName;
  estimatedMbps?: number;
  deviceCount?: number;
  activityProfile?: string;
  status: SubmissionStatus;
  adminNotes: string;
  referenceCode: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ResearchStepItem {
  id: string;
  type: 'status' | 'thought' | 'search' | 'result' | 'output';
  label: string;
  detail?: string;
  timestamp: string;
}

export interface CitationItem {
  title: string;
  url: string;
}

export interface ResearchJobResponse {
  id: string;
  topic: string;
  status: 'in_progress' | 'completed' | 'failed';
  modelUsed: string;
  steps: ResearchStepItem[];
  reportMarkdown: string;
  citations: CitationItem[];
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedResearchReport {
  id: string;
  topic: string;
  interactionId: string;
  summaryMarkdown: string;
  citations: CitationItem[];
  modelUsed: string;
  createdByUid: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export type AppSectionView = 'portal' | 'research' | 'admin';

export const WHATSAPP_PATTERN = /^[+0-9][0-9\-\s]{7,19}$/;

export const FIELD_LIMITS = {
  companyName: { min: 2, max: 120 },
  picName: { min: 2, max: 100 },
  whatsappNumber: { min: 9, max: 20 },
  installationAddress: { min: 10, max: 400 },
  adminNotes: { max: 500 },
  activityProfile: { max: 60 },
  researchTopic: { min: 5, max: 200 },
} as const;
