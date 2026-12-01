import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { UserRole } from '../types';
import { getLangFromPath, stripLangPrefix } from '../utils/languages';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  const lang = getLangFromPath(location.pathname);
  const langPrefix = lang === 'pt' ? '' : `/${lang}`;

  // 1. Show dynamic, high-fidelity spinner while authenticating
  const isCheckingProfile = user && !profile;
  if (loading || isCheckingProfile) {
    return (
      <div id="loading-page" className="min-h-screen flex flex-col items-center justify-center bg-[#F8F9FC] gap-6">
        {/* Premium Glamzo spinner */}
        <div className="relative flex items-center justify-center">
          {/* Outer rotating ring */}
          <div className="absolute w-16 h-16 border-[3px] border-transparent border-t-purple-600 border-r-indigo-500 rounded-full animate-[spin_1.5s_linear_infinite]" />
          {/* Inner pulsing logo */}
          <div className="w-12 h-12 bg-white rounded-xl shadow-lg flex items-center justify-center animate-pulse z-10">
            <span className="text-xl font-black text-slate-900 tracking-tighter">G</span>
          </div>
        </div>
        <span className="text-xs tracking-widest font-bold font-sans text-slate-500 uppercase select-none animate-pulse">
          {t('protectedRoute.loadingSpace', 'A preparar o seu espaço...')}
        </span>
      </div>
    );
  }

  // 2. Guest protection: Redirect unauthenticated requests to login page base on directory path
  if (!user) {
    const path = stripLangPrefix(location.pathname);
    if (path.startsWith('/admin')) {
      return <Navigate to={`${langPrefix}/admin/login`} replace />;
    }
    if (path.startsWith('/partner/dashboard') || path.startsWith('/partner') || (allowedRoles && allowedRoles.includes('business') && !allowedRoles.includes('customer'))) {
      return <Navigate to={`${langPrefix}/partner/login`} replace />;
    }
    return <Navigate to={`${langPrefix}/login`} replace />;
  }

  // 3. Role authorization check
  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = profile?.role || 'customer';

    // If user role is NOT in the list of allowed privileges
    if (!allowedRoles.includes(userRole)) {
      // Redirect to their respective primary home dashboards
      switch (userRole) {
        case 'admin':
          return <Navigate to={`${langPrefix}/admin`} replace />;
        case 'business':
          return <Navigate to={`${langPrefix}/partner/setup`} replace />;
        case 'customer':
        default:
          return <Navigate to={`${langPrefix}/account`} replace />;
      }
    }
  }

  // 4. Authorized: Render request view
  return <>{children}</>;
}
