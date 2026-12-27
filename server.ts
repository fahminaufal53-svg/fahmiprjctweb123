import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

interface ResearchStepItem {
  id: string;
  type: 'status' | 'thought' | 'search' | 'result' | 'output';
  label: string;
  detail?: string;
  timestamp: string;
}

interface CitationItem {
  title: string;
  url: string;
}

interface ResearchJob {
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

// In-memory job tracker for polling live progress without browser timeout
const researchJobs = new Map<string, ResearchJob>();
const JOB_TTL_MS = 1000 * 60 * 30; // 30 minutes

function pruneOldJobs() {
  const cutoff = Date.now() - JOB_TTL_MS;
  for (const [id, job] of researchJobs.entries()) {
    if (new Date(job.createdAt).getTime() < cutoff) {
      researchJobs.delete(id);
    }
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY belum dikonfigurasi pada server. Silakan atur kunci API di panel Settings > Secrets platform.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

function extractCitationsFromTextAndSteps(steps: unknown[], markdown: string): CitationItem[] {
  const seen = new Set<string>();
  const citations: CitationItem[] = [];

  const pushCitation = (url: string, title?: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
      const cleanUrl = parsed.toString();
      if (seen.has(cleanUrl)) return;
      seen.add(cleanUrl);
      citations.push({
        url: cleanUrl,
        title: (title && title.trim()) || parsed.hostname.replace(/^www\./, ''),
      });
    } catch {
      // Ignore malformed URLs
    }
  };

  for (const rawStep of steps) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const step = rawStep as Record<string, unknown>;

    if (step.type === 'google_search_result' && Array.isArray(step.result)) {
      for (const item of step.result) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          if (typeof rec.url === 'string') {
            pushCitation(rec.url, typeof rec.title === 'string' ? rec.title : undefined);
          }
        }
      }
    }

    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const contentItem of step.content) {
        if (contentItem && typeof contentItem === 'object') {
          const c = contentItem as Record<string, unknown>;
          if (Array.isArray(c.annotations)) {
            for (const ann of c.annotations) {
              if (ann && typeof ann === 'object') {
                const a = ann as Record<string, unknown>;
                if (typeof a.source === 'string') {
                  pushCitation(a.source, typeof a.title === 'string' ? a.title : undefined);
                } else if (typeof a.url === 'string') {
                  pushCitation(a.url, typeof a.title === 'string' ? a.title : undefined);
                }
              }
            }
          }
        }
      }
    }
  }

  // Fallback extraction of markdown links [Title](https://...)
  const mdLinkRegex = /\[([^\]]{2,100})\]\((https?:\/\/[^\s)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = mdLinkRegex.exec(markdown)) !== null && citations.length < 20) {
    pushCitation(match[2], match[1]);
  }

  return citations.slice(0, 20);
}

