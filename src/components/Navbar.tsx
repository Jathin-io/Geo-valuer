import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  onOpenApp: (mode: 'app' | 'login') => void;
  onOpenHistory: () => void;
  onNavigateReportGen: () => void;
  userEmail: string | null;
  onLogout: () => void;
}

const NAV_LINKS = [
  { label: 'Why GeoValuer?', href: '#why-geovaluer' },
  { label: 'Map Lookup', href: '#map-lookup' },
  { label: 'Report Gen', href: '#report-gen' },
  { label: 'Docs', href: '#docs' },
];

export function Navbar({
  onOpenApp,
  onOpenHistory,
  onNavigateReportGen,
  userEmail,
  onLogout,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'bg-[#03030A]/75 backdrop-blur-xl border-b border-white/[0.1] shadow-[0_8px_40px_rgba(0,0,0,0.6)]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-6 lg:px-8">
        {/* Left: Bold minimalist white wordmark */}
        <a
          href="#"
          className="shrink-0 font-display text-base font-bold tracking-[0.22em] text-white transition-opacity hover:opacity-90"
        >
          GEOVALUER
        </a>

        {/* Center: Clean navigation links */}
        <nav
          className="hidden items-center gap-5 whitespace-nowrap md:flex lg:gap-7"
          aria-label="Primary"
        >
          {NAV_LINKS.map((link) =>
            link.label === 'Docs' ? (
              <button
                key={link.href}
                type="button"
                onClick={onOpenHistory}
                className="shrink-0 text-[13px] font-normal tracking-wide text-white/75 transition-colors duration-200 hover:text-white cursor-pointer"
              >
                {link.label}
              </button>
            ) : link.label === 'Report Gen' ? (
              <a
                key={link.href}
                href="/#report-gen"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateReportGen();
                }}
                className="shrink-0 text-[13px] font-normal tracking-wide text-white/75 transition-colors duration-200 hover:text-white cursor-pointer"
              >
                {link.label}
              </a>
            ) : (
              <a
                key={link.href}
                href={link.href}
                className="shrink-0 text-[13px] font-normal tracking-wide text-white/75 transition-colors duration-200 hover:text-white"
              >
                {link.label}
              </a>
            )
          )}
        </nav>

        {/* Right: Auth / CTA */}
        <div className="hidden shrink-0 items-center gap-3 md:flex lg:gap-4">
          {userEmail ? (
            <>
              <span
                title={userEmail}
                className="max-w-[140px] truncate rounded-full border border-[#C084FC]/35 bg-[#6C3BFF]/15 px-3 py-1 text-[11px] font-medium text-[#C084FC]"
              >
                {userEmail}
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="shrink-0 text-[13px] font-medium text-white/75 transition-colors hover:text-white cursor-pointer"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenApp('login')}
                className="shrink-0 text-[13px] font-medium text-white/75 transition-colors hover:text-white cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onOpenApp('app')}
                className="btn-primary-pill shrink-0 px-4.5 py-2 text-[13px] whitespace-nowrap cursor-pointer"
              >
                Open GeoValuer
              </button>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-b border-white/10 bg-[#03030A]/95 backdrop-blur-2xl md:hidden"
          >
            <div className="flex flex-col gap-4 px-6 py-6">
              {NAV_LINKS.map((link) =>
                link.label === 'Docs' ? (
                  <button
                    key={link.href}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenHistory();
                    }}
                    className="text-left text-sm text-white/75 transition-colors hover:text-white cursor-pointer"
                  >
                    {link.label}
                  </button>
                ) : link.label === 'Report Gen' ? (
                  <a
                    key={link.href}
                    href="/#report-gen"
                    onClick={(e) => {
                      e.preventDefault();
                      setMobileOpen(false);
                      onNavigateReportGen();
                    }}
                    className="text-sm text-white/75 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                ) : (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="text-sm text-white/75 transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                )
              )}
              <div className="mt-2 flex items-center gap-3 border-t border-white/10 pt-4">
                {userEmail ? (
                  <>
                    <span className="max-w-[160px] truncate text-xs text-[#C084FC]">
                      {userEmail}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onLogout();
                      }}
                      className="ml-auto text-sm font-medium text-white/80"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenApp('login');
                      }}
                      className="text-sm font-medium text-white/80"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenApp('app');
                      }}
                      className="btn-primary-pill ml-auto px-4 py-2 text-xs"
                    >
                      Open GeoValuer
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
