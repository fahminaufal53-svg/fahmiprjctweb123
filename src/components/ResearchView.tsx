import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { RESEARCH_PRESETS } from '../data/packages';
import {
  FIELD_LIMITS,
  ResearchJobResponse,
  SavedResearchReport,
} from '../types';

interface ResearchViewProps {
  user: User | null;
  authReady: boolean;
  onBackToPortal: () => void;
  onRequireLogin: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export const ResearchView: React.FC<ResearchViewProps> = ({
  user,
  authReady,
  onBackToPortal,
  onRequireLogin,
  onShowToast,
}) => {
  const [topic, setTopic] = useState(RESEARCH_PRESETS[0]);
  const [activeJob, setActiveJob] = useState<ResearchJobResponse | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const [savedReports, setSavedReports] = useState<SavedResearchReport[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [selectedArchive, setSelectedArchive] = useState<SavedResearchReport | null>(null);

  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const loadSavedReports = useCallback(async () => {
    if (!authReady || !user || !user.emailVerified) {
      setSavedReports([]);
      return;
    }
    setLoadingSaved(true);
    const path = 'research_reports';
    try {
      const q = query(
        collection(db, path),
        where('createdByUid', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(15)
      );
      const snap = await getDocs(q);
      const items: SavedResearchReport[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          topic: String(data.topic ?? ''),
          interactionId: String(data.interactionId ?? ''),
          summaryMarkdown: String(data.summaryMarkdown ?? ''),
          citations: Array.isArray(data.citations) ? data.citations : [],
          modelUsed: String(data.modelUsed ?? ''),
          createdByUid: String(data.createdByUid ?? ''),
          createdAt: data.createdAt ?? null,
        };
      });
      setSavedReports(items);
    } catch (err) {
      console.error('Failed loading research reports:', err);
      // Graceful fallback if composite index isn't ready yet — run unscoped owner query
      try {
        const fallbackQuery = query(
          collection(db, path),
          where('createdByUid', '==', user.uid),
          limit(15)
        );
        const snap = await getDocs(fallbackQuery);
        const items: SavedResearchReport[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            topic: String(data.topic ?? ''),
            interactionId: String(data.interactionId ?? ''),
            summaryMarkdown: String(data.summaryMarkdown ?? ''),
            citations: Array.isArray(data.citations) ? data.citations : [],
            modelUsed: String(data.modelUsed ?? ''),
            createdByUid: String(data.createdByUid ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        setSavedReports(items);
      } catch (innerErr) {
        try {
          handleFirestoreError(innerErr, OperationType.LIST, path);
        } catch {
          onShowToast('Gagal memuat arsip riset dari database cloud.', 'error');
        }
      }
    } finally {
      setLoadingSaved(false);
    }
  }, [authReady, user, onShowToast]);

  useEffect(() => {
    void loadSavedReports();
  }, [loadSavedReports]);

  const pollResearchStatus = useCallback(
    async (jobId: string) => {
      try {
        const res = await fetch(`/api/research/${encodeURIComponent(jobId)}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Gagal memeriksa progres riset.');
        }
        const job = data as ResearchJobResponse;
        setActiveJob(job);

        if (job.status === 'in_progress') {
          pollTimerRef.current = window.setTimeout(() => {
            void pollResearchStatus(jobId);
          }, 1800);
        } else if (job.status === 'completed') {
          onShowToast('Laporan riset pasar ISP selesai disusun.', 'success');
        } else if (job.status === 'failed') {
          setErrorMsg(job.error || 'Riset tidak dapat diselesaikan.');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Koneksi ke server terputus.';
        setErrorMsg(msg);
      }
    },
    [onShowToast]
  );

  const handleStartResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = topic.trim();
    if (cleaned.length < FIELD_LIMITS.researchTopic.min) {
      setErrorMsg('Topik riset minimal 5 karakter.');
      return;
    }

    stopPolling();
    setSelectedArchive(null);
    setErrorMsg(null);
    setIsStarting(true);
    setActiveJob(null);

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: cleaned.slice(0, FIELD_LIMITS.researchTopic.max) }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal memulai riset pasar.');
      }

      const interactionId = String(data.interactionId ?? '');
      if (!interactionId) {
        throw new Error('Server tidak mengembalikan ID sesi riset.');
      }

      setActiveJob({
        id: interactionId,
        topic: cleaned,
        status: 'in_progress',
        modelUsed: String(data.modelUsed ?? 'gemini-helium'),
        steps: [
          {
            id: `${interactionId}-init`,
            type: 'status',
            label: 'Sesi riset dimulai',
            detail: cleaned,
            timestamp: new Date().toISOString(),
          },
        ],
        reportMarkdown: '',
        citations: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      pollTimerRef.current = window.setTimeout(() => {
        void pollResearchStatus(interactionId);
      }, 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi server riset.';
      setErrorMsg(msg);
      onShowToast(msg, 'error');
    } finally {
      setIsStarting(false);
    }
  };

  const handleCopyMarkdown = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onShowToast('Laporan riset disalin ke clipboard.', 'info');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onShowToast('Tidak dapat mengakses clipboard browser.', 'error');
    }
  };

  const handleSaveReport = async () => {
    if (!activeJob || activeJob.status !== 'completed') return;
    if (!user || !user.emailVerified) {
      onShowToast('Silakan login dengan akun Google melalui Panel Admin untuk menyimpan arsip.', 'info');
      onRequireLogin();
      return;
    }

    setSaving(true);
    const reportId = `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const path = `research_reports/${reportId}`;
    try {
      await setDoc(doc(db, 'research_reports', reportId), {
        topic: activeJob.topic.slice(0, FIELD_LIMITS.researchTopic.max),
        interactionId: activeJob.id.slice(0, 128),
        summaryMarkdown: activeJob.reportMarkdown.slice(0, 30000),
        citations: activeJob.citations.slice(0, 20),
        modelUsed: activeJob.modelUsed.slice(0, 80),
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
      });
      onShowToast('Laporan berhasil disimpan ke arsip cloud.', 'success');
      await loadSavedReports();
    } catch (err) {
      console.error('Save research failed:', err);
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        onShowToast('Gagal menyimpan laporan ke database cloud.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteArchive = async (reportId: string) => {
    const path = `research_reports/${reportId}`;
    try {
      await deleteDoc(doc(db, 'research_reports', reportId));
      setSavedReports((prev) => prev.filter((r) => r.id !== reportId));
      if (selectedArchive?.id === reportId) {
        setSelectedArchive(null);
      }
      onShowToast('Arsip riset dihapus.', 'info');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        onShowToast('Gagal menghapus arsip riset.', 'error');
      }
    }
  };

  const displayedReport = selectedArchive
    ? {
        topic: selectedArchive.topic,
        markdown: selectedArchive.summaryMarkdown,
        citations: selectedArchive.citations,
        modelUsed: selectedArchive.modelUsed,
        isArchive: true,
      }
    : activeJob?.status === 'completed'
    ? {
        topic: activeJob.topic,
        markdown: activeJob.reportMarkdown,
        citations: activeJob.citations,
        modelUsed: activeJob.modelUsed,
        isArchive: false,
      }
    : null;

  const isRunning = isStarting || activeJob?.status === 'in_progress';

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
        <button
          type="button"
          onClick={onBackToPortal}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-800 transition-colors mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Katalog Portal
        </button>

        <div className="max-w-3xl mb-10">
          <p className="text-sm font-medium text-blue-800 mb-2">Riset Pasar ISP</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-3">
            Analisis pasar internet bisnis terkini
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Telusuri perbandingan harga pasar, rasio bandwidth, dan standar SLA penyedia internet
            bisnis di Indonesia secara langsung dari sumber web terverifikasi untuk memperkuat
            rekomendasi laporan akhir magang Anda.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Main research column */}
          <div className="lg:col-span-8 space-y-6">
            <form
              onSubmit={handleStartResearch}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <label htmlFor="researchTopic" className="block text-sm font-semibold text-slate-900">
                Topik atau pertanyaan riset
              </label>
              <textarea
                id="researchTopic"
                rows={3}
                required
                minLength={FIELD_LIMITS.researchTopic.min}
                maxLength={FIELD_LIMITS.researchTopic.max}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Contoh: Bandingkan kisaran harga paket internet bisnis 100 Mbps di Indonesia..."
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800 resize-y"
              />

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">Topik siap pakai:</div>
                <div className="flex flex-col gap-1.5">
                  {RESEARCH_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTopic(preset)}
                      className="text-left text-xs text-slate-700 hover:text-blue-800 py-1.5 px-3 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 transition-colors cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Sumber: pencarian web real-time melalui server aplikasi.
                </p>
                <button
                  type="submit"
                  disabled={isRunning}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Menjalankan Riset...
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      Mulai Riset Pasar
                    </>
                  )}
                </button>
              </div>
            </form>

            {errorMsg && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-sm text-red-800"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-700" />
                <div>
                  <div className="font-semibold mb-0.5">Riset tidak dapat dijalankan</div>
                  <p className="text-red-700">{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Live progress timeline */}
            {activeJob && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Progres &amp; jejak penelusuran
                  </h2>
                  <span className="text-xs font-medium text-slate-600">
                    {activeJob.status === 'in_progress'
                      ? 'Sedang memproses'
                      : activeJob.status === 'completed'
                      ? 'Selesai'
                      : 'Gagal'}
                  </span>
                </div>
                <ol className="space-y-3 border-t border-slate-100 pt-4">
                  {activeJob.steps.map((step) => (
                    <li key={step.id} className="flex items-start gap-3 text-sm">
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5 shrink-0">
                        {new Date(step.timestamp).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900">{step.label}</div>
                        {step.detail && (
                          <div className="text-xs text-slate-600 mt-0.5 break-words">
                            {step.detail}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                  {activeJob.status === 'in_progress' && (
                    <li className="flex items-center gap-2.5 text-xs text-blue-800 pt-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyintesis hasil pencarian web dan memverifikasi tautan sumber...
                    </li>
                  )}
                </ol>
              </div>
            )}

            {/* Final Report */}
            {displayedReport && (
              <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
                  <div>
                    <div className="text-xs text-slate-500 mb-1">
                      <span>{displayedReport.isArchive ? 'Arsip tersimpan' : 'Laporan terbaru'}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{displayedReport.modelUsed}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      {displayedReport.topic}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyMarkdown(displayedReport.markdown)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-green-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Disalin' : 'Salin'}
                    </button>
                    {!displayedReport.isArchive && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveReport()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        {saving ? 'Menyimpan...' : 'Simpan ke Cloud'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="research-prose overflow-x-auto">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {displayedReport.markdown}
                  </ReactMarkdown>
                </div>

                {displayedReport.citations.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-slate-200">
                    <h3 className="font-display text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                      <Globe className="w-4 h-4 text-blue-800" />
                      Sumber referensi ({displayedReport.citations.length})
                    </h3>
                    <ul className="space-y-2">
                      {displayedReport.citations.map((cite) => (
                        <li key={cite.url} className="text-sm">
                          <a
                            href={cite.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-blue-800 hover:text-sky-700 hover:underline break-all"
                          >
                            <span>{cite.title}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            )}
          </div>

          {/* Right sidebar: Saved Cloud Archive */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                Arsip riset tersimpan
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Disimpan privat di akun Google Anda untuk referensi penyusunan laporan.
              </p>

              {!authReady ? (
                <div className="py-4 text-xs text-slate-500">Memeriksa sesi akun...</div>
              ) : !user ? (
                <div className="pt-2">
                  <p className="text-sm text-slate-600 mb-4">
                    Masuk dengan Google melalui panel Admin untuk menyimpan dan membuka kembali
                    riwayat riset pasar Anda.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireLogin}
                    className="w-full px-4 py-2 text-sm font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Masuk dengan Google
                  </button>
                </div>
              ) : loadingSaved ? (
                <div className="space-y-3 py-2">
                  <div className="h-14 bg-slate-100 rounded-lg animate-pulse" />
                  <div className="h-14 bg-slate-100 rounded-lg animate-pulse" />
                </div>
              ) : savedReports.length === 0 ? (
                <div className="py-6 text-center border-t border-slate-100">
                  <p className="text-sm text-slate-500">Belum ada laporan tersimpan.</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 border-t border-slate-100">
                  {savedReports.map((item) => (
                    <li key={item.id} className="py-3 flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedArchive(item)}
                        className={`text-left flex-1 min-w-0 cursor-pointer group ${
                          selectedArchive?.id === item.id ? 'text-blue-800' : 'text-slate-800'
                        }`}
                      >
                        <div className="text-sm font-medium line-clamp-2 group-hover:text-blue-800">
                          {item.topic}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {item.citations.length} sumber
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus arsip"
                        onClick={() => void handleDeleteArchive(item.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-slate-100/80 border border-slate-200 rounded-xl p-5 text-xs text-slate-600 leading-relaxed">
              <div className="font-semibold text-slate-900 mb-1">Catatan Mode Riset</div>
              Riset web ini dijalankan langsung oleh server menggunakan pencarian Google real-time
              (<span className="font-mono">gemini-helium</span>). Mode agen riset otonom multi-tahap
              memerlukan kunci API berbayar di pengaturan platform.
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
