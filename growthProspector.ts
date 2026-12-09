import dns from "dns";
import express from "express";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

export interface StoreAuditAnalysis {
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

export interface ProspectedStore {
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
  lat: number | null;
  lon: number | null;
  competitorDetected: string | null;
  priority: "hot" | "warm" | "social";
  priorityReason: string;
  alreadyInGlamzo: boolean;
  alreadyInLeads: boolean;
  analysis: StoreAuditAnalysis;
  readyMessage: string;
}

export type OutreachChannel = "whatsapp" | "email" | "instagram";

const prospectCache = new Map<
  string,
  {
    ts: number;
    cityResolved: string;
    countryCode: string;
    rawStores: Omit<ProspectedStore, "alreadyInGlamzo" | "alreadyInLeads">[];
  }
>();

const CACHE_TTL_MS = 15 * 60 * 1000;

const COUNTRY_CALLING_CODES: Record<string, string> = {
  PT: "351",
  ES: "34",
  FR: "33",
  DE: "49",
  NL: "31",
  BE: "32",
  IT: "39",
  GB: "44",
  UK: "44",
  US: "1",
  CA: "1",
  BR: "55",
  CH: "41",
  AT: "43",
  LU: "352",
  IE: "353",
  AO: "244",
};

const TRUNK_ZERO_COUNTRIES = new Set(["FR", "DE", "NL", "BE", "GB", "UK", "CH", "AT", "LU", "IE"]);

export function toWhatsappDigits(rawPhone: string | null | undefined, countryCode = "PT"): string | null {
  if (!rawPhone) return null;
  const trimmed = String(rawPhone).trim();
  if (!trimmed) return null;

  let digits = trimmed.replace(/[^0-9+]/g, "");
  if (digits.startsWith("+")) {
    digits = digits.slice(1).replace(/\D/g, "");
    return digits.length >= 8 ? digits : null;
  }
  digits = digits.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
    return digits.length >= 8 ? digits : null;
  }
  if (digits.length < 7) return null;

  const cc = (countryCode || "PT").toUpperCase();
  const prefix = COUNTRY_CALLING_CODES[cc] || "351";

  if (digits.startsWith(prefix) && digits.length >= prefix.length + 7) {
    return digits;
  }

