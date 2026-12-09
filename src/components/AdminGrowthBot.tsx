import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Instagram,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Target,
  Wand2,
  Zap,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

interface StoreAuditAnalysis {
  analyzed: boolean;
  websiteReachable: boolean | null;
  hasOnlineBooking: boolean;
  bookingTool: string | null;
  paysCommissionLikely: boolean;
  hasWhatsappWidget: boolean;
  hasMobileMeta: boolean;
  findings: string[];
  recommendedAngle: string;
}

interface ProspectedStore {
  id: string;
  name: string;
  niche: string;
  phone: string | null;
  whatsappDigits: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  address: string | null;
  city: string;
  countryCode: string;
  competitorDetected: string | null;
  priority: 'hot' | 'warm' | 'social';
  priorityReason: string;
  alreadyInGlamzo: boolean;
  alreadyInLeads: boolean;
  analysis?: StoreAuditAnalysis;
  readyMessage?: string;
}

interface SeoStatus {
  canonicalCoreUrls: number;
  activePublicStores: number;
  lastIndexNowRun: string | null;
  lastAutoSyncReport: {
    ok: boolean;
    status?: number;
    submittedCount: number;
    timestamp: string;
    error?: string;
  } | null;
  indexNowKeyConfigured: boolean;
}

type LangCode = 'pt' | 'en' | 'es' | 'fr' | 'de' | 'nl' | 'it';
type ChannelType = 'whatsapp' | 'email' | 'instagram';

