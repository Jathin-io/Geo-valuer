import { Suspense, lazy, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { MobileShowcaseSection } from './components/MobileShowcaseSection';
import { Footer } from './components/Footer';
import { AuthModal } from './components/AuthModal';
import { ValuationPin } from './services/valuationStore';
import { supabase } from './services/supabaseClient';

const ReportGenSection = lazy(() =>
  import('./components/ReportGenSection').then((m) => ({ default: m.ReportGenSection }))
);
const EclipseArchiveSection = lazy(() =>
  import('./components/EclipseArchiveSection').then((m) => ({
    default: m.EclipseArchiveSection,
  }))
);
const ManyLocationsSection = lazy(() =>
  import('./components/ManyLocationsSection').then((m) => ({
    default: m.ManyLocationsSection,
  }))
);
const GeoValuerApp = lazy(() =>
  import('./components/GeoValuerApp').then((m) => ({ default: m.GeoValuerApp }))
);
const HistoryPage = lazy(() =>
  import('./components/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#03030A] text-white">
      <div className="flex flex-col items-center gap-3">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-[#6C3BFF] border-t-white" />
        <span className="font-display text-xs tracking-[0.22em] text-white/65 uppercase">
          Loading GeoValuer...
        </span>
      </div>
    </div>
  );
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [modalMode, setModalMode] = useState<'app' | 'login' | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [editTargetPin, setEditTargetPin] = useState<ValuationPin | null>(null);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Restore active Supabase session & subscribe to auth state changes
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  const scrollToReportGen = () => {
    requestAnimationFrame(() => {
      const el = document.getElementById('report-gen');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Automatically scroll to #report-gen when landing on /#report-gen
  useEffect(() => {
    if (!pathname.startsWith('/app') && !pathname.startsWith('/history')) {
      if (window.location.hash === '#report-gen') {
        setTimeout(scrollToReportGen, 120);
      }
    }
  }, [pathname]);

  const navigate = (to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
      setPathname(to);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const navigateToReportGen = () => {
    if (window.location.pathname !== '/' || window.location.hash !== '#report-gen') {
      window.history.pushState({}, '', '/#report-gen');
      setPathname('/');
    }
    setTimeout(scrollToReportGen, 80);
  };

  const handleOpenApp = (mode: 'app' | 'login') => {
    if (mode === 'app') {
      navigate('/app');
    } else {
      setModalMode('login');
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUserEmail(null);
  };

  if (pathname.startsWith('/history')) {
    return (
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<RouteLoadingFallback />}>
          <HistoryPage
            onBackHome={() => navigate('/')}
            onOpenMap={(coords) => {
              setEditTargetPin(null);
              setFocusCoords(coords ?? null);
              navigate('/app');
            }}
            onEditPin={(pin) => {
              setFocusCoords({ lat: pin.lat, lng: pin.lng });
              setEditTargetPin(pin);
              navigate('/app');
            }}
          />
        </Suspense>
      </MotionConfig>
    );
  }

  if (pathname.startsWith('/app')) {
    return (
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<RouteLoadingFallback />}>
          <GeoValuerApp
            onBackHome={() => navigate('/')}
            initialFocusCoords={focusCoords}
            initialEditPin={editTargetPin}
            onClearInitialEditPin={() => setEditTargetPin(null)}
            userEmail={userEmail}
            onOpenAuth={(mode) => setModalMode(mode)}
          />
        </Suspense>
        <AuthModal
          mode={modalMode}
          onClose={() => setModalMode(null)}
          onAuthenticated={(email) => setUserEmail(email)}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-[#03030A] text-white">
        <Navbar
          onOpenApp={handleOpenApp}
          onOpenHistory={() => navigate('/history')}
          onNavigateReportGen={navigateToReportGen}
          userEmail={userEmail}
          onLogout={handleLogout}
        />

        <main>
          <Hero onOpenApp={handleOpenApp} />
          <MobileShowcaseSection onOpenApp={handleOpenApp} />
          <Suspense fallback={<div className="min-h-[420px] bg-[#03030A]" />}>
            <ReportGenSection userEmail={userEmail} onOpenAuth={handleOpenApp} />
            <EclipseArchiveSection />
            <ManyLocationsSection />
          </Suspense>
        </main>

        <Footer onOpenApp={handleOpenApp} />
        <AuthModal
          mode={modalMode}
          onClose={() => setModalMode(null)}
          onAuthenticated={(email) => setUserEmail(email)}
        />
      </div>
    </MotionConfig>
  );
}