  if (TRUNK_ZERO_COUNTRIES.has(cc) && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return `${prefix}${digits}`;
}

function normalizePhoneDigits(raw: string | null | undefined): string {
  return String(raw || "").replace(/[^0-9]/g, "");
}

function normalizeNameKey(raw: string | null | undefined): string {
  return String(raw || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function detectCompetitor(text: string | null | undefined): string | null {
  if (!text) return null;
  const w = text.toLowerCase();
  if (w.includes("treatwell")) return "Treatwell";
  if (w.includes("fresha")) return "Fresha";
  if (w.includes("planity")) return "Planity";
  if (w.includes("booksy")) return "Booksy";
  if (w.includes("buk.pt") || w.includes("bukapp")) return "Buk";
  if (w.includes("zappy")) return "Zappy";
  if (w.includes("timify")) return "Timify";
  if (w.includes("shore.com")) return "Shore";
  if (w.includes("vagaro")) return "Vagaro";
  return null;
}

function classifyOsmNiche(tags: Record<string, string | undefined>, name: string): string {
  const lower = name.toLowerCase();
  const shop = String(tags.shop || "").toLowerCase();
  const beauty = String(tags.beauty || "").toLowerCase();

  if (shop === "tattoo" || /tattoo|tatuag|piercing/.test(lower) || beauty.includes("tattoo")) {
    return "Tatuagens & Piercing";
  }
  if (/barber|barbear|barbería|barbiere|herrenfriseur/.test(lower) || tags.barber === "yes") {
    return "Barbearia";
  }
  if (
    beauty.includes("nails") ||
    beauty.includes("manicure") ||
    /nail|unha|manicure|pedicure|ongles|nagelstudio/.test(lower)
  ) {
    return "Unhas & Nails";
  }
  if (
    shop === "massage" ||
    tags.amenity === "spa" ||
    beauty.includes("spa") ||
    /spa|massag|wellness|est[eé]tica|cl[ií]nica|laser|sobrancelh|brow|lash|pestana/.test(lower)
  ) {
    return "Estética & Spa";
  }
  if (shop === "beauty") return "Estética & Beleza";
  return "Cabeleireiro & Salão";
}

function matchesNicheFilter(storeNiche: string, storeName: string, filter: string): boolean {
  if (!filter || filter === "all") return true;
  const n = storeNiche.toLowerCase();
  const nm = storeName.toLowerCase();
  if (filter === "barber") return n.includes("barbearia") || /barber|barbear|barbería|barbiere/.test(nm);
  if (filter === "hairdresser") return n.includes("cabeleireiro") && !n.includes("barbearia");
  if (filter === "beauty") return n.includes("estética") || n.includes("spa");
  if (filter === "nails") return n.includes("unhas") || /nail|unha|manicure|ongles|nagel/.test(nm);
  if (filter === "massage") return n.includes("spa") || /massag|spa|wellness/.test(nm);
  if (filter === "tattoo") return n.includes("tatuagens") || /tattoo|tatuag/.test(nm);
  return true;
}

function inferLangFromCountry(countryCode: string): "pt" | "en" | "es" | "fr" | "de" | "nl" | "it" {
  const cc = (countryCode || "").toUpperCase();
  if (["PT", "BR", "AO", "MZ", "CV"].includes(cc)) return "pt";
  if (["ES", "MX", "AR", "CO", "CL", "PE"].includes(cc)) return "es";
  if (["FR", "MC", "LU"].includes(cc)) return "fr";
  if (["DE", "AT", "CH"].includes(cc)) return "de";
  if (["NL", "BE"].includes(cc)) return "nl";
  if (["IT", "SM"].includes(cc)) return "it";
  return "en";
}

async function analyzeWebsiteQuick(websiteUrl: string, countryCode: string): Promise<{
  reachable: boolean;
  extractedPhone: string | null;
  extractedWhatsappDigits: string | null;
  extractedEmail: string | null;
  extractedInstagram: string | null;
  competitor: string | null;
  hasOnlineBooking: boolean;
  bookingTool: string | null;
  hasWhatsappWidget: boolean;
  hasMobileMeta: boolean;
}> {
  const normalizedUrl = websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2600);

  try {
    const res = await fetch(normalizedUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GlamzoAuditBot/1.0; +https://www.glamzo.pt)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) {
      return {
        reachable: false,
        extractedPhone: null,
        extractedWhatsappDigits: null,
        extractedEmail: null,
        extractedInstagram: null,
        competitor: detectCompetitor(normalizedUrl),
        hasOnlineBooking: false,
        bookingTool: null,
        hasWhatsappWidget: false,
        hasMobileMeta: false,
      };
    }

    const html = (await res.text()).slice(0, 140000);
    const hasMobileMeta = /name=["']viewport["']/i.test(html);

    // Extract WhatsApp links first (highest signal for mobile outreach!)
    const waMatch = /(?:wa\.me\/|api\.whatsapp\.com\/send\?[^"'\s]*phone=|whatsapp:\/\/send\?[^"'\s]*phone=)(\+?[0-9]{8,15})/i.exec(
      html
    );
    const extractedWhatsappDigits = waMatch?.[1] ? toWhatsappDigits(waMatch[1], countryCode) : null;
    const hasWhatsappWidget = Boolean(extractedWhatsappDigits || /whatsapp/i.test(html));

    // Extract tel: links
    let extractedPhone: string | null = null;
    const telMatch = /href=["']tel:([^"']{7,22})["']/i.exec(html);
    if (telMatch?.[1]) {
      extractedPhone = telMatch[1].trim();
    } else {
      // Fallback visible text international/local PT-EU phone regex
      const textOnly = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ");
      const intlPhone = /(\+(?:351|34|33|49|31|32|39|44|55|1)[\s.-]?(?:\d[\s.-]?){8,11})/.exec(textOnly);
      if (intlPhone?.[1]) {
        extractedPhone = intlPhone[1].trim();
      } else if (countryCode === "PT") {
        const ptPhone = /\b((?:9[1236]\d|2\d{2})[\s.-]?\d{3}[\s.-]?\d{3})\b/.exec(textOnly);
        if (ptPhone?.[1]) extractedPhone = ptPhone[1].trim();
      }
    }

    // Extract email
    const mailMatch = /mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i.exec(html);
    const extractedEmail = mailMatch?.[1] && !/example|wixpress|sentry/i.test(mailMatch[1]) ? mailMatch[1] : null;

    // Extract Instagram handle
    const igMatch = /instagram\.com\/([a-zA-Z0-9._]{2,35})/i.exec(html);
    const igHandle =
      igMatch?.[1] && !["p", "reel", "explore", "stories", "accounts"].includes(igMatch[1].toLowerCase())
        ? `@${igMatch[1].replace(/\/$/, "")}`
        : null;

    // Detect third-party commission booking systems vs generic booking CTA
    const competitor = detectCompetitor(normalizedUrl) || detectCompetitor(html);
    let bookingTool: string | null = competitor;
    let hasOnlineBooking = Boolean(competitor);

    if (!hasOnlineBooking) {
      if (/calendly\.com|setmore\.com|simplybook|acuityscheduling|square\.site|appointments/i.test(html)) {
        hasOnlineBooking = true;
        bookingTool = "Agenda externa";
      } else if (/(?:book\s*now|agendar\s*online|marcar\s*online|reservar\s*cita|prendre\s*rdv|termin\s*buchen)/i.test(html)) {
        hasOnlineBooking = true;
        bookingTool = "Botão no site";
      }
    }

    return {
      reachable: true,
      extractedPhone,
      extractedWhatsappDigits,
      extractedEmail,
      extractedInstagram: igHandle,
      competitor,
      hasOnlineBooking,
      bookingTool,
      hasWhatsappWidget,
      hasMobileMeta,
    };
  } catch {
    return {
      reachable: false,
      extractedPhone: null,
      extractedWhatsappDigits: null,
      extractedEmail: null,
      extractedInstagram: null,
      competitor: detectCompetitor(normalizedUrl),
      hasOnlineBooking: false,
      bookingTool: null,
      hasWhatsappWidget: false,
      hasMobileMeta: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildOutreachCopy(opts: {
  storeName: string;
  city?: string;
  competitorDetected?: string | null;
  hasWebsite?: boolean;
  hasOnlineBooking?: boolean;
  countryCode?: string;
  lang?: string;
  channel: OutreachChannel;
  refCode?: string;
}): { lang: string; subject?: string; body: string; partnerUrl: string } {
  const lang = (opts.lang || inferLangFromCountry(opts.countryCode || "PT")) as
    | "pt"
    | "en"
    | "es"
    | "fr"
    | "de"
    | "nl"
    | "it";
  const prefix = lang === "pt" ? "" : `/${lang}`;
  const refQuery = opts.refCode?.trim() ? `?ref=${encodeURIComponent(opts.refCode.trim())}` : "";
  const partnerUrl = `https://www.glamzo.pt${prefix}/partner${refQuery}`;
  const name = opts.storeName.trim() || "Equipa";
  const city = opts.city?.trim() ? ` (${opts.city.trim()})` : "";
  const comp = opts.competitorDetected;

  if (lang === "en") {
    const angle = comp
      ? `I noticed you currently use ${comp}, which charges steep commissions per new booking.`
      : opts.hasWebsite && !opts.hasOnlineBooking
        ? `I checked ${name}'s website and noticed clients still can't book automatically 24/7 online.`
        : `I noticed ${name}${city} doesn't have an active 24/7 zero-commission online booking link yet.`;
    const subject = `0% commission online booking for ${name} (+ 1st month free)`;
    const body =
      opts.channel === "instagram"
        ? `Hi ${name} team! ${angle} With Glamzo, salons get 24/7 online booking, automated reminders to cut no-shows, and 0% booking commissions for just €4.99/mo (1st month free, cancel anytime). Try it in 2 min: ${partnerUrl}`
        : `Hello ${name} team,\n\n${angle}\n\nWith Glamzo you get your own booking page in 2 minutes, automated SMS/email reminders, and Stripe payouts with 0% commission on your services.\n\n• 1st month 100% FREE\n• €4.99/month afterwards (no lock-in)\n• 0% commission on clients\n\nSee how it works: ${partnerUrl}\n\nBest regards,\nGlamzo Partner Team`;
    return { lang, subject, body, partnerUrl };
  }

  if (lang === "es") {
    const angle = comp
      ? `Vi que actualmente usáis ${comp}, que cobra altas comisiones por cada reserva nueva.`
      : opts.hasWebsite && !opts.hasOnlineBooking
        ? `Revisé la web de ${name} y vi que aún no tiene reserva online automática 24/7.`
        : `Vi que ${name}${city} aún puede aprovechar reservas online 24/7 sin comisiones.`;
    const subject = `Agenda online con 0% comisiones para ${name} (1er mes gratis)`;
    const body =
      opts.channel === "instagram"
        ? `¡Hola equipo de ${name}! ${angle} Con Glamzo tenéis reservas online 24/7, recordatorios automáticos y 0% de comisiones por solo 4,99€/mes (1er mes gratis, sin permanencia). Probadlo en 2 min: ${partnerUrl}`
        : `Hola equipo de ${name},\n\n${angle}\n\nCon Glamzo creáis vuestra página de reservas en 2 minutos, reducís ausencias con recordatorios automáticos y cobráis con 0% comisiones.\n\n• 1er mes 100% GRATIS\n• 4,99€/mes después (sin permanencia)\n• 0% comisiones por cliente\n\nMás info aquí: ${partnerUrl}\n\nUn saludo,\nEquipo Glamzo`;
    return { lang, subject, body, partnerUrl };
  }

  if (lang === "fr") {
    const angle = comp
      ? `J'ai vu que vous utilisez ${comp}, qui prélève d'importantes commissions sur vos réservations.`
      : opts.hasWebsite && !opts.hasOnlineBooking
        ? `J'ai consulté le site de ${name} et j'ai vu qu'il n'a pas encore de prise de RDV en ligne 24/7.`
        : `J'ai remarqué que ${name}${city} n'a pas encore de lien de réservation en ligne 24/7 sans commission.`;
    const subject = `Réservation en ligne 0% commission pour ${name} (1er mois offert)`;
    const body =
      opts.channel === "instagram"
        ? `Bonjour l'équipe ${name} ! ${angle} Avec Glamzo : prise de RDV 24/7, rappels automatiques et 0% de commission pour 4,99€/mois (1er mois gratuit, sans engagement). Voir ici : ${partnerUrl}`
        : `Bonjour l'équipe ${name},\n\n${angle}\n\nAvec Glamzo, vous lancez votre page de réservation en 2 minutes avec rappels anti-absences et 0% de commission sur vos prestations.\n\n• 1er mois 100% OFFERT\n• 4,99€/mois ensuite (sans engagement)\n• 0% de commission\n\nDécouvrir l'offre : ${partnerUrl}\n\nCordialement,\nL'équipe Glamzo`;
    return { lang, subject, body, partnerUrl };
  }

  if (lang === "de") {
    const angle = comp
      ? `Mir ist aufgefallen, dass ${name} aktuell ${comp} nutzt, was hohe Provisionen pro Buchung kostet.`
      : opts.hasWebsite && !opts.hasOnlineBooking
        ? `Ich habe mir die Website von ${name} angeschaut und gesehen, dass noch keine automatische 24/7 Online-Terminbuchung aktiv ist.`
        : `Mir ist aufgefallen, dass ${name}${city} noch kein eigenes 24/7-Buchungssystem ohne Provision hat.`;
    const subject = `Online-Terminbuchung mit 0% Provision für ${name} (1. Monat gratis)`;
    const body =
      opts.channel === "instagram"
        ? `Hallo liebes ${name}-Team! ${angle} Mit Glamzo bekommt ihr 24/7-Online-Buchungen, automatische Erinnerungen & 0% Provision für nur 4,99€/Monat (1. Monat gratis). Hier testen: ${partnerUrl}`
        : `Hallo liebes ${name}-Team,\n\n${angle}\n\nMit Glamzo startet ihr eure eigene Buchungsseite in 2 Minuten – inklusive automatischer Termin-Erinnerungen und 0% Provision.\n\n• 1. Monat 100% GRATIS\n• Danach 4,99€/Monat (jederzeit kündbar)\n• 0% Buchungsprovision\n\nMehr erfahren: ${partnerUrl}\n\nViele Grüße,\nGlamzo Partner Team`;
    return { lang, subject, body, partnerUrl };
  }

  if (lang === "nl") {
    const angle = comp
      ? `Ik zag dat ${name} momenteel ${comp} gebruikt, waarbij hoge commissies worden gerekend.`
      : opts.hasWebsite && !opts.hasOnlineBooking
        ? `Ik bekeek de website van ${name} en zag dat klanten nog niet automatisch 24/7 online kunnen boeken.`
        : `Ik zag dat ${name}${city} nog geen eigen 24/7 online boekingssysteem zonder commissie heeft.`;
    const subject = `Online afspraken met 0% commissie voor ${name} (1e maand gratis)`;
    const body =
      opts.channel === "instagram"
        ? `Hoi team van ${name}! ${angle} Met Glamzo krijg je 24/7 online boekingen, automatische herinneringen en 0% commissie voor €4,99/mnd (1e maand gratis). Bekijk het hier: ${partnerUrl}`
        : `Hallo team van ${name},\n\n${angle}\n\nMet Glamzo hebben jullie binnen 2 minuten een eigen boekingspagina, automatische no-show herinneringen en 0% commissie.\n\n• 1e maand 100% GRATIS\n• Daarna €4,99/maand (maandelijks opzegbaar)\n• 0% commissie op klanten\n\nBekijk meer: ${partnerUrl}\n\nMet vriendelijke groet,\nTeam Glamzo`;
    return { lang, subject, body, partnerUrl };
  }

  if (lang === "it") {
    const angle = comp
      ? `Ho visto che utilizzate ${comp}, che trattiene commissioni elevate sulle prenotazioni.`
      : opts.hasWebsite && !opts.hasOnlineBooking
        ? `Ho controllato il sito di ${name} e ho visto che manca ancora una prenotazione online automatica 24/7.`
        : `Ho notato che ${name}${city} non ha ancora un sistema di prenotazione online 24/7 a 0% commissioni.`;
    const subject = `Prenotazioni online 0% commissioni per ${name} (1° mese gratis)`;
    const body =
      opts.channel === "instagram"
        ? `Ciao team di ${name}! ${angle} Con Glamzo avete prenotazioni 24/7, promemoria automatici e 0% commissioni a soli 4,99€/mese (1° mese gratis). Scopri di più: ${partnerUrl}`
        : `Ciao team di ${name},\n\n${angle}\n\nCon Glamzo attivate la vostra pagina prenotazioni in 2 minuti con promemoria automatici e 0% commissioni sui servizi.\n\n• 1° mese 100% GRATIS\n• Poi 4,99€/mese (senza vincoli)\n• 0% commissioni\n\nScopri l'offerta: ${partnerUrl}\n\nUn saluto,\nTeam Glamzo`;
    return { lang, subject, body, partnerUrl };
  }

  // Default PT
  const angle = comp
    ? `Analisei o perfil da ${name} e reparei que usam ${comp}, que cobra comissões elevadas por cada cliente novo.`
    : opts.hasWebsite && !opts.hasOnlineBooking
      ? `Analisei o site da ${name}${city} e reparei que os clientes ainda não conseguem marcar horário online automaticamente 24h por dia.`
      : `Reparei que a equipa de ${name}${city} ainda não tem uma página própria de marcações 24/7 sem comissões.`;

  const subject = `Agenda online 0% comissões para ${name} (1.º mês grátis)`;
  const body =
    opts.channel === "instagram"
      ? `Olá equipa ${name}! 👋 ${angle} Na Glamzo têm agenda online 24h, lembretes automáticos contra faltas e 0% comissões por apenas 4,99€/mês (1.º mês grátis, sem fidelização). Vejam em 2 min: ${partnerUrl}`
      : `Olá equipa ${name},\n\n${angle}\n\nCom a Glamzo criam a vossa página profissional de marcações online em 2 minutos, reduzem faltas com lembretes automáticos e recebem diretamente sem perder comissões.\n\n• 1.º mês 100% GRÁTIS para testar sem risco\n• Apenas 4,99€/mês depois (sem fidelização)\n• 0% comissões sobre marcações\n\nPodem ver como funciona aqui: ${partnerUrl}\n\nCumprimentos,\nEquipa Glamzo`;

  return { lang, subject, body, partnerUrl };
}

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const txt = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 120)}`);
    }
    return JSON.parse(txt);
  } finally {
    clearTimeout(timer);
  }
}

function getNominatimQueriesForNiche(city: string, niche: string): string[] {
  if (niche === "barber") {
    return [`barber ${city}`, `barbearia ${city}`, `[shop=hairdresser] ${city}`];
  }
  if (niche === "hairdresser") {
    return [`[shop=hairdresser] ${city}`];
  }
  if (niche === "beauty") {
    return [`[shop=beauty] ${city}`, `[amenity=spa] ${city}`];
  }
  if (niche === "nails") {
    return [`nails ${city}`, `manicure ${city}`, `[shop=beauty] ${city}`];
  }
  if (niche === "massage") {
    return [`[shop=massage] ${city}`, `[amenity=spa] ${city}`];
  }
  if (niche === "tattoo") {
    return [`[shop=tattoo] ${city}`];
  }
  return [`[shop=hairdresser] ${city}`, `[shop=beauty] ${city}`, `barber ${city}`, `[shop=massage] ${city}`];
}

function buildAnalysisAndMessage(params: {
  name: string;
  city: string;
  countryCode: string;
  website: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  competitorDetected: string | null;
  siteAudit: Awaited<ReturnType<typeof analyzeWebsiteQuick>> | null;
}): {
  analysis: StoreAuditAnalysis;
  priority: "hot" | "warm" | "social";
  priorityReason: string;
  readyMessage: string;
} {
  const { name, city, countryCode, website, phone, email, instagram, competitorDetected, siteAudit } = params;
  const findings: string[] = [];

  if (competitorDetected) {
    findings.push(`Usa ${competitorDetected} (provável pagamento de comissões por reserva)`);
  } else if (!website) {
    findings.push("Sem website próprio detetado");
  } else if (siteAudit && !siteAudit.reachable) {
    findings.push("Website listado não respondeu ou está offline");
  } else if (siteAudit && !siteAudit.hasOnlineBooking) {
    findings.push("Tem website, mas sem marcação online automática 24/7");
  } else if (siteAudit?.hasOnlineBooking) {
    findings.push(`Marcação no site via ${siteAudit.bookingTool || "formulário"}`);
  }

  if (siteAudit?.hasWhatsappWidget) findings.push("Atendimento WhatsApp detetado no site");
  if (phone) findings.push("Contacto direto de telefone/WhatsApp pronto");
  if (email) findings.push("Email comercial disponível");
  if (instagram) findings.push(`Instagram identificado (${instagram})`);

  let recommendedAngle = "Destacar página pronta em 2 min + lembretes automáticos + 1.º mês grátis";
  if (competitorDetected) {
    recommendedAngle = `Substituir comissões da ${competitorDetected} por 4,99€/mês com 0% comissões`;
  } else if (website && siteAudit && !siteAudit.hasOnlineBooking) {
    recommendedAngle = "Site atual não permite marcar online 24/7 — oferecer link de agenda imediato";
  } else if (!website) {
    recommendedAngle = "Loja sem presença web própria — entregar página profissional pronta em 2 minutos";
  }

  const hasDirectContact = Boolean(phone || email);
  let priority: "hot" | "warm" | "social" = "social";
  let priorityReason = "Sem telefone/email direto — abordar via Instagram ou visita";

  if (hasDirectContact && competitorDetected) {
    priority = "hot";
    priorityReason = `Alta prioridade: usa ${competitorDetected} + contacto direto pronto`;
  } else if (hasDirectContact && (!website || (siteAudit && !siteAudit.hasOnlineBooking))) {
    priority = "hot";
    priorityReason = !website
      ? "Alta prioridade: sem site próprio + WhatsApp/Telefone pronto"
      : "Alta prioridade: site sem marcação online 24h + contacto direto";
  } else if (hasDirectContact) {
    priority = "warm";
    priorityReason = "Contacto direto pronto (oferecer 0% comissões e 4,99€/mês)";
  } else if (instagram) {
    priority = "social";
    priorityReason = "Instagram encontrado — ideal para convite por DM";
  }

  const outreach = buildOutreachCopy({
    storeName: name,
    city,
    competitorDetected,
    hasWebsite: Boolean(website),
    hasOnlineBooking: Boolean(siteAudit?.hasOnlineBooking),
    countryCode,
    channel: "whatsapp",
  });

  return {
    analysis: {
      analyzed: true,
      websiteReachable: siteAudit ? siteAudit.reachable : null,
      hasOnlineBooking: Boolean(siteAudit?.hasOnlineBooking),
      bookingTool: siteAudit?.bookingTool || competitorDetected || null,
      paysCommissionLikely: Boolean(competitorDetected),
      hasWhatsappWidget: Boolean(siteAudit?.hasWhatsappWidget),
      hasMobileMeta: Boolean(siteAudit?.hasMobileMeta),
      findings,
      recommendedAngle,
    },
    priority,
    priorityReason,
    readyMessage: outreach.body,
  };
}

export function registerGrowthRoutes(
  app: express.Express,
  deps: {
    getSupabaseAdmin: () => any;
    verifyAdminRequest: (
      req: express.Request
    ) => Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }>;
  }
) {
  const { getSupabaseAdmin, verifyAdminRequest } = deps;

  app.post("/api/admin/growth/prospect-stores", express.json(), async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if ("error" in auth) {
        return res.status(auth.status).json({ error: auth.error });
      }

      const cityInput = String(req.body?.city || "").trim();
      const niche = String(req.body?.niche || "all").trim().toLowerCase();
      const onlyWithContact = Boolean(req.body?.onlyWithContact);

      if (!cityInput || cityInput.length < 2) {
        return res.status(400).json({ error: "Indique uma cidade válida (ex: Lisboa, Porto, Madrid, Berlin)." });
      }

      const cacheKey = `${cityInput.toLowerCase()}::${niche}`;
      let cached = prospectCache.get(cacheKey);
      const now = Date.now();

      if (!cached || now - cached.ts > CACHE_TTL_MS) {
        const queries = getNominatimQueriesForNiche(cityInput, niche);
        const collectedElements: any[] = [];
        const seenOsmIds = new Set<string>();
        let countryCode = "";
        let cityResolved = cityInput;
        let lastQueryErr: string | null = null;

        const batchResults = await Promise.all(
          queries.map(async (q) => {
            try {
              const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
                q
              )}&format=json&addressdetails=1&extratags=1&limit=40`;
              return await fetchJsonWithTimeout(
                url,
                { headers: { "User-Agent": "GlamzoB2BProspector/2.0 (glamzo.suporte@gmail.com)" } },
                7000
              );
            } catch (qErr: any) {
              lastQueryErr = qErr?.message || String(qErr);
              console.warn(`[GrowthProspector] Query "${q}" warning:`, lastQueryErr);
              return [];
            }
          })
        );