function buildClientOutreachCopy(opts: {
  storeName: string;
  city?: string;
  competitorDetected?: string | null;
  hasWebsite?: boolean;
  hasOnlineBooking?: boolean;
  lang: LangCode;
  channel: ChannelType;
  refCode?: string;
}) {
  const prefix = opts.lang === 'pt' ? '' : `/${opts.lang}`;
  const refQuery = opts.refCode?.trim() ? `?ref=${encodeURIComponent(opts.refCode.trim())}` : '';
  const partnerUrl = `https://www.glamzo.pt${prefix}/partner${refQuery}`;
  const name = opts.storeName.trim() || 'Equipa';
  const city = opts.city?.trim() ? ` (${opts.city.trim()})` : '';
  const comp = opts.competitorDetected;

  const templates: Record<LangCode, { subject: string; short: string; full: string }> = {
    pt: {
      subject: `Agenda online 0% comissões para ${name} (1.º mês grátis)`,
      short: `Olá equipa ${name}! 👋 ${
        comp
          ? `Analisei o perfil da ${name} e vi que usam ${comp}, que cobra comissões elevadas por reserva.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Analisei o site da ${name}${city} e reparei que ainda não têm marcação online automática 24h.`
            : `Reparei que a equipa de ${name}${city} ainda não tem uma página própria de marcações 24/7 sem comissões.`
      } Na Glamzo têm agenda online, lembretes automáticos contra faltas e 0% comissões por apenas 4,99€/mês (1.º mês grátis, sem fidelização). Vejam em 2 min: ${partnerUrl}`,
      full: `Olá equipa ${name},\n\n${
        comp
          ? `Analisei o perfil da ${name} e reparei que usam ${comp}, que cobra comissões elevadas por cada cliente novo.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Analisei o site da ${name}${city} e reparei que os clientes ainda não conseguem marcar horário online automaticamente 24h por dia.`
            : `Reparei que a equipa de ${name}${city} ainda não tem uma página própria de marcações 24/7 sem comissões.`
      }\n\nCom a Glamzo criam a vossa página profissional de marcações online em 2 minutos, reduzem faltas com lembretes automáticos e recebem diretamente sem perder comissões.\n\n• 1.º mês 100% GRÁTIS para testar sem risco\n• Apenas 4,99€/mês depois (sem fidelização)\n• 0% comissões sobre marcações\n\nPodem ver como funciona aqui: ${partnerUrl}\n\nCumprimentos,\nEquipa Glamzo`,
    },
    en: {
      subject: `0% commission online booking for ${name} (1st month free)`,
      short: `Hi ${name} team! ${
        comp
          ? `Noticed you use ${comp}, which takes high booking commissions.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Checked ${name}'s website and noticed clients still can't book 24/7 online.`
            : `Noticed ${name}${city} doesn't have an active 24/7 zero-commission booking link yet.`
      } With Glamzo you get 24/7 online booking, anti-no-show reminders & 0% commission for €4.99/mo (1st month free). Check it out: ${partnerUrl}`,
      full: `Hello ${name} team,\n\n${
        comp
          ? `I noticed you currently use ${comp}, which charges steep commissions per new client.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `I reviewed ${name}'s website and noticed clients still can't book automatically 24/7 online.`
            : `I noticed ${name}${city} doesn't have a dedicated 24/7 zero-commission booking link yet.`
      }\n\nWith Glamzo you launch your salon booking page in 2 minutes, cut no-shows with automated reminders, and keep 100% of your revenue.\n\n• 1st month 100% FREE\n• €4.99/month afterwards (cancel anytime)\n• 0% commission on bookings\n\nSee more: ${partnerUrl}\n\nBest regards,\nGlamzo Partner Team`,
    },
    es: {
      subject: `Agenda online 0% comisiones para ${name} (1er mes gratis)`,
      short: `¡Hola equipo de ${name}! ${
        comp
          ? `Vi que usáis ${comp}, que cobra altas comisiones por reserva.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Revisé la web de ${name} y vi que aún no tiene reserva online 24/7.`
            : `Vi que ${name}${city} aún no tiene página propia de reservas 24/7 sin comisiones.`
      } Con Glamzo tenéis agenda online, recordatorios anti-ausencias y 0% comisiones por 4,99€/mes (1er mes gratis). Más info: ${partnerUrl}`,
      full: `Hola equipo de ${name},\n\n${
        comp
          ? `Vi que actualmente usáis ${comp}, que cobra altas comisiones por cliente.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Revisé la web de ${name} y vi que aún no tiene reserva online automática 24/7.`
            : `Vi que ${name}${city} aún puede activar reservas online 24/7 sin comisiones.`
      }\n\nCon Glamzo creáis vuestra página en 2 minutos con recordatorios automáticos y 0% comisiones.\n\n• 1er mes 100% GRATIS\n• 4,99€/mes después (sin permanencia)\n• 0% comisiones\n\nVer cómo funciona: ${partnerUrl}\n\nUn saludo,\nEquipo Glamzo`,
    },
    fr: {
      subject: `Réservation en ligne 0% commission pour ${name} (1er mois offert)`,
      short: `Bonjour l'équipe ${name} ! ${
        comp
          ? `J'ai vu que vous utilisez ${comp}, qui prélève d'importantes commissions.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `J'ai consulté votre site et vu qu'il manque la réservation en ligne 24/7.`
            : `J'ai vu que ${name}${city} n'a pas encore de page de réservation 24/7 sans commission.`
      } Avec Glamzo : RDV 24/7, rappels auto et 0% commission pour 4,99€/mois (1er mois offert). Voir : ${partnerUrl}`,
      full: `Bonjour l'équipe ${name},\n\n${
        comp
          ? `J'ai vu que vous utilisez ${comp}, qui prélève de fortes commissions par client.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `J'ai consulté le site de ${name} et vu qu'il n'a pas encore de prise de RDV en ligne 24/7.`
            : `J'ai remarqué que ${name}${city} n'a pas encore de lien de réservation en ligne 24/7 sans commission.`
      }\n\nAvec Glamzo, lancez votre page en 2 minutes avec rappels anti-absences et 0% commission.\n\n• 1er mois 100% OFFERT\n• 4,99€/mois ensuite (sans engagement)\n• 0% commission\n\nDécouvrir : ${partnerUrl}\n\nCordialement,\nL'équipe Glamzo`,
    },
    de: {
      subject: `Online-Buchung mit 0% Provision für ${name} (1. Monat gratis)`,
      short: `Hallo ${name}-Team! ${
        comp
          ? `Mir ist aufgefallen, dass ihr ${comp} nutzt und hohe Provisionen zahlt.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Ich habe eure Website gesehen – noch fehlt eine 24/7 Online-Buchung.`
            : `Mir ist aufgefallen, dass ${name}${city} noch kein eigenes 24/7-Buchungssystem ohne Provision hat.`
      } Mit Glamzo: 24/7 Termine, Erinnerungen & 0% Provision für 4,99€/Monat (1. Monat gratis). Mehr: ${partnerUrl}`,
      full: `Hallo liebes ${name}-Team,\n\n${
        comp
          ? `Mir ist aufgefallen, dass ${name} aktuell ${comp} nutzt, was hohe Provisionen pro Buchung kostet.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Ich habe mir die Website von ${name} angeschaut und gesehen, dass noch keine automatische 24/7 Online-Buchung aktiv ist.`
            : `Mir ist aufgefallen, dass ${name}${city} noch kein eigenes 24/7-Buchungssystem ohne Provision nutzt.`
      }\n\nMit Glamzo startet ihr eure Buchungsseite in 2 Minuten mit automatischen Erinnerungen und 0% Provision.\n\n• 1. Monat 100% GRATIS\n• Danach 4,99€/Monat (monatlich kündbar)\n• 0% Buchungsprovision\n\nMehr erfahren: ${partnerUrl}\n\nViele Grüße,\nGlamzo Partner Team`,
    },
    nl: {
      subject: `Online afspraken 0% commissie voor ${name} (1e maand gratis)`,
      short: `Hoi team van ${name}! ${
        comp
          ? `Ik zag dat jullie ${comp} gebruiken met hoge boekingscommissies.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Ik bekeek jullie website en zag dat 24/7 online boeken nog ontbreekt.`
            : `Ik zag dat ${name}${city} nog geen eigen 24/7 boekingspagina zonder commissie heeft.`
      } Met Glamzo: 24/7 afspraken, herinneringen & 0% commissie voor €4,99/mnd (1e maand gratis): ${partnerUrl}`,
      full: `Hallo team van ${name},\n\n${
        comp
          ? `Ik zag dat ${name} momenteel ${comp} gebruikt, waarbij hoge commissies worden gerekend.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Ik bekeek de website van ${name} en zag dat klanten nog niet automatisch 24/7 online kunnen boeken.`
            : `Ik zag dat ${name}${city} nog geen eigen 24/7 online boekingssysteem zonder commissie heeft.`
      }\n\nMet Glamzo hebben jullie binnen 2 minuten een eigen boekingspagina met automatische herinneringen en 0% commissie.\n\n• 1e maand 100% GRATIS\n• Daarna €4,99/maand (altijd opzegbaar)\n• 0% commissie\n\nBekijk meer: ${partnerUrl}\n\nMet vriendelijke groet,\nTeam Glamzo`,
    },
    it: {
      subject: `Prenotazioni 0% commissioni per ${name} (1° mese gratis)`,
      short: `Ciao team di ${name}! ${
        comp
          ? `Ho visto che usate ${comp}, che trattiene commissioni alte.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Ho visitato il vostro sito e ho visto che manca la prenotazione online 24/7.`
            : `Ho visto che ${name}${city} non ha ancora una pagina prenotazioni 24/7 a 0% commissioni.`
      } Con Glamzo: prenotazioni 24/7, promemoria automatici e 0% commissioni a 4,99€/mese (1° mese gratis): ${partnerUrl}`,
      full: `Ciao team di ${name},\n\n${
        comp
          ? `Ho visto che utilizzate ${comp}, che trattiene commissioni elevate sulle prenotazioni.`
          : opts.hasWebsite && !opts.hasOnlineBooking
            ? `Ho controllato il sito di ${name} e ho visto che manca ancora una prenotazione online automatica 24/7.`
            : `Ho notato che ${name}${city} non ha ancora un sistema di prenotazione online 24/7 a 0% commissioni.`
      }\n\nCon Glamzo attivate la vostra pagina in 2 minuti con promemoria automatici e 0% commissioni.\n\n• 1° mese 100% GRATIS\n• Poi 4,99€/mese (senza vincoli)\n• 0% commissioni\n\nScopri di più: ${partnerUrl}\n\nUn saluto,\nTeam Glamzo`,
    },
  };

  const t = templates[opts.lang] || templates.pt;
  return {
    subject: t.subject,
    body: opts.channel === 'instagram' ? t.short : t.full,
    partnerUrl,
  };
}

