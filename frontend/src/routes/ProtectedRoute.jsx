import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/ui/Primitives';

export default function ProtectedRoute({ children, roles }) {
  const { user, role, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return <PageLoader label="Preparing your workspace…" />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (roles && roles.length > 0 && !roles.includes(role)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="card max-w-md p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert className="h-7 w-7" />
          </span>
          <h1 className="mt-4 font-display text-xl font-extrabold text-slate-900">Admin access required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            This section is restricted to administrator accounts. You are signed in as{' '}
            <span className="font-semibold text-slate-700">{role === 'STAFF' ? 'Staff' : role}</span>. Ask an admin if you
            need access.
          </p>
          <a href="/dashboard" className="btn-primary mt-6">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </a>
        </div>
      </div>
    );
  }

  return children;
}