        for (const batch of batchResults) {
          if (!Array.isArray(batch)) continue;
          for (const item of batch) {
            if (item.address?.country_code && !countryCode) {
              countryCode = String(item.address.country_code).toUpperCase();
            }
            const candidateCity =
              item.address?.city || item.address?.town || item.address?.municipality;
            if (candidateCity && cityResolved === cityInput) {
              cityResolved = String(candidateCity);
            }
            const osmUid = `${item.osm_type || "n"}_${item.osm_id}`;
            if (seenOsmIds.has(osmUid)) continue;
            seenOsmIds.add(osmUid);
            collectedElements.push(item);
          }
        }

        if (!countryCode) countryCode = "PT";

        if (collectedElements.length === 0 && lastQueryErr) {
          return res.status(502).json({
            error: `Falha temporária ao consultar diretório local (${lastQueryErr}). Tente novamente dentro de segundos.`,
          });
        }

        // First-pass parse
        const seenNames = new Set<string>();
        interface InterimStore {
          id: string;
          name: string;
          niche: string;
          phone: string | null;
          email: string | null;
          website: string | null;
          instagram: string | null;
          facebook: string | null;
          address: string | null;
          city: string;
          countryCode: string;
          lat: number | null;
          lon: number | null;
        }
        const interim: InterimStore[] = [];

