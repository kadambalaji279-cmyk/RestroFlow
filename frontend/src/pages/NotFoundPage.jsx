import { Link } from 'react-router-dom';
import { Compass, LayoutDashboard, LogIn, ReceiptText, ShoppingCart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function NotFoundPage() {
  const { isAuthenticated } = useAuth();
  const target = isAuthenticated ? '/dashboard' : '/login';

  return (
    <div className="flex min-h-[70vh] animate-fade-in items-center justify-center py-6">
      <div className="card relative w-full max-w-xl overflow-hidden px-6 py-12 text-center sm:px-10">
        {/* Decorative background */}
        <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="relative">
          <p className="bg-gradient-to-br from-brand-600 via-brand-500 to-emerald-400 bg-clip-text font-display text-[84px] font-extrabold leading-none tracking-tighter text-transparent sm:text-[104px]">
            404
          </p>
          <span className="mx-auto -mt-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-950 text-white shadow-lg shadow-navy-950/20">
            <Compass className="h-6 w-6" />
          </span>

          <h1 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-900">
            This table doesn’t exist
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            The page you’re looking for may have been moved, deleted, or never made it onto the menu. Let’s get you back
            to familiar ground.
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Link to={target} className="btn-primary w-full sm:w-auto">
              {isAuthenticated ? (
                <>
                  <LayoutDashboard className="h-4 w-4" /> Back to Dashboard
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" /> Go to Sign In
                </>
              )}
            </Link>
            {isAuthenticated && (
              <>
                <Link to="/pos" className="btn-secondary w-full sm:w-auto">
                  <ShoppingCart className="h-4 w-4" /> New Order
                </Link>
                <Link to="/billing" className="btn-secondary w-full sm:w-auto">
                  <ReceiptText className="h-4 w-4" /> Invoices
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
