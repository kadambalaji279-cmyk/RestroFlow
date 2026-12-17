import { useCallback, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRestaurant } from '../context/RestaurantContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, resolveAssetUrl } from '../api/client';
import { PageLoader } from '../components/ui/Primitives';

const DEMO_ACCOUNTS = [
  {
    role: 'ADMIN',
    title: 'Administrator',
    name: 'Aarav Mehta',
    email: 'admin@restroflow.com',
    password: 'Admin@123',
    blurb: 'Full access — POS, billing, inventory, reports, staff & settings.',
    tone: 'border-brand-200 bg-brand-50/60 hover:border-brand-400 hover:bg-brand-50',
    badge: 'bg-brand-600 text-white',
  },
  {
    role: 'STAFF',
    title: 'Staff',
    name: 'Priya Sharma',
    email: 'staff@restroflow.com',
    password: 'Staff@123',
    blurb: 'Take orders, manage tables, generate bills and record payments.',
    tone: 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-400 hover:bg-emerald-50',
    badge: 'bg-emerald-600 text-white',
  },
];

const HIGHLIGHTS = [
  { icon: ShoppingCart, title: 'Lightning-fast POS', text: 'Build orders, apply discounts and route them to tables in seconds.' },
  { icon: ReceiptText, title: 'GST-ready billing', text: 'Compliant invoices with configurable tax, PDF download and printing.' },
  { icon: Boxes, title: 'Live inventory deduction', text: 'Recipe-linked stock is deducted the moment an order is confirmed.' },
  { icon: BarChart3, title: 'Actionable analytics', text: 'Revenue trends, best sellers, payment mix and low-stock alerts.' },
];

export default function LoginPage() {
  const { user, initializing, login } = useAuth();
  const { restaurantName, settings } = useRestaurant();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeDemo, setActiveDemo] = useState('');

  const fillDemo = useCallback((account) => {
    setEmail(account.email);
    setPassword(account.password);
    setErrors({});
    setFormError('');
    setActiveDemo(account.role);
  }, []);

  if (initializing) return <PageLoader label="Checking your session…" />;
  if (user) return <Navigate to="/dashboard" replace />;

  const validate = () => {
    const next = {};
    if (!email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      toast.success(`Welcome back, ${String(loggedIn.name || '').split(' ')[0] || 'there'}!`, 'Signed in');
      const from = location.state?.from;
      const target = typeof from === 'string' && from.startsWith('/') && !from.startsWith('/login') ? from : '/dashboard';
      navigate(target, { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const logo = resolveAssetUrl(settings.logoUrl);

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* ---------------- Brand panel ---------------- */}
      <aside className="relative hidden w-[54%] max-w-[860px] flex-col justify-between overflow-hidden bg-navy-950 px-10 py-10 text-white lg:flex xl:px-16 xl:py-12">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-brand-600/35 blur-3xl" />
          <div className="absolute -right-20 top-1/3 h-[360px] h-[360px] rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="absolute bottom-[-140px] left-1/4 h-[380px] w-[380px] rounded-full bg-violet-600/20 blur-3xl" />
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
              backgroundSize: '48px 48px',
              maskImage: 'radial-gradient(ellipse at 30% 20%, black 10%, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(ellipse at 30% 20%, black 10%, transparent 70%)',
            }}
          />
        </div>

        <div className="relative flex items-center gap-3">
          {logo ? (
            <img src={logo} alt="Logo" className="h-11 w-11 rounded-2xl bg-white object-cover shadow-lg" />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-emerald-400 font-display text-lg font-extrabold shadow-lg shadow-brand-900/40">
              R
            </span>
          )}
          <div>
            <p className="font-display text-xl font-extrabold leading-none tracking-tight">RestroFlow</p>
            <p className="mt-1 text-[11px] font-medium tracking-wide text-slate-400">SMART RESTAURANT OS</p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" /> All-in-one restaurant workspace
          </span>
          <h1 className="mt-6 font-display text-[42px] font-extrabold leading-[1.08] tracking-tight xl:text-[50px]">
            Serve faster.
            <br />
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-brand-300 bg-clip-text text-transparent">
              Bill smarter.
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-slate-300">
            From the first order at the table to the final GST invoice and end-of-day report — run every part of{' '}
            <span className="font-semibold text-white">{restaurantName}</span> from one beautifully simple platform.
          </p>

          <div className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {HIGHLIGHTS.map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/[0.08] bg-white/[0.05] p-4 backdrop-blur-sm">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <p className="mt-3 text-sm font-bold text-white">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-6 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-300" /> JWT secured & role-based access
          </span>
          <span className="hidden xl:inline">·</span>
          <span className="hidden xl:inline">Demo payments are simulated</span>
        </div>
      </aside>

      {/* ---------------- Form panel ---------------- */}
      <main className="relative flex w-full flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[440px] animate-fade-in">
          {/* Mobile brand */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            {logo ? (
              <img src={logo} alt="Logo" className="h-11 w-11 rounded-2xl object-cover shadow-card" />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-emerald-400 font-display text-lg font-extrabold text-white shadow-card">
                R
              </span>
            )}
            <div>
              <p className="font-display text-xl font-extrabold leading-none tracking-tight text-slate-900">RestroFlow</p>
              <p className="mt-1 text-[11px] font-semibold tracking-wide text-slate-500">SMART RESTAURANT OS</p>
            </div>
          </div>

          <div className="card p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">Welcome back</p>
            <h2 className="mt-1.5 font-display text-[26px] font-extrabold tracking-tight text-slate-900">Sign in to your workspace</h2>
            <p className="mt-1.5 text-sm text-slate-500">Use your staff credentials to access the restaurant dashboard.</p>

            {formError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 animate-fade-in"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="font-medium">{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="label">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                      setActiveDemo('');
                    }}
                    placeholder="you@restaurant.com"
                    className={`input py-3 pl-10 ${errors.email ? 'input-error' : ''}`}
                  />
                </div>
                {errors.email && <p className="error-text">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="password" className="label">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                      setActiveDemo('');
                    }}
                    placeholder="Enter your password"
                    className={`input py-3 pl-10 pr-11 ${errors.password ? 'input-error' : ''}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="error-text">{errors.password}</p>}
              </div>

              <button type="submit" disabled={submitting} className="btn-primary btn-lg w-full">
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign in <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Demo accounts */}
            <div className="mt-7">
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Demo accounts · click to autofill</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => fillDemo(acc)}
                    className={`group rounded-2xl border p-3.5 text-left transition-all active:scale-[.98] ${
                      activeDemo === acc.role ? 'border-navy-900 bg-white ring-2 ring-navy-900/10' : acc.tone
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{acc.title}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${acc.badge}`}>
                        {acc.role}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-medium text-slate-600">{acc.email}</p>
                    <p className="truncate text-[11px] text-slate-500">{acc.password}</p>
                    <p className="mt-2 text-[11px] leading-snug text-slate-500">{acc.blurb}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            © {new Date().getFullYear()} RestroFlow · Smart Restaurant Management &amp; Billing
          </p>
          <p className="mt-1 text-center text-[11px] text-slate-400">
            Protected by JWT authentication. <Link to="/login" className="underline decoration-slate-300 underline-offset-2 hover:text-slate-600">Need help?</Link> Contact your restaurant administrator.
          </p>
        </div>
      </main>
    </div>
  );
}