        for (const item of collectedElements) {
          const tags = item.extratags || {};
          const rawName = String(item.name || item.display_name?.split(",")[0] || "").trim();
          if (!rawName || rawName.length < 2) continue;

          // Skip city/administrative placeholders if Nominatim returns a boundary place
          if (item.class === "boundary" || item.class === "place") continue;

          const nameKey = normalizeNameKey(rawName);
          if (seenNames.has(nameKey)) continue;

          const syntheticTags = {
            ...tags,
            shop: item.class === "shop" ? item.type : tags.shop,
            amenity: item.class === "amenity" ? item.type : tags.amenity,
          };

          const storeNiche = classifyOsmNiche(syntheticTags, rawName);
          if (!matchesNicheFilter(storeNiche, rawName, niche)) continue;
          seenNames.add(nameKey);

          const phone =
            String(tags.phone || tags["contact:phone"] || tags["contact:mobile"] || tags.mobile || "").trim() || null;
          const email = String(tags.email || tags["contact:email"] || "").trim() || null;
          const website = String(tags.website || tags["contact:website"] || tags.url || "").trim() || null;
          const instagram = String(tags["contact:instagram"] || tags.instagram || "").trim() || null;
          const facebook = String(tags["contact:facebook"] || tags.facebook || "").trim() || null;

          const addrObj = item.address || {};
          const street = [addrObj.road, addrObj.house_number].filter(Boolean).join(" ").trim();
          const addrCity = String(addrObj.city || addrObj.town || addrObj.municipality || cityResolved).trim();
          const address = [street, addrObj.postcode, addrCity].filter(Boolean).join(", ") || null;

          interim.push({
            id: `${item.osm_type || "n"}_${item.osm_id}`,
            name: rawName,
            niche: storeNiche,
            phone,
            email,
            website,
            instagram,
            facebook,
            address,
            city: addrCity,
            countryCode,
            lat: item.lat ? Number(item.lat) : null,
            lon: item.lon ? Number(item.lon) : null,
          });
        }

