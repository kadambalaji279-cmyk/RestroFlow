import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, ChefHat, LogOut, Menu, Plus, X } from 'lucide-react';
import { NAV_SECTIONS } from '../utils/constants';
import { useAuth } from '../context/AuthContext';
import { useRestaurant } from '../context/RestaurantContext';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/ui/Primitives';
import { resolveAssetUrl } from '../api/client';

function getPageMeta(pathname) {
  if (/^\/orders\/[^/]+/.test(pathname)) return { section: 'Operations', title: 'Order Details' };
  if (/^\/billing\/[^/]+/.test(pathname)) return { section: 'Billing', title: 'Invoice Preview' };
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (pathname === item.to || pathname.startsWith(`${item.to}/`)) {
        return { section: section.label, title: item.label.replace(' (POS)', '') };
      }
    }
  }
  return { section: 'Workspace', title: 'RestroFlow' };
}

function BrandMark({ logoUrl, compact = false }) {
  const resolved = resolveAssetUrl(logoUrl);
  if (resolved) {
    return (
      <img
        src={resolved}
        alt="Restaurant logo"
        className={`shrink-0 rounded-xl bg-white object-cover shadow-sm ${compact ? 'h-9 w-9' : 'h-10 w-10'}`}
      />
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-emerald-400 text-white shadow-lg shadow-brand-900/40 ${
        compact ? 'h-9 w-9' : 'h-10 w-10'
      }`}
    >
      <ChefHat className={compact ? 'h-5 w-5' : 'h-[22px] w-[22px]'} />
    </span>
  );
}

export { BrandMark };

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();
  const { restaurantName, settings } = useRestaurant();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const meta = getPageMeta(location.pathname);
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    await logout();
    toast.success('You have been signed out securely.');
    navigate('/login', { replace: true });
  };

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-950 text-white">
      {/* Brand */}
      <div className="flex items-center justify-between gap-3 px-5 pb-5 pt-6">
        <Link to="/dashboard" className="flex min-w-0 items-center gap-3">
          <BrandMark logoUrl={settings.logoUrl} />
          <span className="min-w-0">
            <span className="block font-display text-[17px] font-extrabold leading-tight tracking-tight text-white">
              RestroFlow
            </span>
            <span className="block truncate text-[11px] font-medium text-slate-400">{restaurantName}</span>
          </span>
        </Link>
        <button
          type="button"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 pb-4 pt-2">
        {visibleSections.map((section) => (
          <div key={section.label}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{section.label}</p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`nav-item group ${active ? 'nav-item-active' : ''}`}
                  >
                    <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-emerald-300' : 'text-slate-400 group-hover:text-slate-200'}`} />
                    <span className="truncate">{item.label}</span>
                    {item.to === '/pos' && (
                      <span className="ml-auto rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        POS
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User card */}
      <div className="border-t border-white/[0.07] p-3.5">
        <div className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3">
          <Avatar name={user?.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name || 'User'}</p>
            <p className="truncate text-[11px] text-slate-400">{role === 'ADMIN' ? 'Administrator' : 'Staff member'}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-rose-300 disabled:opacity-50"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-3 px-1 text-center text-[10px] font-medium tracking-wide text-slate-500">
          RESTROFLOW v1.0 · GST READY
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-72 shrink-0 lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm animate-fade-in" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[290px] max-w-[85vw] shadow-elevated animate-fade-in">{sidebar}</aside>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print glass-topbar">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              className="btn-icon -ml-1.5 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="hidden text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 sm:block">
                {meta.section}
              </p>
              <h1 className="truncate font-display text-[17px] font-bold text-slate-900">{meta.title}</h1>
            </div>

            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 md:flex">
              <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
              {today}
            </div>

            <Link to="/pos" className="btn-primary btn-sm hidden sm:inline-flex">
              <Plus className="h-3.5 w-3.5" /> New Order
            </Link>

            <div className="mx-1 hidden h-7 w-px bg-slate-200 sm:block" />

            <div className="flex items-center gap-2.5">
              <Avatar name={user?.name} size="sm" />
              <div className="hidden min-w-0 leading-tight xl:block">
                <p className="max-w-[140px] truncate text-[13px] font-semibold text-slate-800">{user?.name}</p>
                <p className="text-[11px] text-slate-500">{role === 'ADMIN' ? 'Administrator' : 'Staff'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
