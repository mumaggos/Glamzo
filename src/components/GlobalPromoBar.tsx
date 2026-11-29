import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Sparkles, ArrowRight, X } from 'lucide-react';

export function GlobalPromoBar() {
  const location = useLocation();
  const [isVisible, setIsVisible] = useState(true);

  // Exibir APENAS em páginas de parceiros e software B2B (SEO), nunca na homepage nem no fluxo de cliente
  const isPartnerOrB2bPage = 
    location.pathname.startsWith('/partner') || 
    location.pathname.startsWith('/software-para') || 
    location.pathname.startsWith('/calculadora-') ||
    location.pathname.startsWith('/alternativa-');

  // Ocultar em painéis administrativos e de parceiros logados, e em páginas de clientes/home
  const isDashboardOrAdmin = 
    location.pathname.startsWith('/dashboard') || 
    location.pathname.startsWith('/admin') || 
    location.pathname.startsWith('/staff') || 
    location.pathname.startsWith('/partner/dashboard') || 
    location.pathname.startsWith('/chamadas') ||
    location.pathname.startsWith('/partner/setup');

  useEffect(() => {
    const isDismissed = sessionStorage.getItem('glamzo_promo_bar_dismissed');
    if (isDismissed === 'true') {
      setIsVisible(false);
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    sessionStorage.setItem('glamzo_promo_bar_dismissed', 'true');
  };

  if (!isVisible || !isPartnerOrB2bPage || isDashboardOrAdmin) return null;

  return (
    <aside 
      aria-label="Campanha para Salões e Barbearias"
      className="relative z-50 bg-gradient-to-r from-purple-700 via-indigo-700 to-rose-600 text-white px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold shadow-sm transition-all"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex-1 flex items-center justify-center gap-2 text-center flex-wrap">
          <span className="inline-flex items-center gap-1 bg-white/20 text-white px-2 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider shrink-0">
            <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
            Oferta Barbearias & Salões
          </span>
          <span className="font-semibold text-white/95">
            1 Mês 100% Grátis, depois apenas <strong className="text-white underline decoration-amber-300 decoration-2 underline-offset-2">4,99€ / $4.99 por mês</strong> sem comissões nem fidelização!
          </span>
          <Link 
            to="/partner/signup" 
            className="inline-flex items-center gap-1 bg-white text-slate-900 hover:bg-amber-300 hover:text-slate-950 px-3 py-1 rounded-full text-xs font-black transition-colors whitespace-nowrap shadow-sm ml-1"
          >
            <span>Experimentar 30 Dias</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <button 
          onClick={handleDismiss} 
          aria-label="Fechar aviso" 
          className="text-white/70 hover:text-white p-1 rounded-md transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}

export default GlobalPromoBar;