        // Parallel automatic website audit for top 10 websites (extracts hidden WhatsApp/Phone/Email/Booking gaps!)
        const storesWithSites = interim.filter((s) => Boolean(s.website)).slice(0, 10);
        const siteAuditMap = new Map<string, Awaited<ReturnType<typeof analyzeWebsiteQuick>>>();

        await Promise.all(
          storesWithSites.map(async (s) => {
            if (!s.website) return;
            const audit = await analyzeWebsiteQuick(s.website, s.countryCode);
            siteAuditMap.set(s.id, audit);
          })
        );

        const parsedRaw: Omit<ProspectedStore, "alreadyInGlamzo" | "alreadyInLeads">[] = interim.map((s) => {
          const siteAudit = siteAuditMap.get(s.id) || null;
          const finalPhone = s.phone || siteAudit?.extractedPhone || null;
          const finalWaDigits =
            siteAudit?.extractedWhatsappDigits || toWhatsappDigits(finalPhone, s.countryCode);
          const finalEmail = s.email || siteAudit?.extractedEmail || null;
          const finalInstagram = s.instagram || siteAudit?.extractedInstagram || null;
          const competitorDetected = detectCompetitor(s.website) || siteAudit?.competitor || null;

          const built = buildAnalysisAndMessage({
            name: s.name,
            city: s.city,
            countryCode: s.countryCode,
            website: s.website,
            phone: finalPhone,
            email: finalEmail,
            instagram: finalInstagram,
            competitorDetected,
            siteAudit,
          });

          return {
            ...s,
            phone: finalPhone || (finalWaDigits ? `+${finalWaDigits}` : null),
            whatsappDigits: finalWaDigits,
            email: finalEmail,
            instagram: finalInstagram,
            competitorDetected,
            priority: built.priority,
            priorityReason: built.priorityReason,
            analysis: built.analysis,
            readyMessage: built.readyMessage,
          };
        });

