import express from "express";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export interface ProspectedStore {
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
  competitorDetected: string | null;
  priority: "hot" | "warm" | "social";
  priorityReason: string;
  alreadyInGlamzo: boolean;
  alreadyInLeads: boolean;
}

export type OutreachChannel = "whatsapp" | "email" | "instagram";

const OVERPASS_ENDPOINTS = [
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

const prospectCache = new Map<
  string,
  { ts: number; cityResolved: string; countryCode: string; rawStores: Omit<ProspectedStore, "alreadyInGlamzo" | "alreadyInLeads">[] }
>();

const CACHE_TTL_MS = 15 * 60 * 1000;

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

function detectCompetitor(website: string | null): string | null {
  if (!website) return null;
  const w = website.toLowerCase();
  if (w.includes("treatwell")) return "Treatwell";
  if (w.includes("fresha")) return "Fresha";
  if (w.includes("planity")) return "Planity";
  if (w.includes("booksy")) return "Booksy";
  if (w.includes("buk.pt") || w.includes("bukapp")) return "Buk";
  if (w.includes("timify")) return "Timify";
  if (w.includes("shore.com")) return "Shore";
  if (w.includes("vagaro")) return "Vagaro";
  return null;
}

function classifyOsmNiche(tags: Record<string, string | undefined>): string {
  const name = String(tags.name || "").toLowerCase();
  const shop = String(tags.shop || "").toLowerCase();
  const beauty = String(tags.beauty || "").toLowerCase();

  if (
    shop === "tattoo" ||
    /tattoo|tatuag|piercing/.test(name) ||
    beauty.includes("tattoo")
  ) {
    return "Tatuagens & Piercing";
  }
  if (
    /barber|barbear|barbería|barbiere|herrenfriseur/.test(name) ||
    tags.barber === "yes"
  ) {
    return "Barbearia";
  }
  if (
    beauty.includes("nails") ||
    beauty.includes("manicure") ||
    /nail|unha|manicure|pedicure|ongles|nagelstudio/.test(name)
  ) {
    return "Unhas & Nails";
  }
  if (
    shop === "massage" ||
    tags.amenity === "spa" ||
    beauty.includes("spa") ||
    /spa|massag|wellness|est[eé]tica|cl[ií]nica|laser|sobrancelh|brow|lash|pestana/.test(name)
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
  if (filter === "barber") return n.includes("barbearia") || /barber|barbear|barbería/.test(nm);
  if (filter === "hairdresser") return n.includes("cabeleireiro") && !n.includes("barbearia");
  if (filter === "beauty") return n.includes("estética") || n.includes("spa");
  if (filter === "nails") return n.includes("unhas") || /nail|unha|manicure|ongles/.test(nm);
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

export function buildOutreachCopy(opts: {
  storeName: string;
  city?: string;
  competitorDetected?: string | null;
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
      ? `I noticed you currently use ${comp}, which charges heavy commissions per new booking.`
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
    ? `Reparei que usam ${comp}, que cobra comissões elevadas por cada cliente novo.`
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
        const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          cityInput
        )}&format=json&addressdetails=1&limit=1`;
        const nomResults = await fetchJsonWithTimeout(
          nomUrl,
          { headers: { "User-Agent": "GlamzoB2BProspector/1.0 (+https://www.glamzo.pt)" } },
          15000
        );

        if (!Array.isArray(nomResults) || nomResults.length === 0) {
          return res.status(404).json({ error: `Cidade "${cityInput}" não encontrada.` });
        }

        const geo = nomResults[0];
        const lat = Number(geo.lat);
        const lon = Number(geo.lon);
        const countryCode = String(geo.address?.country_code || "pt").toUpperCase();
        const cityResolved = String(
          geo.address?.city ||
            geo.address?.town ||
            geo.address?.village ||
            geo.address?.municipality ||
            geo.display_name?.split(",")[0] ||
            cityInput
        );

        const overpassQuery = `[out:json][timeout:25];(node["shop"~"hairdresser|beauty|massage|tattoo"]["name"](around:5500,${lat},${lon});way["shop"~"hairdresser|beauty|massage|tattoo"]["name"](around:4500,${lat},${lon}););out center 120;`;

        let overpassData: any = null;
        let lastErr = "Erro ao consultar diretório local";

        for (const endpoint of OVERPASS_ENDPOINTS) {
          try {
            overpassData = await fetchJsonWithTimeout(
              endpoint,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/x-www-form-urlencoded",
                  "User-Agent": "GlamzoB2BProspector/1.0 (+https://www.glamzo.pt)",
                },
                body: `data=${encodeURIComponent(overpassQuery)}`,
              },
              50000
            );
            if (overpassData?.elements) break;
          } catch (err: any) {
            lastErr = err?.message || lastErr;
          }
        }

        if (!overpassData || !Array.isArray(overpassData.elements)) {
          return res.status(502).json({
            error: `O diretório público demorou demasiado a responder (${lastErr}). Tente novamente dentro de segundos.`,
          });
        }

        const seenNames = new Set<string>();
        const parsedRaw: Omit<ProspectedStore, "alreadyInGlamzo" | "alreadyInLeads">[] = [];

        for (const el of overpassData.elements) {
          const tags = el.tags || {};
          const name = String(tags.name || "").trim();
          if (!name || name.length < 2) continue;

          const nameKey = normalizeNameKey(name);
          if (seenNames.has(nameKey)) continue;

          const storeNiche = classifyOsmNiche(tags);
          if (!matchesNicheFilter(storeNiche, name, niche)) continue;
          seenNames.add(nameKey);

          const phone =
            String(tags.phone || tags["contact:phone"] || tags["contact:mobile"] || tags.mobile || "").trim() || null;
          const email = String(tags.email || tags["contact:email"] || "").trim() || null;
          const website = String(tags.website || tags["contact:website"] || tags.url || "").trim() || null;
          const instagram = String(tags["contact:instagram"] || tags.instagram || "").trim() || null;
          const facebook = String(tags["contact:facebook"] || tags.facebook || "").trim() || null;

          const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ").trim();
          const addrCity = String(tags["addr:city"] || cityResolved).trim();
          const address = [street, tags["addr:postcode"], addrCity].filter(Boolean).join(", ") || null;

          const competitorDetected = detectCompetitor(website);
          const hasDirectContact = Boolean(phone || email);

          let priority: "hot" | "warm" | "social" = "social";
          let priorityReason = "Sem telefone/email direto — abordar via Instagram ou visita local";

          if (hasDirectContact && competitorDetected) {
            priority = "hot";
            priorityReason = `Alta prioridade: usa ${competitorDetected} (paga comissões) + tem contacto direto`;
          } else if (hasDirectContact && !website) {
            priority = "hot";
            priorityReason = "Alta prioridade: sem website próprio + contacto direto disponível";
          } else if (hasDirectContact) {
            priority = "warm";
            priorityReason = "Contacto direto disponível (pode poupar com marcações e lembretes)";
          } else if (instagram || facebook) {
            priority = "social";
            priorityReason = "Canal social detetado — ideal para DM rápida";
          }

          parsedRaw.push({
            id: `${el.type || "n"}_${el.id}`,
            name,
            niche: storeNiche,
            phone,
            email,
            website,
            instagram,
            facebook,
            address,
            city: addrCity,
            countryCode,
            lat: typeof el.lat === "number" ? el.lat : typeof el.center?.lat === "number" ? el.center.lat : null,
            lon: typeof el.lon === "number" ? el.lon : typeof el.center?.lon === "number" ? el.center.lon : null,
            competitorDetected,
            priority,
            priorityReason,
          });
        }

        // Rank: hot first, then warm, then social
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
        enriched = enriched.filter((s) => Boolean(s.phone || s.email || s.instagram));
      }

      const summary = {
        totalFound: enriched.length,
        hotCount: enriched.filter((s) => s.priority === "hot" && !s.alreadyInGlamzo).length,
        withPhone: enriched.filter((s) => Boolean(s.phone)).length,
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

  app.post("/api/admin/growth/import-leads", express.json({ limit: "2mb" }), async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if ("error" in auth) {
        return res.status(auth.status).json({ error: auth.error });
      }

      const stores = Array.isArray(req.body?.stores) ? req.body.stores : [];
      const validRows = stores
        .filter((s: any) => s?.name && s?.phone && String(s.phone).replace(/[^0-9]/g, "").length >= 6)
        .map((s: any) => ({
          nome_loja: String(s.name).trim(),
          telefone: String(s.phone).trim(),
          notas: [s.city, s.niche, s.competitorDetected ? `Usa ${s.competitorDetected}` : "Sem site/direto", s.address]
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
      const partnerUrl = String(req.body?.partnerUrl || "https://www.glamzo.pt/partner").trim();

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const prompt = `Write a short, natural, human B2B outreach message in language code "${lang}" for a beauty business named "${storeName}" (${niche}${city ? ` in ${city}` : ""}) for channel "${channel}".
${competitor ? `Angle: they currently appear to use ${competitor}, so emphasize keeping 100% of their revenue with 0% booking commissions.` : `Angle: help them accept 24/7 online bookings in 2 minutes and eliminate no-shows with automated reminders.`}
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