const PRESET_CITIES = ['Lisboa', 'Porto', 'Braga', 'Madrid', 'Barcelona', 'Paris', 'Berlin', 'Amsterdam', 'London'];

export default function AdminGrowthBot() {
  const [city, setCity] = useState('Lisboa');
  const [niche, setNiche] = useState('all');
  const [onlyWithContact, setOnlyWithContact] = useState(true);
  const [preferMobileWaApp, setPreferMobileWaApp] = useState(() =>
    typeof navigator !== 'undefined' ? /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) : false
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [stores, setStores] = useState<ProspectedStore[]>([]);
  const [resolvedCity, setResolvedCity] = useState<string | null>(null);
  const [defaultLang, setDefaultLang] = useState<LangCode>('pt');
  const [searchSummary, setSearchSummary] = useState<{
    totalFound: number;
    hotCount: number;
    withPhone: number;
    usingCompetitor: number;
    alreadyInGlamzo: number;
  } | null>(null);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Track which stores Admin already opened WhatsApp for in this browser
  const [contactedStoreIds, setContactedStoreIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('glamzo_prospector_contacted');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Manual single-store analyzer state
  const [manualName, setManualName] = useState('');
  const [manualWebsite, setManualWebsite] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [analyzingManual, setAnalyzingManual] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);

  // Outreach composer state
  const [activeStore, setActiveStore] = useState<ProspectedStore | null>(null);
  const [pitchLang, setPitchLang] = useState<LangCode>('pt');
  const [pitchChannel, setPitchChannel] = useState<ChannelType>('whatsapp');
  const [refCode, setRefCode] = useState('');
  const [customDraft, setCustomDraft] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  // SEO Bot state
  const [seoStatus, setSeoStatus] = useState<SeoStatus | null>(null);
  const [loadingSeo, setLoadingSeo] = useState(false);
  const [pingingSeo, setPingingSeo] = useState(false);
  const [seoPingResult, setSeoPingResult] = useState<string | null>(null);

  const getToken = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token || '';
  };

  const markStoreContacted = (id: string) => {
    setContactedStoreIds((prev) => {
      const next = { ...prev, [id]: true };
      try {
        localStorage.setItem('glamzo_prospector_contacted', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const fetchSeoStatus = async () => {
    try {
      setLoadingSeo(true);
      const token = await getToken();
      if (!token) return;
      const res = await fetch('/api/admin/seo-bot-status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setSeoStatus(json);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingSeo(false);
    }
  };

  useEffect(() => {
    fetchSeoStatus();
  }, []);

  const handleRunSeoPing = async () => {
    try {
      setPingingSeo(true);
      setSeoPingResult(null);
      const res = await fetch('/api/seo/ping-indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        setSeoPingResult(`IndexNow enviado com sucesso (${json.count} URLs canónicos submetidos, HTTP ${json.status}).`);
      } else {
        setSeoPingResult(`Aviso IndexNow: ${json?.error || `HTTP ${json?.status || res.status}`}`);
      }
      await fetchSeoStatus();
    } catch (err: any) {
      setSeoPingResult(`Erro ao enviar IndexNow: ${err?.message || 'falha de rede'}`);
    } finally {
      setPingingSeo(false);
    }
  };

  const handleProspectSearch = async (targetCity?: string) => {
    const queryCity = (targetCity ?? city).trim();
    if (!queryCity) return;
    if (targetCity) setCity(targetCity);

    try {
      setSearching(true);
      setSearchError(null);
      setImportNotice(null);
      setSelectedIds({});

      const token = await getToken();
      const res = await fetch('/api/admin/growth/prospect-stores', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          city: queryCity,
          niche,
          onlyWithContact,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível pesquisar lojas nesta cidade.');
      }

      const found: ProspectedStore[] = Array.isArray(json.stores) ? json.stores : [];
      setStores(found);
      setResolvedCity(json.cityResolved || queryCity);
      const inferred = (json.defaultLang || 'pt') as LangCode;
      setDefaultLang(inferred);
      setPitchLang(inferred);
      setSearchSummary(json.summary || null);

      if (found.length > 0) {
        const firstNew = found.find((s) => !s.alreadyInGlamzo) || found[0];
        setActiveStore(firstNew);
      } else {
        setActiveStore(null);
      }
    } catch (err: any) {
      setSearchError(err?.message || 'Erro ao pesquisar estabelecimentos.');
    } finally {
      setSearching(false);
    }
  };

  const handleAnalyzeManualStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim() && !manualWebsite.trim()) return;
    try {
      setAnalyzingManual(true);
      setManualError(null);
      const token = await getToken();
      const res = await fetch('/api/admin/growth/analyze-store', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storeName: manualName.trim(),
          website: manualWebsite.trim(),
          phone: manualPhone.trim(),
          city: resolvedCity || city,
          countryCode: defaultLang === 'pt' ? 'PT' : defaultLang.toUpperCase(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível analisar esta loja.');
      }

      const customStore: ProspectedStore = {
        id: `manual_${Date.now()}`,
        name: json.storeName || manualName || 'Salão',
        niche: 'Análise Direta',
        phone: json.phone || manualPhone || null,
        whatsappDigits: json.whatsappDigits || null,
        email: json.email || null,
        website: manualWebsite.trim() || null,
        instagram: json.instagram || null,
        facebook: null,
        address: resolvedCity || city,
        city: resolvedCity || city,
        countryCode: defaultLang.toUpperCase(),
        competitorDetected: json.competitorDetected || null,
        priority: json.priority || 'hot',
        priorityReason: json.priorityReason || 'Analisada manualmente',
        alreadyInGlamzo: false,
        alreadyInLeads: false,
        analysis: json.analysis,
        readyMessage: json.readyMessage,
      };

      setStores((prev) => [customStore, ...prev]);
      setActiveStore(customStore);
      if (json.readyMessage) {
        setCustomDraft(json.readyMessage);
      }
      setManualName('');
      setManualWebsite('');
      setManualPhone('');
    } catch (err: any) {
      setManualError(err?.message || 'Erro ao analisar loja.');
    } finally {
      setAnalyzingManual(false);
    }
  };

  const selectableWithPhone = useMemo(
    () => stores.filter((s) => Boolean(s.whatsappDigits || s.phone) && !s.alreadyInGlamzo && !s.alreadyInLeads),
    [stores]
  );

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds]
  );

  const handleToggleSelectAllNew = () => {
    if (selectedCount === selectableWithPhone.length && selectableWithPhone.length > 0) {
      setSelectedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    selectableWithPhone.forEach((s) => {
      next[s.id] = true;
    });
    setSelectedIds(next);
  };

  const handleImportSelectedToCrm = async () => {
    const chosen = stores.filter((s) => selectedIds[s.id] && (s.phone || s.whatsappDigits));
    if (chosen.length === 0) return;
    try {
      setImporting(true);
      setImportNotice(null);
      const token = await getToken();
      const res = await fetch('/api/admin/growth/import-leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ stores: chosen }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Erro ao importar para CRM.');
      }
      setImportNotice(
        `${json.importedCount} novas lojas importadas para o CRM de Chamadas (${json.duplicatesSkipped} duplicadas ignoradas). Agora pode distribuí-las em "Equipas de Vendas".`
      );
      setStores((prev) =>
        prev.map((s) => (selectedIds[s.id] ? { ...s, alreadyInLeads: true } : s))
      );
      setSelectedIds({});
    } catch (err: any) {
      setImportNotice(`Erro: ${err?.message || 'falha ao importar'}`);
    } finally {
      setImporting(false);
    }
  };

  const composerTemplate = useMemo(() => {
    return buildClientOutreachCopy({
      storeName: activeStore?.name || 'Nome do Salão',
      city: activeStore?.city || resolvedCity || city,
      competitorDetected: activeStore?.competitorDetected,
      hasWebsite: Boolean(activeStore?.website),
      hasOnlineBooking: Boolean(activeStore?.analysis?.hasOnlineBooking),
      lang: pitchLang,
      channel: pitchChannel,
      refCode,
    });
  }, [activeStore, resolvedCity, city, pitchLang, pitchChannel, refCode]);

  useEffect(() => {
    setCustomDraft(composerTemplate.body);
    setAiError(null);
  }, [composerTemplate.body]);

  const handleEnhanceWithGemini = async () => {
    try {
      setAiGenerating(true);
      setAiError(null);
      const token = await getToken();
      const res = await fetch('/api/admin/growth/ai-pitch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storeName: activeStore?.name || 'Salão',
          city: activeStore?.city || resolvedCity || city,
          niche: activeStore?.niche || 'Beleza',
          lang: pitchLang,
          channel: pitchChannel,
          competitorDetected: activeStore?.competitorDetected || '',
          recommendedAngle: activeStore?.analysis?.recommendedAngle || '',
          partnerUrl: composerTemplate.partnerUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível gerar variação com IA.');
      }
      if (json?.text) {
        setCustomDraft(json.text);
      }
    } catch (err: any) {
      setAiError(err?.message || 'Erro ao contactar IA.');
    } finally {
      setAiGenerating(false);
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNotice(label);
    setTimeout(() => setCopiedNotice(null), 2500);
  };

  const buildWhatsappHref = (digits: string | null | undefined, message: string) => {
    if (!digits) return null;
    const clean = digits.replace(/\D/g, '');
    if (clean.length < 8) return null;
    const encoded = encodeURIComponent(message);
    if (preferMobileWaApp) {
      return `whatsapp://send?phone=${clean}&text=${encoded}`;
    }
    return `https://api.whatsapp.com/send?phone=${clean}&text=${encoded}`;
  };

  const getStoreWhatsappHref = (store: ProspectedStore) => {
    const digits = store.whatsappDigits || store.phone?.replace(/\D/g, '') || null;
    const msg =
      store.readyMessage ||
      buildClientOutreachCopy({
        storeName: store.name,
        city: store.city,
        competitorDetected: store.competitorDetected,
        hasWebsite: Boolean(store.website),
        hasOnlineBooking: Boolean(store.analysis?.hasOnlineBooking),
        lang: defaultLang,
        channel: 'whatsapp',
        refCode,
      }).body;
    return buildWhatsappHref(digits, msg);
  };

  const formatMailHref = (email: string | null, store: ProspectedStore) => {
    if (!email) return null;
    const msg = buildClientOutreachCopy({
      storeName: store.name,
      city: store.city,
      competitorDetected: store.competitorDetected,
      hasWebsite: Boolean(store.website),
      hasOnlineBooking: Boolean(store.analysis?.hasOnlineBooking),
      lang: defaultLang,
      channel: 'email',
      refCode,
    });
    return `mailto:${email}?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.body)}`;
  };

  return (
    <div id="admin-growth-bot" className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="border-b border-slate-200 pb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h3 className="text-xl font-extrabold tracking-tight text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-600" />
            <span>Robô Captador de Lojas &amp; Motor SEO</span>
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Pesquisa salões reais, analisa automaticamente o site de cada loja, prepara a mensagem personalizada e liga direto ao WhatsApp / WhatsApp Business em 1 clique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
          >
            <ExternalLink className="w-3.5 h-3.5 text-purple-600" />
            <span>Ver Sitemap</span>
          </a>
          <button
            type="button"
            onClick={handleRunSeoPing}
            disabled={pingingSeo}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
          >
            {pingingSeo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
            <span>{pingingSeo ? 'A enviar...' : 'Disparar Bot IndexNow'}</span>
          </button>
        </div>
      </div>

      {/* SEO & Automated Indexing Bot Card */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
              <Globe className="w-4.5 h-4.5" />
            </div>
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                Bot Automático de Indexação (Google / Bing / IA)
              </h4>
              <p className="text-[11px] text-slate-500">
                Sincronização automática agendada todos os dias às 08:00 UTC com URLs 100% canónicos.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchSeoStatus}
            disabled={loadingSeo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-600 cursor-pointer self-start"
          >
            <RefreshCw className={`w-3 h-3 ${loadingSeo ? 'animate-spin' : ''}`} />
            <span>Atualizar Estado</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
            <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">Rotas B2B Canónicas</span>
            <span className="text-lg font-black text-slate-900">{seoStatus?.canonicalCoreUrls ?? 55}</span>
          </div>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
            <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">Lojas Públicas Ativas</span>
            <span className="text-lg font-black text-slate-900">{seoStatus?.activePublicStores ?? '—'}</span>
          </div>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
            <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">Protocolo IndexNow</span>
            <span className="text-sm font-black text-emerald-600">
              {seoStatus?.indexNowKeyConfigured ? 'Ativo & Validado' : 'Configurado'}
            </span>
          </div>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
            <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">Último Envio</span>
            <span className="text-xs font-bold text-slate-800 block mt-0.5">
              {seoStatus?.lastIndexNowRun
                ? new Date(seoStatus.lastIndexNowRun).toLocaleString('pt-PT')
                : seoStatus?.lastAutoSyncReport?.timestamp
                  ? new Date(seoStatus.lastAutoSyncReport.timestamp).toLocaleString('pt-PT')
                  : 'Pronto a disparar'}
            </span>
          </div>
        </div>

        {seoPingResult && (
          <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs font-semibold text-purple-900">
            {seoPingResult}
          </div>
        )}
      </div>

      {/* Main Split: Store Finder (Left 7 cols) + Analyzer & Outreach Composer (Right 5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: B2B Store Finder */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <Target className="w-4.5 h-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900">Prospecção + Análise Automática de Lojas</h4>
                <p className="text-[11px] text-slate-500">
                  Encontra lojas reais, analisa os sites para extrair WhatsApp/falhas e gera o convite pronto.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] font-bold text-emerald-800 cursor-pointer select-none self-start">
              <input
                type="checkbox"
                checked={preferMobileWaApp}
                onChange={(e) => setPreferMobileWaApp(e.target.checked)}
                className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-600"
              />
              <Smartphone className="w-3.5 h-3.5" />
              <span>Abrir direto na App WhatsApp</span>
            </label>
          </div>

          {/* Search Controls */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">Cidade / Região</label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleProspectSearch();
                    }}
                    placeholder="Ex: Lisboa, Madrid, Berlin..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-purple-600"
                  />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">Nicho de Mercado</label>
                <select
                  aria-label="Selecionar nicho"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-purple-600 cursor-pointer"
                >
                  <option value="all">Todos os Negócios de Beleza</option>
                  <option value="hairdresser">Cabeleireiros &amp; Salões</option>
                  <option value="barber">Barbearias</option>
                  <option value="beauty">Estética &amp; Clínicas</option>
                  <option value="nails">Unhas / Manicure</option>
                  <option value="massage">Spas &amp; Massagens</option>
                  <option value="tattoo">Tatuagens &amp; Piercing</option>
                </select>
              </div>

              <div className="sm:col-span-3 flex items-end">
                <button
                  type="button"
                  onClick={() => handleProspectSearch()}
                  disabled={searching}
                  className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>{searching ? 'A analisar...' : 'Encontrar Lojas'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_CITIES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleProspectSearch(preset)}
                    disabled={searching}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                      city.toLowerCase() === preset.toLowerCase()
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyWithContact}
                  onChange={(e) => setOnlyWithContact(e.target.checked)}
                  className="rounded border-slate-300 text-purple-600 focus:ring-purple-600"
                />
                <span>Só lojas com contacto</span>
              </label>
            </div>
          </div>

          {searching && (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-purple-600 mx-auto" />
              <p className="text-xs font-bold text-slate-800">
                A procurar lojas em {city}, a analisar sites para extrair WhatsApp/emails e a preparar mensagens...
              </p>
              <p className="text-[11px] text-slate-500">Isto demora normalmente 3 a 6 segundos.</p>
            </div>
          )}

          {searchError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-semibold text-rose-700">
              {searchError}
            </div>
          )}

          {importNotice && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-semibold text-emerald-800">
              {importNotice}
            </div>
          )}

          {/* Results Summary + Batch Import */}
          {searchSummary && !searching && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
                  <span className="text-[9px] font-mono uppercase font-bold text-slate-500 block">Encontradas ({resolvedCity})</span>
                  <span className="text-lg font-black text-slate-900">{searchSummary.totalFound}</span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl">
                  <span className="text-[9px] font-mono uppercase font-bold text-emerald-700 block">Alta Prioridade</span>
                  <span className="text-lg font-black text-emerald-700">{searchSummary.hotCount}</span>
                </div>
                <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl">
                  <span className="text-[9px] font-mono uppercase font-bold text-purple-700 block">Com WhatsApp/Tel</span>
                  <span className="text-lg font-black text-purple-700">{searchSummary.withPhone}</span>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl">
                  <span className="text-[9px] font-mono uppercase font-bold text-amber-700 block">Em Concorrentes</span>
                  <span className="text-lg font-black text-amber-700">{searchSummary.usingCompetitor}</span>
                </div>
              </div>

              {stores.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <button
                    type="button"
                    onClick={handleToggleSelectAllNew}
                    className="text-xs font-bold text-slate-700 hover:text-purple-700 cursor-pointer"
                  >
                    {selectedCount === selectableWithPhone.length && selectableWithPhone.length > 0
                      ? 'Desmarcar todas'
                      : `Selecionar todas com telefone (${selectableWithPhone.length})`}
                  </button>

                  <button
                    type="button"
                    onClick={handleImportSelectedToCrm}
                    disabled={importing || selectedCount === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 transition-colors"
                  >
                    {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                    <span>Importar para CRM de Chamadas ({selectedCount})</span>
                  </button>
                </div>
              )}

              {/* Results List */}
              {stores.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-xs text-slate-500">
                  Nenhuma loja encontrada com estes filtros. Experimente desmarcar "Só lojas com contacto" ou escolher "Todos os Negócios de Beleza".
                </div>
              ) : (
                <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
                  {stores.map((store) => {
                    const waHref = getStoreWhatsappHref(store);
                    const mailHref = formatMailHref(store.email, store);
                    const isActive = activeStore?.id === store.id;
                    const wasContacted = Boolean(contactedStoreIds[store.id]);

                    return (
                      <div
                        key={store.id}
                        onClick={() => setActiveStore(store)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                          isActive
                            ? 'bg-purple-50/50 border-purple-400'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              disabled={(!store.phone && !store.whatsappDigits) || store.alreadyInGlamzo || store.alreadyInLeads}
                              checked={Boolean(selectedIds[store.id])}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                setSelectedIds((prev) => ({ ...prev, [store.id]: e.target.checked }))
                              }
                              className="mt-1 rounded border-slate-300 text-purple-600 focus:ring-purple-600 disabled:opacity-30"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-extrabold text-sm text-slate-900">{store.name}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                                  {store.niche}
                                </span>
                                {store.priority === 'hot' && !store.alreadyInGlamzo && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                    Alta Prioridade
                                  </span>
                                )}
                                {store.competitorDetected && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                                    Usa {store.competitorDetected}
                                  </span>
                                )}
                                {store.alreadyInGlamzo && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-800">
                                    Já na Glamzo
                                  </span>
                                )}
                                {!store.alreadyInGlamzo && store.alreadyInLeads && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                                    Já no CRM
                                  </span>
                                )}
                                {wasContacted && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                                    Contactada
                                  </span>
                                )}
                              </div>

                              <p className="text-[11px] text-slate-500 truncate">
                                {store.address || store.city}
                              </p>

                              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-600">
                                {(store.phone || store.whatsappDigits) && (
                                  <span className="inline-flex items-center gap-1 font-bold text-slate-800">
                                    <Phone className="w-3 h-3 text-emerald-600" />
                                    {store.phone || `+${store.whatsappDigits}`}
                                  </span>
                                )}
                                {store.email && (
                                  <span className="inline-flex items-center gap-1">
                                    <Mail className="w-3 h-3 text-purple-600" />
                                    {store.email}
                                  </span>
                                )}
                                {store.instagram && (
                                  <span className="inline-flex items-center gap-1">
                                    <Instagram className="w-3 h-3 text-pink-600" />
                                    {store.instagram}
                                  </span>
                                )}
                                {store.website && (
                                  <a
                                    href={store.website.startsWith('http') ? store.website : `https://${store.website}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 text-blue-600 hover:underline truncate max-w-[180px]"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Site</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex flex-wrap items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {waHref && (
                              <a
                                href={waHref}
                                target={preferMobileWaApp ? undefined : '_blank'}
                                rel="noopener noreferrer"
                                onClick={() => markStoreContacted(store.id)}
                                title="Abrir WhatsApp / WhatsApp Business com a mensagem pronta"
                                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-extrabold shadow-sm"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Enviar WhatsApp</span>
                              </a>
                            )}
                            {mailHref && (
                              <a
                                href={mailHref}
                                onClick={() => markStoreContacted(store.id)}
                                title="Enviar Email"
                                className="inline-flex items-center gap-1 px-2.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-[11px] font-bold"
                              >
                                <Mail className="w-3.5 h-3.5" />
                                <span>Email</span>
                              </a>
                            )}
                          </div>
                        </div>

                        {/* Store Audit Summary Box */}
                        {store.analysis && store.analysis.findings.length > 0 && (
                          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-mono font-bold uppercase text-purple-700">
                                Análise Automática:
                              </span>
                              <span className="text-[11px] font-semibold text-slate-800">
                                {store.analysis.recommendedAngle}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {store.analysis.findings.map((f, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!searchSummary && !searching && (
            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-2">
              <Search className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs font-bold text-slate-700">
                Escolha uma cidade acima e clique em "Encontrar Lojas"
              </p>
              <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                O robô pesquisa diretórios reais em segundos, analisa os websites para encontrar números de WhatsApp e cria logo a mensagem pronta a enviar.
              </p>
            </div>
          )}
        </div>

        {/* RIGHT: Direct Store Analyzer + Outreach Composer */}
        <div className="xl:col-span-5 space-y-6">
          {/* Manual Instant Store Analyzer */}
          <form
            onSubmit={handleAnalyzeManualStore}
            className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-3.5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Wand2 className="w-4 h-4 text-purple-600" />
              <div>
                <h4 className="text-sm font-black text-slate-900">Analisar Uma Loja Específica</h4>
                <p className="text-[11px] text-slate-500">
                  Cole o site ou número de qualquer salão (do Google Maps/Instagram) para analisar e abrir no WhatsApp Business.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Nome do Salão (ex: Barber Club)"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-purple-600"
              />
              <input
                type="text"
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value)}
                placeholder="Telefone / WhatsApp (opcional)"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-purple-600"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={manualWebsite}
                onChange={(e) => setManualWebsite(e.target.value)}
                placeholder="Website da loja (ex: https://salao.pt)"
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-purple-600"
              />
              <button
                type="submit"
                disabled={analyzingManual}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
              >
                {analyzingManual ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Analisar</span>
              </button>
            </div>

            {manualError && <p className="text-[11px] text-rose-600 font-semibold">{manualError}</p>}
          </form>

          {/* Outreach Message Composer */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-100 pb-4">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Send className="w-4 h-4 text-purple-600" />
                <span>Mensagem Pronta a Enviar</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {activeStore
                  ? `Loja selecionada: ${activeStore.name}`
                  : 'Selecione uma loja à esquerda ou analise uma acima.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">Idioma</label>
                <select
                  aria-label="Idioma do mercado"
                  value={pitchLang}
                  onChange={(e) => setPitchLang(e.target.value as LangCode)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-purple-600"
                >
                  <option value="pt">Português (PT / BR)</option>
                  <option value="en">English (UK / US / Global)</option>
                  <option value="es">Español (ES / LATAM)</option>
                  <option value="fr">Français (FR / BE / CH)</option>
                  <option value="de">Deutsch (DE / AT / CH)</option>
                  <option value="nl">Nederlands (NL / BE)</option>
                  <option value="it">Italiano (IT)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">Canal</label>
                <select
                  aria-label="Canal de contacto"
                  value={pitchChannel}
                  onChange={(e) => setPitchChannel(e.target.value as ChannelType)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-purple-600"
                >
                  <option value="whatsapp">WhatsApp / Business</option>
                  <option value="instagram">Instagram DM (Curto)</option>
                  <option value="email">Email Comercial</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                Código de Comercial / Origem (Opcional ?ref=)
              </label>
              <input
                type="text"
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
                placeholder="Ex: ig-lisboa ou maria-2026"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 outline-none focus:border-purple-600"
              />
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-purple-700 truncate">{composerTemplate.partnerUrl}</span>
              <button
                type="button"
                onClick={() => copyText(composerTemplate.partnerUrl, 'Link de parceiro copiado!')}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[10px] font-bold text-slate-700 shrink-0 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copiar Link</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-mono uppercase font-bold text-slate-500">Texto Personalizado</label>
                <button
                  type="button"
                  onClick={handleEnhanceWithGemini}
                  disabled={aiGenerating}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900 cursor-pointer disabled:opacity-50"
                >
                  {aiGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  <span>Melhorar com IA</span>
                </button>
              </div>
              <textarea
                rows={8}
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-900 leading-relaxed outline-none focus:border-purple-600 resize-y"
              />
              {aiError && <p className="text-[11px] text-amber-700 mt-1.5 font-medium">{aiError}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(customDraft, 'Mensagem copiada!')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar Mensagem</span>
              </button>

              {(activeStore?.whatsappDigits || activeStore?.phone) && (
                <a
                  href={
                    buildWhatsappHref(
                      activeStore.whatsappDigits || activeStore.phone?.replace(/\D/g, ''),
                      customDraft
                    ) || '#'
                  }
                  target={preferMobileWaApp ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  onClick={() => activeStore && markStoreContacted(activeStore.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-sm"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Ligar ao WhatsApp</span>
                </a>
              )}
            </div>

            {copiedNotice && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>{copiedNotice}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