        const rankWeight = { hot: 0, warm: 1, social: 2 };
        parsedRaw.sort((a, b) => rankWeight[a.priority] - rankWeight[b.priority]);

        cached = { ts: now, cityResolved, countryCode, rawStores: parsedRaw };
        prospectCache.set(cacheKey, cached);
      }

      // Cross-check against real Supabase businesses & leads
      const sb = getSupabaseAdmin();
      const [{ data: existingBusinesses }, { data: existingLeads }] = await Promise.all([
        sb.from("businesses").select("name, phone").limit(2000),
        sb.from("leads").select("nome_loja, telefone").limit(5000),
      ]);

      const glamzoPhones = new Set(
        (existingBusinesses || []).map((b: any) => normalizePhoneDigits(b.phone)).filter((p: string) => p.length >= 6)
      );
      const glamzoNames = new Set(
        (existingBusinesses || []).map((b: any) => normalizeNameKey(b.name)).filter((n: string) => n.length >= 4)
      );
      const leadPhones = new Set(
        (existingLeads || []).map((l: any) => normalizePhoneDigits(l.telefone)).filter((p: string) => p.length >= 6)
      );
      const leadNames = new Set(
        (existingLeads || []).map((l: any) => normalizeNameKey(l.nome_loja)).filter((n: string) => n.length >= 4)
      );

      let enriched: ProspectedStore[] = cached.rawStores.map((s) => {
        const phoneDigits = normalizePhoneDigits(s.phone);
        const nameKey = normalizeNameKey(s.name);
        return {
          ...s,
          alreadyInGlamzo: (phoneDigits.length >= 6 && glamzoPhones.has(phoneDigits)) || glamzoNames.has(nameKey),
          alreadyInLeads: (phoneDigits.length >= 6 && leadPhones.has(phoneDigits)) || leadNames.has(nameKey),
        };
      });

      if (onlyWithContact) {
        enriched = enriched.filter((s) => Boolean(s.whatsappDigits || s.phone || s.email || s.instagram));
      }

      const summary = {
        totalFound: enriched.length,
        hotCount: enriched.filter((s) => s.priority === "hot" && !s.alreadyInGlamzo).length,
        withPhone: enriched.filter((s) => Boolean(s.whatsappDigits || s.phone)).length,
        usingCompetitor: enriched.filter((s) => Boolean(s.competitorDetected)).length,
        alreadyInGlamzo: enriched.filter((s) => s.alreadyInGlamzo).length,
      };

      res.json({
        cityResolved: cached.cityResolved,
        countryCode: cached.countryCode,
        defaultLang: inferLangFromCountry(cached.countryCode),
        summary,
        stores: enriched.slice(0, 100),
      });
    } catch (err: any) {
      console.error("[GrowthProspector] prospect-stores error:", err?.message || err);
      res.status(500).json({ error: err?.message || "Erro ao pesquisar estabelecimentos." });
    }
  });

  app.post("/api/admin/growth/analyze-store", express.json(), async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if ("error" in auth) {
        return res.status(auth.status).json({ error: auth.error });
      }

      const storeName = String(req.body?.storeName || "").trim();
      const website = String(req.body?.website || "").trim();
      const city = String(req.body?.city || "").trim();
      const phoneInput = String(req.body?.phone || "").trim() || null;
      const countryCode = String(req.body?.countryCode || "PT").trim().toUpperCase();

      if (!storeName && !website) {
        return res.status(400).json({ error: "Indique o nome da loja ou o website para analisar." });
      }

      const siteAudit = website ? await analyzeWebsiteQuick(website, countryCode) : null;
      const finalPhone = phoneInput || siteAudit?.extractedPhone || null;
      const whatsappDigits = siteAudit?.extractedWhatsappDigits || toWhatsappDigits(finalPhone, countryCode);
      const competitorDetected = detectCompetitor(website) || siteAudit?.competitor || null;

      const built = buildAnalysisAndMessage({
        name: storeName || website.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0],
        city,
        countryCode,
        website: website || null,
        phone: finalPhone,
        email: siteAudit?.extractedEmail || null,
        instagram: siteAudit?.extractedInstagram || null,
        competitorDetected,
        siteAudit,
      });

      res.json({
        storeName: storeName || website,
        phone: finalPhone || (whatsappDigits ? `+${whatsappDigits}` : null),
        whatsappDigits,
        email: siteAudit?.extractedEmail || null,
        instagram: siteAudit?.extractedInstagram || null,
        competitorDetected,
        ...built,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Erro ao analisar loja." });
    }
  });

  app.post("/api/admin/growth/import-leads", express.json({ limit: "2mb" }), async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if ("error" in auth) {
        return res.status(auth.status).json({ error: auth.error });
      }

      const stores = Array.isArray(req.body?.stores) ? req.body.stores : [];
      const validRows = stores
        .filter((s: any) => s?.name && (s?.phone || s?.whatsappDigits) && String(s.phone || s.whatsappDigits).replace(/[^0-9]/g, "").length >= 6)
        .map((s: any) => ({
          nome_loja: String(s.name).trim(),
          telefone: String(s.phone || `+${s.whatsappDigits}`).trim(),
          notas: [
            s.city,
            s.niche,
            s.competitorDetected ? `Usa ${s.competitorDetected}` : s.analysis?.recommendedAngle || "Prospecção",
            s.address,
          ]
            .filter(Boolean)
            .join(" | "),
        }));

      if (validRows.length === 0) {
        return res.status(400).json({ error: "Nenhuma loja selecionada tem número de telefone válido para o CRM de chamadas." });
      }

      const { data, error } = await getSupabaseAdmin()
        .from("leads")
        .upsert(validRows, { onConflict: "telefone", ignoreDuplicates: true })
        .select();

      if (error) throw error;

      const importedCount = Array.isArray(data) ? data.length : 0;
      res.json({
        success: true,
        importedCount,
        totalSubmitted: validRows.length,
        duplicatesSkipped: validRows.length - importedCount,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Erro ao importar leads para o CRM." });
    }
  });

  app.post("/api/admin/growth/ai-pitch", express.json(), async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if ("error" in auth) {
        return res.status(auth.status).json({ error: auth.error });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "GEMINI_API_KEY não configurada no servidor. Use os modelos instantâneos já gerados ou adicione GEMINI_API_KEY nas variáveis de ambiente.",
        });
      }

      const storeName = String(req.body?.storeName || "Salão").trim();
      const city = String(req.body?.city || "").trim();
      const niche = String(req.body?.niche || "Beleza").trim();
      const lang = String(req.body?.lang || "pt").trim();
      const channel = String(req.body?.channel || "whatsapp").trim();
      const competitor = String(req.body?.competitorDetected || "").trim();
      const recommendedAngle = String(req.body?.recommendedAngle || "").trim();
      const partnerUrl = String(req.body?.partnerUrl || "https://www.glamzo.pt/partner").trim();

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const prompt = `Write a short, natural, human B2B outreach message in language code "${lang}" for a beauty business named "${storeName}" (${niche}${city ? ` in ${city}` : ""}) for channel "${channel}".
${competitor ? `Angle: they currently appear to use ${competitor}, so emphasize keeping 100% of their revenue with 0% booking commissions.` : recommendedAngle ? `Store audit insight: ${recommendedAngle}` : `Angle: help them accept 24/7 online bookings in 2 minutes and eliminate no-shows with automated reminders.`}
Must accurately include only these verified facts:
- 1st month 100% FREE
- €4.99/month afterwards (no lock-in / cancel anytime)
- 0% commissions on bookings
- Link: ${partnerUrl}
Keep it friendly, concise (max 90 words for WhatsApp/Instagram, max 130 words for Email), zero spammy buzzwords. Return plain text only.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const text = (response.text || "").trim();
      if (!text) {
        return res.status(502).json({ error: "Resposta vazia do modelo Gemini." });
      }

      res.json({ text });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Falha ao gerar variação com Gemini." });
    }
  });
}
