import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  LogOut,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { QcPrintDocument } from './QcPrintDocument';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  PRIMARY_ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  FIELD_LIMITS,
  RequestType,
  SubmissionRecord,
  SubmissionStatus,
} from '../types';

interface AdminDashboardViewProps {
  user: User | null;
  authReady: boolean;
  onBackToPortal: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

const STATUS_OPTIONS: SubmissionStatus[] = [
  'Menunggu QC',
  'Terverifikasi',
  'Dijadwalkan',
  'Ditolak',
];

function getStatusTextClass(status: SubmissionStatus): string {
  switch (status) {
    case 'Terverifikasi':
      return 'text-green-700 font-semibold';
    case 'Dijadwalkan':
      return 'text-blue-700 font-semibold';
    case 'Ditolak':
      return 'text-red-700 font-semibold';
    default:
      return 'text-amber-700 font-semibold';
  }
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  authReady,
  onBackToPortal,
  onShowToast,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState<boolean | null>(null);

  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubmissionStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | RequestType>('all');

  // Review drawer/modal state
  const [editingRow, setEditingRow] = useState<SubmissionRecord | null>(null);
  const [editStatus, setEditStatus] = useState<SubmissionStatus>('Menunggu QC');
  const [editNotes, setEditNotes] = useState('');
  const [savingRow, setSavingRow] = useState(false);

  // Printable document preview state
  const [printRow, setPrintRow] = useState<SubmissionRecord | null>(null);

  const checkAdminPrivilege = useCallback(async (currentUser: User | null) => {
    if (!currentUser || !currentUser.emailVerified) {
      setIsAuthorizedAdmin(false);
      return;
    }
    if (currentUser.email === PRIMARY_ADMIN_EMAIL) {
      setIsAuthorizedAdmin(true);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'admins', currentUser.uid));
      setIsAuthorizedAdmin(snap.exists());
    } catch {
      setIsAuthorizedAdmin(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void checkAdminPrivilege(user);
  }, [authReady, user, checkAdminPrivilege]);

  const loadSubmissions = useCallback(async () => {
    if (!authReady || !user || !isAuthorizedAdmin) return;
    setLoadingList(true);
    setListError(null);
    const path = 'submissions';
    try {
      const q = query(
        collection(db, path),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      const rows: SubmissionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          companyName: String(data.companyName ?? ''),
          picName: String(data.picName ?? ''),
          whatsappNumber: String(data.whatsappNumber ?? ''),
          installationAddress: String(data.installationAddress ?? ''),
          requestType: (data.requestType as RequestType) ?? 'Pasang Baru',
          selectedPackage: data.selectedPackage ?? 'ASTINet — Dedicated 1:1',
          estimatedMbps: typeof data.estimatedMbps === 'number' ? data.estimatedMbps : undefined,
          deviceCount: typeof data.deviceCount === 'number' ? data.deviceCount : undefined,
          activityProfile: typeof data.activityProfile === 'string' ? data.activityProfile : undefined,
          status: (data.status as SubmissionStatus) ?? 'Menunggu QC',
          adminNotes: String(data.adminNotes ?? ''),
          referenceCode: String(data.referenceCode ?? ''),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      setSubmissions(rows);
    } catch (err) {
      console.error('Load submissions failed:', err);
      let msg = 'Gagal memuat daftar pengajuan dari database cloud.';
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrappedErr) {
        const raw = wrappedErr instanceof Error ? wrappedErr.message : '';
        if (raw.includes('Quota exceeded')) {
          msg = 'Kuota pembacaan database harian tercapai. Silakan coba kembali besok.';
        } else if (raw.includes('permission-denied') || raw.includes('Missing or insufficient')) {
          msg = 'Akun Anda tidak memiliki izin membaca data Quality Control.';
        }
      }
      setListError(msg);
    } finally {
      setLoadingList(false);
    }
  }, [authReady, user, isAuthorizedAdmin]);

  useEffect(() => {
    if (isAuthorizedAdmin) {
      void loadSubmissions();
    }
  }, [isAuthorizedAdmin, loadSubmissions]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onShowToast('Berhasil masuk dengan akun Google.', 'success');
    } catch (err) {
      console.error('Sign in failed:', err);
      onShowToast('Login Google dibatalkan atau gagal diproses.', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setSubmissions([]);
      setIsAuthorizedAdmin(null);
      onShowToast('Anda telah keluar dari panel Admin.', 'info');
    } catch {
      onShowToast('Gagal keluar dari sesi akun.', 'error');
    }
  };

  const openEditDrawer = (row: SubmissionRecord) => {
    setEditingRow(row);
    setEditStatus(row.status);
    setEditNotes(row.adminNotes);
  };

  const handleSaveQcUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setSavingRow(true);
    const path = `submissions/${editingRow.id}`;
    try {
      await updateDoc(doc(db, 'submissions', editingRow.id), {
        status: editStatus,
        adminNotes: editNotes.trim().slice(0, FIELD_LIMITS.adminNotes.max),
        updatedAt: serverTimestamp(),
      });
      setSubmissions((prev) =>
        prev.map((item) =>
          item.id === editingRow.id
            ? { ...item, status: editStatus, adminNotes: editNotes.trim() }
            : item
        )
      );
      setEditingRow(null);
      onShowToast(`Status QC ${editingRow.referenceCode} diperbarui ke ${editStatus}.`, 'success');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, path);
      } catch {
        onShowToast('Gagal memperbarui status pengajuan.', 'error');
      }
    } finally {
      setSavingRow(false);
    }
  };

  const handleDeleteRow = async (row: SubmissionRecord) => {
    const path = `submissions/${row.id}`;
    try {
      await deleteDoc(doc(db, 'submissions', row.id));
      setSubmissions((prev) => prev.filter((item) => item.id !== row.id));
      if (editingRow?.id === row.id) setEditingRow(null);
      onShowToast(`Pengajuan ${row.referenceCode} dihapus.`, 'info');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        onShowToast('Gagal menghapus data pengajuan.', 'error');
      }
    }
  };

  const filteredSubmissions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return submissions.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (typeFilter !== 'all' && row.requestType !== typeFilter) return false;
      if (!qLower) return true;
      return (
        row.companyName.toLowerCase().includes(qLower) ||
        row.picName.toLowerCase().includes(qLower) ||
        row.referenceCode.toLowerCase().includes(qLower) ||
        row.selectedPackage.toLowerCase().includes(qLower)
      );
    });
  }, [submissions, searchQuery, statusFilter, typeFilter]);

  const metrics = useMemo(() => {
    const total = submissions.length;
    const waiting = submissions.filter((r) => r.status === 'Menunggu QC').length;
    const verified = submissions.filter(
      (r) => r.status === 'Terverifikasi' || r.status === 'Dijadwalkan'
    ).length;

    const counts: Record<string, number> = {};
    for (const r of submissions) {
      counts[r.selectedPackage] = (counts[r.selectedPackage] ?? 0) + 1;
    }
    let topPkg = '—';
    let maxCount = 0;
    for (const [pkgName, cnt] of Object.entries(counts)) {
      if (cnt > maxCount) {
        maxCount = cnt;
        topPkg = pkgName.replace('Paket ', '');
      }
    }
    return { total, waiting, verified, topPkg };
  }, [submissions]);

  const handleExportCsv = () => {
    if (filteredSubmissions.length === 0) {
      onShowToast('Tidak ada data untuk diekspor.', 'info');
      return;
    }
    const headers = [
      'Kode Referensi',
      'Perusahaan',
      'PIC',
      'No WhatsApp',
      'Alamat Pemasangan',
      'Jenis Pengajuan',
      'Paket Dipilih',
      'Estimasi Mbps',
      'Status QC',
      'Catatan Admin',
    ];
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredSubmissions.map((r) =>
        [
          r.referenceCode,
          r.companyName,
          r.picName,
          r.whatsappNumber,
          r.installationAddress,
          r.requestType,
          r.selectedPackage,
          r.estimatedMbps ?? '',
          r.status,
          r.adminNotes,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pengajuan-astinet-qc-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('Rekap CSV berhasil diunduh.', 'success');
  };

  if (!authReady) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Memeriksa sesi autentikasi...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-800 mb-6 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Portal
          </button>
          <p className="text-sm font-medium text-blue-800 mb-1">Akses Internal QC</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-2">
            Login Admin Quality Control
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Masuk menggunakan akun Google terverifikasi untuk memeriksa antrean pengajuan
            berlangganan, memperbarui status QC, dan mengekspor laporan CSV.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 rounded-lg transition-colors cursor-pointer"
          >
            {signingIn ? 'Membuka login Google...' : 'Masuk dengan Google'}
          </button>
        </div>
      </div>
    );
  }

  if (isAuthorizedAdmin === null) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Memverifikasi hak akses Admin QC...</div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-slate-50 flex items-center justify-center px-4 py-16">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="w-11 h-11 rounded-full bg-amber-50 flex items-center justify-center text-amber-700 mb-4">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
            Akun belum terdaftar sebagai Admin QC
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Anda saat ini masuk sebagai{' '}
            <span className="font-mono font-medium text-slate-900">{user.email}</span>. Data
            pengajuan pelanggan dilindungi oleh aturan isolasi PII sehingga hanya akun Admin QC
            yang terdaftar yang dapat membacanya.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToPortal}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Kembali ke Portal
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Keluar &amp; Ganti Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (printRow) {
    return (
      <QcPrintDocument
        record={printRow}
        officerName={user.displayName || user.email?.split('@')[0] || 'Petugas QC'}
        officerEmail={user.email || ''}
        onClose={() => setPrintRow(null)}
        onShowToast={onShowToast}
      />
    );
  }

  return (
    <div className="bg-slate-50 min-h-[calc(100vh-4rem)] print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
        {/* Header bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
          <div>
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-800 mb-3 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Portal Publik
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Dasbor Admin Quality Control
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Masuk sebagai <span className="font-mono text-slate-800">{user.email}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadSubmissions()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Keluar
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-7 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Total Pengajuan</div>
            <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {metrics.total}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Menunggu QC</div>
            <div className="font-mono text-2xl font-semibold text-amber-700 tabular-nums mt-1">
              {metrics.waiting}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Terverifikasi / Dijadwalkan</div>
            <div className="font-mono text-2xl font-semibold text-green-700 tabular-nums mt-1">
              {metrics.verified}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Paket Terbanyak</div>
            <div className="font-display text-xl font-semibold text-slate-900 mt-1 truncate">
              {metrics.topPkg}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari perusahaan, PIC, atau kode referensi..."
              className="w-full pl-9 pr-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
              {(['all', ...STATUS_OPTIONS] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? 'Semua' : st}
                </button>
              ))}
            </div>
            <select
              aria-label="Filter jenis pengajuan"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | RequestType)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25"
            >
              <option value="all">Semua Jenis</option>
              <option value="Pasang Baru">Pasang Baru</option>
              <option value="Upgrade Paket">Upgrade Paket</option>
            </select>
          </div>
        </div>

        {/* Table */}
        {listError ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
            {listError}
          </div>
        ) : loadingList ? (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden p-4 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">
              {submissions.length === 0
                ? 'Belum ada pengajuan berlangganan'
                : 'Tidak ada data yang cocok dengan filter'}
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {submissions.length === 0
                ? 'Data akan muncul otomatis di sini setelah calon pelanggan mengirim formulir pengajuan dari portal utama.'
                : 'Ubah kata kunci pencarian atau pilih filter status yang berbeda.'}
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Perusahaan &amp; PIC</th>
                  <th className="py-3 px-4">No. WhatsApp</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Paket</th>
                  <th className="py-3 px-4 text-right">Estimasi</th>
                  <th className="py-3 px-4">Status QC</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredSubmissions.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-blue-800 whitespace-nowrap">
                      {row.referenceCode}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{row.companyName}</div>
                      <div className="text-xs text-slate-500">{row.picName}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {row.whatsappNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {row.requestType}
                    </td>
                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                      {row.selectedPackage}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 text-right tabular-nums whitespace-nowrap">
                      {row.estimatedMbps ? `${row.estimatedMbps} Mbps` : '—'}
                    </td>
                    <td className={`py-3 px-4 text-xs whitespace-nowrap ${getStatusTextClass(row.status)}`}>
                      {row.status}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(row)}
                          className="px-2.5 py-1 text-xs font-medium text-blue-800 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                        >
                          Proses QC
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintRow(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak Ringkasan / Lembar QC
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus ${row.referenceCode}`}
                          onClick={() => void handleDeleteRow(row)}
                          className="p-1 text-slate-400 hover:text-red-700 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* QC Review Modal */}
      {editingRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tinjau pengajuan QC"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 sm:p-7 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-slate-200">
              <div>
                <div className="font-mono text-xs font-medium text-blue-800 mb-0.5">
                  {editingRow.referenceCode}
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {editingRow.companyName}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup panel tinjauan"
                onClick={() => setEditingRow(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="space-y-2.5 text-sm mb-6">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Nama PIC</dt>
                <dd className="text-slate-900 font-medium text-right">{editingRow.picName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">WhatsApp</dt>
                <dd className="font-mono text-slate-900 tabular-nums text-right">
                  {editingRow.whatsappNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Jenis / Paket</dt>
                <dd className="text-slate-900 text-right">
                  {editingRow.requestType} · {editingRow.selectedPackage}
                </dd>
              </div>
              {editingRow.estimatedMbps && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Estimasi Kalkulator</dt>
                  <dd className="font-mono text-slate-900 tabular-nums text-right">
                    {editingRow.estimatedMbps} Mbps ({editingRow.deviceCount ?? '?'} perangkat)
                  </dd>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100">
                <dt className="text-slate-500 mb-1">Alamat Pemasangan</dt>
                <dd className="text-slate-800 leading-relaxed">
                  {editingRow.installationAddress}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSaveQcUpdate} className="space-y-4">
              <div>
                <label
                  htmlFor="qcStatusSelect"
                  className="block text-sm font-medium text-slate-900 mb-1.5"
                >
                  Status Quality Control
                </label>
                <select
                  id="qcStatusSelect"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as SubmissionStatus)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="qcAdminNotes"
                  className="block text-sm font-medium text-slate-900 mb-1.5"
                >
                  Catatan Verifikasi QC
                </label>
                <textarea
                  id="qcAdminNotes"
                  rows={3}
                  maxLength={FIELD_LIMITS.adminNotes.max}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Contoh: ODP terdekat tersedia 80 meter, jadwal survei Kamis pukul 10.00."
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800/25 focus:border-blue-800 resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const rowToPrint: SubmissionRecord = {
                      ...editingRow,
                      status: editStatus,
                      adminNotes: editNotes.trim(),
                    };
                    setEditingRow(null);
                    setPrintRow(rowToPrint);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Ringkasan / Lembar QC
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingRow(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingRow}
                    className="px-5 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:bg-slate-400 rounded-lg cursor-pointer"
                  >
                    {savingRow ? 'Menyimpan...' : 'Simpan Status QC'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