async function runMarketResearchJob(jobId: string, topic: string) {
  const job = researchJobs.get(jobId);
  if (!job) return;

  const pushStep = (step: Omit<ResearchStepItem, 'id' | 'timestamp'>) => {
    job.steps.push({
      ...step,
      id: `${jobId}-${job.steps.length + 1}`,
      timestamp: new Date().toISOString(),
    });
    job.updatedAt = new Date().toISOString();
  };

  try {
    const ai = getGeminiClient();

    pushStep({
      type: 'status',
      label: 'Memulai pencarian sumber pasar ISP di web',
      detail: `Menjalankan analisis web terverifikasi untuk: "${topic}"`,
    });

    const structuredPrompt = `Anda adalah analis riset pasar telekomunikasi dan ISP bisnis di Indonesia.
Lakukan riset web terkini mengenai topik berikut:
"${topic}"

Susun laporan riset terstruktur dalam Bahasa Indonesia yang rapi dan objektif dengan format Markdown:
## Ringkasan Eksekutif
(3–4 kalimat temuan paling penting dan relevan untuk perusahaan/UKM di Indonesia.)

## Temuan Utama & Tren Pasar
(Poin-poin spesifik berisi data, konteks industri, standar layanan, dan referensi terkini.)

## Perbandingan Paket / Standar Layanan di Pasar
(Sertakan tabel Markdown yang membandingkan varian layanan internet dedicated seperti ASTINet — Dedicated 1:1, ASTINet Fit — Dedicated 1:2, dan ASTINet Lite — Dedicated 1:4 serta kompetitor sejenis — kecepatan, rasio, SLA, dan kisaran harga bulanan jika tersedia dari sumber publik.)

## Rekomendasi untuk Strategi ASTINet Telkom
(Implikasi praktis bagi katalog varian ASTINet, kalkulator estimasi bandwidth, dan proses Quality Control pemasangan.)

Gunakan bahasa profesional, cantumkan angka atau rentang harga secara jelas berdasarkan sumber yang ditemukan, dan sertakan tautan sumber referensi dalam format Markdown.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: structuredPrompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const rawSteps = Array.isArray(interaction.steps) ? interaction.steps : [];
    let fullOutput = '';

    for (const rawStep of rawSteps) {
      if (!rawStep || typeof rawStep !== 'object') continue;
      const step = rawStep as Record<string, unknown>;

      if (step.type === 'thought') {
        const summary = Array.isArray(step.summary)
          ? step.summary
              .filter((c): c is { type: string; text?: string } => Boolean(c && typeof c === 'object' && (c as { type?: string }).type === 'text'))
              .map((c) => c.text ?? '')
              .join('')
              .trim()
          : '';
        if (summary) {
          pushStep({
            type: 'thought',
            label: 'Analisis & sintesis temuan',
            detail: summary.slice(0, 420),
          });
        }
      } else if (step.type === 'google_search_call') {
        const args = (step.arguments && typeof step.arguments === 'object') ? (step.arguments as Record<string, unknown>) : null;
        const queries = args && Array.isArray(args.queries)
          ? args.queries.filter((q): q is string => typeof q === 'string').join(' · ')
          : '';
        pushStep({
          type: 'search',
          label: 'Menelusuri referensi web via Google Search',
          detail: queries || topic,
        });
      } else if (step.type === 'google_search_result') {
        const count = Array.isArray(step.result) ? step.result.length : 0;
        pushStep({
          type: 'result',
          label: 'Sumber web tervalidasi diterima',
          detail: count > 0 ? `${count} referensi ditemukan dari indeks pencarian.` : 'Hasil pencarian diproses.',
        });
      } else if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const c of step.content) {
          if (c && typeof c === 'object' && (c as { type?: string }).type === 'text') {
            const txt = (c as { text?: string }).text;
            if (txt) fullOutput += txt;
          }
        }
      }
    }

    if (!fullOutput && typeof interaction.output_text === 'string') {
      fullOutput = interaction.output_text;
    }

    if (!fullOutput.trim()) {
      throw new Error('Model tidak mengembalikan isi laporan. Coba perjelas topik riset Anda.');
    }

    const citations = extractCitationsFromTextAndSteps(rawSteps, fullOutput);

    pushStep({
      type: 'output',
      label: 'Laporan riset selesai disusun',
      detail: `${citations.length} tautan referensi terlampir.`,
    });

    job.reportMarkdown = fullOutput.trim();
    job.citations = citations;
    job.status = 'completed';
    job.updatedAt = new Date().toISOString();
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    let userFriendlyMessage = rawMessage;

    if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('403')) {
      userFriendlyMessage =
        'Kunci API Gemini tidak valid atau belum memiliki izin. Periksa pengaturan kunci pada panel Settings > Secrets.';
    } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
      userFriendlyMessage =
        'Kuota permintaan API Gemini sedang tercapai (429). Silakan tunggu sebentar atau gunakan kunci API dengan kuota lebih tinggi di panel Settings > Secrets.';
    }

    pushStep({
      type: 'status',
      label: 'Riset gagal diselesaikan',
      detail: userFriendlyMessage,
    });

    job.status = 'failed';
    job.error = userFriendlyMessage;
    job.updatedAt = new Date().toISOString();
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/research', (req, res) => {
  pruneOldJobs();
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';

  if (topic.length < 5 || topic.length > 200) {
    res.status(400).json({
      error: 'Topik riset harus berisi antara 5 hingga 200 karakter.',
    });
    return;
  }

  // Validate API key presence immediately so client gets fast, honest error feedback
  try {
    getGeminiClient();
  } catch (err) {
    res.status(503).json({
      error: err instanceof Error ? err.message : 'Layanan riset belum siap.',
    });
    return;
  }

  const jobId = `res-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();

  const job: ResearchJob = {
    id: jobId,
    topic,
    status: 'in_progress',
    modelUsed: 'gemini-helium (Google Search Grounding)',
    steps: [
      {
        id: `${jobId}-0`,
        type: 'status',
        label: 'Permintaan riset diterima server',
        detail: `Topik: ${topic}`,
        timestamp: now,
      },
    ],
    reportMarkdown: '',
    citations: [],
    createdAt: now,
    updatedAt: now,
  };

  researchJobs.set(jobId, job);

  // Execute asynchronously so polling returns real step-by-step status
  void runMarketResearchJob(jobId, topic);

  res.status(202).json({
    interactionId: jobId,
    status: job.status,
    modelUsed: job.modelUsed,
  });
});

app.get('/api/research/:id', (req, res) => {
  pruneOldJobs();
  const job = researchJobs.get(req.params.id);
  if (!job) {
    res.status(404).json({
      error: 'Sesi riset tidak ditemukan atau sudah kedaluwarsa.',
    });
    return;
  }
  res.json(job);
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname);
    const indexHtml = path.join(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        next();
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NusaFiber Bisnis server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
