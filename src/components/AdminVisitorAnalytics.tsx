import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  Globe,
  Laptop,
  MousePointerClick,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  TrendingDown,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { supabase } from '../lib/supabase';

type RangeKey = '24h' | '7d' | '30d' | 'all';
type SessionFilter = 'all' | 'partner_funnel' | 'online' | 'ads' | 'dropped_b2b';

interface FunnelStep {
  key: string;
  label: string;
  count: number;
  dropOffPct: number;
  retentionFromPartnerPct: number;
}

interface PageStat {
  path: string;
  views: number;
  uniqueVisitors: number;
  avgScrollDepth: number;
  avgDurationSec: number;
  exits: number;
  exitRatePct: number;
}

interface BreakdownItem {
  name: string;
  count: number;
  pct: number;
}

interface SessionStep {
  ts: string;
  type: 'page_view' | 'scroll_depth' | 'cta_click' | 'funnel_step' | 'session_end';
  path: string;
  title?: string;
  label?: string;
  stage?: string;
  scrollDepth?: number;
  durationMs?: number;
}

interface VisitorSession {
  sessionId: string;
  visitorId: string;
  isActiveNow: boolean;
  startedAt: string;
  lastSeenAt: string;
  durationSec: number;
  pageViews: number;
  country: string;
  device: string;
  lang: string;
  source: string;
  utmSource: string | null;
  utmCampaign: string | null;
  hasAdClick: boolean;
  referrer: string | null;
  entryPath: string;
  exitPath: string;
  maxScrollDepth: number;
  maxStage: string;
  maxStageLabel: string;
  inPartnerFunnel: boolean;
  steps: SessionStep[];
}

interface VisitorAnalyticsResponse {
  range: RangeKey;
  generatedAt: string;
  summary: {
    onlineNow: number;
    visitsToday: number;
    uniqueVisitorsToday: number;
    pageViewsToday: number;
    periodVisits: number;
    periodUniqueVisitors: number;
    periodPageViews: number;
    totalVisits: number;
    totalUniqueVisitors: number;
    totalPageViews: number;
    avgSessionDurationSec: number;
    avgPagesPerSession: number;
    partnerToSignupRatePct: number;
    partnerToVerifiedRatePct: number;
  };
  funnel: FunnelStep[];
  pages: PageStat[];
  timeSeries: Array<{ label: string; visits: number; pageViews: number; partnerViews: number }>;
  breakdowns: {
    countries: BreakdownItem[];
    devices: BreakdownItem[];
    languages: BreakdownItem[];
    sources: BreakdownItem[];
  };
  recentSessions: VisitorSession[];
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0s';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${mins}m ${rem}s`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('pt-PT', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-PT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function getStepLabel(step: SessionStep): string {
  if (step.type === 'page_view') return `Visitou ${step.path}`;
  if (step.type === 'scroll_depth') return `Leu até ${step.scrollDepth || 0}% da página ${step.path}`;
  if (step.type === 'cta_click') return `Clicou CTA: "${step.label || 'Botão'}" em ${step.path}`;
  if (step.type === 'funnel_step') {
    const map: Record<string, string> = {
      signup_otp_requested: 'Submeteu email e pediu código OTP',
      signup_otp_error: 'Erro ao pedir código OTP',
      signup_account_verified: 'Conta verificada com código OTP',
      signup_verify_error: 'Erro ao verificar código OTP',
      setup_step_1: 'Assistente: Passo 1 (Dados do Salão)',
      setup_step_2: 'Assistente: Passo 2 (Morada & Localização)',
      setup_step_3: 'Assistente: Passo 3 (Horário & Serviços)',
      setup_step_4: 'Assistente: Passo 4 (Resumo do Plano)',
      setup_step_4_checkout: 'Iniciou Checkout Stripe (Cartão)',
      setup_step_4_error: 'Erro no Checkout Stripe',
      setup_step_5: 'Assistente: Passo 5 (Salão Pronto)',
      setup_completed: 'Subscrição PRO / Trial Ativado com Sucesso',
    };
    const key = step.stage || step.label || '';
    return map[key] || `Etapa: ${step.label || step.stage || key}`;
  }
  if (step.type === 'session_end') {
    const sec = Math.round((step.durationMs || 0) / 1000);
    return `Saiu de ${step.path} (${formatDuration(sec)}, scroll máx. ${step.scrollDepth || 0}%)`;
  }
  return step.path;
}

