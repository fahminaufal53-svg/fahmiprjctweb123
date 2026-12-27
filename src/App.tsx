import { useCallback, useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { AppSectionView } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNav } from './components/TopNav';
import { PortalView } from './components/PortalView';
import { ResearchView } from './components/ResearchView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { Footer } from './components/Footer';

interface ToastState {
  id: number;
  message: string;
  variant: 'success' | 'error' | 'info';
}

export default function App() {
  const [activeView, setActiveView] = useState<AppSectionView>('portal');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, variant: 'success' | 'error' | 'info' = 'info') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, variant });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (currentUser && currentUser.emailVerified && currentUser.email) {
        // Keep basic user profile synced cleanly without any role fields
        void setDoc(
          doc(db, 'users', currentUser.uid),
          {
            displayName: (currentUser.displayName || currentUser.email.split('@')[0]).slice(0, 100),
            email: currentUser.email.slice(0, 150),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {
          // Non-blocking profile sync failure
        });
      }
    });
    return unsubscribe;
  }, []);

  const handleNavigateAnchor = useCallback(
    (sectionId: string) => {
      if (activeView !== 'portal') {
        setActiveView('portal');
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }, 80);
      } else {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    [activeView]
  );

  const handleSelectView = useCallback((view: AppSectionView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-white text-slate-900">
        <TopNav
          activeView={activeView}
          isAuthenticated={Boolean(user)}
          onNavigateAnchor={handleNavigateAnchor}
          onSelectView={handleSelectView}
        />

        <main className="flex-1">
          {activeView === 'portal' && (
            <PortalView
              onShowToast={showToast}
              onOpenResearch={() => handleSelectView('research')}
            />
          )}

          {activeView === 'research' && (
            <ResearchView
              user={user}
              authReady={authReady}
              onBackToPortal={() => handleSelectView('portal')}
              onRequireLogin={() => handleSelectView('admin')}
              onShowToast={showToast}
            />
          )}

          {activeView === 'admin' && (
            <AdminDashboardView
              user={user}
              authReady={authReady}
              onBackToPortal={() => handleSelectView('portal')}
              onShowToast={showToast}
            />
          )}
        </main>

        <Footer
          onNavigateAnchor={handleNavigateAnchor}
          onSelectView={handleSelectView}
        />

        {toast && (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-lg text-sm font-medium border shadow-lg transition-opacity print:hidden ${
              toast.variant === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : toast.variant === 'error'
                ? 'bg-red-800 text-white border-red-900'
                : 'bg-blue-900 text-white border-blue-950'
            }`}
          >
            {toast.message}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