export default function AdminVisitorAnalytics() {
  const [range, setRange] = useState<RangeKey>('7d');
  const [data, setData] = useState<VisitorAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [sessionFilter, setSessionFilter] = useState<SessionFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const fetchAnalytics = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) {
          throw new Error('Sessão de administrador inválida.');
        }

        const res = await fetch(`/api/admin/visitor-analytics?range=${range}`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || `Erro HTTP ${res.status}`);
        }
        setData(json);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Não foi possível carregar os dados reais de visitantes.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range]
  );

  useEffect(() => {
    fetchAnalytics(false);
  }, [fetchAnalytics]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchAnalytics(true);
    }, 20000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchAnalytics]);

  const biggestDropOff = useMemo(() => {
    if (!data?.funnel) return null;
    // Focus on B2B pipeline steps (index 2 onwards: partner_landing -> subsequent steps)
    let worst: { from: string; to: string; dropPct: number; lost: number } | null = null;
    for (let i = 2; i < data.funnel.length; i++) {
      const prev = data.funnel[i - 1];
      const curr = data.funnel[i];
      if (prev.count > 0 && curr.dropOffPct > (worst?.dropPct ?? -1)) {
        worst = {
          from: prev.label,
          to: curr.label,
          dropPct: curr.dropOffPct,
          lost: Math.max(0, prev.count - curr.count),
        };
      }
    }
    return worst;
  }, [data]);

  const filteredSessions = useMemo(() => {
    if (!data?.recentSessions) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.recentSessions.filter((s) => {
      if (sessionFilter === 'partner_funnel' && !s.inPartnerFunnel) return false;
      if (sessionFilter === 'online' && !s.isActiveNow) return false;
      if (sessionFilter === 'ads' && !s.hasAdClick && !s.source.toLowerCase().includes('ads')) return false;
      if (
        sessionFilter === 'dropped_b2b' &&
        (!s.inPartnerFunnel || s.maxStage === 'checkout_or_complete' || s.maxStage === 'account_verified')
      ) {
        return false;
      }

      if (!q) return true;
      const hay = `${s.entryPath} ${s.exitPath} ${s.country} ${s.lang} ${s.source} ${s.utmCampaign || ''} ${s.maxStageLabel} ${s.visitorId}`.toLowerCase();
      return hay.includes(q);
    });
  }, [data, sessionFilter, searchQuery]);

  if (loading && !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-7 h-7 text-purple-600 animate-spin" />
        <p className="text-sm font-semibold text-slate-700">A carregar telemetria real e jornadas dos visitantes...</p>
      </div>
    );
  }

  return (
    <div id="admin-visitors" className="space-y-6 animate-fade-in">
      {/* Header Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Contador Real de Visitas & Diagnóstico de Funil
            </h3>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border border-emerald-200 bg-emerald-50 text-emerald-700">
              <span
                className={`w-2 h-2 rounded-full ${
                  (data?.summary.onlineNow || 0) > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              <span className="tabular-nums">{data?.summary.onlineNow || 0}</span> Online agora
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Tráfego real filtrado contra bots: veja cada página visitada, scroll máximo, cliques no plano e o ponto exato de saída.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { id: '24h', label: '24 Horas' },
                { id: '7d', label: '7 Dias' },
                { id: '30d', label: '30 Dias' },
                { id: 'all', label: 'Tudo' },
              ] as Array<{ id: RangeKey; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  range === opt.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              autoRefresh
                ? 'border-purple-200 bg-purple-50 text-purple-700'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            Auto 20s: {autoRefresh ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Online Agora (3 min)</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 tabular-nums font-mono">
            {data?.summary.onlineNow ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Sessões ativas sem saída</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Visitas Hoje</span>
            <Users className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 tabular-nums font-mono">
            {data?.summary.visitsToday ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {data?.summary.uniqueVisitorsToday ?? 0} visitantes únicos &bull; {data?.summary.pageViewsToday ?? 0} páginas
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Acumulado</span>
            <Eye className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 tabular-nums font-mono">
            {data?.summary.totalVisits ?? 0}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {data?.summary.totalUniqueVisitors ?? 0} únicos &bull; {data?.summary.totalPageViews ?? 0} pageviews
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tempo Médio / Sessão</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 tabular-nums font-mono">
            {formatDuration(data?.summary.avgSessionDurationSec ?? 0)}
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {data?.summary.avgPagesPerSession ?? 0} páginas por visita ({range})
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Conversão /partner</span>
            <MousePointerClick className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900 tabular-nums font-mono">
            {data?.summary.partnerToSignupRatePct ?? 0}%
          </div>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Chegou ao registo &bull; {data?.summary.partnerToVerifiedRatePct ?? 0}% verificou conta
          </p>
        </div>
      </div>

      {/* B2B Funnel & Time Series */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Funnel Diagnostic */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Funil Real da Página de Venda (/partner → Loja Ativa)
              </h4>
              <p className="text-xs text-slate-500">
                Mostra exatamente em que etapa os interessados estão a desistir.
              </p>
            </div>
            {biggestDropOff && biggestDropOff.dropPct > 0 && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Maior fuga ({biggestDropOff.dropPct}%): {biggestDropOff.from} → {biggestDropOff.to}
                </span>
              </div>
            )}
          </div>

          {!data || data.funnel.every((f) => f.count === 0) ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50">
              <p className="text-xs font-bold text-slate-700">Sem sessões registadas neste período ainda.</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Assim que visitantes reais abrirem o site ou a página /partner, cada passo aparecerá aqui automaticamente.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.funnel.map((step, idx) => {
                const base = Math.max(1, data.funnel[0]?.count || 1);
                const widthPct = Math.max(step.count > 0 ? 4 : 0, Math.round((step.count / base) * 100));
                const isBottleneck = biggestDropOff && biggestDropOff.to === step.label && step.dropOffPct > 25;
                return (
                  <div key={step.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-600 font-mono text-[10px] inline-flex items-center justify-center">
                          {idx + 1}
                        </span>
                        {step.label}
                      </span>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        {idx > 0 && step.dropOffPct > 0 && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              isBottleneck
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            -{step.dropOffPct}% queda
                          </span>
                        )}
                        <span className="text-sm font-black text-slate-900 min-w-[32px] text-right">
                          {step.count}
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          idx === 0
                            ? 'bg-slate-400'
                            : isBottleneck
                            ? 'bg-rose-500'
                            : idx >= 6
                            ? 'bg-emerald-500'
                            : 'bg-purple-600'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Traffic Chart */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
          <div className="border-b border-slate-100 pb-3 mb-4">
            <h4 className="text-sm font-extrabold text-slate-900">
              Volume Real de Visitas vs Página /partner
            </h4>
            <p className="text-xs text-slate-500">
              Evolução real no período selecionado ({range}).
            </p>
          </div>
          <div className="flex-1 min-h-[260px]">
            {data && data.timeSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.timeSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                  />
                  <Bar dataKey="visits" name="Sessões Totais" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="partnerViews" name="Sessões /partner" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full border border-dashed border-slate-200 rounded-xl flex items-center justify-center text-xs text-slate-500">
                Sem histórico gráfico para este intervalo.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { title: 'Origens de Tráfego', items: data?.breakdowns.sources || [], icon: Globe },
          { title: 'Países (Geo IP)', items: data?.breakdowns.countries || [], icon: Globe },
          { title: 'Idiomas do Navegador', items: data?.breakdowns.languages || [], icon: Globe },
          { title: 'Dispositivos', items: data?.breakdowns.devices || [], icon: Smartphone },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-white border border-slate-200 rounded-2xl p-4">
              <h5 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 mb-3">
                <Icon className="w-3.5 h-3.5 text-purple-600" />
                {card.title}
              </h5>
              {card.items.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Sem dados</p>
              ) : (
                <div className="space-y-2">
                  {card.items.slice(0, 6).map((item) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate pr-2">{item.name}</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                        {item.count}{' '}
                        <span className="text-slate-400 font-normal">({item.pct}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Per-Page Exit Rate & Depth Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              Desempenho por Página & Taxa de Abandono (Saídas)
            </h4>
            <p className="text-xs text-slate-500">
              Identifique rapidamente as páginas onde os visitantes fecham o site antes de avançar.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {data?.pages.length || 0} páginas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Página (URL)</th>
                <th className="py-3 px-4 text-right">Visitas</th>
                <th className="py-3 px-4 text-right">Únicos</th>
                <th className="py-3 px-4 text-right">Tempo Médio</th>
                <th className="py-3 px-4 text-right">Scroll Médio</th>
                <th className="py-3 px-4 text-right">Saídas (% Abandono)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {!data || data.pages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Nenhuma página visitada neste período.
                  </td>
                </tr>
              ) : (
                data.pages.map((p) => (
                  <tr key={p.path} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">{p.path}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                      {p.views}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {p.uniqueVisitors}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatDuration(p.avgDurationSec)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {p.avgScrollDepth}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold ${
                          p.exitRatePct >= 70 && p.views >= 3
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.exits} ({p.exitRatePct}%)
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Visitor Journeys Inspector */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              Jornada Individual de Cada Visitante (Cronológica)
            </h4>
            <p className="text-xs text-slate-500">
              Clique num visitante para abrir o percurso exato: página de entrada, scroll, cliques em botões e onde saiu.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'partner_funnel', label: 'Funil /partner' },
                  { id: 'dropped_b2b', label: 'Abandonaram Funil' },
                  { id: 'ads', label: 'Google Ads' },
                  { id: 'online', label: 'Online Agora' },
                ] as Array<{ id: SessionFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSessionFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    sessionFilter === f.id
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar página, país, campanha..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredSessions.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              <Filter className="w-6 h-6 text-slate-300 mx-auto mb-2" />
              Nenhuma sessão corresponde ao filtro selecionado.
            </div>
          ) : (
            filteredSessions.map((sess) => {
              const isOpen = expandedSessionId === sess.sessionId;
              const DeviceIcon =
                sess.device === 'mobile' ? Smartphone : sess.device === 'tablet' ? Tablet : Laptop;
              return (
                <div key={sess.sessionId} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedSessionId(isOpen ? null : sess.sessionId)}
                    className="w-full px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 sm:mt-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 sm:mt-0" />
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {sess.isActiveNow && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              ONLINE
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {formatDateTime(sess.startedAt)}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                            <DeviceIcon className="w-3 h-3" />
                            {sess.country !== '--' ? `${sess.country} · ` : ''}
                            {sess.lang}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              sess.hasAdClick
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-purple-50 text-purple-700'
                            }`}
                          >
                            {sess.source}
                            {sess.utmCampaign ? ` (${sess.utmCampaign})` : ''}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-mono font-bold text-slate-900">{sess.entryPath}</span>
                          {sess.exitPath !== sess.entryPath && (
                            <>
                              <ArrowRight className="w-3 h-3 text-slate-400" />
                              <span className="font-mono font-semibold text-purple-700">{sess.exitPath}</span>
                            </>
                          )}
                          <span className="text-slate-400">•</span>
                          <span className="text-slate-600 font-medium">
                            Etapa máxima: <strong className="text-slate-900">{sess.maxStageLabel}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 pl-7 lg:pl-0 shrink-0 text-xs font-mono tabular-nums text-slate-600">
                      <span>{sess.pageViews} pág.</span>
                      <span>Scroll {sess.maxScrollDepth}%</span>
                      <span className="font-bold text-slate-900">{formatDuration(sess.durationSec)}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 pl-12 bg-slate-50/70 border-t border-slate-100">
                      <div className="text-[11px] font-mono text-slate-500 mb-2 flex flex-wrap gap-4">
                        <span>Visitante: {sess.visitorId}</span>
                        <span>Sessão: {sess.sessionId}</span>
                        {sess.referrer && <span className="truncate max-w-md">Referrer: {sess.referrer}</span>}
                      </div>
                      <ol className="relative border-l border-slate-300 ml-2 space-y-2.5 py-1">
                        {sess.steps.map((st, sIdx) => (
                          <li key={`${st.ts}-${sIdx}`} className="ml-4 flex items-start gap-2.5 text-xs">
                            <span
                              className={`w-2.5 h-2.5 rounded-full -left-[5.5px] relative mt-1 shrink-0 ${
                                st.type === 'cta_click'
                                  ? 'bg-purple-600'
                                  : st.type === 'funnel_step'
                                  ? 'bg-emerald-600'
                                  : st.type === 'session_end'
                                  ? 'bg-rose-500'
                                  : 'bg-slate-400'
                              }`}
                            />
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0 mt-0.5">
                              {formatTime(st.ts)}
                            </span>
                            <span
                              className={`leading-relaxed ${
                                st.type === 'cta_click'
                                  ? 'font-bold text-purple-800'
                                  : st.type === 'funnel_step'
                                  ? 'font-bold text-emerald-800'
                                  : st.type === 'session_end'
                                  ? 'font-semibold text-rose-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {getStepLabel(st)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
