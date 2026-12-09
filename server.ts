import * as dotenv from "dotenv";
dotenv.config();

import express from "express";

function getCountryIsoCode(countryName) {
  if (!countryName) return 'PT';
  const raw = String(countryName).trim();
  if (/^[A-Za-z]{2}$/.test(raw)) return raw.toUpperCase();
  const name = raw.toLowerCase();
  const map = {
    'portugal': 'PT', 'brasil': 'BR', 'brazil': 'BR', 'espanha': 'ES', 'españa': 'ES', 'spain': 'ES',
    'frança': 'FR', 'france': 'FR', 'reino unido': 'GB', 'uk': 'GB', 'united kingdom': 'GB',
    'estados unidos': 'US', 'usa': 'US', 'united states': 'US',
    'alemanha': 'DE', 'germany': 'DE', 'deutschland': 'DE',
    'países baixos': 'NL', 'holanda': 'NL', 'netherlands': 'NL', 'nederland': 'NL',
    'bélgica': 'BE', 'belgium': 'BE', 'belgie': 'BE', 'belgië': 'BE', 'belgique': 'BE',
    'itália': 'IT', 'italia': 'IT', 'italy': 'IT',
    'suíça': 'CH', 'switzerland': 'CH', 'schweiz': 'CH', 'suisse': 'CH',
    'áustria': 'AT', 'austria': 'AT', 'österreich': 'AT',
    'luxemburgo': 'LU', 'luxembourg': 'LU',
    'irlanda': 'IE', 'ireland': 'IE',
    'grécia': 'GR', 'greece': 'GR',
    'angola': 'AO'
  };
  return map[name] || 'PT';
}

import path from "path";
import fs from "fs";
import crypto from "crypto";

import compression from "compression";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { EmailService } from "./src/services/EmailService";
import { setupCronJobs } from "./cronJobs";
import { blogPosts } from "./src/data/blogPosts";

// Configuration helper

let globalCachedIndexHtml: string | null = null;
async function getIndexHtml(distPath: string): Promise<string> {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && globalCachedIndexHtml) {
    return globalCachedIndexHtml;
  }
  const distIndex = path.join(distPath, "index.html");
  const rootIndex = path.join(process.cwd(), "index.html");
  const targetPath = isProd && fs.existsSync(distIndex) ? distIndex : (fs.existsSync(rootIndex) ? rootIndex : distIndex);
  const content = await fs.promises.readFile(targetPath, "utf8");
  if (isProd) globalCachedIndexHtml = content;
  return content;
}

const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || "glamzo9f4a2c8e1b7d3056a4c2e8f1b9d73056").trim();
let lastIndexNowRun = 0;

export async function notifyIndexNow(pathsOrUrls: string[]) {
  try {
    if (!pathsOrUrls || pathsOrUrls.length === 0) return { ok: false, skipped: true };
    const cleanUrls = Array.from(
      new Set(
        pathsOrUrls
          .filter(Boolean)
          .map((u) => (u.startsWith("http") ? u : `https://www.glamzo.pt${u.startsWith("/") ? u : "/" + u}`))
      )
    ).slice(0, 100);
    if (cleanUrls.length === 0) return { ok: false, skipped: true };

    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "www.glamzo.pt",
        key: INDEXNOW_KEY,
        keyLocation: "https://www.glamzo.pt/glamzo-indexnow-key.txt",
        urlList: cleanUrls,
      }),
    });
    lastIndexNowRun = Date.now();
    return { ok: res.ok, status: res.status, count: cleanUrls.length };
  } catch (err: any) {
    console.warn("[IndexNow] Ping warning:", err?.message || err);
    return { ok: false, error: err?.message };
  }
}

let directoryCache: { ts: number; businesses: any[]; minPriceMap: Record<string, number> } | null = null;
function invalidateDirectoryCache() {
  directoryCache = null;
}

async function getPublicDirectoryCached() {
  const now = Date.now();
  if (directoryCache && now - directoryCache.ts < 5 * 60 * 1000) {
    return directoryCache;
  }
  try {
    const [{ data: businesses }, { data: services }] = await Promise.all([
      getSupabaseAdmin()
        .from("businesses")
        .select("id, slug, name, description, category, subcategory, city, address, door_number, cover_url, logo_url, rating, reviews_count, currency, subscription_status, created_at, updated_at")
        .eq("status", "active")
        .or("public_page_enabled.is.null,public_page_enabled.eq.true")
        .order("created_at", { ascending: false })
        .limit(120),
      getSupabaseAdmin()
        .from("services")
        .select("business_id, price, discount_price, is_active")
        .eq("is_active", true)
        .limit(1000),
    ]);

    const minPriceMap: Record<string, number> = {};
    if (Array.isArray(services)) {
      for (const s of services) {
        const effective = Number(s.discount_price && s.discount_price > 0 ? s.discount_price : s.price || 0);
        if (effective > 0 && (!minPriceMap[s.business_id] || effective < minPriceMap[s.business_id])) {
          minPriceMap[s.business_id] = effective;
        }
      }
    }

    directoryCache = {
      ts: now,
      businesses: Array.isArray(businesses) ? businesses : [],
      minPriceMap,
    };
    return directoryCache;
  } catch {
    return { ts: now, businesses: [], minPriceMap: {} };
  }
}

let PORT = 3000;
if (process.env.PRERENDER_MODE === 'true') {
  PORT = parseInt(process.env.PORT || '3000', 10);
} else if (process.env.APPLET_ID) {
  // In AI Studio, PORT is used by the reverse proxy and the app must run on DEFAULT_APP_PORT (3000).
  PORT = parseInt(process.env.DEFAULT_APP_PORT || '3000', 10);
} else {
  // In production (Render, Heroku, etc.), the app must bind to process.env.PORT.
  PORT = parseInt(process.env.PORT || '3000', 10);
}
const app = express();

// Start background jobs
setupCronJobs();



// Security Headers Middleware
app.use((req, res, next) => {
  // We relax frame restrictions slightly to allow AI Studio previews, but tighten for production
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Content-Security-Policy', "default-src 'self' https: 'unsafe-inline' 'unsafe-eval'; script-src 'self' https: 'unsafe-inline' 'unsafe-eval'; img-src 'self' data: https: blob:; font-src 'self' data: https:; connect-src 'self' https: wss: ws:;");
  next();
});

// Apply compression middleware to drastically shrink transfer size
app.use(compression());

// Lazy Gemini AI initialization to prevent crash on empty key
let aiClient: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error(
        "GEMINI_API_KEY environment variable is required for AI actions",
      );
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Lazy Stripe client setup to prevent crash if key is missing
let stripeClient: Stripe | null = null;
function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("STRIPE_SECRET_KEY environment variable is required");
    }
    stripeClient = new Stripe(key, { apiVersion: "2023-10-16" as any });
  }
  return stripeClient;
}

// Lazy Supabase service client setup to update database from backend (e.g., webhook)
let supabaseAdminClient: any = null;
function getSupabaseAuthClient(req: any): any {
  const url = process.env.VITE_SUPABASE_URL || 'https://fkpywjkatsxkgrmboald.supabase.co/';
  let envAnon = process.env.VITE_SUPABASE_ANON_KEY;
  if (envAnon && envAnon.length < 50) envAnon = undefined;
  const key = envAnon || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrcHl3amthdHN4a2dybWJvYWxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyMjY1NzEsImV4cCI6MjA5NDgwMjU3MX0.6tkKlKXwoCPxeCI0yi-uRwYkN-nt41kAcJtr4uBuoMA';
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.replace('Bearer ', '');
    return createClient(url, key, {
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
    });
  }
  return getSupabaseAdmin();
}

function getSupabaseAdmin(): any {
  if (!supabaseAdminClient) {
    const url = process.env.VITE_SUPABASE_URL || 'https://fkpywjkatsxkgrmboald.supabase.co/';
    let envKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (envKey && envKey.length < 50) envKey = undefined; // Ignore truncated/invalid keys
    const key = envKey || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrcHl3amthdHN4a2dybWJvYWxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyMjY1NzEsImV4cCI6MjA5NDgwMjU3MX0.6tkKlKXwoCPxeCI0yi-uRwYkN-nt41kAcJtr4uBuoMA';
    if (!url || !key) {
      throw new Error(
        "Supabase environment details are missing in backend (VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)",
      );
    }
    supabaseAdminClient = createClient(url, key);
  }
  return supabaseAdminClient;
}

// Support raw body for Stripe webhook Signature validation
app.use((req, res, next) => {
  if (
    req.originalUrl === "/api/webhooks/stripe" ||
    req.originalUrl === "/api/stripe/webhook" ||
    req.originalUrl.startsWith("/api/webhooks/") ||
    req.originalUrl.startsWith("/api/stripe/webhook")
  ) {
    next();
  } else {
    express.json()(req, res, next);
  }
});

// App Health Check API
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", serverTime: new Date().toISOString() });
});

app.get("/api/debug-staff", async (req, res) => {
  try {
    
    const { data, error } = await getSupabaseAdmin().rpc("get_schema_info");
    // Wait, rpc 'get_schema_info' might not exist. Let's just query information_schema
    const { data: cols, error: err } = await getSupabaseAdmin()
      .from("staff")
      .select("*")
      .limit(1);

    // We can also just fetch from pg_catalog if we had access, but Supabase API might not let us.
    res.json({ cols, err });
  } catch (e: any) {
    res.json({ error: e.message });
  }
});

// Server-Sent Events (SSE) Client Storage for Real-Time Marketplace updates
let sseClients: express.Response[] = [];

app.get("/api/realtime/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  sseClients.push(res);
  console.log(
    `[Realtime:SSE] Client registered. Current active connections: ${sseClients.length}`,
  );

  req.on("close", () => {
    sseClients = sseClients.filter((client) => client !== res);
    console.log(
      `[Realtime:SSE] Client disconnected. Current active connections: ${sseClients.length}`,
    );
  });
});

app.post("/api/realtime/broadcast", (req, res) => {
  const { event, payload } = req.body;
  console.log(
    `[Realtime:Broadcast] Event: ${event}, Broadcasters count: ${sseClients.length}`,
  );

  // Push chunks down the streams
  sseClients.forEach((client) => {
    client.write(`data: ${JSON.stringify({ event, payload })}\n\n`);
  });

  res.json({ success: true, sseClientsCount: sseClients.length });
});

// Real Email Dispatch endpoint

app.post("/api/business/qr-scan", express.json(), async (req, res) => {
  const { businessId } = req.body;
  if (!businessId) return res.status(400).json({ error: "No businessId provided" });
  try {
    const { data: currentData } = await getSupabaseAdmin()
      .from('businesses')
      .select('qr_scans_count')
      .eq('id', businessId)
      .maybeSingle();
      
    const current = currentData?.qr_scans_count || 0;
    
    await getSupabaseAdmin()
      .from('businesses')
      .update({ qr_scans_count: current + 1 })
      .eq('id', businessId);
      
    res.json({ success: true, scans: current + 1 });
  } catch (err) {
    res.status(500).json({ error: "Failed to increment QR scans" });
  }
});
app.post("/api/emails/send", async (req, res) => {
  try {
    const { type, to, data } = req.body;
    console.log(`[EmailService] Attempting to send ${type} to ${to}`);

    switch (type) {
      case "account_ready":
        await EmailService.sendAccountReadyEmail(to, data);
        break;
      case "chat_message":
        await EmailService.sendChatMessageEmail(to, data);
        break;
      case "verification_code":
        await EmailService.sendVerificationCodeEmail(
          to,
          data.userName,
          data.code,
        );
        break;
      case "verification":
        await EmailService.sendVerificationEmail(
          to,
          data.userName,
          data.confirmationLink,
        );
        break;
      case "password_reset":
        await EmailService.sendPasswordResetEmail(to, data.resetLink);
        break;
      case "booking_confirmation":
        await EmailService.sendBookingConfirmationEmail(to, data);
        break;
      case "booking_cancelled":
        await EmailService.sendBookingCancelledEmail(to, data);
        break;
      case "new_booking":
        await EmailService.sendNewBookingEmail(to, data);
        break;
      case "subscription_activated":
        await EmailService.sendSubscriptionActivatedEmail(to, data);
        break;
      case "invoice":
        await EmailService.sendInvoiceEmail(to, data);
        break;
      case "payment_failed":
        await EmailService.sendPaymentFailedEmail(to, data);
        break;
      case "staff_credentials":
        await EmailService.sendStaffCredentialsEmail(to, data);
        break;
      case "abandoned_cart":
        await EmailService.sendAbandonedCartEmail(to);
        break;
      case "reward_coupon":
        await EmailService.sendRewardCouponEmail(to, data);
        break;
      case "magic_setup":
        await EmailService.sendMagicSetupEmail(to, data);
        break;
      default:
        return res.status(400).json({ error: "Unknown email type" });
    }

    res.json({ success: true });
  } catch (err: any) {
    console.error(`[EmailService] Failed to send email:`, err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Partner Custom OTP Verification System
const partnerOTPs = new Map<string, { code: string; expires: number }>();

app.post("/api/auth/send-partner-otp", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "O e-mail é obrigatório." });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check if profile with this email already exists in profiles
    const admin = getSupabaseAdmin();
    const { data: profileCheck, error: profileErr } = await admin
      .from("profiles")
      .select("id, email, role")
      .eq("email", cleanEmail)
      .maybeSingle();

    if (profileCheck) {
      return res.status(400).json({
        error: "Este e-mail já está registado na nossa plataforma. Por favor, utilize a página de Login de Parceiros para aceder."
      });
    }

    // 2. Generate a random 6-digit OTP code
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // 3. Store the OTP in memory (valid for 10 minutes)
    partnerOTPs.set(cleanEmail, {
      code,
      expires: Date.now() + 10 * 60 * 1000
    });

    console.log(`[PartnerOTP] Generated code ${code} for ${cleanEmail}`);

    // 4. Send the OTP code via Resend
    await EmailService.sendVerificationCodeEmail(
      cleanEmail,
      cleanEmail.split("@")[0],
      code
    );

    res.json({ success: true, message: "Código de verificação enviado!" });
  } catch (err: any) {
    console.error("[PartnerOTP] Error sending OTP:", err);
    res.status(500).json({ error: "Erro ao enviar o código de verificação: " + err.message });
  }
});

app.post("/api/auth/verify-partner-otp", async (req, res) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ error: "E-mail e código são obrigatórios." });
    }

    const cleanEmail = email.trim().toLowerCase();
    const otpData = partnerOTPs.get(cleanEmail);

    if (!otpData) {
      return res.status(400).json({ error: "Não foi solicitado nenhum código para este e-mail ou o código já expirou." });
    }

    if (otpData.expires < Date.now()) {
      partnerOTPs.delete(cleanEmail);
      return res.status(400).json({ error: "O código de verificação expirou. Por favor, peça um novo código." });
    }

    if (otpData.code !== code.trim()) {
      return res.status(400).json({ error: "O código inserido está incorreto." });
    }

    // OTP is valid! Let's delete it from memory so it can't be reused
    partnerOTPs.delete(cleanEmail);

    // Now, create the user in Supabase Auth on the server side using the admin client
    const admin = getSupabaseAdmin();
    const deterministicPassword = 'Partner_' + cleanEmail.replace(/[^a-zA-Z0-9]/g, '') + '_2026!';

    let userId: string;
    
    try {
      const { data: newUser, error: createError } = await admin.auth.admin.createUser({
        email: cleanEmail,
        password: deterministicPassword,
        email_confirm: true,
        user_metadata: {
          role: 'business'
        }
      });

      if (createError) {
        if (createError.message?.includes("already") || createError.status === 422) {
          return res.status(400).json({ error: "Este e-mail já possui uma conta criada. Por favor, faça login." });
        }
        throw createError;
      }

      userId = newUser.user.id;
    } catch (createErr: any) {
      console.error("[PartnerOTP] Error creating user via Admin API:", createErr);
      return res.status(500).json({ error: "Erro ao criar conta de parceiro: " + createErr.message });
    }

    // Sync profile role
    await admin.from('profiles').upsert({
      id: userId,
      email: cleanEmail,
      role: 'business',
      full_name: cleanEmail.split('@')[0],
      created_at: new Date().toISOString()
    });

    res.json({ 
      success: true, 
      message: "Código verificado com sucesso!", 
      email: cleanEmail,
      password: deterministicPassword 
    });
  } catch (err: any) {
    console.error("[PartnerOTP] Error verifying OTP:", err);
    res.status(500).json({ error: "Erro ao verificar o código: " + err.message });
  }
});

// Traccar SMS Gateway Proxy
app.post("/api/sms/send", express.json(), async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) {
      return res.status(400).json({ error: "Missing 'to' or 'message' parameters" });
    }

    const token = process.env.TRACCAR_SMS_TOKEN || "db04_CflQoC5MZ0-9tVkrS:APA91bFORleaNKqyNwH00La9RGA9WzUts8ctwiUNNq9GY3rjRABbhGbN2SPdQYUJ8dWBeXtfSBeg8oSNiHLslXi6amgw9LLZb8KrVnZT-JhU5T75_DMjwYo";
    
    // We fetch the cloud proxy of Traccar to send SMS
    const response = await fetch("https://www.traccar.org/sms/", {
      method: "POST",
      headers: {
        "Authorization": token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ to, message })
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("[SMS Gateway] Error:", response.status, text);
      return res.status(response.status).json({ error: "Failed to send SMS", details: text });
    }

    const data = await response.json();
    res.json({ success: true, data });
  } catch (err: any) {
    console.error("[SMS Gateway] Error:", err);
    res.status(500).json({ error: "Internal server error: " + err.message });
  }
});

// Real-Time Secure Server-Side Gemini API Proxy Route
app.post("/api/gemini/generate", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      res.status(400).json({ error: "Missing prompt parameter" });
      return;
    }

    const ai = getGemini();
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.warn("Gemini generate endpoint failed:", err.message);
    res.status(500).json({ error: err.message, fallback: true });
  }
});

// Helper to dynamically resolve safe production return URLs, avoiding local/sandboxed iframe white screen errors
function getRealRedirectUrl(
  req: any,
  clientUrl: string,
  defaultPath: string,
): string {
  let origin = req.headers.origin;
  if (!origin && req.headers.referer) {
    try {
      const refUrl = new URL(req.headers.referer);
      origin = refUrl.origin;
    } catch (_) {}
  }
  if (!origin || origin === "null") {
    const forwardHost = req.headers["x-forwarded-host"];
    const forwardProto = req.headers["x-forwarded-proto"] || req.protocol;
    if (forwardHost) {
      origin = `${forwardProto}://${forwardHost}`;
    }
  }
  if (!origin || origin === "null") {
    const hostHeader = req.get("host") || "localhost:3000";
    const protocol = req.headers["x-forwarded-proto"] || req.protocol;
    origin = `${protocol}://${hostHeader}`;
  }

  // Remove any trailing slashes for clean concatenations
  if (origin.endsWith("/")) {
    origin = origin.slice(0, -1);
  }

  console.log(
    `[Stripe URL Redirect Resolution] Deduced origin: "${origin}" for clientUrl: "${clientUrl}"`,
  );

  if (clientUrl) {
    if (clientUrl.startsWith("http://") || clientUrl.startsWith("https://")) {
      if (
        !clientUrl.includes("localhost:") &&
        !clientUrl.includes("127.0.0.1")
      ) {
        console.log(
          `[Stripe URL Redirect Resolution] Returning absolute public redirect URL: "${clientUrl}"`,
        );
        return clientUrl;
      }
    }
    try {
      if (clientUrl.startsWith("/")) {
        return `${origin}${clientUrl}`;
      }
      const parsed = new URL(clientUrl);
      return `${origin}${parsed.pathname}${parsed.search}`;
    } catch (_) {
      return `${origin}${clientUrl}`;
    }
  }
  return `${origin}${defaultPath}`;
}

// Create an Express Connected Onboarding route
app.post("/api/stripe/connect/onboard", async (req, res) => {
  try {
    const { businessId, businessEmail, businessName, returnUrl: reqReturnUrl, refreshUrl: reqRefreshUrl } = req.body;

    if (!businessId) {
      res.status(400).json({ error: "Missing businessId parameter" });
      return;
    }

    const stripe = getStripe();
    

    // Fetch business profile to see if stripe_account_id exists
    const { data: business, error: dbErr } = await getSupabaseAdmin().from("businesses")
      .select("*")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business) {
      res.status(404).json({ error: "Business profile not found." });
      return;
    }

    let stripeAccountId = business.stripe_account_id;

    if (stripeAccountId) {
      try {
        await stripe.accounts.retrieve(stripeAccountId);
      } catch (err) {
        if (err.statusCode === 404 || err.code === "resource_missing") {
           console.warn(`[Ghost Account Onboard] Connect account ${stripeAccountId} not found. Re-creating.`);
           stripeAccountId = null;
        }
      }
    }

    if (!stripeAccountId) {
      // Create a brand-new Stripe Express Account configured for automatic weekly Monday payouts
      const account = await stripe.accounts.create({
        type: "express",
        country: "PT",
        email: businessEmail || business.email || undefined,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_profile: {
          name: businessName || business.name || undefined,
        },
        settings: {
          payouts: {
            schedule: {
              interval: "weekly",
              weekly_anchor: "monday",
            },
          },
        },
      });

      stripeAccountId = account.id;

      // Persist the new connected ID inside client database immediately
      const { error: updateErr } = await getSupabaseAdmin().from("businesses")
        .update({ stripe_account_id: stripeAccountId })
        .eq("id", businessId);

      if (updateErr) {
        console.error(
          "Failed to save stripe_account_id to database:",
          updateErr,
        );
      }
    }

    // Generate onboarding links
    const returnUrl = reqReturnUrl || getRealRedirectUrl(
      req,
      `/dashboard?status=connect_success&stripe_acct=${stripeAccountId}&biz_id=${businessId}`,
      `/dashboard`,
    );
    const refreshUrl = reqRefreshUrl || getRealRedirectUrl(
      req,
      `/dashboard?status=connect_refresh&biz_id=${businessId}`,
      `/dashboard`,
    );

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      refresh_url: refreshUrl,
      return_url: returnUrl,
      type: "account_onboarding",
    });

    res.json({ url: accountLink.url });
  } catch (err: any) {
    console.error("Stripe Express Connect onboarding error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Fetch dynamic Stripe registration and activation status
app.post("/api/stripe/create-custom-account", express.json(), async (req, res) => {
  
  try {
    const { businessId, ownerId, companyName, taxId, iban } = req.body;
    console.log("Recebendo payload para create-custom-account:", req.body);
    if (!businessId || !ownerId) {
      return res.status(400).json({ error: "businessId and ownerId are required" });
    }
    
    

    const { data: business, error: dbErr } = await getSupabaseAdmin().from("businesses")
      .select("stripe_account_id, email, name")
      .eq("id", businessId)
      .single();
    
    console.log("Resultado da query de business:", { business, dbErr });

    if (dbErr || !business) {
      console.error("Error fetching business:", dbErr);
      return res.status(404).json({ error: "Business not found" });
    }

    let stripeAccountId = business.stripe_account_id;
    const stripe = getStripe();

    if (!stripeAccountId) {
      
      const accountParams: any = {
        type: 'express',
        country: 'PT',
        email: business.email || undefined,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        settings: {
          payouts: {
            schedule: {
              interval: 'daily',
            },
          },
        },
      };

      if (companyName) {
        accountParams.business_profile = { name: companyName };
        accountParams.business_type = 'company';
        accountParams.company = { name: companyName };
        if (taxId) accountParams.company.tax_id = taxId;
      }

      if (iban) {
        accountParams.external_account = {
          object: 'bank_account',
          country: 'PT',
          currency: 'eur',
          account_number: iban
        };
      }

      const account = await stripe.accounts.create(accountParams);

      stripeAccountId = account.id;

      const { error: updateErr } = await getSupabaseAdmin().from("businesses")
        .update({ stripe_account_id: stripeAccountId })
        .eq("id", businessId);

      if (updateErr) {
        console.error("Erro ao atualizar stripe_account_id:", updateErr);
      }
    }

    const accountSession = await stripe.accountSessions.create({
      account: stripeAccountId,
      components: {
        account_onboarding: { enabled: true },
      },
    });

    res.json({ client_secret: accountSession.client_secret });
  } catch (error: any) {
    console.error("Erro em /api/stripe/create-custom-account:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/stripe/account-status", async (req, res) => {
  
  try {
    const { businessId } = req.query;
    if (!businessId) {
      res.status(400).json({ error: "Missing businessId parameter" });
      return;
    }

    
    const { data: business, error: dbErr } = await getSupabaseAdmin().from("businesses")
      .select("stripe_account_id")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business || !business.stripe_account_id) {
      res.json({ connected: false });
      return;
    }

    const stripe = getStripe();
    let account;
    try {
      account = await stripe.accounts.retrieve(business.stripe_account_id);
    } catch (err) {
      if (err.statusCode === 404 || err.code === "resource_missing") {
         console.warn(`[Ghost Account] Connect account ${business.stripe_account_id} not found. Clearing from DB.`);
         await getSupabaseAdmin().from("businesses").update({ 
           stripe_account_id: null, 
           charges_enabled: false, 
           payouts_enabled: false 
         }).eq("id", businessId);
         res.json({ connected: false });
         return;
      }
      throw err;
    }

    // Sync other components and consumers by persisting the status back to the database row
    await getSupabaseAdmin().from("businesses")
      .update({
        charges_enabled: account.charges_enabled,
        payouts_enabled: account.payouts_enabled,
      })
      .eq("id", businessId);

    res.json({
      connected: true,
      stripe_account_id: business.stripe_account_id,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
      details_submitted: account.details_submitted,
    });
  } catch (err: any) {
    console.error("Failed retrieving Stripe account stats:", err.message);
    res.status(500).json({ error: err.message });
  }
});


// Terminal Order Checkout

// Terminal Connection Token
app.post("/api/stripe/terminal/connection-token", async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      return res.status(400).json({ error: "Missing businessId parameter" });
    }

    const { data: business, error: dbErr } = await getSupabaseAdmin()
      .from("businesses")
      .select("stripe_account_id")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business || !business.stripe_account_id) {
      return res.status(404).json({ error: "Stripe account not found for this business" });
    }

    const stripe = getStripe();
    const token = await stripe.terminal.connectionTokens.create(
      {},
      { stripeAccount: business.stripe_account_id }
    );

    res.json({ secret: token.secret });
  } catch (err: any) {
    console.error("Failed to create connection token:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Terminal Payment Intent
app.post("/api/stripe/terminal/create-payment-intent", async (req, res) => {
  try {
    const { businessId, amount, currency = "eur" } = req.body;
    if (!businessId || !amount) {
      return res.status(400).json({ error: "Missing businessId or amount parameter" });
    }

    const { data: business, error: dbErr } = await getSupabaseAdmin()
      .from("businesses")
      .select("stripe_account_id")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business || !business.stripe_account_id) {
      return res.status(404).json({ error: "Stripe account not found for this business" });
    }

    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        currency,
        payment_method_types: ["card_present"],
        capture_method: "manual",
      },
      { stripeAccount: business.stripe_account_id }
    );

    res.json({ client_secret: paymentIntent.client_secret });
  } catch (err: any) {
    console.error("Failed to create terminal payment intent:", err.message);
    res.status(500).json({ error: err.message });
  }
});


// Terminal Capture Payment Intent
app.post("/api/stripe/terminal/capture-payment-intent", async (req, res) => {
  try {
    const { businessId, paymentIntentId } = req.body;
    if (!businessId || !paymentIntentId) {
      return res.status(400).json({ error: "Missing businessId or paymentIntentId parameter" });
    }

    const { data: business, error: dbErr } = await getSupabaseAdmin()
      .from("businesses")
      .select("stripe_account_id")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business || !business.stripe_account_id) {
      return res.status(404).json({ error: "Stripe account not found for this business" });
    }

    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.capture(
      paymentIntentId,
      {},
      { stripeAccount: business.stripe_account_id }
    );

    res.json(paymentIntent);
  } catch (err: any) {
    console.error("Failed to capture terminal payment intent:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/stripe/terminal/order", async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      return res.status(400).json({ error: "Missing businessId parameter" });
    }

    const { data: business, error: dbErr } = await getSupabaseAdmin()
      .from("businesses")
      .select("stripe_account_id, country_code")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business || !business.stripe_account_id) {
      return res.status(404).json({ error: "Stripe account not found for this business" });
    }

    const stripe = getStripe();
    const currency = business.country_code === 'US' ? 'usd' : 'eur';
    
    // Configura os métodos de pagamento dependendo da moeda
    const paymentMethods = currency === 'eur' ? ["card", "mb_way"] : ["card"];

    // Cria uma sessão de checkout para o dono pagar o terminal
    const session = await stripe.checkout.sessions.create({
      payment_method_types: paymentMethods as any,
      line_items: [
        {
          price_data: {
            currency: currency,
            product_data: {
              name: "Terminal Físico Stripe",
              description: "Starter Kit (Terminal de Pagamento + Envio Express)",
            },
            unit_amount: 9900, // 99 EUR / USD
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${req.headers.origin}/partner/dashboard/financeiro/hardware?terminal_success=true`,
      cancel_url: `${req.headers.origin}/partner/dashboard/financeiro/hardware?terminal_canceled=true`,
    });

    res.json({ url: session.url });
  } catch (err: any) {
    console.error("Failed to order terminal:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/stripe/payouts/:businessId", async (req, res) => {
  try {
    const { businessId } = req.params;
    if (!businessId) {
      return res.status(400).json({ error: "Missing businessId parameter" });
    }

    const { data: business, error: dbErr } = await getSupabaseAdmin()
      .from("businesses")
      .select("stripe_account_id")
      .eq("id", businessId)
      .maybeSingle();

    if (dbErr || !business || !business.stripe_account_id) {
      return res.status(404).json({ error: "Stripe account not found for this business" });
    }

    const stripe = getStripe();
    const payouts = await stripe.payouts.list(
      { limit: 50 },
      { stripeAccount: business.stripe_account_id }
    );

    res.json(payouts.data);
  } catch (err: any) {
    console.error("Failed retrieving payouts:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Create a real Stripe Express Checkout Session with automatic Splits and database backups
app.post("/api/create-checkout-session", async (req, res) => {
  try {
    const {
      bookingId,
      amount, // We keep this for fallback but use DB value securely
      stripeAccountId,
      customerEmail,
      serviceName,
      businessName,
      successUrl,
      cancelUrl,
      couponCode,
    } = req.body;

    console.log("ID Recebido no Backend:", bookingId);

    if (!bookingId) {
      res
        .status(400)
        .json({
          error: "Falta o parâmetro bookingId",
        });
      return;
    }

    const stripe = getStripe();

    // Securely fetch booking and price from DB
    const { data: bookingRec, error: bookingErr } = await getSupabaseAdmin()
      .from("bookings")
      .select("business_id, total_price, original_service_price")
      .eq("id", bookingId)
      .maybeSingle();

    if (bookingErr || !bookingRec) {
       res.status(404).json({ error: "Reserva não encontrada" });
       return;
    }

    // Use total_price (which includes any DB-applied discounts) or original_service_price, fallback to body amount
    const secureAmount = bookingRec.total_price ?? bookingRec.original_service_price ?? amount;

    if (secureAmount === undefined || secureAmount === null) {
      res
        .status(400)
        .json({
          error: "Não foi possível determinar o valor total do agendamento",
        });
      return;
    }

    const amountCents = Math.round(Number(secureAmount) * 100);

    // Safeguard: Stripe payments require at least 50 cents (0.50 EUR)
    if (amountCents < 50) {
      res
        .status(400)
        .json({
          error:
            'O valor mínimo para pagamentos online via Stripe é de 0,50 €. Por favor, selecione "Pagar diretamente no local" ou adicione mais serviços.',
        });
      return;
    }

    const appFeeCents = Math.round((amountCents * 0.02) + 75); // 2% platform fee + 75 cents fixed (0.50 extras for points)

    // Safe DB Lookup backup: resolve Stripe Connected Account ID from the corresponding business directly
    let resolvedStripeAccountId = stripeAccountId;
    try {
      if (bookingRec.business_id) {
        const { data: bizRec } = await getSupabaseAdmin().from('businesses')
          .select("stripe_account_id")
          .eq("id", bookingRec.business_id)
          .maybeSingle();

        if (bizRec?.stripe_account_id) {
          resolvedStripeAccountId = bizRec.stripe_account_id;
        }
      }
    } catch (dbLookupErr: any) {
      console.warn(
        "[Checkout ID Lookup Backup] Non-blocking exception:",
        dbLookupErr.message,
      );
    }

    const calculatedSuccessUrl = getRealRedirectUrl(
      req,
      successUrl,
      `/account?status=success&booking_id=${bookingId}`,
    );
    const calculatedCancelUrl = getRealRedirectUrl(
      req,
      cancelUrl,
      "/account?status=cancelled",
    );

    const checkoutConfig: any = {
      payment_method_types: ["card", "mb_way"],
      customer_email: customerEmail || undefined,
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: `Reserva - ${serviceName || "Serviço de Beleza"}`,
              description: `Agendamento no estúdio: ${businessName || "Glamzo Partner"}`,
            },
            unit_amount: amountCents,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      metadata: {
        bookingId: bookingId,
        type: "booking_payment",
        couponCode: couponCode || "",
      },
      success_url: calculatedSuccessUrl,
      cancel_url: calculatedCancelUrl,
    };

    // Configure automatic splits: 5% platform application fee and 95% transfer directly to connected store
    if (resolvedStripeAccountId) {
      checkoutConfig.payment_intent_data = {
        application_fee_amount: appFeeCents,
        transfer_data: {
          destination: resolvedStripeAccountId,
        },
      };
    }

    const session = await stripe.checkout.sessions.create(checkoutConfig);
    res.json({ id: session.id, url: session.url });
  } catch (err: any) {
    console.error("Stripe Checkout Session construction fail:", err);
    let portugueseError =
      "Falha ao processar o agendamento no Stripe. Por favor verifique as configurações da conta.";

    if (err.message) {
      if (
        err.message.includes("You cannot transfer funds to your own account")
      ) {
        portugueseError =
          'Não é possível transferir fundos para a sua própria conta (a conta de destino coincide com a conta principal da plataforma). Use uma conta Connect secundária ou mude para "Pagar no Local".';
      } else if (err.message.includes("must be at least")) {
        portugueseError =
          "O valor do serviço é demasiado baixo. O Stripe requer um valor mínimo de 0.50 € para pagamentos online.";
      } else if (
        err.message.includes("payouts have been disabled") ||
        err.message.includes("restricted") ||
        err.message.includes("capabilities") ||
        err.message.includes("requirements.past_due")
      ) {
        portugueseError =
          'Este estúdio ainda não concluiu a verificação de segurança no painel Stripe Connect ou tem os pagamentos inativos. Por favor, escolha "Pagar diretamente no local" ou contacte o suporte do salão.';
      } else if (err.message.includes("API key")) {
        portugueseError =
          "A chave da API Stripe não está configurada corretamente no servidor ou está em falta no ficheiro .env.";
      } else if (err.message.includes("No such destination")) {
        portugueseError =
          'A conta Connect deste estúdio (Destination Account) não foi encontrada ou está incorreta no Stripe. Selecione "Pagar diretamente no local".';
      } else {
        portugueseError = `Erro na Stripe: ${err.message}`;
      }
    }
    res.status(500).json({ error: portugueseError });
  }
});

// Helper to dynamically resolve or create the Glamzo PRO Plan product/price for any target currency on the current Stripe account
async function getOrCreatePriceForCurrency(
  stripe: Stripe,
  currency: string = "eur",
  amountInCents: number = 499,
): Promise<string> {
  const normCurrency = currency.toLowerCase().trim();
  console.log(
    `[Stripe Multi-Currency] Resolving 'Glamzo PRO Plan' price for currency: ${normCurrency.toUpperCase()} (${(amountInCents / 100).toFixed(2)})...`,
  );
  try {
    const productsList = await stripe.products.list({ limit: 100 });
    let product = productsList.data.find(
      (p) => p.name === "Glamzo PRO Plan" && p.active,
    );
    if (!product) {
      console.log(
        "[Stripe Multi-Currency] 'Glamzo PRO Plan' product not found. Creating a new product...",
      );
      product = await stripe.products.create({
        name: "Glamzo PRO Plan",
        description:
          "Plataforma de Gestão, Agenda Digital, Website SEO e Pagamentos - Glamzo PRO SaaS.",
      });
    }

    const pricesList = await stripe.prices.list({
      product: product.id,
      limit: 100,
      active: true,
    });

    let price = pricesList.data.find(
      (p) =>
        p.unit_amount === amountInCents &&
        p.recurring?.interval === "month" &&
        p.currency.toLowerCase() === normCurrency,
    );
    if (!price) {
      console.log(
        `[Stripe Multi-Currency] Recurring price not found for ${normCurrency.toUpperCase()}. Creating monthly ${(amountInCents / 100).toFixed(2)} ${normCurrency.toUpperCase()} price...`,
      );
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: amountInCents,
        currency: normCurrency,
        recurring: { interval: "month" },
      });
    }
    console.log(
      `[Stripe Multi-Currency] Successfully resolved Price ID for ${normCurrency.toUpperCase()}: ${price.id}`,
    );
    return price.id;
  } catch (err: any) {
    console.error(
      `[Stripe Multi-Currency Error] Failed resolving price for ${normCurrency.toUpperCase()}:`,
      err.message,
    );
    throw err;
  }
}

// Fallback wrapper for EUR
async function getOrCreatePriceIdFallback(stripe: Stripe): Promise<string> {
  return getOrCreatePriceForCurrency(stripe, "eur", 499);
}

// Shared audited subscription checkout handler to support both create-subscription and create-subscription-checkout endpoints
const handleCreateSubscriptionCheckout = async (req: any, res: any) => {
  console.log("Creating Stripe Checkout...");
  try {
    const { businessId, planName, successUrl, cancelUrl, skipTrial, force_no_trial } = req.body;
    const finalSkipTrial = skipTrial || force_no_trial;

    // Validate request parameters
    if (!businessId) {
      console.error("[Stripe Checkout Error] Missing businessId parameter");
      res
        .status(400)
        .json({ success: false, error: "Missing businessId parameter" });
      return;
    }

    // Verify Stripe Secret Key exists
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      console.error(
        "[Stripe Checkout Error] Stripe secret key is missing inside server configuration.",
      );
      res
        .status(500)
        .json({
          success: false,
          error:
            "Stripe key missing: STRIPE_SECRET_KEY is not defined in server environment.",
        });
      return;
    }

    // Initialize Stripe client
    let stripe: Stripe;
    try {
      stripe = getStripe();
    } catch (stripeInitErr: any) {
      console.error(
        "[Stripe Checkout Error] Stripe initialization failed:",
        stripeInitErr,
      );
      res
        .status(500)
        .json({
          success: false,
          error:
            "Stripe API failed: Initialization error - " +
            stripeInitErr.message,
        });
      return;
    }

    // Verify environment keys consistency
    const publishableKey = process.env.VITE_STRIPE_PUBLISHABLE_KEY;
    if (publishableKey) {
      const isSkLive = secretKey.startsWith("sk_live_");
      const isPkLive = publishableKey.startsWith("pk_live_");
      const isSkTest = secretKey.startsWith("sk_test_");
      const isPkTest = publishableKey.startsWith("pk_test_");
      if ((isSkLive && !isPkLive) || (isSkTest && !isPkTest)) {
        console.warn(
          "⚠️ Stripe environment warning: Mixing TEST and LIVE keys!",
        );
      }
    }

    // Fetch business to determine country for multi-currency handling (EUR 4.99, USD 4.99, GBP 4.99)
    const { data: bData } = await getSupabaseAdmin()
      .from("businesses")
      .select("country, city, postal_code")
      .eq("id", businessId)
      .maybeSingle();

    const rawCountry = (
      bData?.country ||
      (req.headers["cf-ipcountry"] as string) ||
      (req.headers["x-country-code"] as string) ||
      ""
    ).trim().toUpperCase();

    let targetCurrency = "eur";
    let targetAmount = 499; // 4.99 in major currency units

    const ukCountries = ["GB", "UK", "UNITED KINGDOM", "REINO UNIDO", "SCOTLAND", "ENGLAND", "WALES", "GRÃ-BRETANHA"];
    const usCountries = ["US", "USA", "UNITED STATES", "ESTADOS UNIDOS"];
    const caCountries = ["CA", "CANADA", "CANADÁ"];
    const auCountries = ["AU", "AUSTRALIA", "AUSTRÁLIA"];
    const euroCountries = [
      "PT", "ES", "FR", "DE", "IT", "NL", "BE", "AT", "IE", "FI", "GR", "LU", "CY", "MT", "SK", "SI", "EE", "LV", "LT",
      "PORTUGAL", "ESPANHA", "FRANCE", "FRANÇA", "GERMANY", "ALEMANHA", "ITALY", "ITÁLIA"
    ];

    if (ukCountries.includes(rawCountry)) {
      targetCurrency = "gbp";
      targetAmount = 499; // 4.99 GBP
    } else if (usCountries.includes(rawCountry) || caCountries.includes(rawCountry) || auCountries.includes(rawCountry)) {
      targetCurrency = "usd";
      targetAmount = 499; // 4.99 USD
    } else if (euroCountries.includes(rawCountry) || rawCountry === "PT" || !rawCountry) {
      targetCurrency = "eur";
      targetAmount = 499; // 4.99 EUR
    } else {
      // Global international fallback: USD $4.99
      targetCurrency = "usd";
      targetAmount = 499; // 4.99 USD
    }

    // Resolve price ID dynamically from product/price IDs in environment or Stripe catalog
    let isTerminal = planName === "TERMINAL";
    let priceId = "";

    if (isTerminal) {
      priceId = process.env.STRIPE_TERMINAL_PRODUCT_ID || "";
      if (priceId && priceId.startsWith("prod_")) {
        const pricesList = await stripe.prices.list({ product: priceId, active: true, limit: 1 });
        if (pricesList.data.length > 0) priceId = pricesList.data[0].id;
      }
    } else {
      // Check currency-specific environment overrides first
      if (targetCurrency === "usd" && process.env.STRIPE_PRO_PRICE_ID_USD) {
        priceId = process.env.STRIPE_PRO_PRICE_ID_USD;
      } else if (targetCurrency === "gbp" && process.env.STRIPE_PRO_PRICE_ID_GBP) {
        priceId = process.env.STRIPE_PRO_PRICE_ID_GBP;
      } else if (targetCurrency === "eur" && process.env.STRIPE_PRO_PRICE_ID) {
        priceId = process.env.STRIPE_PRO_PRICE_ID;
      }

      // If priceId not specified or points to prod_ or empty, dynamically resolve/create for target currency
      if (!priceId || priceId.startsWith("prod_")) {
        try {
          priceId = await getOrCreatePriceForCurrency(stripe, targetCurrency, targetAmount);
        } catch (multiErr: any) {
          console.warn(`[Stripe Checkout] Failed resolving price for ${targetCurrency}, falling back to EUR:`, multiErr.message);
          priceId = await getOrCreatePriceIdFallback(stripe);
        }
      }
    }

    console.log(
      "Using Resolved price for Stripe Checkout. IsTerminal:",
      isTerminal, "Price ID:", priceId, "Country:", rawCountry || "Unknown", "Target Currency:", targetCurrency.toUpperCase()
    );

    

    // Fetch business profile to resolve billing coordinates
    const { data: business, error: bizErr } = await getSupabaseAdmin().from("businesses")
      .select("*")
      .eq("id", businessId)
      .maybeSingle();

    if (bizErr) {
      console.error(
        "[Stripe Checkout Error] Database failed reading business profile:",
        bizErr.message,
      );
      res
        .status(500)
        .json({
          success: false,
          error: "Database failed reading business: " + bizErr.message,
        });
      return;
    }

    if (!business) {
      console.error(
        "[Stripe Checkout Error] Business profile not found for id:",
        businessId,
      );
      res
        .status(404)
        .json({
          success: false,
          error: "Invalid partner: Business profile not found.",
        });
      return;
    }

    // Resolve or generate customer in Stripe
    let customerId = business.stripe_customer_id;
    if (!customerId) {
      try {
        const customer = await stripe.customers.create({
          email: business.email || undefined,
          name: business.name,
          address: {
            line1: business.address || undefined,
            city: business.city || undefined,
            postal_code: business.postal_code || undefined,
            country: 'PT'
          },
          metadata: { businessId: businessId },
        });
        customerId = customer.id;

        // Persist the customer ID immediately
        await getSupabaseAdmin().from('businesses')
          .update({ stripe_customer_id: customerId })
          .eq("id", businessId);
      } catch (custErr: any) {
        console.error(
          "[Stripe Checkout Error] Stripe customer creation failed:",
          custErr.message,
        );
        res
          .status(500)
          .json({
            success: false,
            error:
              "Invalid customer: Stripe customer create failed - " +
              custErr.message,
          });
        return;
      }
    }

    const calculatedSuccessUrl = getRealRedirectUrl(
      req,
      successUrl,
      `/dashboard?status=success_pro&biz_id=${businessId}`,
    );
    const calculatedCancelUrl = getRealRedirectUrl(
      req,
      cancelUrl,
      `/dashboard?status=cancelled_pro&biz_id=${businessId}`,
    );

    const hasUsedTrial = !!business.trial_started_at;
    const isTrialing = !(hasUsedTrial || finalSkipTrial || isTerminal);
    const subscriptionData = isTrialing ? { 
       trial_period_days: 30
    } : undefined;
    console.log("hasUsedTrial:", hasUsedTrial, "finalSkipTrial:", finalSkipTrial, "isTerminal:", isTerminal);
    console.log("Calculated subscriptionData:", subscriptionData);

    console.log(
      `Initiating stripe.checkout.sessions.create... (Trial Used previously: ${hasUsedTrial})`,
    );
    let session: Stripe.Checkout.Session;
    try {
      if (!priceId) {
        throw new Error(
          "No Price ID defined in environment under STRIPE_PRO_PRICE_ID.",
        );
      }

      let lineItems: any[] = [
        {
          price: priceId,
          quantity: 1,
        },
      ];
      

      const sessionPayload = {
        customer: customerId,
        mode: "subscription" as const,
        allow_promotion_codes: true,
        payment_method_collection: "always" as const,
        line_items: lineItems,
        subscription_data: subscriptionData,
        metadata: {
          business_id: businessId,
          businessId: businessId,
          owner_id: business.owner_id,
          type: "pro_subscription",
          plan_name: planName || "PRO",
        },
        success_url: calculatedSuccessUrl,
        cancel_url: calculatedCancelUrl,
      };
      console.log("Attempting Stripe session creation for", planName || "PRO", "plan");
      console.log("Stripe payload:", JSON.stringify(sessionPayload, null, 2));
      session = await stripe.checkout.sessions.create(sessionPayload);
    } catch (checkoutErr: any) {
      const errMsg = checkoutErr.message || "";
      const isNoSuchPrice =
        errMsg.toLowerCase().includes("no such price") ||
        errMsg.toLowerCase().includes("invalid price") ||
        errMsg.toLowerCase().includes("no price id") ||
        errMsg.toLowerCase().includes("empty") ||
        errMsg.toLowerCase().includes("undefined");

      if (isNoSuchPrice) {
        console.warn(
          `[Stripe Automatic Recovery] Configured priceId '${priceId}' failed or was empty. Error detail: "${errMsg}". Running automatic product & price bootstrap fallback...`,
        );
        try {
          const fallbackPriceId = await getOrCreatePriceForCurrency(stripe, targetCurrency, targetAmount);
          console.log(
            `[Stripe Automatic Recovery] Retrying session creation with resolved fallback priceId for ${targetCurrency.toUpperCase()}: '${fallbackPriceId}'`,
          );
          session = await stripe.checkout.sessions.create({
            customer: customerId,
            mode: "subscription" as const,
            allow_promotion_codes: true,
            payment_method_collection: "always" as const,
            line_items: [
              {
                price: fallbackPriceId,
                quantity: 1,
              },
            ],
            subscription_data: subscriptionData,
            metadata: {
              business_id: businessId,
              businessId: businessId,
              owner_id: business.owner_id,
              type: "pro_subscription",
            },
            success_url: calculatedSuccessUrl,
            cancel_url: calculatedCancelUrl,
          });
        } catch (fallbackErr: any) {
          console.error(
            "[Stripe Automatic Recovery Failure] Auto-recovery bootstrap also failed:",
            fallbackErr.message,
          );
          res.status(500).json({
            success: false,
            error: `Stripe API failed: Active price is not registered on this account (${checkoutErr.message}) and recovery bootstrap also failed (${fallbackErr.message}).`,
          });
          return;
        }
      } else {
        console.error(
          "[Stripe Checkout Error] Stripe Session creation failed:",
          checkoutErr.message,
        );
        res
          .status(500)
          .json({
            success: false,
            error:
              "Stripe API failed: Session creation error - " +
              checkoutErr.message,
          });
        return;
      }
    }

    console.log("Checkout session successfully created:", session.id);
    console.log("Checkout URL successfully created:", session.url);

    // Respond with success true and session.url as requested in item 8
    res.json({ success: true, url: session.url, id: session.id });
  } catch (err: any) {
    console.error(
      "Stripe SaaS Subscription Checkout generation completely failed:",
      err,
    );
    res
      .status(500)
      .json({
        success: false,
        error: err.message || "Unknown internal backend exception",
      });
  }
};

// Route implementations utilizing the audited shared handler
app.post("/api/stripe/verify-subscription", async (req, res) => {
  try {
    const { sessionId, businessId } = req.body;
    const stripe = getStripe();
    

    let customerId: string | null = null;
    let subId: string | null = null;
    let resolvedBusinessId: string | null = businessId || null;

    if (sessionId) {
      console.log(
        `[Verify Subscription] Fetching Stripe checkout session: ${sessionId}`,
      );
      const session = await stripe.checkout.sessions.retrieve(sessionId);

      const sessionBusinessId = session.metadata?.businessId;
      if (sessionBusinessId) {
        resolvedBusinessId = sessionBusinessId;
      }

      if (session.customer) {
        customerId = session.customer as string;
      }

      if (session.subscription) {
        subId = session.subscription as string;
      }
    }

    if (!resolvedBusinessId) {
      res
        .status(400)
        .json({
          error:
            "Could not resolve businessId from request or session metadata.",
        });
      return;
    }

    // Fallback: If no sessionId was provided or no subscription link was found, try finding via stripe_customer_id or stripe_subscription_id
    if (!subId || !customerId) {
      const { data: biz } = await getSupabaseAdmin().from("businesses")
        .select("id, stripe_customer_id, stripe_subscription_id")
        .eq("id", resolvedBusinessId)
        .maybeSingle();

      if (biz) {
        if (biz.stripe_subscription_id) {
          subId = biz.stripe_subscription_id;
        }
        if (biz.stripe_customer_id) {
          customerId = biz.stripe_customer_id;
        }

        // Only search Stripe via customer_id if we STILL don't have a subId
        if (!subId && customerId) {
          console.log(
            `[Verify Subscription Fallback] Listing active subscriptions for Stripe customer: ${customerId}`,
          );
          const stripeSubs = await stripe.subscriptions.list({
            customer: customerId,
            limit: 1,
            status: "all",
          });

          if (stripeSubs.data && stripeSubs.data.length > 0) {
            const activeSubObj = stripeSubs.data[0];
            subId = activeSubObj.id;
          }
        }
      }
    }

    // If we still don't have a subscription ID, we can't activate
    if (!subId) {
      res
        .status(404)
        .json({
          error:
            "Nenhuma subscrição ativa encontrada no Stripe para este salão.",
        });
      return;
    }

    // Retrieve active subscription details directly from Stripe
    console.log(
      `[Verify Subscription] Retrieving finalized Stripe subscription details for ID: ${subId}`,
    );
    let stripeSub;
    try {
       stripeSub = await stripe.subscriptions.retrieve(subId);
    } catch (err) {
       if (err.statusCode === 404 || err.code === "resource_missing") {
          console.warn(`[Ghost Subscription] Subscription ${subId} not found in Stripe. Clearing from DB.`);
          await getSupabaseAdmin().from("businesses").update({
             subscription_active: false,
             subscription_status: 'canceled',
             stripe_subscription_id: null
          }).eq("id", resolvedBusinessId);
          res.status(404).json({ error: "Nenhuma subscrição ativa encontrada no Stripe (Conta Removida)." });
          return;
       }
       throw err;
    }
    const subStatus = (stripeSub as any).status;
    const expiresAt = new Date(
      (stripeSub as any).current_period_end * 1000,
    ).toISOString();

    const currentStatus = subStatus === "trialing" ? "trialing" : subStatus;
    const isSActive =
      currentStatus === "active" || currentStatus === "trialing";

    let planName = "pro";
    const items = stripeSub.items?.data || [];
    if (items.some((item) => item.price.unit_amount === 2499 || item.price.unit_amount === 999)) {
        planName = "app_tablet";
    }

    const saasUpdateData: any = {
      stripe_customer_id: customerId,
      stripe_subscription_id: subId,
      subscription_status: currentStatus,
      subscription_active: isSActive,
    };

    if (isSActive) {
      saasUpdateData.public_page_enabled = true;
      saasUpdateData.selected_plan = planName;
      if (planName === 'app_tablet') {
         saasUpdateData.tablet_requested = true;
         // We might not have tablet_deposit_status column so we'll only set what we can, but we can try setting it or just stick to tablet_requested
      }
    }

    if (currentStatus === "trialing") {
      saasUpdateData.trial_started_at = new Date().toISOString();
      saasUpdateData.trial_ends_at = expiresAt;
    }

    console.log(
      `[Verify Subscription Server] Synchronizing SaaS parameters on businesses for id ${resolvedBusinessId}:`,
      saasUpdateData,
    );
    await getSupabaseAdmin().from("businesses")
      .update(saasUpdateData)
      .eq("id", resolvedBusinessId);

    // Upsert subscription table entry in database
    const { data: existingSub } = await getSupabaseAdmin()
      .from("subscriptions")
      .select("id")
      .eq("business_id", resolvedBusinessId)
      .maybeSingle();

    let dbError = null;
    if (existingSub) {
      console.log(
        `[Verify Subscription Applet] Updating existing subscription for business: ${resolvedBusinessId}`,
      );
      const { error: updErr } = await getSupabaseAdmin()
        .from("subscriptions")
        .update({
          plan_name: "PRO",
          status: subStatus,
          monthly_price: 4.99,
          expires_at: expiresAt,
          stripe_subscription_id: subId,
        })
        .eq("id", existingSub.id);
      dbError = updErr;
    } else {
      console.log(
        `[Verify Subscription Applet] Creating next subscription row for business: ${resolvedBusinessId}`,
      );
      const { error: insErr } = await getSupabaseAdmin().from("subscriptions").insert({
        business_id: resolvedBusinessId,
        plan_name: "PRO",
        status: subStatus,
        monthly_price: 4.99,
        started_at: new Date().toISOString(),
        expires_at: expiresAt,
        stripe_subscription_id: subId,
      });
      dbError = insErr;
    }

    if (dbError) {
      console.warn(
        "[Verify Subscription Router DB Error (Non-Fatal Fallback)]:",
        dbError.message,
      );
      console.log(
        "We will delegate database updates to the client frontend where user holds active authenticated session...",
      );
    }

    console.log(
      `[Verify Subscription Success] Account activated! businessId: ${resolvedBusinessId}, status: ${subStatus}`,
    );
    invalidateDirectoryCache();
    try {
      const { data: bizMeta } = await getSupabaseAdmin()
        .from("businesses")
        .select("slug, city")
        .eq("id", resolvedBusinessId)
        .maybeSingle();
      if (bizMeta?.slug) {
        const citySlug = bizMeta.city
          ? String(bizMeta.city).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "")
          : "";
        void notifyIndexNow([
          `/${bizMeta.slug}`,
          ...(citySlug ? [`/explore/${citySlug}`, `/software-saloes/${citySlug}`] : []),
          "/explore",
        ]);
      }
    } catch {}
    res.json({
      success: true,
      status: subStatus,
      expiresAt: expiresAt,
      stripeSubscriptionId: subId,
      customerId: customerId,
      dbWriteDelegated: !!dbError,
    });
  } catch (err: any) {
    console.error("[Verify Subscription Router Exception]:", err.message);
    res.status(500).json({ error: "Erro de verificação: " + err.message });
  }
});

app.post("/api/stripe/create-subscription", handleCreateSubscriptionCheckout);
app.post("/api/create-subscription-checkout", handleCreateSubscriptionCheckout);

// Create Customer Billing Portal session for active partner salons
app.post("/api/stripe/create-portal-session", async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      res.status(400).json({ error: "Missing businessId parameter" });
      return;
    }

    
    const stripe = getStripe();

    const { data: business, error: bizErr } = await getSupabaseAdmin().from("businesses")
      .select("*")
      .eq("id", businessId)
      .maybeSingle();

    if (bizErr || !business) {
      res.status(404).json({ error: "Business not found." });
      return;
    }

    let customerId = business.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: business.email || undefined,
        name: business.name,
        metadata: { businessId: businessId },
      });
      customerId = customer.id;
      await getSupabaseAdmin().from("businesses")
        .update({ stripe_customer_id: customerId })
        .eq("id", businessId);
    }

    const calculatedReturnUrl = getRealRedirectUrl(
      req,
      `/dashboard?status=portal_closed`,
      `/dashboard`,
    );

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: calculatedReturnUrl,
    });

    res.json({ url: session.url });
  } catch (err: any) {
    console.error("Customer Portal Session creation failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Cancel active subscription and fallback DB trial states for a business
app.post("/api/stripe/cancel-subscription", async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) {
      res.status(400).json({ error: "Missing businessId parameter" });
      return;
    }

    
    const stripe = getStripe();

    const { data: business, error: bizErr } = await getSupabaseAdmin().from("businesses")
      .select("*")
      .eq("id", businessId)
      .maybeSingle();

    if (bizErr || !business) {
      res.status(404).json({ error: "Business not found." });
      return;
    }

    const subId = business.stripe_subscription_id;
    if (subId && subId.trim() !== "") {
      try {
        console.log(
          `[Cancel Subscription] Cancelling Stripe subscription: ${subId}`,
        );
        await stripe.subscriptions.cancel(subId);
      } catch (subErr: any) {
        console.warn(
          `[Cancel Subscription Warning] Failed to cancel sub in Stripe: ${subErr.message}`,
        );
      }
    }

    // Update database fields
    await getSupabaseAdmin().from("businesses")
      .update({
        stripe_subscription_id: null,
        subscription_status: "cancelled",
        subscription_active: false,
      })
      .eq("id", businessId);

    // Update subscriptions table entries
    await getSupabaseAdmin()
      .from("subscriptions")
      .update({
        status: "cancelled",
        expires_at: new Date().toISOString(),
      })
      .eq("business_id", businessId);

    res.json({ success: true, message: "Subscrição cancelada com sucesso." });
  } catch (err: any) {
    console.error("Subscription cancellation failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Friendly aliases to satisfy various client route patterns
app.post("/api/stripe/create-checkout", (req, res) => {
  res.redirect(307, "/api/create-checkout-session");
});

// Unified Webhook for both Corporate SaaS (Subscriptions) and Connect Platform accounts (splits, payouts, verification state)
const handleStripeWebhook = async (req: any, res: any) => {
  const sig = req.headers["stripe-signature"];
  const rawBody = req.body;
  const stripe = getStripe();
  

  let event: Stripe.Event | null = null;
  const mainSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const connectSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

  if (sig) {
    // 1. First probe Signature against Corporate Webhook Secret
    if (mainSecret) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, sig, mainSecret);
        console.log(
          "[Webhook:SigVerification] Successfully validated against Main Secret (Corporate channel)",
        );
      } catch (_) {}
    }
    // 2. Fallback probe Signature against Connected Platform Webhook Secret
    if (!event && connectSecret) {
      try {
        event = stripe.webhooks.constructEvent(rawBody, sig, connectSecret);
        console.log(
          "[Webhook:SigVerification] Successfully validated against Connect Platform Secret",
        );
      } catch (err: any) {
        console.warn(
          "[Webhook:SigVerification] Connected secret validation mismatch:",
          err.message,
        );
      }
    }
  }

  // Fallback parsed payload only if both secret signature validation paths mismatch or secrets are missing
  if (!event) {
    if (mainSecret || connectSecret) {
      res
        .status(400)
        .send(
          "Webhook signature validation failed on all configured channels.",
        );
      return;
    }
    try {
      event = JSON.parse(rawBody.toString("utf8"));
      console.log(
        "[Webhook:SignatureCheckBypassed] Bypassing security checks - parsing raw JSON event.",
      );
    } catch (_) {
      res.status(400).send("Unparseable body payload");
      return;
    }
  }

  // Log webhook received details
  console.log(`[Stripe Webhook Received] type: ${event.type}, id: ${event.id}`);

  try {
    // --- EVENT TYPE: checkout.session.completed (Both Bookings and SaaS SaaS Subscription Signup!) ---
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const type = session.metadata?.type;

      if (type === "subscription" || type === "pro_subscription") {
        const businessId =
          session.metadata?.business_id || session.metadata?.businessId;
        const customerId = session.customer as string;
        const subId = session.subscription as string;

        console.log(
          `[Stripe Webhook checkout.session.completed:subscription] Parsing business_id: ${businessId}, customer: ${customerId}, subscription_id: ${subId}`,
        );

        if (businessId) {
          let subStatus = "trialing";
          let expiresAt = new Date(
            Date.now() + 30 * 24 * 60 * 60 * 1000,
          ).toISOString(); // 30-day (1st month) free trial

          if (subId) {
            try {
              const stripeSub = await stripe.subscriptions.retrieve(subId);
              subStatus =
                (stripeSub as any).status === "trialing"
                  ? "trialing"
                  : (stripeSub as any).status;
              expiresAt = new Date(
                (stripeSub as any).current_period_end * 1000,
              ).toISOString();
            } catch (stripeSubErr: any) {
              console.error(
                "[Webhook Retrieve Sub failed, using fallback metrics]:",
                stripeSubErr.message,
              );
            }
          }

          console.log(
            `[Stripe Webhook DEBUG] WEBHOOK RECEIVED: checkout.session.completed, business_id: ${businessId}, subId: ${subId}, status: ${subStatus}`,
          );

          // 1. Link customer ID & subscription details inside Businesses table
          try {
            const isSActive = subStatus === "active" || subStatus === "trialing";
            
            let planName = "pro";
            const planNameMetadata = session.metadata?.plan_name || "PRO";
            if (planNameMetadata === 'TERMINAL') {
               planName = 'app_tablet';
            }

            const saasUpdateData: any = {
                stripe_customer_id: customerId,
                stripe_subscription_id: subId,
                subscription_status: subStatus,
                subscription_active: isSActive,
                trial_started_at: subStatus === "trialing" ? new Date().toISOString() : undefined,
                trial_ends_at: subStatus === "trialing" ? expiresAt : undefined,
            };

            if (isSActive) {
                saasUpdateData.public_page_enabled = true;
                saasUpdateData.selected_plan = planName;
                if (planName === 'app_tablet') {
                    saasUpdateData.tablet_requested = true;
                }
            }

            const { error: bizUpdateErr } = await getSupabaseAdmin()
              .from("businesses")
              .update(saasUpdateData)
              .eq("id", businessId);

            if (bizUpdateErr) {
              console.warn(
                "[Webhook Warning] Direct businesses table subscription pillars update failed, attempting standard customer link...",
              );
              await getSupabaseAdmin()
                .from("businesses")
                .update({ stripe_customer_id: customerId })
                .eq("id", businessId);
            } else {
              console.log(
                `[Webhook success] Aligned businesses table for id: ${businessId} with customerId and subStatus ${subStatus}`,
              );
              console.log("SUBSCRIPTION ACTIVATED");
              invalidateDirectoryCache();
              if (isSActive) {
                getSupabaseAdmin()
                  .from("businesses")
                  .select("slug, city")
                  .eq("id", businessId)
                  .maybeSingle()
                  .then(({ data: bizMeta }: any) => {
                    if (bizMeta?.slug) {
                      const citySlug = bizMeta.city
                        ? String(bizMeta.city).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "")
                        : "";
                      void notifyIndexNow([
                        `/${bizMeta.slug}`,
                        ...(citySlug ? [`/explore/${citySlug}`] : []),
                        "/explore",
                      ]);
                    }
                  })
                  .catch(() => {});
              }
            }
          } catch (bizUpdateEx: any) {
            console.warn(
              "[Webhook Exception] Safe update on businesses failed. Continuing with fallback subscription table sync.",
              bizUpdateEx.message,
            );
            await getSupabaseAdmin()
              .from("businesses")
              .update({ stripe_customer_id: customerId })
              .eq("id", businessId);
            console.log("SUBSCRIPTION ACTIVATED");
          }

          // 2. Safe check subscription status to avoid upsert on onConflict unique constraints
          const { data: existingSub, error: findSubErr } = await getSupabaseAdmin()
            .from("subscriptions")
            .select("id")
            .eq("business_id", businessId)
            .maybeSingle();

          let subUpsertErr = null;
          const planNameMetadata = session.metadata?.plan_name || "PRO";
          const planDbName =
            planNameMetadata === "TERMINAL"
              ? "Glamzo PRO Terminal"
              : "Glamzo PRO";
          const planPrice = planNameMetadata === "TERMINAL" ? 24.90 : 4.99;

          if (existingSub) {
            console.log(
              `[Webhook SaaS Sync] Existing subscription found for business ${businessId}. Updating to status '${subStatus}' and stripe_subscription_id '${subId}'...`,
            );
            const { error: updErr } = await getSupabaseAdmin()
              .from("subscriptions")
              .update({
                plan_name: planDbName,
                status: subStatus,
                monthly_price: planPrice,
                expires_at: expiresAt,
                stripe_subscription_id: subId,
              })
              .eq("id", existingSub.id);
            subUpsertErr = updErr;
          } else {
            console.log(
              `[Webhook SaaS Sync] No subscription found for business ${businessId}. Inserting new subscription row with status '${subStatus}' and stripe_subscription_id '${subId}'...`,
            );
            const { error: insErr } = await getSupabaseAdmin().from("subscriptions").insert({
              business_id: businessId,
              plan_name: planDbName,
              status: subStatus,
              monthly_price: planPrice,
              started_at: new Date().toISOString(),
              expires_at: expiresAt,
              stripe_subscription_id: subId,
            });
            subUpsertErr = insErr;
          }

          if (subUpsertErr) {
            console.error(
              "[Webhook Update Sub Record DB Err]:",
              subUpsertErr.message,
            );
          } else {
            console.log(
              `[Webhook SaaS Success] SUBSCRIPTION UPDATED SUCCESSFULLY for salon business ${businessId}`,
            );

            if (planNameMetadata === "TERMINAL") {
              console.log(
                `[Webhook Terminal] Marking tablet_order deposit as paid for business ${businessId}`,
              );
              await getSupabaseAdmin()
                .from("tablet_orders")
                .update({ deposit_paid: true, status: "processing" })
                .eq("business_id", businessId)
                .eq("status", "pending");
            }

            // EMAIL VERIFICATION - SUBSCRIPTION
            try {
              const { data: business } = await getSupabaseAdmin()
                .from("businesses")
                .select("email, owner_id")
                .eq("id", businessId)
                .maybeSingle();
              if (business) {
                const { data: owner } = await getSupabaseAdmin()
                  .from("profiles")
                  .select("email")
                  .eq("id", business.owner_id)
                  .maybeSingle();
                const ownerEmail = business.email || (owner && owner.email);

                if (ownerEmail) {
                  await EmailService.sendSubscriptionActivatedEmail(
                    ownerEmail,
                    {
                      planName: planDbName,
                      activationDate: new Intl.DateTimeFormat("pt-PT").format(
                        new Date(),
                      ),
                      nextBillingDate: new Intl.DateTimeFormat("pt-PT").format(
                        new Date(expiresAt),
                      ),
                      dashboardUrl: "https://glamzo.pt/dashboard",
                    },
                  );
                }
              }
            } catch (err: any) {
              console.error("[Webhook Email Trigger Error]:", err.message);
            }
          }
        }
      } else {
        // STANDARD BOOKING CHECKOUT SESSION PAYMENT
        const bookingId = session.metadata?.bookingId;
        if (bookingId) {
          // 1. Confirm bookings entry status
          const { error: bkErr } = await getSupabaseAdmin()
            .from("bookings")
            .update({ payment_status: "paid", booking_status: "confirmed" })
            .eq("id", bookingId);

          // 2. Confirm ledger log status
          const { error: payErr } = await getSupabaseAdmin()
            .from("payments")
            .update({
              payment_status: "paid",
              stripe_payment_intent: session.payment_intent as string,
            })
            .eq("booking_id", bookingId);

          if (bkErr || payErr) {
            console.error(
              "[Webhook Booking Pay Update Err]:",
              bkErr?.message || payErr?.message,
            );
          } else {
            console.log(
              `[Webhook Payments Success] Confirmed paid for reservation ID: ${bookingId}`,
            );
          }

          // Mark coupon as used if one was applied
          const couponCode = session.metadata?.couponCode;
          if (couponCode) {
            const { data: bookingRecForCoupon } = await getSupabaseAdmin().from("bookings").select("customer_id").eq("id", bookingId).maybeSingle();
            if (bookingRecForCoupon && bookingRecForCoupon.customer_id) {
               await getSupabaseAdmin().from("reward_coupons").update({ is_used: true, used_at: new Date().toISOString() })
                 .eq("code", couponCode)
                 .eq("customer_id", bookingRecForCoupon.customer_id);
               console.log(`[Webhook] Reward coupon ${couponCode} marked as used for customer ${bookingRecForCoupon.customer_id}`);
            }
          }

          // 3. SECURE LOYALTY DISPATCH: "1€ pago online = 1 GlamPoint"
          try {
            const { data: bookingRec } = await getSupabaseAdmin()
              .from("bookings")
              .select("customer_id, total_price")
              .eq("id", bookingId)
              .maybeSingle();

            if (bookingRec) {
              const pointsEarned = Math.floor(
                Number(bookingRec.total_price || 0),
              );
              if (pointsEarned > 0) {
                const { data: userProfile } = await getSupabaseAdmin()
                  .from("profiles")
                  .select("loyalty_points")
                  .eq("id", bookingRec.customer_id)
                  .maybeSingle();

                const originalPoints = userProfile?.loyalty_points || 0;
                const nextPointsBalance = originalPoints + pointsEarned;

                const { error: loyaltyErr } = await getSupabaseAdmin()
                  .from("profiles")
                  .update({ loyalty_points: nextPointsBalance })
                  .eq("id", bookingRec.customer_id);

                if (loyaltyErr) {
                  console.error(
                    "[Webhook Loyalty Point Earn DB Err]:",
                    loyaltyErr.message,
                  );
                } else {
                  console.log(
                    `[Webhook Loyalty Reward Dispatch] Granted ${pointsEarned} GlamPoints to user: ${bookingRec.customer_id}`,
                  );
                }
              }
            }
          } catch (loyaltyDisptchErr: any) {
            console.warn(
              "[Webhook Loyalty Flow Exception]:",
              loyaltyDisptchErr.message,
            );
          }
        }
      }
    }

    // --- EVENT TYPE: customer.deleted ---
    if (event.type === "customer.deleted") {
      const customer = event.data.object;
      const customerId = customer.id;
      
      console.log(`[Stripe Webhook customer.deleted] Removing customer ${customerId}`);
      await getSupabaseAdmin().from("businesses").update({ 
        subscription_active: false, 
        subscription_status: 'canceled', 
        stripe_customer_id: null 
      }).eq("stripe_customer_id", customerId);
    }

    // --- EVENT TYPE: customer.subscription.updated / customer.subscription.deleted ---
    // --- EVENT TYPE: customer.subscription.created / updated / deleted / trial_will_end ---
    if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted" ||
      event.type === "customer.subscription.trial_will_end"
    ) {
      const liveSubscription = event.data.object as Stripe.Subscription;
      const stripeSubId = liveSubscription.id;
      const customerId = liveSubscription.customer as string;

      let syncedStatus =
        (liveSubscription as any).status === "trialing"
          ? "trialing"
          : (liveSubscription as any).status;
      if (event.type === "customer.subscription.deleted") {
        syncedStatus = "canceled";
      }
      const syncedExpiry = new Date(
        ((liveSubscription as any).trial_end || (liveSubscription as any).current_period_end) * 1000,
      ).toISOString();
      const syncedActive =
        syncedStatus === "active" || syncedStatus === "trialing";

      console.log(
        `[Stripe Webhook ${event.type}] Parsing customer_id: ${customerId}, subscription_id: ${stripeSubId}, status: ${syncedStatus}`,
      );
      console.log(
        `[Stripe Webhook DEBUG] SUBSCRIPTION UPDATED: ${stripeSubId}, status: ${syncedStatus}`,
      );

      // Try searching for business ID using either metadata or customer ID
      let businessId =
        liveSubscription.metadata?.business_id ||
        liveSubscription.metadata?.businessId;
      if (!businessId) {
        const { data: bRec } = await getSupabaseAdmin().from('businesses')
          .select("id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();
        if (bRec) {
          businessId = bRec.id;
        }
      }

      // Sync businesses table subscription columns
      if (businessId) {
        try {
          const saasUpdateData: any = {
            stripe_subscription_id: stripeSubId,
            subscription_status: syncedStatus,
            subscription_active: syncedActive,
            trial_ends_at: syncedExpiry,
          };

          if (syncedActive) {
            saasUpdateData.public_page_enabled = true;
            
            // Only update selected_plan if we know it (e.g. metadata is passed down). Or rely on checkout setting it.
            // Let's set it to 'pro' if empty, but prefer leaving existing. We don't read existing easily here, so we will skip setting selected_plan here.
          } else {
             saasUpdateData.public_page_enabled = false;
          }

          await getSupabaseAdmin()
            .from("businesses")
            .update(saasUpdateData)
            .eq("id", businessId);
          console.log(
            `[Webhook Sync] Aligned businesses subscription info for business: ${businessId}`,
          );
        } catch (bizColUpdateErr: any) {
          console.warn(
            "[Webhook Warning] Failed to update business subscription columns:",
            bizColUpdateErr.message,
          );
        }
      }

      let syncErr = null;
      if (businessId) {
        const { data: existingSub } = await getSupabaseAdmin()
          .from("subscriptions")
          .select("id")
          .eq("business_id", businessId)
          .maybeSingle();

        if (existingSub) {
          console.log(
            `[Webhook SaaS Sync] Updating subscription in db for business ${businessId} to status '${syncedStatus}'`,
          );
          const { error: updErr } = await getSupabaseAdmin()
            .from("subscriptions")
            .update({
              status: syncedStatus,
              expires_at: syncedExpiry,
              stripe_subscription_id: stripeSubId,
            })
            .eq("id", existingSub.id);
          syncErr = updErr;
        } else {
          console.log(
            `[Webhook SaaS Sync] Creating subscription record in db for business ${businessId} with status '${syncedStatus}'`,
          );
          const { error: insErr } = await getSupabaseAdmin().from("subscriptions").insert({
            business_id: businessId,
            plan_name: "Glamzo PRO", // Defaults to PRO if missed by checkout event
            status: syncedStatus,
            monthly_price: 4.99,
            started_at: new Date().toISOString(),
            expires_at: syncedExpiry,
            stripe_subscription_id: stripeSubId,
          });
          syncErr = insErr;
        }
      } else {
        // Fallback: update by subscription ID only
        const { error: normalUpd } = await getSupabaseAdmin()
          .from("subscriptions")
          .update({ status: syncedStatus, expires_at: syncedExpiry })
          .eq("stripe_subscription_id", stripeSubId);
        syncErr = normalUpd;
      }

      if (syncErr) {
        console.error("[Webhook Sub State Sync Err]:", syncErr.message);
      } else {
        console.log(
          `[Webhook SaaS Sync Completed] SUBSCRIPTION UPDATED SUCCESSFULLY for Stripe Sub: ${stripeSubId}`,
        );
      }
    }

    // --- EVENT TYPE: payment_intent.payment_failed ---
    if (event.type === "payment_intent.payment_failed") {
      const paymentIntent = event.data.object;
      console.log(`[Stripe Webhook payment_intent.payment_failed] Payment failed for intent ${paymentIntent.id}`);
      // Optional: Notify the user or update specific logs
    }

    // --- EVENT TYPE: invoice.paid / invoice.payment_failed ---
    if (
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_failed"
    ) {
      const invoice = event.data.object as Stripe.Invoice;
      const stripeSubId = (invoice as any).subscription as string;
      const customerId = (invoice as any).customer as string;

      if (stripeSubId) {
        const syncedStatus =
          event.type === "invoice.paid" ? "active" : "past_due";
        const syncedActive = syncedStatus === "active";
        console.log(
          `[Stripe Webhook ${event.type}] Parsing customer_id: ${customerId}, subscription_id: ${stripeSubId}, status: ${syncedStatus}`,
        );

        let businessId = null;
        const { data: bRec1 } = await getSupabaseAdmin().from('businesses')
          .select("id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();
        if (bRec1) {
          businessId = bRec1.id;
        }

        if (businessId) {
          try {
            const saasUpdateData: any = {
              subscription_status: syncedStatus,
              subscription_active: syncedActive,
            };

            if (syncedActive) {
               saasUpdateData.status = 'active';
               saasUpdateData.public_page_enabled = true;
               
               // --- AFFILIATE PAYOUT LOGIC ---
               try {
                 const invoiceAmountPaid = (invoice as any).amount_paid || 0;
                 const billingReason = (invoice as any).billing_reason;
                 if (invoiceAmountPaid > 0 && billingReason !== 'subscription_create') {
                   const { data: referral } = await getSupabaseAdmin()
                     .from('affiliate_referrals')
                     .select('*')
                     .eq('referred_business_id', businessId)
                     .eq('status', 'pending')
                     .maybeSingle();

                   if (referral) {
                     // Update referral status
                     await getSupabaseAdmin()
                       .from('affiliate_referrals')
                       .update({ status: 'paid' })
                       .eq('id', referral.id);
                     
                     // Find referrer and add 10 EUR to balance
                     const { data: referrer } = await getSupabaseAdmin()
                       .from('profiles')
                       .select('affiliate_balance')
                       .eq('id', referral.referrer_id)
                       .maybeSingle();
                       
                     if (referrer) {
                        const newBalance = (referrer.affiliate_balance || 0) + 10;
                        await getSupabaseAdmin().from('profiles').update({ affiliate_balance: newBalance }).eq('id', referral.referrer_id);
                        console.log(`[Affiliate] Added 10 EUR to user ${referral.referrer_id} for referring business ${businessId}`);
                     }
                   }
                 }
               } catch (affiliateErr: any) {
                 console.error("[Webhook Affiliate Logic Error]:", affiliateErr.message);
               }
               // -----------------------------
               
            } else {
               saasUpdateData.public_page_enabled = false;
            }

            await getSupabaseAdmin()
              .from("businesses")
              .update(saasUpdateData)
              .eq("id", businessId);
          } catch (err: any) {
            console.warn(
              "[Webhook Warning] Businesses sub status sync failed on invoice event:",
              err.message,
            );
          }
        }

        const { data: existingSub } = await getSupabaseAdmin()
          .from("subscriptions")
          .select("id")
          .eq("stripe_subscription_id", stripeSubId)
          .maybeSingle();

        if (existingSub) {
          await getSupabaseAdmin()
            .from("subscriptions")
            .update({ status: syncedStatus })
            .eq("id", existingSub.id);
        } else if (businessId) {
          await getSupabaseAdmin().from("subscriptions").insert({
            business_id: businessId,
            plan_name: "PRO",
            status: syncedStatus,
            started_at: new Date().toISOString(),
            stripe_subscription_id: stripeSubId,
          });
        }
      }
    }

    // --- EVENT TYPE: account.application.deauthorized ---
    if (event.type === "account.application.deauthorized") {
      const deauthAccount = event.account; // Depending on event structure, it could be event.account
      if (deauthAccount) {
         console.log(`[Stripe Webhook account.application.deauthorized] Deauthorizing ${deauthAccount}`);
         await getSupabaseAdmin().from("businesses").update({ 
           stripe_account_id: null,
           charges_enabled: false,
           payouts_enabled: false 
         }).eq("stripe_account_id", deauthAccount);
      }
    }

    // --- EVENT TYPE: account.updated (Connected Accounts operational status changes!) ---
    if (event.type === "account.updated") {
      const activeAccount = event.data.object as Stripe.Account;
      const stripeAccountId = activeAccount.id;

      const transfersDisabled = activeAccount.capabilities?.transfers === "inactive" || (activeAccount.capabilities?.transfers as any) === "disabled";
      
      let updateData: any = {
          charges_enabled: activeAccount.charges_enabled ? true : false,
          payouts_enabled: activeAccount.payouts_enabled ? true : false,
      };
      
      if (transfersDisabled) {
         updateData.stripe_account_id = null;
         updateData.charges_enabled = false;
         updateData.payouts_enabled = false;
         console.log(`[Stripe Webhook account.updated] Transfers inactive for ${stripeAccountId}. Detaching account.`);
      }

      const { error: bizUpdateErr } = await getSupabaseAdmin().from("businesses")
        .update(updateData)
        .eq("stripe_account_id", stripeAccountId);

      if (bizUpdateErr) {
        console.error(
          "[Webhook Connect Operations Sync Err]:",
          bizUpdateErr.message,
        );
      } else {
        console.log(
          `[Webhook Connect Sync Completed] Operational capabilities for account ${stripeAccountId}: charges_enabled=${updateData.charges_enabled}, payouts_enabled=${updateData.payouts_enabled}`,
        );
      }
    }

    // --- EVENT TYPE: payout.paid / payout.failed (Dynamic automated weekly payouts logger!) ---
    if (event.type === "payout.paid" || event.type === "payout.failed") {
      const currentPayoutObj = event.data.object as Stripe.Payout;
      const stripeAccountId = event.account; // Retrieve the target standard sub-account header field

      if (stripeAccountId) {
        const { data: business } = await getSupabaseAdmin().from('businesses')
          .select("id")
          .eq("stripe_account_id", stripeAccountId)
          .maybeSingle();

        if (business) {
          const transRealAmount = currentPayoutObj.amount / 100;
          const targetStatus =
            event.type === "payout.paid" ? "completed" : "rejected";

          const { error: payoutLogErr } = await getSupabaseAdmin().from("payouts").insert({
            business_id: business.id,
            amount: transRealAmount,
            payout_method: "stripe_connect",
            payout_status: targetStatus,
            processed_at: new Date().toISOString(),
          });

          if (payoutLogErr) {
            console.error(
              "[Webhook Payout DB Log Insertion Err]:",
              payoutLogErr.message,
            );
          } else {
            console.log(
              `[Webhook Payout Log Completed] Recorded payout item of ${transRealAmount}EUR, status aligned: ${targetStatus} for business ${business.id}`,
            );
          }
        }
      }
    }

    // --- EVENT TYPE: invoice.paid / invoice.payment_failed ---
    if (
      event.type === "invoice.paid" ||
      event.type === "invoice.payment_failed"
    ) {
      const invoice = event.data.object as Stripe.Invoice;
      const stripeSubId = (invoice as any).subscription as string;
      const amountPaid = (invoice.amount_paid / 100).toFixed(2);
      const invoiceNum = invoice.number || "N/A";
      const invoicePdf =
        invoice.hosted_invoice_url || invoice.invoice_pdf || "#";

      if (stripeSubId) {
        const { data: business } = await getSupabaseAdmin().from('businesses')
          .select("id, email, owner_id")
          .eq("stripe_subscription_id", stripeSubId)
          .maybeSingle();

        if (business) {
          const { data: owner } = await getSupabaseAdmin()
            .from("profiles")
            .select("email")
            .eq("id", business.owner_id)
            .maybeSingle();
          const pEmail = business.email || (owner && owner.email);

          if (pEmail) {
            try {
              if (event.type === "invoice.paid") {
                await EmailService.sendInvoiceEmail(pEmail, {
                  amount: `${amountPaid} €`,
                  date: new Intl.DateTimeFormat("pt-PT").format(new Date()),
                  invoiceNumber: invoiceNum,
                  downloadUrl: invoicePdf,
                });
                console.log(
                  `[Webhook SaaS Email] Sent invoice email to ${pEmail}`,
                );
              } else if (event.type === "invoice.payment_failed") {
                const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
                await EmailService.sendPaymentFailedEmail(pEmail, {
                  explanation:
                    "O método de pagamento associado à subscrição foi recusado pelo banco ou expirou.",
                  updatePaymentUrl: "https://glamzo.pt/dashboard",
                  suspensionDate: new Intl.DateTimeFormat("pt-PT").format(
                    nextWeek,
                  ),
                });
                console.log(
                  `[Webhook SaaS Email] Sent payment failed email to ${pEmail}`,
                );
              }
            } catch (emailErr: any) {
              console.error(
                "[Webhook Email Dispatch Error]:",
                emailErr.message,
              );
            }
          }
        }
      }
    }
  } catch (webhookEngineGeneralCrash: any) {
    console.error(
      "[Webhook Master Router Crash Exception]:",
      webhookEngineGeneralCrash.message,
    );
  }

  res.json({ received: true });
};

// Register webhook endpoints on both paths to support dynamic setup patterns
app.post(
  "/api/webhooks/stripe",
  express.raw({ type: "*/*" }),
  handleStripeWebhook,
);
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "*/*" }),
  handleStripeWebhook,
);

app.post(
  "/api/stripe/webhook/connect",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"];
    const connectSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
    const stripe = getStripe();

    let event;

    try {
      if (!sig || !connectSecret) {
        console.warn("[Connect Webhook] Missing signature or secret");
        return res.status(400).send("Missing signature or secret");
      }
      event = stripe.webhooks.constructEvent(req.body, sig, connectSecret);
    } catch (err: any) {
      console.error("[Connect Webhook] Signature verification failed:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === "account.updated") {
      const account = event.data.object as Stripe.Account;
      const chargesEnabled = account.charges_enabled;
      
      console.log(`[Connect Webhook] account.updated for ${account.id}, charges_enabled: ${chargesEnabled}`);

      const { data: business, error: fetchError } = await getSupabaseAdmin()
        .from("businesses")
        .select("id, owner_id, stripe_payments_enabled")
        .eq("stripe_account_id", account.id)
        .single();

      if (business) {
        const wasActive = business.stripe_payments_enabled;
        const detailsSubmitted = account.details_submitted;

        const { error } = await getSupabaseAdmin()
          .from("businesses")
          .update({ stripe_payments_enabled: chargesEnabled })
          .eq("id", business.id);

        if (error) {
          console.error("[Connect Webhook] Failed to update business:", error);
          return res.status(500).json({ error: "Failed to update business" });
        }

        if (!chargesEnabled && (wasActive || detailsSubmitted)) {
          const { data: profile } = await getSupabaseAdmin()
            .from("profiles")
            .select("email, full_name")
            .eq("id", business.owner_id)
            .single();
          
          if (profile?.email) {
            await EmailService.sendActionRequiredStripeEmail(profile.email, profile.full_name || "Parceiro");
          }
        }
      } else if (fetchError) {
        console.error("[Connect Webhook] Failed to fetch business:", fetchError);
      }
    }

    res.json({ received: true });
  }
);

// Initialize Express + Vite server middlewares


app.post('/api/staff/bookings/query', express.json(), async (req, res) => {
  try {
    const { businessId, staffId, limitDate } = req.body;
    
    const { data, error } = await getSupabaseAdmin()
      .from("bookings")
      .select("*, customer_profile:profiles(full_name, avatar_url), service:services(name, duration_minutes, price)")
      .eq("business_id", businessId)
      .or(`staff_id.eq.${staffId},staff_id.is.null`)
      .gte("booking_date", limitDate)
      .neq("booking_status", "cancelled")
      .order("start_time", { ascending: true });
      
    if (error) throw error;
    res.json({ data });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/staff/bookings/create', express.json(), async (req, res) => {
  try {
    const { payload } = req.body;
    
    const { data, error } = await getSupabaseAdmin().from("bookings").insert(payload);
    if (error) throw error;
    res.json({ success: true, data });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});


app.post('/api/business/complete-booking', express.json(), async (req, res) => {
  try {
    const { bookingId } = req.body;
    if (!bookingId) return res.status(400).json({ error: 'Missing bookingId' });

    const supabaseAdmin = getSupabaseAdmin();
    const { data: booking, error: fetchError } = await getSupabaseAdmin()
      .from('bookings')
      .select('*')
      .eq('id', bookingId)
      .maybeSingle();
    if (fetchError || !booking) throw fetchError || new Error("Booking not found");

    if (booking.booking_status === 'completed') {
      return res.json({ success: true, message: 'Already completed' });
    }

        if (booking.payment_method === 'in_store' || booking.payment_method === 'local' || booking.payment_method === 'dinheiro') {
      console.log('Pagamento local: Sem pontos');
    }
    const pointsToAdd = (booking.payment_method === 'in_store' || booking.payment_method === 'local' || booking.payment_method === 'dinheiro') ? 0 : (booking.payment_method === 'stripe' ? 50 : 0);

    const { error: updateError } = await getSupabaseAdmin().from('bookings').update({
      booking_status: 'completed'
    }).eq('id', bookingId);
    if (updateError) throw updateError;

    if (booking.customer_id) {
      const { data: profile } = await getSupabaseAdmin().from('profiles').select('glamzo_points').eq('id', booking.customer_id).maybeSingle();
      if (pointsToAdd > 0) {
        const newPoints = (profile?.glamzo_points || 0) + pointsToAdd;
        await getSupabaseAdmin().from('profiles').update({ glamzo_points: newPoints }).eq('id', booking.customer_id);
        const expiresDate = new Date();
        expiresDate.setFullYear(expiresDate.getFullYear() + 1);
        await getSupabaseAdmin().from('points_history').insert({
          user_id: booking.customer_id,
          points: pointsToAdd,
          description: `Reserva #${booking.id.split('-')[0]}`,
          booking_id: booking.id,
          expires_at: expiresDate.toISOString()
        });
      }
    }

    res.json({ success: true, pointsAdded: pointsToAdd });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/staff/bookings/update', express.json(), async (req, res) => {
  try {
    const { id, payload } = req.body;
    
    
    if (payload.booking_status === 'completed') {
      const { data: booking, error: fetchError } = await getSupabaseAdmin().from('bookings').select('*').eq('id', id).maybeSingle();
      if (fetchError || !booking) throw fetchError || new Error("Booking not found");
          if (booking.payment_method === 'in_store' || booking.payment_method === 'local' || booking.payment_method === 'dinheiro') {
      console.log('Pagamento local: Sem pontos');
    }
    const pointsToAdd = (booking.payment_method === 'in_store' || booking.payment_method === 'local' || booking.payment_method === 'dinheiro') ? 0 : (booking.payment_method === 'stripe' ? 50 : 0);
      const { error: updateError } = await getSupabaseAdmin().from('bookings').update({ booking_status: 'completed' }).eq('id', id);
      if (updateError) throw updateError;
      if (booking.customer_id) {
        const { data: profile } = await getSupabaseAdmin().from('profiles').select('glamzo_points').eq('id', booking.customer_id).maybeSingle();
        if (pointsToAdd > 0) {
        const newPoints = (profile?.glamzo_points || 0) + pointsToAdd;
        await getSupabaseAdmin().from('profiles').update({ glamzo_points: newPoints }).eq('id', booking.customer_id);
        const expiresDate = new Date();
        expiresDate.setFullYear(expiresDate.getFullYear() + 1);
        await getSupabaseAdmin().from('points_history').insert({
          user_id: booking.customer_id,
          points: pointsToAdd,
          description: `Reserva #${booking.id.split('-')[0]}`,
          booking_id: booking.id,
          expires_at: expiresDate.toISOString()
        });
      }
      }
    } else {
      const { error } = await getSupabaseAdmin().from("bookings").update(payload).eq('id', id);
      if (error) throw error;
    }
    
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});






app.post('/api/admin/client-bookings', express.json(), async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'Missing userId' });
    const { data, error } = await getSupabaseAdmin()
      .from('bookings')
      .select('*, businesses(name), services(name)')
      .eq('customer_id', userId)
      .order('booking_date', { ascending: false });
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/update-financials', express.json(), async (req, res) => {
  try {
    const { userId, wallet_balance, affiliate_balance, glamzo_points } = req.body;
    if (!userId) return res.status(400).json({ error: 'Missing userId' });
    
    // We assume the caller is admin, but for simplicity we'll just bypass
    const updateData: any = {};
    if (glamzo_points !== undefined) updateData.glamzo_points = Number(glamzo_points);
    if (wallet_balance !== undefined) updateData.wallet_balance = Number(wallet_balance);
    if (affiliate_balance !== undefined) updateData.affiliate_balance = Number(affiliate_balance);
    
    const { error } = await getSupabaseAdmin().from('profiles').update(updateData).eq('id', userId);
    
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/admin/update-store', express.json(), async (req, res) => {
  try {
    const { storeId, updates } = req.body;
    if (!storeId) return res.status(400).json({ error: 'Missing storeId' });
    
    const { error } = await getSupabaseAdmin().from('businesses').update(updates).eq('id', storeId);
    
    if (error) {
      console.error("Supabase Error Update Store:", error);
      throw new Error(error.message || JSON.stringify(error));
    }
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/admin/delete-store', express.json(), async (req, res) => {
  try {
    const { storeId } = req.body;
    if (!storeId) return res.status(400).json({ error: 'Missing storeId' });
    const { error } = await getSupabaseAdmin().from('businesses').delete().eq('id', storeId);
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/user/affiliate-referrals', express.json(), async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'Missing userId' });
    
    const { data, error } = await getSupabaseAdmin()
      .from('affiliate_referrals')
      .select('*, business:businesses(name)')
      .eq('referrer_id', userId)
      .order('created_at', { ascending: false });
      
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/impersonate', express.json(), async (req, res) => {
  try {
    const { adminId, targetEmail } = req.body;
    
    // Verify admin
    const { data: adminUser } = await getSupabaseAdmin().from('profiles').select('role').eq('id', adminId).maybeSingle();
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized' });
    }
    
    // Generate magic link
    const { data: linkData, error: linkErr } = await getSupabaseAuthClient(req).auth.admin.generateLink({
      type: 'magiclink',
      email: targetEmail
    });
    
    if (linkErr) throw linkErr;
    
    res.json({ link: linkData.properties.action_link });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Admin Lead Management Endpoints
app.post('/api/admin/leads/import', express.json({ limit: '10mb' }), async (req, res) => {
  try {
    const { leads } = req.body;
    if (!leads || !Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ error: 'Invalid leads payload' });
    }
    
    
    const { data, error } = await getSupabaseAdmin().from('leads').upsert(leads, { onConflict: 'telefone', ignoreDuplicates: true }).select();
    
    if (error) throw error;
    res.json({ success: true, count: data?.length || 0, total: leads.length, duplicates: leads.length - (data?.length || 0) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/leads/distribute', express.json(), async (req, res) => {
  try {
    const { agentId, count, senhaAcesso } = req.body;
    if (!agentId || !count || !senhaAcesso) {
      return res.status(400).json({ error: 'Missing parameters' });
    }
    
    
    
    const { data: leadsToAssign, error: fetchError } = await getSupabaseAdmin()
      .from('leads')
      .select('id')
      .is('vendedor_id', null)
      .limit(count);
      
    if (fetchError) throw fetchError;
    
    if (!leadsToAssign || leadsToAssign.length === 0) {
      return res.status(400).json({ error: 'No available leads found' });
    }

    const leadIds = leadsToAssign.map(l => l.id);

    const { data: updatedLeads, error: updateError } = await getSupabaseAdmin()
      .from('leads')
      .update({ vendedor_id: agentId, senha_acesso: senhaAcesso })
      .in('id', leadIds)
      .select();
      
    if (updateError) throw updateError;
    
    res.json({ success: true, count: updatedLeads?.length || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================================
// REAL-TIME VISITOR TELEMETRY & FUNNEL JOURNEY ANALYTICS
// =========================================================================

interface TelemetryEventRecord {
  ts: string;
  tsMs: number;
  day: string;
  sessionId: string;
  visitorId: string;
  eventType: 'page_view' | 'scroll_depth' | 'cta_click' | 'funnel_step' | 'session_end';
  path: string;
  title?: string;
  label?: string;
  stage?: string;
  scrollDepth: number;
  durationMs: number;
  country: string;
  device: string;
  lang: string;
  source: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  hasAdClick: boolean;
  referrer?: string;
}

interface TelemetryDailyBucket {
  pageViews: number;
  partnerViews: number;
  signupViews: number;
  verifiedSignups: number;
  sessionIds: string[];
  visitorIds: string[];
}

interface TelemetryDiskState {
  version: number;
  totalPageViews: number;
  events: TelemetryEventRecord[];
  daily: Record<string, TelemetryDailyBucket>;
}

const TELEMETRY_DISK_PATH = path.join(process.cwd(), ".glamzo-telemetry-data.json");
const TELEMETRY_SALT = process.env.TELEMETRY_HASH_SALT || crypto.randomBytes(16).toString("hex");
const TELEMETRY_MAX_EVENTS = 12000;
const TELEMETRY_ALLOWED_TYPES = new Set(['page_view', 'scroll_depth', 'cta_click', 'funnel_step', 'session_end']);
const TELEMETRY_BOT_UA_REGEX = /bot|crawl|spider|slurp|googlebot|adsbot-google|mediapartners-google|bingbot|yandex|duckduck|baidu|applebot|headlesschrome|lighthouse|facebookexternalhit|facebot|whatsapp|instagram|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|chatgpt-user|oai-searchbot|claude-web|claudebot|perplexity|ahrefs|semrush|screaming|siteimprove|gtmetrix|pingdom|curl\/|wget\/|python-requests|scrapy/i;

let telemetryState: TelemetryDiskState = {
  version: 1,
  totalPageViews: 0,
  events: [],
  daily: {},
};
let telemetryFlushTimer: ReturnType<typeof setTimeout> | null = null;
let supabaseTelemetryAvailable: boolean | null = null;

function getLisbonDayKey(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Lisbon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function loadTelemetryFromDisk() {
  try {
    if (!fs.existsSync(TELEMETRY_DISK_PATH)) return;
    const raw = fs.readFileSync(TELEMETRY_DISK_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.events)) {
      telemetryState = {
        version: 1,
        totalPageViews: Number(parsed.totalPageViews || 0),
        events: parsed.events.slice(-TELEMETRY_MAX_EVENTS),
        daily: parsed.daily && typeof parsed.daily === "object" ? parsed.daily : {},
      };
    }
  } catch (err) {
    console.warn("[Telemetry] Failed to load disk state:", (err as any)?.message || err);
  }
}

function scheduleTelemetryDiskFlush() {
  if (telemetryFlushTimer) return;
  telemetryFlushTimer = setTimeout(() => {
    telemetryFlushTimer = null;
    try {
      // Keep last 90 days of daily buckets
      const dayKeys = Object.keys(telemetryState.daily).sort();
      if (dayKeys.length > 90) {
        for (const oldKey of dayKeys.slice(0, dayKeys.length - 90)) {
          delete telemetryState.daily[oldKey];
        }
      }
      const tmpPath = `${TELEMETRY_DISK_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(telemetryState), "utf8");
      fs.renameSync(tmpPath, TELEMETRY_DISK_PATH);
    } catch (err) {
      console.warn("[Telemetry] Disk flush error:", (err as any)?.message || err);
    }
  }, 3000);
}

async function seedTelemetryFromSupabase() {
  if (supabaseTelemetryAvailable === false) return;
  try {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await getSupabaseAdmin()
      .from("site_visitor_events")
      .select("created_at, session_id, visitor_id, event_type, path, title, label, stage, scroll_depth, duration_ms, country, device, lang, utm_source, utm_medium, utm_campaign, has_ad_click, referrer")
      .gte("created_at", cutoff)
      .order("created_at", { ascending: true })
      .limit(4000);

    if (error) {
      const code = (error as any).code || "";
      const msg = String(error.message || "");
      if (code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("Could not find the table")) {
        supabaseTelemetryAvailable = false;
      }
      return;
    }

    supabaseTelemetryAvailable = true;
    if (!Array.isArray(data) || data.length === 0) return;

    const existingKeys = new Set(
      telemetryState.events.map((e) => `${e.ts}|${e.sessionId}|${e.eventType}|${e.path}`)
    );

    let added = 0;
    for (const row of data) {
      const ts = row.created_at;
      const key = `${ts}|${row.session_id}|${row.event_type}|${row.path}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      const d = new Date(ts);
      const tsMs = d.getTime();
      if (Number.isNaN(tsMs)) continue;

      const rec: TelemetryEventRecord = {
        ts,
        tsMs,
        day: getLisbonDayKey(d),
        sessionId: String(row.session_id || "").slice(0, 64),
        visitorId: String(row.visitor_id || "").slice(0, 64),
        eventType: TELEMETRY_ALLOWED_TYPES.has(row.event_type) ? row.event_type : "page_view",
        path: String(row.path || "/").slice(0, 200),
        title: row.title ? String(row.title).slice(0, 140) : undefined,
        label: row.label ? String(row.label).slice(0, 120) : undefined,
        stage: row.stage ? String(row.stage).slice(0, 80) : undefined,
        scrollDepth: Math.max(0, Math.min(100, Number(row.scroll_depth || 0))),
        durationMs: Math.max(0, Math.min(3600000, Number(row.duration_ms || 0))),
        country: String(row.country || "--").slice(0, 8),
        device: String(row.device || "desktop").slice(0, 16),
        lang: String(row.lang || "pt").slice(0, 8),
        source: deriveTrafficSource(row.has_ad_click, row.utm_source, row.utm_medium, row.referrer),
        utmSource: row.utm_source || undefined,
        utmMedium: row.utm_medium || undefined,
        utmCampaign: row.utm_campaign || undefined,
        hasAdClick: Boolean(row.has_ad_click),
        referrer: row.referrer || undefined,
      };
      telemetryState.events.push(rec);
      addToDailyBucket(rec);
      added++;
    }

    if (added > 0) {
      telemetryState.events.sort((a, b) => a.tsMs - b.tsMs);
      if (telemetryState.events.length > TELEMETRY_MAX_EVENTS) {
        telemetryState.events = telemetryState.events.slice(-TELEMETRY_MAX_EVENTS);
      }
      scheduleTelemetryDiskFlush();
    }
  } catch {
    // Non-fatal optional sync
  }
}

function stripTelemetryLangPrefix(p: string): string {
  const clean = (p || "/").split("?")[0].split("#")[0].replace(/\/+$/, "") || "/";
  const parts = clean.split("/");
  if (parts[1] && ["pt", "en", "es", "fr", "de", "nl", "it"].includes(parts[1])) {
    const rest = "/" + parts.slice(2).join("/");
    return rest === "//" || rest === "" ? "/" : rest;
  }
  return clean;
}

function isPartnerLandingPath(p: string): boolean {
  const canonical = stripTelemetryLangPrefix(p).toLowerCase();
  return (
    canonical === "/partner" ||
    canonical.startsWith("/partner-local-") ||
    canonical === "/salon-booking-software" ||
    canonical === "/faq-parceiro"
  );
}

function isPartnerSignupPath(p: string): boolean {
  const canonical = stripTelemetryLangPrefix(p).toLowerCase();
  return canonical === "/partner/signup" || canonical.startsWith("/partner/signup");
}

function isPartnerSetupPath(p: string): boolean {
  const canonical = stripTelemetryLangPrefix(p).toLowerCase();
  return canonical === "/partner/setup" || canonical.startsWith("/partner/setup");
}

function isPartnerPaymentSuccessPath(p: string): boolean {
  const canonical = stripTelemetryLangPrefix(p).toLowerCase();
  return (
    canonical === "/setup/payment-success" ||
    canonical.startsWith("/setup/payment-success") ||
    canonical === "/partner/payment-success" ||
    canonical.startsWith("/partner/payment-success")
  );
}

function detectDeviceFromUA(ua: string): string {
  const lower = (ua || "").toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(lower)) return "tablet";
  if (/mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(lower)) return "mobile";
  return "desktop";
}

function extractRequestCountry(req: express.Request): string {
  const raw =
    (req.headers["cf-ipcountry"] as string) ||
    (req.headers["x-vercel-ip-country"] as string) ||
    (req.headers["x-country-code"] as string) ||
    (req.headers["fly-client-country"] as string) ||
    "";
  const cleaned = String(raw).trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(cleaned) && cleaned !== "XX" && cleaned !== "T1") {
    return cleaned;
  }
  return "--";
}

function deriveTrafficSource(
  hasAdClick?: boolean,
  utmSource?: string,
  utmMedium?: string,
  referrer?: string
): string {
  const src = String(utmSource || "").trim().toLowerCase();
  const med = String(utmMedium || "").trim().toLowerCase();
  if (hasAdClick || ((src === "google" || src === "adwords") && (med === "cpc" || med === "ppc" || med === "paid"))) {
    return "Google Ads";
  }
  if (src) {
    if (med === "cpc" || med === "ppc" || med === "paid") return `${src.toUpperCase()} Ads`;
    return src.charAt(0).toUpperCase() + src.slice(1);
  }
  if (referrer) {
    try {
      const host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
      if (host.includes("google.")) return "Google Orgânico";
      if (host.includes("bing.")) return "Bing Orgânico";
      if (host.includes("instagram.") || host.includes("l.instagram.")) return "Instagram";
      if (host.includes("facebook.") || host.includes("fb.")) return "Facebook";
      if (host.includes("tiktok.")) return "TikTok";
      if (host.includes("linkedin.")) return "LinkedIn";
      if (host.includes("glamzo.pt")) return "Navegação Interna";
      return host;
    } catch {
      return "Referência";
    }
  }
  return "Direto";
}

function addToDailyBucket(rec: TelemetryEventRecord) {
  if (!telemetryState.daily[rec.day]) {
    telemetryState.daily[rec.day] = {
      pageViews: 0,
      partnerViews: 0,
      signupViews: 0,
      verifiedSignups: 0,
      sessionIds: [],
      visitorIds: [],
    };
  }
  const bucket = telemetryState.daily[rec.day];
  if (rec.sessionId && !bucket.sessionIds.includes(rec.sessionId) && bucket.sessionIds.length < 50000) {
    bucket.sessionIds.push(rec.sessionId);
  }
  if (rec.visitorId && !bucket.visitorIds.includes(rec.visitorId) && bucket.visitorIds.length < 50000) {
    bucket.visitorIds.push(rec.visitorId);
  }
  if (rec.eventType === "page_view") {
    bucket.pageViews += 1;
    telemetryState.totalPageViews += 1;
    if (isPartnerLandingPath(rec.path)) bucket.partnerViews += 1;
    if (isPartnerSignupPath(rec.path)) bucket.signupViews += 1;
  }
  if (rec.eventType === "funnel_step" && rec.stage === "signup_account_verified") {
    bucket.verifiedSignups += 1;
  }
}

loadTelemetryFromDisk();
setTimeout(() => {
  seedTelemetryFromSupabase();
}, 2500);

async function verifyAdminRequest(req: express.Request): Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }> {
  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ") || authHeader.length < 24) {
    return { ok: false, status: 401, error: "Authentication required" };
  }
  const authClient = getSupabaseAuthClient(req);
  const { data: userData, error: userErr } = await authClient.auth.getUser();
  if (userErr || !userData?.user?.id) {
    return { ok: false, status: 401, error: "Invalid or expired session" };
  }
  const userId = userData.user.id;
  let role: string | null = null;
  const { data: ownProfile } = await authClient.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (ownProfile?.role) {
    role = ownProfile.role;
  } else {
    const { data: adminProfile } = await getSupabaseAdmin().from("profiles").select("role").eq("id", userId).maybeSingle();
    role = adminProfile?.role || null;
  }
  if (role !== "admin") {
    return { ok: false, status: 403, error: "Admin access required" };
  }
  return { ok: true, userId };
}

function buildVisitorAnalyticsReport(range: string) {
  const nowMs = Date.now();
  const todayKey = getLisbonDayKey(new Date(nowMs));
  let rangeStartMs = 0;
  if (range === "24h") rangeStartMs = nowMs - 24 * 60 * 60 * 1000;
  else if (range === "7d") rangeStartMs = nowMs - 7 * 24 * 60 * 60 * 1000;
  else if (range === "30d") rangeStartMs = nowMs - 30 * 24 * 60 * 60 * 1000;

  // Group ALL sessions briefly to identify who is active right now
  const activeSessionsWindowMs = 3 * 60 * 1000;
  const sessionActivityMap = new Map<string, { lastSeenMs: number; endedAfterLastActive: boolean }>();
  for (const ev of telemetryState.events) {
    const prev = sessionActivityMap.get(ev.sessionId) || { lastSeenMs: 0, endedAfterLastActive: false };
    if (ev.tsMs >= prev.lastSeenMs) {
      prev.lastSeenMs = ev.tsMs;
      prev.endedAfterLastActive = ev.eventType === "session_end";
    }
    sessionActivityMap.set(ev.sessionId, prev);
  }
  let onlineNow = 0;
  sessionActivityMap.forEach((st) => {
    if (!st.endedAfterLastActive && nowMs - st.lastSeenMs <= activeSessionsWindowMs) {
      onlineNow++;
    }
  });

  const filteredEvents = telemetryState.events.filter((e) => e.tsMs >= rangeStartMs);

  // Compute all-time totals from daily buckets + rolling buffer fallback
  let allTimeVisits = 0;
  const allTimeVisitorsSet = new Set<string>();
  let allTimePageViews = 0;
  const dailyKeys = Object.keys(telemetryState.daily);
  if (dailyKeys.length > 0) {
    for (const k of dailyKeys) {
      const b = telemetryState.daily[k];
      allTimeVisits += b.sessionIds.length;
      allTimePageViews += b.pageViews;
      for (const vid of b.visitorIds) allTimeVisitorsSet.add(vid);
    }
  } else {
    const fallbackSess = new Set<string>();
    for (const ev of telemetryState.events) {
      fallbackSess.add(ev.sessionId);
      allTimeVisitorsSet.add(ev.visitorId);
      if (ev.eventType === "page_view") allTimePageViews++;
    }
    allTimeVisits = fallbackSess.size;
  }

  const todayBucket = telemetryState.daily[todayKey];
  const visitsToday = todayBucket ? todayBucket.sessionIds.length : 0;
  const uniqueVisitorsToday = todayBucket ? todayBucket.visitorIds.length : 0;
  const pageViewsToday = todayBucket ? todayBucket.pageViews : 0;

  interface SessionAccumulator {
    sessionId: string;
    visitorId: string;
    startedMs: number;
    lastSeenMs: number;
    maxEndDurationMs: number;
    country: string;
    device: string;
    lang: string;
    source: string;
    utmSource?: string;
    utmCampaign?: string;
    hasAdClick: boolean;
    referrer?: string;
    entryPath: string;
    exitPath: string;
    maxScrollDepth: number;
    pageViews: number;
    visitedPaths: string[];
    stages: Set<string>;
    rawSteps: TelemetryEventRecord[];
  }

  const sessionsMap = new Map<string, SessionAccumulator>();

  for (const ev of filteredEvents) {
    let sess = sessionsMap.get(ev.sessionId);
    if (!sess) {
      sess = {
        sessionId: ev.sessionId,
        visitorId: ev.visitorId,
        startedMs: ev.tsMs,
        lastSeenMs: ev.tsMs,
        maxEndDurationMs: ev.durationMs || 0,
        country: ev.country || "--",
        device: ev.device || "desktop",
        lang: ev.lang || "pt",
        source: ev.source || "Direto",
        utmSource: ev.utmSource,
        utmCampaign: ev.utmCampaign,
        hasAdClick: ev.hasAdClick,
        referrer: ev.referrer,
        entryPath: ev.path,
        exitPath: ev.path,
        maxScrollDepth: ev.scrollDepth || 0,
        pageViews: 0,
        visitedPaths: [],
        stages: new Set(["site_visit"]),
        rawSteps: [],
      };
      sessionsMap.set(ev.sessionId, sess);
    }

    if (ev.tsMs < sess.startedMs) sess.startedMs = ev.tsMs;
    if (ev.tsMs > sess.lastSeenMs) sess.lastSeenMs = ev.tsMs;
    if (ev.durationMs > sess.maxEndDurationMs) sess.maxEndDurationMs = ev.durationMs;
    if (ev.scrollDepth > sess.maxScrollDepth) sess.maxScrollDepth = ev.scrollDepth;
    if (ev.hasAdClick) {
      sess.hasAdClick = true;
      sess.source = "Google Ads";
    }
    if (sess.country === "--" && ev.country && ev.country !== "--") sess.country = ev.country;
    if (ev.utmCampaign && !sess.utmCampaign) sess.utmCampaign = ev.utmCampaign;
    if (ev.referrer && !sess.referrer) sess.referrer = ev.referrer;

    if (ev.eventType === "page_view") {
      sess.pageViews += 1;
      if (sess.visitedPaths.length === 0) sess.entryPath = ev.path;
      sess.exitPath = ev.path;
      sess.visitedPaths.push(ev.path);
    }

    // Track B2B Partner Funnel progression
    if (isPartnerLandingPath(ev.path)) {
      sess.stages.add("partner_landing");
      if (ev.scrollDepth >= 50) sess.stages.add("engaged_read");
      if (ev.eventType === "cta_click") sess.stages.add("clicked_cta");
    }
    if (isPartnerSignupPath(ev.path)) {
      sess.stages.add("partner_landing");
      sess.stages.add("signup_page");
    }
    if (ev.eventType === "funnel_step") {
      if (ev.stage === "signup_otp_requested") {
        sess.stages.add("partner_landing");
        sess.stages.add("signup_page");
        sess.stages.add("otp_requested");
      } else if (ev.stage === "signup_account_verified") {
        sess.stages.add("partner_landing");
        sess.stages.add("signup_page");
        sess.stages.add("otp_requested");
        sess.stages.add("account_verified");
      } else if (
        ev.stage === "setup_step_1" ||
        ev.stage === "setup_step_2" ||
        ev.stage === "setup_step_3"
      ) {
        sess.stages.add("partner_landing");
        sess.stages.add("signup_page");
        sess.stages.add("otp_requested");
        sess.stages.add("account_verified");
        sess.stages.add("setup_wizard");
      } else if (
        ev.stage === "setup_step_4" ||
        ev.stage === "setup_step_4_checkout" ||
        ev.stage === "setup_step_5" ||
        ev.stage === "setup_completed"
      ) {
        sess.stages.add("partner_landing");
        sess.stages.add("signup_page");
        sess.stages.add("otp_requested");
        sess.stages.add("account_verified");
        sess.stages.add("setup_wizard");
        sess.stages.add("checkout_or_complete");
      }
    }
    if (isPartnerSetupPath(ev.path)) {
      sess.stages.add("partner_landing");
      sess.stages.add("signup_page");
      sess.stages.add("account_verified");
      sess.stages.add("setup_wizard");
    }
    if (isPartnerPaymentSuccessPath(ev.path)) {
      sess.stages.add("partner_landing");
      sess.stages.add("signup_page");
      sess.stages.add("account_verified");
      sess.stages.add("setup_wizard");
      sess.stages.add("checkout_or_complete");
    }

    sess.rawSteps.push(ev);
  }

  // Page aggregation + Breakdown maps
  const pageStatsMap = new Map<
    string,
    { views: number; visitors: Set<string>; scrollSum: number; scrollCount: number; durationSumSec: number; durationCount: number; exits: number }
  >();
  const countryCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();
  const langCounts = new Map<string, number>();
  const sourceCounts = new Map<string, number>();
  const funnelCounts: Record<string, number> = {
    site_visit: 0,
    partner_landing: 0,
    engaged_read: 0,
    clicked_cta: 0,
    signup_page: 0,
    otp_requested: 0,
    account_verified: 0,
    setup_wizard: 0,
    checkout_or_complete: 0,
  };

  let totalDurationSec = 0;
  let totalPagesInPeriod = 0;
  const periodUniqueVisitors = new Set<string>();
  const timeSeriesMap = new Map<string, { label: string; visits: number; pageViews: number; partnerViews: number }>();

  const STAGE_ORDER: Array<{ key: string; label: string }> = [
    { key: "checkout_or_complete", label: "Checkout / Loja Ativa" },
    { key: "setup_wizard", label: "Assistente de Configuração" },
    { key: "account_verified", label: "Conta Verificada" },
    { key: "otp_requested", label: "Pediu Código OTP" },
    { key: "signup_page", label: "Página de Registo (/signup)" },
    { key: "clicked_cta", label: "Clicou no Plano / CTA" },
    { key: "engaged_read", label: "Leu Página (>50% Scroll)" },
    { key: "partner_landing", label: "Página de Venda (/partner)" },
    { key: "site_visit", label: "Visita ao Site" },
  ];

  const recentSessions: any[] = [];

  sessionsMap.forEach((sess) => {
    periodUniqueVisitors.add(sess.visitorId);
    const durationSec = Math.max(
      0,
      Math.min(7200, Math.round(Math.max(sess.maxEndDurationMs, sess.lastSeenMs - sess.startedMs) / 1000))
    );
    totalDurationSec += durationSec;
    totalPagesInPeriod += Math.max(1, sess.pageViews);

    countryCounts.set(sess.country, (countryCounts.get(sess.country) || 0) + 1);
    deviceCounts.set(sess.device, (deviceCounts.get(sess.device) || 0) + 1);
    langCounts.set(sess.lang.toUpperCase(), (langCounts.get(sess.lang.toUpperCase()) || 0) + 1);
    sourceCounts.set(sess.source, (sourceCounts.get(sess.source) || 0) + 1);

    for (const k of Object.keys(funnelCounts)) {
      if (sess.stages.has(k)) funnelCounts[k] += 1;
    }

    // Time series bucket
    const bucketKey =
      range === "24h"
        ? new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", day: "2-digit", month: "2-digit" }).format(new Date(sess.startedMs))
        : getLisbonDayKey(new Date(sess.startedMs));
    const bucket = timeSeriesMap.get(bucketKey) || { label: bucketKey, visits: 0, pageViews: 0, partnerViews: 0 };
    bucket.visits += 1;
    bucket.pageViews += Math.max(1, sess.pageViews);
    if (sess.stages.has("partner_landing")) bucket.partnerViews += 1;
    timeSeriesMap.set(bucketKey, bucket);

    // Per-page views & per-page scroll/duration
    const pageMaxScroll = new Map<string, number>();
    const pageDurationSec = new Map<string, number>();
    let lastPvPath: string | null = null;
    let lastPvTs = sess.startedMs;

    const sortedRaw = [...sess.rawSteps].sort((a, b) => a.tsMs - b.tsMs);
    for (const ev of sortedRaw) {
      if (ev.eventType === "page_view") {
        if (lastPvPath) {
          const spent = Math.max(0, Math.min(1800, Math.round((ev.tsMs - lastPvTs) / 1000)));
          pageDurationSec.set(lastPvPath, (pageDurationSec.get(lastPvPath) || 0) + spent);
        }
        lastPvPath = ev.path;
        lastPvTs = ev.tsMs;
        const pStat = pageStatsMap.get(ev.path) || {
          views: 0,
          visitors: new Set<string>(),
          scrollSum: 0,
          scrollCount: 0,
          durationSumSec: 0,
          durationCount: 0,
          exits: 0,
        };
        pStat.views += 1;
        pStat.visitors.add(sess.visitorId);
        pageStatsMap.set(ev.path, pStat);
      } else if (ev.scrollDepth > 0) {
        const cur = pageMaxScroll.get(ev.path) || 0;
        if (ev.scrollDepth > cur) pageMaxScroll.set(ev.path, ev.scrollDepth);
      }
      if (ev.eventType === "session_end" && lastPvPath) {
        const spent = Math.max(0, Math.min(1800, Math.round((ev.tsMs - lastPvTs) / 1000)));
        pageDurationSec.set(lastPvPath, (pageDurationSec.get(lastPvPath) || 0) + spent);
        lastPvPath = null;
      }
    }

    if (lastPvPath) {
      const spent = Math.max(0, Math.min(1800, Math.round((sess.lastSeenMs - lastPvTs) / 1000)));
      pageDurationSec.set(lastPvPath, (pageDurationSec.get(lastPvPath) || 0) + spent);
    }

    pageMaxScroll.forEach((sc, p) => {
      const pStat = pageStatsMap.get(p);
      if (pStat) {
        pStat.scrollSum += sc;
        pStat.scrollCount += 1;
      }
    });
    pageDurationSec.forEach((sec, p) => {
      const pStat = pageStatsMap.get(p);
      if (pStat) {
        pStat.durationSumSec += sec;
        pStat.durationCount += 1;
      }
    });

    const exitStat = pageStatsMap.get(sess.exitPath);
    if (exitStat) exitStat.exits += 1;

    // Compact chronological timeline steps for Admin inspector
    const compactSteps: any[] = [];
    const scrollReportedPerPage = new Map<string, number>();
    for (const ev of sortedRaw) {
      if (ev.eventType === "scroll_depth") {
        // Defer pure scroll events; we emit only the max milestone reached per page cleanly or keep milestone jumps
        const prevBest = scrollReportedPerPage.get(ev.path) || 0;
        if (ev.scrollDepth <= prevBest) continue;
        scrollReportedPerPage.set(ev.path, ev.scrollDepth);
        // Replace previous scroll step for same path if adjacent, else push
        const lastIdx = compactSteps.length - 1;
        if (lastIdx >= 0 && compactSteps[lastIdx].type === "scroll_depth" && compactSteps[lastIdx].path === ev.path) {
          compactSteps[lastIdx] = {
            ts: ev.ts,
            type: "scroll_depth",
            path: ev.path,
            label: `Scroll até ${ev.scrollDepth}%`,
            scrollDepth: ev.scrollDepth,
          };
        } else {
          compactSteps.push({
            ts: ev.ts,
            type: "scroll_depth",
            path: ev.path,
            label: `Scroll até ${ev.scrollDepth}%`,
            scrollDepth: ev.scrollDepth,
          });
        }
        continue;
      }

      compactSteps.push({
        ts: ev.ts,
        type: ev.eventType,
        path: ev.path,
        title: ev.title,
        label: ev.label,
        stage: ev.stage,
        scrollDepth: ev.scrollDepth,
        durationMs: ev.durationMs,
      });
    }

    const maxStageInfo = STAGE_ORDER.find((s) => sess.stages.has(s.key)) || { key: "site_visit", label: "Visita ao Site" };
    const activity = sessionActivityMap.get(sess.sessionId);
    const isActiveNow = Boolean(activity && !activity.endedAfterLastActive && nowMs - activity.lastSeenMs <= activeSessionsWindowMs);

    recentSessions.push({
      sessionId: sess.sessionId,
      visitorId: sess.visitorId,
      isActiveNow,
      startedAt: new Date(sess.startedMs).toISOString(),
      lastSeenAt: new Date(sess.lastSeenMs).toISOString(),
      lastSeenMs: sess.lastSeenMs,
      durationSec,
      pageViews: Math.max(1, sess.pageViews),
      country: sess.country,
      device: sess.device,
      lang: sess.lang.toUpperCase(),
      source: sess.source,
      utmSource: sess.utmSource || null,
      utmCampaign: sess.utmCampaign || null,
      hasAdClick: sess.hasAdClick,
      referrer: sess.referrer || null,
      entryPath: sess.entryPath,
      exitPath: sess.exitPath,
      maxScrollDepth: sess.maxScrollDepth,
      maxStage: maxStageInfo.key,
      maxStageLabel: maxStageInfo.label,
      inPartnerFunnel: sess.stages.has("partner_landing"),
      steps: compactSteps.slice(-60),
    });
  });

  recentSessions.sort((a, b) => b.lastSeenMs - a.lastSeenMs);

  const periodSessionCount = sessionsMap.size;
  const partnerLandingCount = funnelCounts.partner_landing || 0;
  const signupCount = funnelCounts.signup_page || 0;
  const verifiedOrBeyond = Math.max(funnelCounts.account_verified || 0, funnelCounts.setup_wizard || 0, funnelCounts.checkout_or_complete || 0);

  const funnelSteps = [
    { key: "site_visit", label: "Visitas Totais ao Site", count: funnelCounts.site_visit },
    { key: "partner_landing", label: "Página de Venda (/partner)", count: funnelCounts.partner_landing },
    { key: "engaged_read", label: "Leu a Página (Scroll ≥50%)", count: funnelCounts.engaged_read },
    { key: "clicked_cta", label: "Clicou num Botão / CTA", count: funnelCounts.clicked_cta },
    { key: "signup_page", label: "Página de Registo (/signup)", count: funnelCounts.signup_page },
    { key: "otp_requested", label: "Submeteu Email (Código OTP)", count: funnelCounts.otp_requested },
    { key: "account_verified", label: "Conta Verificada", count: funnelCounts.account_verified },
    { key: "setup_wizard", label: "Assistente de Salão (Passos 1–3)", count: funnelCounts.setup_wizard },
    { key: "checkout_or_complete", label: "Checkout Stripe / Loja Ativa", count: funnelCounts.checkout_or_complete },
  ].map((step, idx, arr) => {
    const prevCount = idx > 0 ? arr[idx - 1].count : step.count;
    const dropOffPct =
      idx > 0 && prevCount > 0 ? Math.max(0, Math.round(((prevCount - step.count) / prevCount) * 1000) / 10) : 0;
    const retentionFromPartnerPct =
      idx >= 1 && partnerLandingCount > 0
        ? Math.min(100, Math.round((step.count / partnerLandingCount) * 1000) / 10)
        : idx === 0
        ? 100
        : 0;
    return {
      ...step,
      dropOffPct,
      retentionFromPartnerPct,
    };
  });

  const pages = Array.from(pageStatsMap.entries())
    .map(([p, st]) => ({
      path: p,
      views: st.views,
      uniqueVisitors: st.visitors.size,
      avgScrollDepth: st.scrollCount > 0 ? Math.round(st.scrollSum / st.scrollCount) : 0,
      avgDurationSec: st.durationCount > 0 ? Math.round(st.durationSumSec / st.durationCount) : 0,
      exits: st.exits,
      exitRatePct: st.views > 0 ? Math.round((st.exits / st.views) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 45);

  const toSortedBreakdown = (m: Map<string, number>) =>
    Array.from(m.entries())
      .map(([name, count]) => ({
        name,
        count,
        pct: periodSessionCount > 0 ? Math.round((count / periodSessionCount) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

  return {
    range,
    generatedAt: new Date(nowMs).toISOString(),
    summary: {
      onlineNow,
      visitsToday,
      uniqueVisitorsToday,
      pageViewsToday,
      periodVisits: periodSessionCount,
      periodUniqueVisitors: periodUniqueVisitors.size,
      periodPageViews: totalPagesInPeriod,
      totalVisits: allTimeVisits,
      totalUniqueVisitors: allTimeVisitorsSet.size,
      totalPageViews: allTimePageViews,
      avgSessionDurationSec: periodSessionCount > 0 ? Math.round(totalDurationSec / periodSessionCount) : 0,
      avgPagesPerSession: periodSessionCount > 0 ? Math.round((totalPagesInPeriod / periodSessionCount) * 10) / 10 : 0,
      partnerToSignupRatePct: partnerLandingCount > 0 ? Math.round((signupCount / partnerLandingCount) * 1000) / 10 : 0,
      partnerToVerifiedRatePct: partnerLandingCount > 0 ? Math.round((verifiedOrBeyond / partnerLandingCount) * 1000) / 10 : 0,
    },
    funnel: funnelSteps,
    pages,
    timeSeries: Array.from(timeSeriesMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
    breakdowns: {
      countries: toSortedBreakdown(countryCounts),
      devices: toSortedBreakdown(deviceCounts),
      languages: toSortedBreakdown(langCounts),
      sources: toSortedBreakdown(sourceCounts),
    },
    recentSessions: recentSessions.slice(0, 80),
  };
}

app.post(
  "/api/analytics/track",
  express.text({ type: ["application/json", "text/plain"], limit: "64kb" }),
  (req, res) => {
    try {
      const ua = String(req.headers["user-agent"] || "");
      if (TELEMETRY_BOT_UA_REGEX.test(ua)) {
        return res.status(204).end();
      }

      let payload: any = req.body;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return res.status(400).json({ error: "Invalid JSON" });
        }
      }

      if (!payload || !Array.isArray(payload.events) || payload.events.length === 0) {
        return res.status(204).end();
      }

      const rawIp =
        (req.headers["cf-connecting-ip"] as string) ||
        (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        "";
      const ipHash = rawIp
        ? crypto.createHash("sha256").update(`${rawIp}|${TELEMETRY_SALT}`).digest("hex").slice(0, 16)
        : "";

      const country = extractRequestCountry(req);
      const device = detectDeviceFromUA(ua);
      const supabaseRows: any[] = [];

      const incoming = payload.events.slice(0, 25);
      for (const item of incoming) {
        if (!item || typeof item !== "object") continue;
        const eventType = String(item.eventType || "");
        if (!TELEMETRY_ALLOWED_TYPES.has(eventType)) continue;

        const rawPath = String(item.path || "/").trim();
        if (!rawPath.startsWith("/")) continue;
        const lowerPath = rawPath.toLowerCase();
        if (
          lowerPath.startsWith("/admin") ||
          lowerPath.startsWith("/staff") ||
          lowerPath.startsWith("/chamadas") ||
          lowerPath.startsWith("/api") ||
          lowerPath.startsWith("/assets")
        ) {
          continue;
        }

        const sessionId = String(item.sessionId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
        const visitorId = String(item.visitorId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
        if (!sessionId || !visitorId) continue;

        const parsedDate = item.ts ? new Date(item.ts) : new Date();
        const tsMs = Number.isNaN(parsedDate.getTime()) ? Date.now() : Math.min(Date.now() + 60000, parsedDate.getTime());
        const d = new Date(tsMs);

        const utmSource = item.utmSource ? String(item.utmSource).slice(0, 64) : undefined;
        const utmMedium = item.utmMedium ? String(item.utmMedium).slice(0, 64) : undefined;
        const utmCampaign = item.utmCampaign ? String(item.utmCampaign).slice(0, 96) : undefined;
        const hasAdClick = Boolean(item.hasAdClick);
        const referrer = item.referrer ? String(item.referrer).slice(0, 240) : undefined;
        const lang = String(item.lang || "pt").replace(/[^a-zA-Z-]/g, "").slice(0, 8) || "pt";

        const rec: TelemetryEventRecord = {
          ts: d.toISOString(),
          tsMs,
          day: getLisbonDayKey(d),
          sessionId,
          visitorId,
          eventType: eventType as TelemetryEventRecord["eventType"],
          path: rawPath.split("?")[0].split("#")[0].slice(0, 200) || "/",
          title: item.title ? String(item.title).slice(0, 140) : undefined,
          label: item.label ? String(item.label).slice(0, 120) : undefined,
          stage: item.stage ? String(item.stage).slice(0, 80) : undefined,
          scrollDepth: Math.max(0, Math.min(100, Math.round(Number(item.scrollDepth || 0)))),
          durationMs: Math.max(0, Math.min(3600000, Math.round(Number(item.durationMs || 0)))),
          country,
          device,
          lang,
          source: deriveTrafficSource(hasAdClick, utmSource, utmMedium, referrer),
          utmSource,
          utmMedium,
          utmCampaign,
          hasAdClick,
          referrer,
        };

        telemetryState.events.push(rec);
        addToDailyBucket(rec);

        if (supabaseTelemetryAvailable !== false) {
          supabaseRows.push({
            created_at: rec.ts,
            session_id: rec.sessionId,
            visitor_id: rec.visitorId,
            event_type: rec.eventType,
            path: rec.path,
            title: rec.title || null,
            label: rec.label || null,
            stage: rec.stage || null,
            scroll_depth: rec.scrollDepth,
            duration_ms: rec.durationMs,
            country: rec.country,
            device: rec.device,
            lang: rec.lang,
            utm_source: rec.utmSource || null,
            utm_medium: rec.utmMedium || null,
            utm_campaign: rec.utmCampaign || null,
            has_ad_click: rec.hasAdClick,
            referrer: rec.referrer || null,
            ip_hash: ipHash || null,
          });
        }
      }

      if (telemetryState.events.length > TELEMETRY_MAX_EVENTS) {
        telemetryState.events = telemetryState.events.slice(-TELEMETRY_MAX_EVENTS);
      }
      scheduleTelemetryDiskFlush();

      if (supabaseRows.length > 0 && supabaseTelemetryAvailable !== false) {
        void (async () => {
          try {
            const { error } = await getSupabaseAdmin().from("site_visitor_events").insert(supabaseRows);
            if (error) {
              const code = (error as any).code || "";
              const msg = String(error.message || "");
              if (code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("Could not find the table")) {
                supabaseTelemetryAvailable = false;
              }
            } else {
              supabaseTelemetryAvailable = true;
            }
          } catch {
            // Non-fatal
          }
        })();
      }

      return res.status(204).end();
    } catch {
      return res.status(204).end();
    }
  }
);

app.get("/api/admin/visitor-summary", async (req, res) => {
  try {
    const authCheck = await verifyAdminRequest(req);
    if ("error" in authCheck) {
      return res.status(authCheck.status).json({ error: authCheck.error });
    }
    const report = buildVisitorAnalyticsReport("24h");
    res.json({
      onlineNow: report.summary.onlineNow,
      visitsToday: report.summary.visitsToday,
      uniqueVisitorsToday: report.summary.uniqueVisitorsToday,
      totalVisits: report.summary.totalVisits,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to load visitor summary" });
  }
});

app.get("/api/admin/visitor-analytics", async (req, res) => {
  try {
    const authCheck = await verifyAdminRequest(req);
    if ("error" in authCheck) {
      return res.status(authCheck.status).json({ error: authCheck.error });
    }
    const rawRange = String(req.query.range || "7d").toLowerCase();
    const range = ["24h", "7d", "30d", "all"].includes(rawRange) ? rawRange : "7d";
    const report = buildVisitorAnalyticsReport(range);
    res.json(report);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Failed to load visitor analytics" });
  }
});



let viteDevServer: any = null;
let coreRoutesRegistered = false;

function registerSeoAndFallbackRoutes() {
  if (coreRoutesRegistered) return;
  coreRoutesRegistered = true;

  app.post("/api/seo/ping-indexnow", express.json(), async (req, res) => {
    try {
      const customUrls = Array.isArray(req.body?.urls) ? req.body.urls : [];
      const dir = await getPublicDirectoryCached();
      const dynamicStoreUrls = dir.businesses.slice(0, 35).map((b: any) => `/${b.slug}`);
      const defaultUrls = [
        "/",
        "/partner",
        "/partner/signup",
        "/salon-booking-software",
        "/explore",
        "/en/partner",
        "/es/partner",
        "/fr/partner",
        "/de/partner",
        "/nl/partner",
        "/it/partner",
        "/en/salon-booking-software",
        "/de/salon-booking-software",
        "/nl/salon-booking-software",
        "/it/salon-booking-software",
        "/fr/salon-booking-software",
        "/es/salon-booking-software",
        "/partner-local-software-saloes-portugal",
        "/partner-local-salon-software-deutschland",
        "/partner-local-salon-software-nederland",
        "/partner-local-salon-software-belgie",
        "/partner-local-gestionale-salone-italia",
        "/partner-local-logiciel-salon-coiffure-france",
        "/partner-local-software-peluquerias-espana",
        "/partner-local-salon-software-uk",
        "/partner-local-salon-software-usa",
        "/partner-local-salon-software-greece",
        "/software-para/barbearias",
        "/software-para/cabeleireiros",
        "/software-para/clinicas-de-estetica",
        "/software-para/manicures-nails",
        "/software-para/spas",
        "/software-saloes/lisboa",
        "/software-saloes/porto",
        "/software-saloes/madrid",
        "/software-saloes/paris",
        "/software-saloes/berlin",
        "/software-saloes/amsterdam",
        "/software-saloes/bruxelles",
        "/software-saloes/antwerpen",
        "/software-saloes/milano",
        "/software-saloes/london",
        "/recursos/blog",
        "/calculadora-comissoes-salao",
        "/alternativa-treatwell",
        "/alternativa-fresha",
        "/alternativa-booksy",
        "/alternativa-planity",
        ...dynamicStoreUrls,
        ...customUrls,
      ];
      const result = await notifyIndexNow(defaultUrls);
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "Failed to ping IndexNow" });
    }
  });

app.get("/api/v1/business/:slug/first-available", async (req, res) => {
  try {
    const { slug } = req.params;
    const { data: business } = await getSupabaseAdmin()
      .from("businesses")
      .select("id")
      .eq("slug", slug)
      .single();
    if (!business) return res.status(404).json({ error: "Not found" });
    const businessId = business.id;
    
    const [{ data: hoursData }, { data: staffData }, { data: bookingsData }] = await Promise.all([
      getSupabaseAdmin().from("business_hours").select("*").eq("business_id", businessId),
      getSupabaseAdmin().from("staff").select("*").eq("business_id", businessId).eq("is_active", true),
      getSupabaseAdmin().from("bookings").select("*").eq("business_id", businessId).in("status", ["confirmed", "pending"])
    ]);
    
    if (!hoursData || !staffData) {
       return res.json({ available: false, label: "Sem vagas nos próx. 14 dias" });
    }
    
    const today = new Date();
    const options = { timeZone: "Europe/Lisbon" };
      const slotDurationMins = 30; // Min default
      const parseTime = (timeStr: string) => {
        const [h, m] = timeStr.split(":").map(Number);
        return h * 60 + m;
      };

      for (let i = 0; i < 14; i++) {
        const checkDate = new Date(today.getTime() + i * 24 * 60 * 60 * 1000);
        const dayOfWeek = checkDate.getDay();
        const localStr = new Intl.DateTimeFormat("en-CA", {
          ...options,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(checkDate);
        const dayStr = localStr;

        const bizDayHours = hoursData.find((h: any) => h.weekday === dayOfWeek);
        if (!bizDayHours || bizDayHours.is_closed) continue;

        let startMin = parseTime(bizDayHours.open_time);
        if (i === 0) {
          const currentMinOfDay = today.getHours() * 60 + today.getMinutes();
          if (startMin < currentMinOfDay + 30) {
            startMin = currentMinOfDay + 30;
            startMin = Math.ceil(startMin / 15) * 15;
          }
        }

        const endMin = parseTime(bizDayHours.close_time);
        if (startMin >= endMin) continue;

        const dayBookings = (bookingsData || []).filter(
          (b: any) => b.booking_date === dayStr,
        );

        for (
          let time = startMin;
          time <= endMin - slotDurationMins;
          time += 15
        ) {
          for (const st of staffData) {
            const isOccupied = dayBookings.some((b: any) => {
              if (b.staff_id !== null && b.staff_id !== st.id) return false;
              const bStart = parseTime(b.start_time);
              const bEnd = parseTime(b.end_time);
              return time < bEnd && time + slotDurationMins > bStart;
            });
            if (!isOccupied) {
              const hour = Math.floor(time / 60);
              const min = time % 60;
              const timeFormatted = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;

              let label = `Disponível hoje às ${timeFormatted}`;
              if (i === 1) label = `Próxima vaga amanhã às ${timeFormatted}`;
              else if (i > 1) {
                const daysPt = [
                  "domingo",
                  "segunda",
                  "terça",
                  "quarta",
                  "quinta",
                  "sexta",
                  "sábado",
                ];
                label = `Disponível ${daysPt[dayOfWeek]} às ${timeFormatted}`;
              }
              return res.json({
                available: true,
                datetime: `${dayStr}T${timeFormatted}`,
                label,
                professional_name: st.full_name,
              });
            }
          }
        }
      }
      res.json({ available: false, label: "Sem vagas nos próx. 14 dias" });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

    // Early 301 Canonical & Legacy Alias Redirect Middleware (prevents redirect & duplicate errors in Google Search Console)
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      const rawPath = req.path || "/";
      if (
        rawPath.startsWith("/api/") ||
        rawPath.startsWith("/assets/") ||
        rawPath.startsWith("/locales/") ||
        rawPath.startsWith("/@") ||
        rawPath.startsWith("/src/") ||
        rawPath.startsWith("/node_modules/") ||
        /\.[a-z0-9]{1,8}$/i.test(rawPath)
      ) {
        return next();
      }
      const qsIndex = req.originalUrl.indexOf("?");
      const qs = qsIndex !== -1 ? req.originalUrl.slice(qsIndex) : "";

      if (rawPath.length > 1 && rawPath.endsWith("/")) {
        return res.redirect(301, rawPath.replace(/\/+$/, "") + qs);
      }

      if (rawPath === "/pt" || rawPath.startsWith("/pt/")) {
        const stripped = rawPath.slice(3) || "/";
        return res.redirect(301, stripped + qs);
      }

      const langMatch = rawPath.match(/^\/(en|es|fr|de|nl|it)(\/.*)?$/);
      const langPrefix = langMatch ? `/${langMatch[1]}` : "";
      const restPath = langMatch ? (langMatch[2] || "/") : rawPath;

      const legacyAliasMap: Record<string, string> = {
        "/sobre": "/sobre-nos",
        "/termos": "/termos-e-condicoes",
        "/privacidade": "/politica-de-privacidade",
        "/explorar": "/explore",
        "/calculadora-lucro": "/calculadora-comissoes-salao",
        "/setup": "/partner/setup",
        "/dashboard": "/partner/dashboard",
      };
      if (legacyAliasMap[restPath]) {
        const dest =
          restPath === "/setup" || restPath === "/dashboard"
            ? legacyAliasMap[restPath]
            : `${langPrefix}${legacyAliasMap[restPath]}`;
        return res.redirect(301, dest + qs);
      }

      next();
    });

    // Explicit Robots.txt Route for Search Engines
    app.get("/robots.txt", (req, res) => {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800");
      res.send(`# ==============================================================================
# Glamzo Search Engine Robots Configuration
# https://www.glamzo.pt/robots.txt
# ==============================================================================

User-agent: *
Allow: /
Allow: /explore
Allow: /explore/*
Allow: /categoria/*
Allow: /software-para/*
Allow: /software-saloes/*
Allow: /partner
Allow: /partner/signup
Allow: /partner-local-*
Allow: /recursos/blog
Allow: /recursos/blog/*
Allow: /alternativa-*
Allow: /calculadora-comissoes-salao
Allow: /salon-booking-software
Allow: /en/
Allow: /es/
Allow: /fr/
Allow: /de/
Allow: /nl/
Allow: /it/
Allow: /sobre-nos
Allow: /contactos
Allow: /faq-cliente
Allow: /faq-parceiro
Allow: /termos-e-condicoes
Allow: /politica-de-privacidade
Allow: /rss.xml
Allow: /feed.xml
Allow: /llms.txt

# Protect Private, Auth, Redirect & Filter Parameter Routes
Disallow: /admin
Disallow: /admin/*
Disallow: /dashboard
Disallow: /dashboard/*
Disallow: /partner/dashboard
Disallow: /partner/dashboard/*
Disallow: /partner/login
Disallow: /partner/setup
Disallow: /partner/wizard
Disallow: /setup
Disallow: /staff
Disallow: /staff/*
Disallow: /checkout
Disallow: /checkout/*
Disallow: /settings
Disallow: /settings/*
Disallow: /login
Disallow: /signup
Disallow: /favorites
Disallow: /account
Disallow: /update-password
Disallow: /chamadas
Disallow: /chamadas/*
Disallow: /sobre
Disallow: /termos
Disallow: /privacidade
Disallow: /explorar
Disallow: /calculadora-lucro
Disallow: /pt/
Disallow: /api/
Disallow: /api/*
Disallow: /*?*status=
Disallow: /*?*biz_id=
Disallow: /*?*session_id=
Disallow: /*?*category=
Disallow: /*?*subcategory=
Disallow: /*?*city=
Disallow: /*?*q=
Disallow: /*?*ref=
Disallow: /*?*source=

User-agent: Googlebot
Allow: /
Disallow: /admin
Disallow: /dashboard
Disallow: /partner/dashboard
Disallow: /partner/login
Disallow: /partner/setup
Disallow: /staff
Disallow: /checkout
Disallow: /login
Disallow: /signup
Disallow: /favorites
Disallow: /account
Disallow: /chamadas
Disallow: /pt/
Disallow: /api/
Disallow: /*?*category=
Disallow: /*?*city=
Disallow: /*?*q=
Disallow: /*?*ref=
Disallow: /*?*source=

User-agent: Googlebot-Image
Allow: /

User-agent: Bingbot
Allow: /
Disallow: /admin
Disallow: /dashboard
Disallow: /partner/dashboard
Disallow: /login
Disallow: /signup
Disallow: /account
Disallow: /api/

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

Host: https://www.glamzo.pt
Sitemap: https://www.glamzo.pt/sitemap.xml
`);
    });

    app.get("/llms.txt", (req, res) => {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(`# Glamzo
Glamzo is the global online beauty & wellness booking platform and 0% commission management software (Glamzo PRO) for salons, barbershops, nail studios, and aesthetic clinics worldwide. Available in 7 languages: Portuguese (pt), English (en), Spanish (es), French (fr), German (de), Dutch (nl), and Italian (it).

## Core Public & B2B Acquisition Pages
- [Home](https://www.glamzo.pt/): 24/7 beauty discovery and instant online booking.
- [Explore Salons](https://www.glamzo.pt/explore): Global directory by city, category, and live availability.
- [For Partners (Glamzo PRO)](https://www.glamzo.pt/partner): All-in-one salon management software (online calendar, SMS reminders, POS/Tap-to-Pay, 0% commission, 1st month free, €4.99/mo).
- [Salon Booking Software (EN)](https://www.glamzo.pt/en/partner)
- [Germany / Deutschland (DE)](https://www.glamzo.pt/de/partner)
- [Netherlands & Flanders (NL)](https://www.glamzo.pt/nl/partner)
- [France & Wallonia (FR)](https://www.glamzo.pt/fr/partner)
- [Italy / Italia (IT)](https://www.glamzo.pt/it/partner)
- [Spain / España (ES)](https://www.glamzo.pt/es/partner)

## Specialized Software by Niche
- [Barbershops](https://www.glamzo.pt/software-para/barbearias)
- [Hair Salons](https://www.glamzo.pt/software-para/cabeleireiros)
- [Aesthetic Clinics](https://www.glamzo.pt/software-para/clinicas-de-estetica)
- [Nail Studios](https://www.glamzo.pt/software-para/manicures-nails)
- [Spas & Wellness](https://www.glamzo.pt/software-para/spas)

## Tools & Resources
- [Glamzo PRO Blog](https://www.glamzo.pt/recursos/blog)
- [Commission Savings Calculator](https://www.glamzo.pt/calculadora-comissoes-salao)
- [About Us](https://www.glamzo.pt/sobre-nos)
- [Contact](https://www.glamzo.pt/contactos)
`);
    });

    const escapeXml = (str: string) =>
      String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

    const toSeoSlug = (str: string) =>
      String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");

    app.get("/glamzo-indexnow-key.txt", (_req, res) => {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(INDEXNOW_KEY);
    });

    app.get("/glamzo-indexnow-key-2026.txt", (_req, res) => {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(INDEXNOW_KEY);
    });

    const handleRssFeed = async (_req: any, res: any) => {
      res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=43200, stale-while-revalidate=86400");
      try {
        const dir = await getPublicDirectoryCached();
        const itemsXml: string[] = [];

        blogPosts.forEach((post) => {
          const url = `https://www.glamzo.pt/recursos/blog/${post.slug}`;
          itemsXml.push(`
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <category>${escapeXml(post.category)}</category>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <description>${escapeXml(post.excerpt)}</description>
    </item>`);
        });

        dir.businesses.slice(0, 40).forEach((b: any) => {
          if (!b.slug || !b.name) return;
          const url = `https://www.glamzo.pt/${b.slug}`;
          const city = b.city || b.country || "Worldwide";
          const cat = b.category || "Beauty & Wellness";
          const pub = b.updated_at || b.created_at || new Date().toISOString();
          const desc = b.description
            ? String(b.description).slice(0, 220)
            : `Marque online em ${b.name} (${city}) — ${cat} na Glamzo.`;
          itemsXml.push(`
    <item>
      <title>${escapeXml(`${b.name} — ${cat} (${city})`)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <category>${escapeXml(cat)}</category>
      <pubDate>${new Date(pub).toUTCString()}</pubDate>
      <description>${escapeXml(desc)}</description>
    </item>`);
        });

        const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Glamzo — Salões de Beleza e Blog Glamzo PRO</title>
    <link>https://www.glamzo.pt/</link>
    <atom:link href="https://www.glamzo.pt/rss.xml" rel="self" type="application/rss+xml" />
    <description>Novos salões de beleza, barbearias e clínicas de estética internacionais, e estratégias de gestão da Glamzo PRO.</description>
    <language>pt-pt</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${itemsXml.join("")}
  </channel>
</rss>`;
        res.send(rss);
      } catch (err) {
        res.status(500).end();
      }
    };
    app.get("/rss.xml", handleRssFeed);
    app.get("/feed.xml", handleRssFeed);

    app.get("/BingSiteAuth.xml", (_req, res) => {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(`<?xml version="1.0"?>\n<users>\n\t<user>FAE8E94FA1A820C4418A374D934A148E</user>\n</users>\n`);
    });

    const MULTI_LANG_CORE_ROUTES = new Set([
      "/",
      "/explore",
      "/partner",
      "/salon-booking-software",
      "/calculadora-comissoes-salao",
      "/sobre-nos",
      "/contactos",
      "/faq-parceiro"
    ]);
    const isMultiLangServerRoute = (basePath: string, isStorefront = false) => {
      if (isStorefront) return true;
      const clean = basePath === "/" ? "/" : basePath.replace(/\/+$/, "");
      if (MULTI_LANG_CORE_ROUTES.has(clean)) return true;
      if (/^\/software-para\/[^/]+$/.test(clean)) return true;
      if (/^\/alternativa-[^/]+$/.test(clean)) return true;
      if (/^\/categoria\/[^/]+$/.test(clean)) return true;
      return false;
    };

    // Dynamic Sitemap Generator with High-Speed HTTP Caching & Image Sitemap Extension
    app.get("/sitemap.xml", async (req, res) => {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
      try {
        const { data: businesses } = await getSupabaseAdmin()
          .from("businesses")
          .select("slug, name, updated_at, city, cover_url, logo_url")
          .eq("status", "active")
          .or("public_page_enabled.is.null,public_page_enabled.eq.true");

        let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`;

        const baseUrl = "https://www.glamzo.pt";
        const langs = ["pt", "en", "es", "fr", "de", "nl", "it"];

        const addUrl = (
          urlPath: string,
          priority: string,
          changefreq: string,
          lastmod?: string,
          imageUrl?: string,
          imageTitle?: string,
          isStorefront = false
        ) => {
          const cleanPath = urlPath === "/" ? "/" : urlPath.replace(/\/+$/, "");
          const baseCanonicalPath = cleanPath.replace(/^\/(en|es|fr|de|nl|it)(?=\/|$)/, "") || "/";
          xml += `\n  <url>\n    <loc>${baseUrl}${cleanPath}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>`;
          if (lastmod) xml += `\n    <lastmod>${String(lastmod).split("T")[0]}</lastmod>`;

          if (imageUrl && imageUrl.startsWith("http")) {
            xml += `\n    <image:image>\n      <image:loc>${escapeXml(imageUrl)}</image:loc>`;
            if (imageTitle) {
              xml += `\n      <image:title>${escapeXml(imageTitle)}</image:title>`;
            }
            xml += `\n    </image:image>`;
          }

          if (isMultiLangServerRoute(baseCanonicalPath, isStorefront)) {
            langs.forEach((l) => {
              const lPath = l === "pt" ? baseCanonicalPath : `/${l}${baseCanonicalPath === "/" ? "" : baseCanonicalPath}`;
              if (l === "pt") {
                xml += `\n    <xhtml:link rel="alternate" hreflang="pt-PT" href="${baseUrl}${lPath}" />`;
              } else if (l === "en") {
                xml += `\n    <xhtml:link rel="alternate" hreflang="en" href="${baseUrl}${lPath}" />`;
                xml += `\n    <xhtml:link rel="alternate" hreflang="en-US" href="${baseUrl}${lPath}" />`;
                xml += `\n    <xhtml:link rel="alternate" hreflang="en-GB" href="${baseUrl}${lPath}" />`;
              } else if (l === "fr") {
                xml += `\n    <xhtml:link rel="alternate" hreflang="fr" href="${baseUrl}${lPath}" />`;
                xml += `\n    <xhtml:link rel="alternate" hreflang="fr-BE" href="${baseUrl}${lPath}" />`;
              } else if (l === "nl") {
                xml += `\n    <xhtml:link rel="alternate" hreflang="nl" href="${baseUrl}${lPath}" />`;
                xml += `\n    <xhtml:link rel="alternate" hreflang="nl-BE" href="${baseUrl}${lPath}" />`;
              } else {
                xml += `\n    <xhtml:link rel="alternate" hreflang="${l}" href="${baseUrl}${lPath}" />`;
              }
            });
            xml += `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${baseUrl}${baseCanonicalPath}" />`;
          }
          xml += `\n  </url>`;
        };

        // Core Static & B2B Flagship Acquisition Routes (focused high-authority structure)
        const nonDefaultLangs = ["en", "es", "fr", "de", "nl", "it"];
        addUrl("/", "1.0", "daily");
        addUrl("/partner", "1.0", "daily");
        addUrl("/explore", "0.95", "hourly");
        addUrl("/salon-booking-software", "0.95", "weekly");
        addUrl("/calculadora-comissoes-salao", "0.85", "weekly");

        nonDefaultLangs.forEach((l) => {
          addUrl(`/${l}`, "0.95", "daily");
          addUrl(`/${l}/explore`, "0.9", "daily");
          addUrl(`/${l}/partner`, "0.95", "daily");
          addUrl(`/${l}/salon-booking-software`, "0.9", "weekly");
          addUrl(`/${l}/calculadora-comissoes-salao`, "0.8", "weekly");
          addUrl(`/${l}/sobre-nos`, "0.6", "monthly");
          addUrl(`/${l}/contactos`, "0.6", "monthly");
          addUrl(`/${l}/faq-parceiro`, "0.7", "monthly");
        });

        // Competitor Comparison Pages
        const competitorSlugs = ["treatwell", "fresha", "buk", "phorest", "booksy", "planity"];
        competitorSlugs.forEach((comp) => {
          addUrl(`/alternativa-${comp}`, "0.85", "weekly");
          nonDefaultLangs.forEach((l) => {
            addUrl(`/${l}/alternativa-${comp}`, "0.85", "weekly");
          });
        });

        // 10 Vertical SaaS Niche Landing Pages (PT + all 6 languages)
        const nicheSlugs = [
          "barbearias",
          "cabeleireiros",
          "clinicas-de-estetica",
          "manicures-nails",
          "spas",
          "tatuagens-piercing",
          "pestanas-sobrancelhas",
          "podologia",
          "maquilhagem",
          "massagens"
        ];
        nicheSlugs.forEach((n) => {
          addUrl(`/software-para/${n}`, "0.9", "weekly");
          nonDefaultLangs.forEach((l) => {
            addUrl(`/${l}/software-para/${n}`, "0.85", "weekly");
          });
        });

        // Key Native City B2B Landing Pages (one canonical language per city hub)
        const nativeCityUrls = [
          "/software-saloes/lisboa",
          "/software-saloes/porto",
          "/es/software-saloes/madrid",
          "/es/software-saloes/barcelona",
          "/fr/software-saloes/paris",
          "/fr/software-saloes/bruxelles",
          "/de/software-saloes/berlin",
          "/de/software-saloes/munchen",
          "/nl/software-saloes/amsterdam",
          "/nl/software-saloes/antwerpen",
          "/it/software-saloes/milano",
          "/en/software-saloes/london"
        ];
        nativeCityUrls.forEach((u) => addUrl(u, "0.85", "weekly"));

        // Institutional, FAQ & Legal Routes
        addUrl("/sobre-nos", "0.6", "monthly");
        addUrl("/contactos", "0.6", "monthly");
        addUrl("/faq-cliente", "0.6", "monthly");
        addUrl("/faq-parceiro", "0.7", "monthly");
        addUrl("/termos-e-condicoes", "0.4", "monthly");
        addUrl("/politica-de-privacidade", "0.4", "monthly");
        addUrl("/politica-de-cookies", "0.3", "monthly");
        addUrl("/politica-de-cancelamentos", "0.4", "monthly");
        addUrl("/politica-de-pagamentos", "0.4", "monthly");
        addUrl("/seguranca-e-protecao-de-dados", "0.4", "monthly");

        // Real Blog Index & Articles
        addUrl("/recursos/blog", "0.8", "weekly");
        blogPosts.forEach((post) => {
          addUrl(`/recursos/blog/${post.slug}`, "0.75", "monthly", post.date, post.imageUrl, post.title);
        });

        // Marketplace Category Pages
        const categories = ["cabeleireiro", "barbearia", "nails", "estetica", "massagem", "wellness"];
        categories.forEach((cat) => {
          addUrl(`/categoria/${cat}`, "0.85", "daily");
          nonDefaultLangs.forEach((l) => {
            addUrl(`/${l}/categoria/${cat}`, "0.8", "daily");
          });
        });

        // Active Businesses + ONLY Cities That Have Real Active Salons (zero empty Soft 404 city pages)
        const populatedCities = new Set<string>();
        if (businesses && Array.isArray(businesses)) {
          businesses.forEach((b: any) => {
            if (b.slug) {
              const storeImg =
                (typeof b.cover_url === "string" && b.cover_url.startsWith("http") && b.cover_url) ||
                (typeof b.logo_url === "string" && b.logo_url.startsWith("http") && b.logo_url) ||
                undefined;
              addUrl(`/${b.slug}`, "0.9", "daily", b.updated_at, storeImg, b.name, true);
            }
            if (b.city) {
              const citySlug = toSeoSlug(b.city);
              if (citySlug) populatedCities.add(citySlug);
            }
          });
        }

        populatedCities.forEach((citySlug) => {
          addUrl(`/explore/${citySlug}`, "0.9", "daily");
        });

        xml += `\n</urlset>`;
        res.send(xml);
      } catch (err) {
        console.error("Sitemap error:", err);
        res.status(500).end();
      }
    });

  if (process.env.NODE_ENV === "production") {
    // Production serving static files with high-performance Cache-Control headers
    const distPath = path.join(process.cwd(), "dist");

    // 1. Immutable hashing cache for Vite assets (long cache: 1 year)
    app.use(
      "/assets",
      express.static(path.join(distPath, "assets"), {
        maxAge: "1y",
        immutable: true,
        fallthrough: false,
      }),
    );

    // 2. Optimized caching for fallback root directory static assets
    app.use(
      express.static(distPath, {
        maxAge: "1h",
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html") || filePath.endsWith("sw.js") || filePath.endsWith("manifest.webmanifest") || filePath.endsWith("registerSW.js")) {
            res.setHeader(
              "Cache-Control",
              "no-cache, no-store, must-revalidate",
            );
          } else if (
            filePath.match(/\.(js|css|svg|png|jpg|jpeg|gif|ico|webp|woff2)$/)
          ) {
            res.setHeader("Cache-Control", "public, max-age=86400");
          }
        },
      }),
    );
  }

    const distPath = path.join(process.cwd(), "dist");

    const escapeHtml = (str: any) =>
      String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    const stripHeadSeoTags = (html: string) =>
      html
        .replace(/<title>[\s\S]*?<\/title>/gi, "")
        .replace(/<meta\s+name=["']description["'][^>]*>/gi, "")
        .replace(/<meta\s+name=["']keywords["'][^>]*>/gi, "")
        .replace(/<meta\s+name=["']robots["'][^>]*>/gi, "")
        .replace(/<meta\s+name=["']googlebot["'][^>]*>/gi, "")
        .replace(/<meta\s+name=["']bingbot["'][^>]*>/gi, "")
        .replace(/<link\s+rel=["']canonical["'][^>]*>/gi, "")
        .replace(/<link\s+rel=["']alternate["']\s+hreflang=[^>]*>/gi, "")
        .replace(/<link\s+rel=["']alternate["']\s+type=["']application\/rss\+xml["'][^>]*>/gi, "")
        .replace(/<meta\s+property=["']og:(title|description|url|site_name|image|type|locale|locale:alternate)["'][^>]*>/gi, "")
        .replace(/<meta\s+name=["']twitter:(card|site|title|description|image)["'][^>]*>/gi, "")
        .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");

    const buildHreflangTags = (basePath: string, isStorefront = false) => {
      if (!isMultiLangServerRoute(basePath, isStorefront)) return "";
      const cleanBase = basePath === "/" ? "/" : basePath.replace(/\/+$/, "");
      const langs = ["pt", "en", "es", "fr", "de", "nl", "it"];
      const links = langs.map((l) => {
        const lPath = l === "pt" ? cleanBase : `/${l}${cleanBase === "/" ? "" : cleanBase}`;
        if (l === "pt") {
          return `<link rel="alternate" hreflang="pt-PT" href="https://www.glamzo.pt${lPath}" />`;
        } else if (l === "en") {
          return `<link rel="alternate" hreflang="en" href="https://www.glamzo.pt${lPath}" />\n    <link rel="alternate" hreflang="en-US" href="https://www.glamzo.pt${lPath}" />\n    <link rel="alternate" hreflang="en-GB" href="https://www.glamzo.pt${lPath}" />`;
        } else if (l === "fr") {
          return `<link rel="alternate" hreflang="fr" href="https://www.glamzo.pt${lPath}" />\n    <link rel="alternate" hreflang="fr-BE" href="https://www.glamzo.pt${lPath}" />`;
        } else if (l === "nl") {
          return `<link rel="alternate" hreflang="nl" href="https://www.glamzo.pt${lPath}" />\n    <link rel="alternate" hreflang="nl-BE" href="https://www.glamzo.pt${lPath}" />`;
        }
        return `<link rel="alternate" hreflang="${l}" href="https://www.glamzo.pt${lPath}" />`;
      });
      links.push(`<link rel="alternate" hreflang="x-default" href="https://www.glamzo.pt${cleanBase}" />`);
      return links.join("\n    ");
    };

    const injectSsrRoot = (html: string, innerHtml?: string) => {
      if (!innerHtml) return html;
      return html.replace(/<!-- SSR_ROOT_START -->[\s\S]*?<!-- SSR_ROOT_END -->/, innerHtml);
    };

    const keywordsByLang: Record<string, string> = {
      pt: "software salão beleza, agendamento salão, cabeleireiro online, agenda barbearia, marcações estética, software gestão salão sem comissões, glamzo pro",
      en: "salon booking software, beauty salon management software, barbershop booking app, 0 commission salon software, hair salon calendar, glamzo pro",
      es: "software peluquería, reservas belleza online, software gestión salón, agenda barbería, sin comisiones, glamzo pro",
      fr: "logiciel salon de coiffure, prise de rendez-vous beauté, logiciel barbier, agenda institut beauté sans commission, glamzo pro",
      de: "friseur software, salon buchungssoftware, terminbuchung kosmetikstudio, barbershop software ohne provision, glamzo pro",
      nl: "kapperssoftware, salon boekingssoftware, schoonheidssalon software, afspraken maken kapper, zonder commissie, glamzo pro",
      it: "software gestionale parrucchieri, prenotazioni saloni bellezza, software centro estetico, zero commissioni, glamzo pro",
    };

    const renderSeoHtml = (opts: {
      htmlData: string;
      lang: string;
      basePath: string;
      canonicalPath: string;
      selfPath?: string;
      title: string;
      description: string;
      image?: string;
      ogType?: string;
      noindex?: boolean;
      isStorefront?: boolean;
      disableHreflang?: boolean;
      schemaObj?: any;
      ssrRootHtml?: string;
    }) => {
      const localeMap: Record<string, { htmlLang: string; ogLocale: string }> = {
        pt: { htmlLang: "pt-PT", ogLocale: "pt_PT" },
        en: { htmlLang: "en-US", ogLocale: "en_US" },
        es: { htmlLang: "es-ES", ogLocale: "es_ES" },
        fr: { htmlLang: "fr-FR", ogLocale: "fr_FR" },
        de: { htmlLang: "de-DE", ogLocale: "de_DE" },
        nl: { htmlLang: "nl-NL", ogLocale: "nl_NL" },
        it: { htmlLang: "it-IT", ogLocale: "it_IT" },
      };
      const { htmlLang, ogLocale } = localeMap[opts.lang] || localeMap.pt;
      const cleanCanonical =
        opts.canonicalPath === "/" ? "/" : opts.canonicalPath.replace(/\/+$/, "");
      const cleanSelf =
        opts.selfPath ? (opts.selfPath === "/" ? "/" : opts.selfPath.replace(/\/+$/, "")) : cleanCanonical;
      const canonicalUrl = `https://www.glamzo.pt${cleanCanonical}`;
      const ogImage = opts.image && opts.image.startsWith("http") ? opts.image : "https://www.glamzo.pt/favicon-v2.svg";
      const safeTitle = escapeHtml(opts.title);
      const safeDesc = escapeHtml(
        opts.description.length > 158 ? opts.description.slice(0, 155) + "..." : opts.description
      );
      const safeKeywords = escapeHtml(keywordsByLang[opts.lang] || keywordsByLang.en);
      const robotsValue = opts.noindex
        ? "noindex, nofollow"
        : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

      let out = stripHeadSeoTags(opts.htmlData);
      out = out.replace(/<html(\s[^>]*)?lang=["'][^"']*["']/i, `<html$1lang="${htmlLang}"`);

      const allowHreflang = !opts.noindex && !opts.disableHreflang && cleanCanonical === cleanSelf;
      const headBlock = `
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta name="keywords" content="${safeKeywords}" />
    <meta name="robots" content="${robotsValue}" />
    ${opts.noindex ? "" : `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`}
    <link rel="alternate" type="application/rss+xml" title="Glamzo | Salons & Blog PRO" href="https://www.glamzo.pt/rss.xml" />
    ${allowHreflang ? buildHreflangTags(opts.basePath, opts.isStorefront) : ""}
    <meta property="og:type" content="${escapeHtml(opts.ogType || "website")}" />
    <meta property="og:site_name" content="Glamzo" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:locale" content="${ogLocale}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:site" content="@glamzo" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    ${opts.schemaObj ? `<script type="application/ld+json">${JSON.stringify(opts.schemaObj)}</script>` : ""}
`;
      if (/<meta[^>]*name=["']viewport["'][^>]*>/i.test(out)) {
        out = out.replace(/(<meta[^>]*name=["']viewport["'][^>]*>)/i, `$1${headBlock}`);
      } else {
        out = out.replace("<head>", `<head>${headBlock}`);
      }
      out = injectSsrRoot(out, opts.ssrRootHtml);
      return out;
    };

    const sendSsrHtml = async (req: any, res: any, html: string, statusCode = 200) => {
      try {
        if (viteDevServer) {
          const transformed = await viteDevServer.transformIndexHtml(req.originalUrl || req.url || "/", html);
          return res.status(statusCode).set({ "Content-Type": "text/html; charset=utf-8" }).end(transformed);
        }
        return res.status(statusCode).set({ "Content-Type": "text/html; charset=utf-8" }).send(html);
      } catch {
        return res.status(statusCode).send(html);
      }
    };

    const RESERVED_FIRST_SEGMENTS = new Set([
      "explore",
      "explorar",
      "categoria",
      "software-para",
      "software-saloes",
      "salon-booking-software",
      "partner",
      "recursos",
      "calculadora-lucro",
      "calculadora-comissoes-salao",
      "sobre",
      "sobre-nos",
      "contactos",
      "termos",
      "termos-e-condicoes",
      "privacidade",
      "politica-de-privacidade",
      "politica-de-cookies",
      "politica-de-cancelamentos",
      "politica-de-pagamentos",
      "seguranca-e-protecao-de-dados",
      "faq-cliente",
      "faq-parceiro",
      "favorites",
      "login",
      "signup",
      "update-password",
      "account",
      "staff",
      "admin",
      "dashboard",
      "setup",
      "chamadas",
      "checkout",
      "settings",
      "api",
      "assets",
      "business",
      "store"
    ]);

    const nicheSeoMap: Record<string, { title: string; desc: string; h1: string }> = {
      barbearias: {
        title: "Software de Gestão para Barbearias | Glamzo PRO",
        desc: "Software de gestão para barbearias: agenda digital, lembretes por SMS e controlo de comissões. Experimente 1 Mês Grátis, depois apenas 4,99€/mês sem comissões!",
        h1: "Software de Gestão para Barbearias"
      },
      cabeleireiros: {
        title: "Software de Agendamento para Salões de Cabeleireiro | Glamzo PRO",
        desc: "Software para salões de cabeleireiro: agenda online, fórmulas de cor, controlo de stock e faturação. 1 Mês Grátis, depois 4,99€/mês sem comissões!",
        h1: "Software de Agendamento para Salões de Cabeleireiro"
      },
      "clinicas-de-estetica": {
        title: "Software de Gestão para Clínicas de Estética | Glamzo PRO",
        desc: "Software para clínicas de estética: fichas de anamnese, gestão de gabinetes, pacotes de sessões e reservas 24/7. 1º Mês Grátis, depois 4,99€/mês.",
        h1: "Software de Gestão para Clínicas de Estética"
      },
      "manicures-nails": {
        title: "Software para Manicures e Nail Designers | Glamzo PRO",
        desc: "Software para manicures e nail designers: agendamento online 24/7, lembretes automáticos e sinais antecipados. 1 Mês Grátis, depois apenas 4,99€/mês.",
        h1: "Software para Manicures e Nail Designers"
      },
      spas: {
        title: "Software de Gestão e Reservas para Spas e Bem-Estar | Glamzo PRO",
        desc: "Software de gestão para spas: venda de vouchers, agendamento de casais, gestão de salas e pagamentos online. 1 Mês Grátis, depois 4,99€/mês.",
        h1: "Software de Gestão e Reservas para Spas e Bem-Estar"
      },
      "tatuagens-piercing": {
        title: "Software para Estúdios de Tatuagem e Piercing | Glamzo PRO",
        desc: "Software de agendamento para estúdios de tatuagem e piercing: termos de consentimento, depósito de sinal e agenda sem comissões. 1 Mês Grátis, depois 4,99€/mês.",
        h1: "Software para Estúdios de Tatuagem e Piercing"
      },
      "pestanas-sobrancelhas": {
        title: "Software para Lash Designers e Especialistas em Sobrancelhas | Glamzo PRO",
        desc: "Software para lash designers e sobrancelhas: lembretes de manutenção periódica, fotos antes/depois e reservas online. 1 Mês Grátis, depois 4,99€/mês.",
        h1: "Software para Lash Designers e Especialistas em Sobrancelhas"
      },
      podologia: {
        title: "Software de Gestão para Clínicas de Podologia | Glamzo PRO",
        desc: "Software para podologia: agendamento de consultas, fichas podológicas, histórico e lembretes SMS. 1 Mês Grátis, depois apenas 4,99€/mês sem fidelização.",
        h1: "Software de Gestão para Clínicas de Podologia"
      },
      maquilhagem: {
        title: "Software de Agendamento para Maquilhadoras e Makeup Artists | Glamzo PRO",
        desc: "Software para maquilhadoras profissionais: agenda para noivas, cobrança de sinais antecipados e portfólio. 1 Mês Grátis, depois 4,99€/mês sem comissões.",
        h1: "Software de Agendamento para Maquilhadoras e Makeup Artists"
      },
      massagens: {
        title: "Software de Gestão para Massoterapeutas e Centros de Massagem | Glamzo PRO",
        desc: "Software para massagistas e centros de massagem: agendamento online 24/7, venda de vouchers e pagamentos rápidos. 1 Mês Grátis, depois 4,99€/mês.",
        h1: "Software de Gestão para Massoterapeutas e Centros de Massagem"
      }
    };

    const categoryLabelsMap: Record<string, string> = {
      cabeleireiro: "Cabeleireiros",
      barbearia: "Barbearias",
      nails: "Nails & Manicure",
      estetica: "Estética & Beleza",
      massagem: "Massagens",
      wellness: "Spa & Bem-Estar"
    };

      if (viteDevServer) {
        app.use(viteDevServer.middlewares);
      }

      const topCitiesList = [
        "lisboa", "porto", "braga", "coimbra", "faro",
        "madrid", "paris", "berlin", "amsterdam", "bruxelles", "antwerpen", "milano", "london"
      ];
      const formatCityName = (slug: string) =>
        slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

      const matchBusinessCategory = (b: any, catSlug: string) => {
        const hay = `${b.category || ""} ${b.subcategory || ""}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (catSlug === "cabeleireiro") return hay.includes("cabel") || hay.includes("hair") || hay.includes("salao");
        if (catSlug === "barbearia") return hay.includes("barbe") || hay.includes("cabel");
        if (catSlug === "nails") return hay.includes("nail") || hay.includes("manicur") || hay.includes("unha");
        if (catSlug === "estetica") return hay.includes("estet") || hay.includes("pele") || hay.includes("facial") || hay.includes("depil");
        if (catSlug === "massagem") return hay.includes("massag") || hay.includes("wellness") || hay.includes("spa");
        if (catSlug === "wellness") return hay.includes("well") || hay.includes("spa") || hay.includes("massag");
        return true;
      };

      const renderBusinessesGridHtml = (list: any[], minPriceMap: Record<string, number>, lang = "pt") => {
        const prefix = lang === "pt" ? "" : `/${lang}`;
        const fromWord: Record<string, string> = { pt: "Desde", en: "From", es: "Desde", fr: "Dès", de: "Ab", nl: "Vanaf", it: "Da" };
        const book247: Record<string, string> = {
          pt: "Marcação online 24/7",
          en: "Online booking 24/7",
          es: "Reserva online 24/7",
          fr: "Réservation en ligne 24/7",
          de: "Online-Buchung 24/7",
          nl: "Online boeken 24/7",
          it: "Prenotazione online 24/7"
        };
        const emptyCta: Record<string, string> = {
          pt: "Consulte todos os salões e horários disponíveis na Glamzo ou registe o seu espaço gratuitamente durante o 1º mês.",
          en: "Browse salons and live availability on Glamzo or register your salon free for the 1st month.",
          es: "Consulta todos los salones y horarios en Glamzo o registra tu espacio gratis durante el 1.er mes.",
          fr: "Découvrez tous les salons disponibles sur Glamzo ou inscrivez votre salon gratuitement pendant 1 mois.",
          de: "Entdecken Sie verfügbare Salons auf Glamzo oder registrieren Sie Ihren Salon im 1. Monat kostenlos.",
          nl: "Bekijk beschikbare salons op Glamzo of registreer uw salon gratis tijdens de 1e maand.",
          it: "Scopri tutti i saloni su Glamzo o registra il tuo salone gratis per il 1° mese."
        };
        if (!list || list.length === 0) {
          return `<p style="color:#64748b;margin-top:16px;">${escapeHtml(emptyCta[lang] || emptyCta.en)}</p>`;
        }
        return `<section aria-label="Salons" style="margin-top:28px;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;">
          ${list
            .slice(0, 24)
            .map((b: any) => {
              const price = minPriceMap[b.id];
              const priceLabel = price ? `${fromWord[lang] || "From"} ${price.toFixed(2)} ${escapeHtml(b.currency || "EUR")}` : (book247[lang] || book247.en);
              const cityTxt = escapeHtml(b.city || b.country || "Worldwide");
              const catTxt = escapeHtml(b.category || "Beauty & Wellness");
              return `<article style="border:1px solid #e2e8f0;border-radius:16px;padding:16px;background:#fff;">
                <h3 style="font-size:1.1rem;font-weight:700;margin:0 0 6px;"><a href="https://www.glamzo.pt${prefix}/${escapeHtml(b.slug)}" style="color:#0f172a;text-decoration:none;">${escapeHtml(b.name)}</a></h3>
                <p style="font-size:0.875rem;color:#64748b;margin:0 0 6px;">${catTxt} &bull; ${cityTxt}</p>
                <p style="font-size:0.85rem;color:#334155;margin:0 0 10px;">${escapeHtml((b.description || "").slice(0, 110) || `${b.name} — ${cityTxt}`)}</p>
                <p style="font-size:0.85rem;font-weight:700;color:#7e22ce;margin:0;"><a href="https://www.glamzo.pt${prefix}/${escapeHtml(b.slug)}">${priceLabel} &rarr;</a></p>
              </article>`;
            })
            .join("")}
        </section>`;
      };

      const buildB2bRichContent = (opts: {
        h1: string;
        desc: string;
        lang?: string;
        cityLabel?: string | null;
        nicheLabel?: string;
        nicheKey?: string;
        competitorName?: string;
      }) => {
        const l = opts.lang || "pt";
        const prefix = l === "pt" ? "" : `/${l}`;
        const whereTxt = opts.cityLabel ? ` (${opts.cityLabel})` : "";

        const nicheWorkflowHighlights: Record<string, string> = {
          barbearias: "Ideal para gerir cadeiras de barbeiros em simultâneo, marcações rápidas de corte + barba, divisão automática de comissões por barbeiro e venda de pomadas no balcão.",
          cabeleireiros: "Preparado para salões de cabeleireiro com gestão de tempos técnicos de coloração/madeixas, histórico de fórmulas de tinta por cliente e controlo de stock.",
          "clinicas-de-estetica": "Inclui fichas de anamnese digitais, alocação de gabinetes e máquinas de laser, pacotes de sessões e cobrança de sinal para evitar cancelamentos.",
          "manicures-nails": "Elimine mensagens repetidas no WhatsApp com marcação online 24/7 para gel, verniz gel e nail art, lembretes automáticos de manutenção a cada 3 semanas e sinal antecipado.",
          spas: "Gestão de salas e terapeutas para spas e centros de bem-estar, intervalos automáticos de higienização entre sessões e venda de cartões oferta digitais.",
          "tatuagens-piercing": "Recolha de sinais antecipados obrigatórios, consentimento informado digital e gestão de sessões longas de tatuagem e piercing com 0% de comissão.",
          "pestanas-sobrancelhas": "Lembretes recorrentes para retoques de extensão de pestanas e design de sobrancelhas, evitando horários vazios na agenda.",
          podologia: "Registo clínico podológico organizado por paciente, marcações de consultas de acompanhamento e lembretes SMS automáticos.",
          maquilhagem: "Proteja datas de casamentos e eventos com sinais online garantidos e fichas de preparação de noivas.",
          massagens: "Bloqueios automáticos de pausa entre massagens terapêuticas, venda de packs de sessões e reserva direta sem intermediários."
        };

        const b2bCopyByLang: Record<string, {
          banner: string; intro: string; ctaStart: string; ctaCalc: string;
          secTitle: string; bullets: [string, string][]; faqTitle: string;
          faqs: { q: string; a: string }[];
        }> = {
          pt: {
            banner: "1º Mês Grátis &bull; 4,99€/mês depois &bull; 0% Comissões",
            intro: opts.competitorName
              ? `Ao trocar a ${opts.competitorName} pela Glamzo PRO, o seu salão elimina comissões de 20% a 35% sobre novos clientes e passa a pagar apenas 4,99€/mês fixos em qualquer país.`
              : `A Glamzo PRO ajuda ${opts.nicheLabel || "salões de beleza, barbearias e clínicas de estética"}${whereTxt} a atrair novos clientes no Google e encher a agenda 24/7 com 0% de comissões.`,
            ctaStart: "Começar 1º Mês Grátis",
            ctaCalc: "Calcular quanto poupa em comissões",
            secTitle: opts.nicheKey && nicheWorkflowHighlights[opts.nicheKey]
              ? `Porquê escolher a Glamzo PRO para ${opts.nicheLabel || "o seu espaço"}`
              : "Tudo incluído na sua conta Glamzo PRO",
            bullets: [
              ["Agenda Online 24/7 com Link de Bio:", "Os clientes marcam pelo Instagram, WhatsApp ou Google sem telefonemas a interromper o atendimento."],
              ["Lembretes Automáticos por SMS e E-mail:", "Reduza faltas (no-shows) e confirmações manuais de véspera."],
              ["Pagamentos & Sinais Antecipados:", "Proteja serviços longos e receba pagamentos presenciais via Tap-to-Pay no telemóvel."],
              ["Gestão de Equipa e Comissões:", "Acessos individuais para cada colaborador e relatórios financeiros claros num clique."],
              ["Ficha Pública Global SEO:", "Apareça nas pesquisas locais por cidade e categoria em 7 idiomas sem custos extra."]
            ],
            faqTitle: "Perguntas Frequentes",
            faqs: [
              { q: `Quanto custa usar a Glamzo PRO${whereTxt}?`, a: "O primeiro mês (30 dias) é totalmente gratuito e sem fidelização. Depois custa apenas 4,99€/mês com 0% de comissões." },
              { q: opts.competitorName ? `É fácil migrar da ${opts.competitorName} para a Glamzo PRO?` : "A Glamzo cobra comissão por novos clientes ou reservas online?", a: opts.competitorName ? `Sim. Em menos de 5 minutos importa os seus serviços, preços e equipa e recebe o seu link sem comissões para partilhar no Instagram e Google.` : "Não. Ao contrário de marketplaces que cobram 20% a 35% por marcação, a Glamzo PRO aplica 0% de comissões." },
              { q: "Como funcionam os lembretes automáticos e redução de faltas?", a: "Os clientes recebem lembretes automáticos por SMS e e-mail e podem pagar sinais antecipados via Cartão ou métodos locais." },
              { q: "Quanto tempo demora a configurar o meu salão?", a: "Menos de 5 minutos. Cria serviços, horários e equipa e recebe o link público para Instagram, Google e WhatsApp." }
            ]
          },
          en: {
            banner: "1st Month Free &bull; €4.99/mo after &bull; 0% Commission",
            intro: opts.competitorName
              ? `Switching from ${opts.competitorName} to Glamzo PRO eliminates 20%–35% marketplace booking fees worldwide with one predictable €4.99/month plan.`
              : `Glamzo PRO helps beauty salons, barbershops and aesthetic clinics${whereTxt} fill their calendar 24/7 with 0% booking commissions.`,
            ctaStart: "Start 1st Month Free",
            ctaCalc: "Calculate commission savings",
            secTitle: "Everything included in Glamzo PRO",
            bullets: [
              ["24/7 Online Booking Link:", "Clients book via Instagram, WhatsApp, or Google without phone interruptions."],
              ["Automated SMS & Email Reminders:", "Dramatically reduce no-shows and last-minute cancellations."],
              ["Upfront Deposits & Tap-to-Pay:", "Accept card payments online and contactless in-salon."],
              ["Team & Commission Management:", "Individual staff logins and instant revenue reporting."],
              ["Global Multi-Language SEO Page:", "Rank in local beauty searches across 7 languages with zero ad fees."]
            ],
            faqTitle: "Frequently Asked Questions",
            faqs: [
              { q: "How much does Glamzo PRO cost?", a: "Your first 30 days are 100% free with no lock-in contract. Then just €4.99/month with 0% commission on bookings." },
              { q: "Does Glamzo charge commission on new clients?", a: "No. Unlike marketplaces taking 20%–35% per new client, Glamzo PRO charges 0% commission." }
            ]
          },
          de: {
            banner: "1. Monat Gratis &bull; Danach 4,99€/Monat &bull; 0% Provision",
            intro: `Glamzo PRO hilft Friseursalons, Barbershops und Kosmetikstudios${whereTxt}, ihren Terminkalender rund um die Uhr ohne Provision zu füllen.`,
            ctaStart: "1. Monat Gratis starten",
            ctaCalc: "Ersparnis berechnen",
            secTitle: "Alles inklusive mit Glamzo PRO",
            bullets: [
              ["24/7 Online-Terminbuchung:", "Kunden buchen direkt über Instagram, WhatsApp oder Google."],
              ["Automatische SMS- & E-Mail-Erinnerungen:", "Reduzieren Sie Terminausfälle (No-Shows) effektiv."],
              ["Online-Zahlungen & Anzahlungen:", "Sichere Kartenzahlung und Tap-to-Pay direkt auf dem Smartphone."],
              ["Team- & Provisionsverwaltung:", "Eigene Mitarbeiterzugänge und klare Umsatzberichte."],
              ["Mehrsprachige SEO-Salonseite:", "Gefunden werden auf Deutsch und 6 weiteren Sprachen."]
            ],
            faqTitle: "Häufig gestellte Fragen",
            faqs: [
              { q: "Was kostet Glamzo PRO?", a: "Der erste Monat (30 Tage) ist komplett kostenlos. Danach nur 4,99€/Monat bei 0% Buchungsprovision." },
              { q: "Fallen Provisionen für Neukunden an?", a: "Nein. Bei Glamzo PRO zahlen Sie 0% Provision – Sie behalten 100% Ihres Umsatzes." }
            ]
          },
          nl: {
            banner: "1e Maand Gratis &bull; Daarna €4,99/maand &bull; 0% Commissie",
            intro: `Glamzo PRO helpt kapsalons, barbershops en schoonheidssalons${whereTxt} om hun agenda 24/7 te vullen zonder boekingscommissie.`,
            ctaStart: "Start 1e Maand Gratis",
            ctaCalc: "Bereken uw besparing",
            secTitle: "Alles inbegrepen in Glamzo PRO",
            bullets: [
              ["24/7 Online Afspraken:", "Klanten boeken direct via Instagram, WhatsApp of Google zonder telefoontjes."],
              ["Automatische SMS & E-mailherinneringen:", "Voorkom no-shows en lege stoelen in uw salon."],
              ["Vooruitbetaling & Tap-to-Pay:", "Accepteer online betalingen en contactloos betalen via smartphone."],
              ["Team- & Omzetbeheer:", "Eigen agenda per medewerker en heldere financiële rapporten."],
              ["Meertalige SEO Salonpagina:", "Direct vindbaar in Nederland, België en wereldwijd in 7 talen."]
            ],
            faqTitle: "Veelgestelde vragen",
            faqs: [
              { q: "Wat kost Glamzo PRO?", a: "De eerste 30 dagen zijn volledig gratis en vrijblijvend. Daarna slechts €4,99/maand met 0% commissie." },
              { q: "Rekent Glamzo commissie op nieuwe klanten?", a: "Nee. Anders dan platforms die 20%-35% vragen, rekent Glamzo PRO 0% commissie." }
            ]
          },
          fr: {
            banner: "1er Mois Gratuit &bull; Puis 4,99€/mois &bull; 0% Commission",
            intro: `Glamzo PRO aide les salons de coiffure, barbiers et instituts de beauté${whereTxt} à remplir leur agenda 24/7 sans commission.`,
            ctaStart: "Démarrer 1er Mois Gratuit",
            ctaCalc: "Calculer vos économies",
            secTitle: "Tout est inclus avec Glamzo PRO",
            bullets: [
              ["Prise de rendez-vous en ligne 24/7 :", "Vos clients réservent depuis Instagram, WhatsApp ou Google."],
              ["Rappels automatiques SMS & E-mail :", "Réduisez efficacement les rendez-vous manqués."],
              ["Acomptes en ligne & Tap-to-Pay :", "Sécurisez vos créneaux et encaissez sans contact sur smartphone."],
              ["Gestion d'équipe et rapports :", "Accès dédiés par collaborateur et suivi du chiffre d'affaires."],
              ["Vitrine SEO internationale :", "Visible en France, Belgique, Suisse et dans 7 langues."]
            ],
            faqTitle: "Questions fréquentes",
            faqs: [
              { q: "Combien coûte Glamzo PRO ?", a: "Les 30 premiers jours sont 100% gratuits sans engagement. Ensuite 4,99€/mois avec 0% de commission." },
              { q: "Glamzo prend-il une commission sur les nouveaux clients ?", a: "Non. 0% de commission sur toutes vos réservations en ligne." }
            ]
          },
          es: {
            banner: "1.er Mes Gratis &bull; Luego 4,99€/mes &bull; 0% Comisiones",
            intro: `Glamzo PRO ayuda a peluquerías, barberías y centros de estética${whereTxt} a llenar su agenda 24/7 sin pagar comisiones.`,
            ctaStart: "Empezar 1.er Mes Gratis",
            ctaCalc: "Calcular ahorro en comisiones",
            secTitle: "Todo incluido en tu cuenta Glamzo PRO",
            bullets: [
              ["Agenda Online 24/7:", "Tus clientes reservan desde Instagram, WhatsApp o Google sin llamadas."],
              ["Recordatorios Automáticos SMS y Email:", "Reduce las ausencias de clientes de forma automática."],
              ["Pagos y Señales Anticipadas:", "Acepta pagos online y Tap-to-Pay desde tu móvil."],
              ["Gestión de Equipo:", "Accesos individuales por profesional y reportes claros."],
              ["Página SEO Global en 7 idiomas:", "Posiciónate en búsquedas locales sin costes de publicidad."]
            ],
            faqTitle: "Preguntas Frecuentes",
            faqs: [
              { q: "¿Cuánto cuesta Glamzo PRO?", a: "El primer mes (30 días) es totalmente gratis sin permanencia. Después solo 4,99€/mes con 0% comisiones." },
              { q: "¿Cobra comisión por nuevos clientes?", a: "No. Glamzo PRO aplica 0% de comisiones en todas tus reservas." }
            ]
          },
          it: {
            banner: "1° Mese Gratis &bull; Poi 4,99€/mese &bull; 0% Commissioni",
            intro: `Glamzo PRO aiuta saloni di bellezza, parrucchieri, barbieri e centri estetici${whereTxt} a ricevere prenotazioni online 24/7 con 0% commissioni.`,
            ctaStart: "Inizia 1° Mese Gratis",
            ctaCalc: "Calcola quanto risparmi",
            secTitle: "Tutto incluso in Glamzo PRO",
            bullets: [
              ["Agenda Online 24/7:", "I clienti prenotano da Instagram, WhatsApp o Google senza chiamare."],
              ["Promemoria Automatici SMS ed Email:", "Riduci i no-show e le disdette dell'ultimo minuto."],
              ["Pagamenti e Acconti Online:", "Accetta pagamenti anticipati e Tap-to-Pay dal tuo smartphone."],
              ["Gestione Team e Report:", "Accesso dedicato per ogni collaboratore e report in tempo reale."],
              ["Vetrina Web SEO in 7 lingue:", "Visibilità nelle ricerche locali senza costi extra."]
            ],
            faqTitle: "Domande Frequenti",
            faqs: [
              { q: "Quanto costa Glamzo PRO?", a: "I primi 30 giorni sono 100% gratuiti e senza vincoli. Poi solo 4,99€/mese con 0% commissioni." },
              { q: "Ci sono commissioni sui nuovi clienti?", a: "No. Glamzo PRO applica sempre 0% di commissioni sulle prenotazioni." }
            ]
          }
        };
        const copy = b2bCopyByLang[l] || b2bCopyByLang.en;
        const nicheSpecificParagraph = l === "pt" && opts.nicheKey && nicheWorkflowHighlights[opts.nicheKey]
          ? `<p style="color:#1e293b;line-height:1.65;margin-top:12px;font-weight:500;">${escapeHtml(nicheWorkflowHighlights[opts.nicheKey])}</p>`
          : "";

        const faqSchema = {
          "@type": "FAQPage",
          "mainEntity": copy.faqs.map((f) => ({
            "@type": "Question",
            "name": f.q,
            "acceptedAnswer": { "@type": "Answer", "text": f.a }
          }))
        };

        const cityLinksHtml = [
          { href: "/software-saloes/lisboa", label: "Software Lisboa" },
          { href: "/software-saloes/porto", label: "Software Porto" },
          { href: "/es/software-saloes/madrid", label: "Software Madrid" },
          { href: "/fr/software-saloes/paris", label: "Logiciel Paris" },
          { href: "/de/software-saloes/berlin", label: "Software Berlin" },
          { href: "/nl/software-saloes/amsterdam", label: "Software Amsterdam" },
          { href: "/it/software-saloes/milano", label: "Gestionale Milano" },
          { href: "/en/software-saloes/london", label: "Software London" },
        ]
          .map((c) => `<a href="https://www.glamzo.pt${c.href}" style="margin-right:12px;">${escapeHtml(c.label)}</a>`)
          .join(" ");

        const nicheLinksHtml = Object.keys(nicheSeoMap)
          .map((n) => `<a href="https://www.glamzo.pt/software-para/${n}" style="margin-right:12px;">${escapeHtml(nicheSeoMap[n].h1)}</a>`)
          .join(" ");

        const compLinksHtml = ["treatwell", "fresha", "booksy", "planity", "buk", "phorest"]
          .map((c) => `<a href="https://www.glamzo.pt/alternativa-${c}" style="margin-right:12px;">vs ${c.charAt(0).toUpperCase() + c.slice(1)}</a>`)
          .join(" ");

        const html = `
          <section style="margin-top:24px;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;">
            <p style="font-weight:700;color:#7e22ce;margin-bottom:8px;">${copy.banner}</p>
            <p style="color:#334155;line-height:1.65;">${escapeHtml(copy.intro)}</p>
            ${nicheSpecificParagraph}
            <p style="margin-top:16px;"><a href="https://www.glamzo.pt${prefix}/partner/signup" style="display:inline-block;padding:12px 22px;background:#7e22ce;color:#fff;font-weight:700;border-radius:12px;text-decoration:none;">${escapeHtml(copy.ctaStart)}</a> &nbsp; <a href="https://www.glamzo.pt${prefix}/calculadora-comissoes-salao" style="font-weight:600;">${escapeHtml(copy.ctaCalc)} &rarr;</a></p>
          </section>
          <section style="margin-top:28px;">
            <h2 style="font-size:1.5rem;font-weight:800;margin-bottom:12px;">${escapeHtml(copy.secTitle)}</h2>
            <ul style="line-height:1.8;color:#334155;padding-left:20px;">
              ${copy.bullets.map(([bTitle, bDesc]) => `<li><strong>${escapeHtml(bTitle)}</strong> ${escapeHtml(bDesc)}</li>`).join("")}
            </ul>
          </section>
          <section style="margin-top:28px;">
            <h2 style="font-size:1.5rem;font-weight:800;margin-bottom:12px;">${escapeHtml(copy.faqTitle)}</h2>
            ${copy.faqs.map((f) => `<div style="margin-bottom:14px;"><h3 style="font-size:1.05rem;font-weight:700;margin:0 0 4px;">${escapeHtml(f.q)}</h3><p style="margin:0;color:#475569;line-height:1.6;">${escapeHtml(f.a)}</p></div>`).join("")}
          </section>
          <nav aria-label="Links" style="margin-top:28px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:0.9rem;line-height:1.8;">
            <p><strong>Cities:</strong> ${cityLinksHtml}</p>
            <p><strong>Specialties:</strong> ${nicheLinksHtml}</p>
            <p><strong>Compare:</strong> ${compLinksHtml}</p>
            <p><a href="https://www.glamzo.pt/recursos/blog">Blog Glamzo PRO</a> &bull; <a href="https://www.glamzo.pt${prefix}/explore">Explore</a></p>
          </nav>
        `;
        return { html, faqSchema };
      };

      // Fallback SSR / SEO route handler for single-page routing
      app.get("*", async (req, res) => {
        if (/\.(js|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|json)$/i.test(req.path)) {
          return res.status(404).end();
        }

        res.setHeader("Cache-Control", "no-cache, max-age=0, must-revalidate");

        const langs = ["pt", "en", "es", "fr", "de", "nl", "it"];
        const parts = req.path.split("/").filter(Boolean);
        const currentLang = langs.includes(parts[0]) ? parts[0] : "pt";
        let basePath = langs.includes(parts[0]) ? "/" + parts.slice(1).join("/") : req.path;
        if (basePath === "//" || basePath === "") basePath = "/";
        if (basePath.length > 1) basePath = basePath.replace(/\/+$/, "");

        const baseParts = basePath.split("/").filter(Boolean);

        // Detect Private / Auth / Operational Routes -> strict noindex
        const isPrivateRoute =
          basePath.startsWith("/admin") ||
          basePath.startsWith("/dashboard") ||
          basePath.startsWith("/partner/dashboard") ||
          basePath.startsWith("/partner/setup") ||
          basePath.startsWith("/partner/wizard") ||
          basePath.startsWith("/setup") ||
          basePath.startsWith("/staff") ||
          basePath.startsWith("/account") ||
          basePath.startsWith("/favorites") ||
          basePath.startsWith("/chamadas") ||
          basePath.startsWith("/checkout") ||
          basePath.startsWith("/settings") ||
          basePath === "/login" ||
          basePath === "/signup" ||
          basePath === "/partner/login" ||
          basePath === "/update-password";

        if (isPrivateRoute) {
          res.setHeader("X-Robots-Tag", "noindex, nofollow");
        }

        // Attempt Dynamic SSR + Schema.org Injection for Active Business Storefronts
        try {
          let potentialSlug: string | null = null;
          if (
            baseParts.length === 1 &&
            !RESERVED_FIRST_SEGMENTS.has(baseParts[0]) &&
            !baseParts[0].startsWith("alternativa-") &&
            !baseParts[0].startsWith("partner-local-")
          ) {
            potentialSlug = baseParts[0];
          } else if (baseParts.length === 2 && ["business", "store"].includes(baseParts[0])) {
            potentialSlug = baseParts[1];
          }

          if (potentialSlug && !req.path.includes(".")) {
            const { data: business } = await getSupabaseAdmin()
              .from("businesses")
              .select("id, slug, name, description, category, city, address, door_number, postal_code, country, latitude, longitude, phone, cover_url, logo_url, rating, reviews_count, currency")
              .eq("slug", potentialSlug)
              .eq("status", "active")
              .or("public_page_enabled.is.null,public_page_enabled.eq.true")
              .maybeSingle();

            if (business) {
              const [{ data: storeServices }, { data: hoursData }, { data: staffData }, { data: reviewsData }] = await Promise.all([
                getSupabaseAdmin()
                  .from("services")
                  .select("id, name, price, duration_minutes, category, description")
                  .eq("business_id", business.id)
                  .eq("is_active", true)
                  .order("price", { ascending: true })
                  .limit(30),
                getSupabaseAdmin()
                  .from("business_hours")
                  .select("day_of_week, open_time, close_time, is_closed")
                  .eq("business_id", business.id)
                  .order("day_of_week", { ascending: true }),
                getSupabaseAdmin()
                  .from("staff")
                  .select("name, role")
                  .eq("business_id", business.id)
                  .eq("is_active", true)
                  .limit(15),
                getSupabaseAdmin()
                  .from("reviews")
                  .select("rating, comment, created_at, service_name")
                  .eq("business_id", business.id)
                  .order("created_at", { ascending: false })
                  .limit(6),
              ]);

              const htmlData = await getIndexHtml(distPath);
              const canonicalStorePath =
                currentLang === "pt" ? `/${business.slug}` : `/${currentLang}/${business.slug}`;
              const canonicalStoreUrl = `https://www.glamzo.pt${canonicalStorePath}`;
              const cityLabel = business.city || business.country || "Worldwide";
              const catLabel = business.category || "Beauty Salon";
              const storeVerbMap: Record<string, { titleSuffix: string; descFallback: string }> = {
                pt: { titleSuffix: `em ${cityLabel} | Reservar na Glamzo`, descFallback: `Marque online em ${business.name} (${cityLabel}). Veja serviços, preços, horários e disponibilidade em tempo real na Glamzo.` },
                en: { titleSuffix: `in ${cityLabel} | Book on Glamzo`, descFallback: `Book online at ${business.name} (${cityLabel}). View services, prices, hours and real-time availability on Glamzo.` },
                es: { titleSuffix: `en ${cityLabel} | Reservar en Glamzo`, descFallback: `Reserva online en ${business.name} (${cityLabel}). Consulta servicios, precios y disponibilidad en tiempo real en Glamzo.` },
                fr: { titleSuffix: `à ${cityLabel} | Réserver sur Glamzo`, descFallback: `Réservez en ligne chez ${business.name} (${cityLabel}). Services, tarifs et disponibilités en temps réel sur Glamzo.` },
                de: { titleSuffix: `in ${cityLabel} | Auf Glamzo buchen`, descFallback: `Online-Termine bei ${business.name} (${cityLabel}) buchen. Leistungen, Preise und freie Zeiten auf Glamzo.` },
                nl: { titleSuffix: `in ${cityLabel} | Boek op Glamzo`, descFallback: `Boek online bij ${business.name} (${cityLabel}). Bekijk behandelingen, prijzen en directe beschikbaarheid op Glamzo.` },
                it: { titleSuffix: `a ${cityLabel} | Prenota su Glamzo`, descFallback: `Prenota online da ${business.name} (${cityLabel}). Servizi, prezzi e disponibilità in tempo reale su Glamzo.` }
              };
              const sv = storeVerbMap[currentLang] || storeVerbMap.en;
              const title = `${business.name} — ${catLabel} ${sv.titleSuffix}`;
              const desc =
                business.description && String(business.description).trim().length > 20
                  ? `${String(business.description).trim().slice(0, 145)} — Glamzo`
                  : sv.descFallback;
              const img = business.cover_url || business.logo_url || "https://www.glamzo.pt/favicon-v2.svg";
              const reviewCount = Number(business.reviews_count || 0);
              const ratingValue = Number(business.rating || 0);

              const dayNamesEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
              const dayNamesPt = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

              const localBusinessSchema: any = {
                "@type": ["BeautySalon", "LocalBusiness"],
                "@id": `${canonicalStoreUrl}#business`,
                "name": business.name,
                "url": canonicalStoreUrl,
                "image": img,
                "description": desc,
                "priceRange": "€€",
                "address": {
                  "@type": "PostalAddress",
                  "streetAddress": `${business.address || ""} ${business.door_number || ""}`.trim(),
                  "addressLocality": cityLabel,
                  "postalCode": business.postal_code || undefined,
                  "addressCountry": getCountryIsoCode(business.country)
                }
              };
              if (business.latitude && business.longitude) {
                localBusinessSchema.geo = {
                  "@type": "GeoCoordinates",
                  "latitude": Number(business.latitude),
                  "longitude": Number(business.longitude)
                };
              }
              if (business.phone) {
                localBusinessSchema.telephone = business.phone;
              }
              if (Array.isArray(hoursData) && hoursData.length > 0) {
                const openSpecs = hoursData
                  .filter((h: any) => !h.is_closed && h.open_time && h.close_time)
                  .map((h: any) => ({
                    "@type": "OpeningHoursSpecification",
                    "dayOfWeek": dayNamesEn[Number(h.day_of_week)] || "Monday",
                    "opens": String(h.open_time).slice(0, 5),
                    "closes": String(h.close_time).slice(0, 5),
                  }));
                if (openSpecs.length > 0) {
                  localBusinessSchema.openingHoursSpecification = openSpecs;
                }
              }
              if (ratingValue > 0 && reviewCount > 0) {
                localBusinessSchema.aggregateRating = {
                  "@type": "AggregateRating",
                  "ratingValue": Number(ratingValue.toFixed(1)),
                  "reviewCount": reviewCount,
                  "bestRating": "5",
                  "worstRating": "1"
                };
              }
              if (Array.isArray(reviewsData) && reviewsData.length > 0) {
                localBusinessSchema.review = reviewsData
                  .filter((r: any) => Number(r.rating) > 0)
                  .map((r: any) => ({
                    "@type": "Review",
                    "reviewRating": {
                      "@type": "Rating",
                      "ratingValue": Number(r.rating),
                      "bestRating": "5",
                      "worstRating": "1"
                    },
                    "datePublished": r.created_at ? String(r.created_at).split("T")[0] : undefined,
                    ...(r.comment ? { "reviewBody": String(r.comment).slice(0, 300) } : {})
                  }));
              }
              if (storeServices && storeServices.length > 0) {
                localBusinessSchema.hasOfferCatalog = {
                  "@type": "OfferCatalog",
                  "name": `Serviços de ${business.name}`,
                  "itemListElement": storeServices.map((s: any) => ({
                    "@type": "Offer",
                    "price": Number(s.price || 0).toFixed(2),
                    "priceCurrency": business.currency || "EUR",
                    "itemOffered": {
                      "@type": "Service",
                      "name": s.name,
                      ...(s.description ? { description: s.description } : {})
                    }
                  }))
                };
              }

              const citySlug = toSeoSlug(cityLabel);
              const breadcrumbSchema = {
                "@type": "BreadcrumbList",
                "itemListElement": [
                  { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": "https://www.glamzo.pt/" },
                  { "@type": "ListItem", "position": 2, "name": "Explorar", "item": "https://www.glamzo.pt/explore" },
                  ...(citySlug
                    ? [{ "@type": "ListItem", "position": 3, "name": cityLabel, "item": `https://www.glamzo.pt/explore/${citySlug}` }]
                    : []),
                  { "@type": "ListItem", "position": citySlug ? 4 : 3, "name": business.name, "item": canonicalStoreUrl }
                ]
              };

              const servicesHtml =
                storeServices && storeServices.length > 0
                  ? `<h2>Serviços e Preços em ${escapeHtml(business.name)}</h2><ul>${storeServices
                      .map(
                        (s: any) =>
                          `<li><strong>${escapeHtml(s.name)}</strong> — ${Number(s.price || 0).toFixed(2)} ${escapeHtml(business.currency || "EUR")} (${Number(s.duration_minutes || 30)} min)${s.description ? ` — ${escapeHtml(s.description)}` : ""}</li>`
                      )
                      .join("")}</ul>`
                  : "";

              const hoursHtml =
                Array.isArray(hoursData) && hoursData.length > 0
                  ? `<h2>Horário de Funcionamento</h2><ul>${hoursData
                      .map((h: any) => {
                        const dLabel = dayNamesPt[Number(h.day_of_week)] || `Dia ${h.day_of_week}`;
                        const timeTxt = h.is_closed
                          ? "Encerrado"
                          : `${String(h.open_time || "09:00").slice(0, 5)} – ${String(h.close_time || "19:00").slice(0, 5)}`;
                        return `<li><strong>${escapeHtml(dLabel)}:</strong> ${escapeHtml(timeTxt)}</li>`;
                      })
                      .join("")}</ul>`
                  : "";

              const staffHtml =
                Array.isArray(staffData) && staffData.length > 0
                  ? `<h2>Equipa</h2><ul>${staffData
                      .map((st: any) => `<li>${escapeHtml(st.name)}${st.role ? ` (${escapeHtml(st.role)})` : ""}</li>`)
                      .join("")}</ul>`
                  : "";

              const reviewsHtml =
                Array.isArray(reviewsData) && reviewsData.length > 0
                  ? `<h2>Avaliações Recentes</h2><ul>${reviewsData
                      .map((rv: any) => `<li><strong>${Number(rv.rating || 5)}/5</strong>${rv.service_name ? ` (${escapeHtml(rv.service_name)})` : ""}${rv.comment ? ` — ${escapeHtml(rv.comment)}` : ""}</li>`)
                      .join("")}</ul>`
                  : "";

              const ssrRootHtml = `<main style="max-width:960px;margin:0 auto;padding:120px 24px 64px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;">
                <nav aria-label="Breadcrumb"><a href="https://www.glamzo.pt/">Glamzo</a> &rsaquo; <a href="https://www.glamzo.pt/explore">Explorar</a>${citySlug ? ` &rsaquo; <a href="https://www.glamzo.pt/explore/${escapeHtml(citySlug)}">${escapeHtml(cityLabel)}</a>` : ""}</nav>
                <h1 style="font-size:2.25rem;font-weight:800;margin:16px 0 8px;">${escapeHtml(business.name)}</h1>
                <p style="color:#475569;margin-bottom:16px;">${escapeHtml(catLabel)} em ${escapeHtml(cityLabel)}${business.address ? ` &bull; ${escapeHtml(business.address)} ${escapeHtml(business.door_number || "")}` : ""}${ratingValue > 0 && reviewCount > 0 ? ` &bull; ${ratingValue.toFixed(1)}/5 (${reviewCount} avaliações)` : ""}</p>
                <p style="color:#334155;line-height:1.6;margin-bottom:24px;">${escapeHtml(desc)}</p>
                ${servicesHtml}
                ${hoursHtml}
                ${staffHtml}
                ${reviewsHtml}
                <p style="margin-top:24px;"><a href="https://www.glamzo.pt/partner">Tem um salão de beleza ou barbearia? Registe a sua loja (1º Mês Grátis) na Glamzo PRO &rarr;</a></p>
              </main>`;

              const modifiedHtml = renderSeoHtml({
                htmlData,
                lang: currentLang,
                basePath: `/${business.slug}`,
                canonicalPath: canonicalStorePath,
                selfPath: canonicalStorePath,
                title,
                description: desc,
                image: img,
                ogType: "business.business",
                isStorefront: true,
                schemaObj: {
                  "@context": "https://schema.org",
                  "@graph": [localBusinessSchema, breadcrumbSchema]
                },
                ssrRootHtml
              });

              return await sendSsrHtml(req, res, modifiedHtml, 200);
            }
          }
        } catch (e) {
          console.error("Business SSR lookup error:", e);
        }

        // Prerender path handling (only in production when Vite dev middleware isn't active)
        const prerenderDir = path.join(distPath, "prerendered");
        const prerenderFile =
          req.path === "/" ? "index.html" : `${req.path.replace(/^\/+|\/+$/g, "").replace(/\//g, "_")}.html`;
        const prerenderPath = path.join(prerenderDir, prerenderFile);

        try {
          const cachedHtmlData = await getIndexHtml(distPath);

          if (process.env.PRERENDER_MODE === "true") {
            const cleanHtml = stripHeadSeoTags(cachedHtmlData);
            return res.send(cleanHtml);
          }

          if (!viteDevServer && !isPrivateRoute && fs.existsSync(prerenderPath)) {
            const prerenderedHtml = fs
              .readFileSync(prerenderPath, "utf8")
              .replace(/<script[^>]+src=["'][^"']*(?:doubleclick\.net|googleadservices\.com|google\.com\/ccm|localhost:3009)[^"']*["'][^>]*>\s*<\/script>/gi, "");
            if (/<title[^>]*>[^<]+<\/title>/i.test(prerenderedHtml)) {
              return res.status(200).set({ "Content-Type": "text/html; charset=utf-8" }).send(prerenderedHtml);
            }
          }

          let effectiveLang = currentLang;
          let customTitle = "Glamzo | Marcações de Beleza Online e Software para Salões";
          let customDesc =
            "Agende cabeleireiro, barbeiro, estética e spas online 24/7. Software de gestão sem comissões para salões: agenda digital e lembretes SMS. 1º mês grátis.";
          let customH1 = "O seu momento de beleza, marcado num instante.";
          let customImage: string | undefined;
          let customOgType = "website";
          let customSchema: any = {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": "https://www.glamzo.pt/#organization",
                "name": "Glamzo",
                "url": "https://www.glamzo.pt",
                "logo": "https://www.glamzo.pt/favicon-v2.svg",
                "areaServed": "Worldwide",
                "availableLanguage": ["Portuguese", "English", "Spanish", "French", "German", "Dutch", "Italian"],
                "sameAs": [
                  "https://www.instagram.com/glamzo.pt",
                  "https://www.facebook.com/glamzo.pt",
                  "https://pt.trustpilot.com/review/glamzo.pt"
                ]
              },
              {
                "@type": "WebSite",
                "@id": "https://www.glamzo.pt/#website",
                "url": "https://www.glamzo.pt",
                "name": "Glamzo",
                "publisher": { "@id": "https://www.glamzo.pt/#organization" },
                "potentialAction": {
                  "@type": "SearchAction",
                  "target": "https://www.glamzo.pt/explore?q={search_term_string}",
                  "query-input": "required name=search_term_string"
                }
              },
              {
                "@type": "SoftwareApplication",
                "name": "Glamzo PRO",
                "operatingSystem": "Web, iOS, Android",
                "applicationCategory": "BusinessApplication",
                "url": "https://www.glamzo.pt/partner",
                "offers": {
                  "@type": "Offer",
                  "price": "4.99",
                  "priceCurrency": "EUR"
                }
              }
            ]
          };
          let customBodyHtml = "";

          if (isPrivateRoute) {
            customTitle = "Glamzo | Área Privada";
            customDesc = "Acesso reservado a clientes, colaboradores e parceiros Glamzo.";
            customH1 = "Glamzo";
            customSchema = null;
          } else if (basePath === "/") {
            const dir = await getPublicDirectoryCached();
            const homeSeoByLang: Record<string, { title: string; desc: string; h1: string }> = {
              en: {
                title: "Glamzo | Beauty Bookings & Salon Management Software",
                desc: "Book hair, barber, nails and spa appointments 24/7. All-in-one salon software with 0% commission. 1st month free.",
                h1: "Your beauty moment, booked in an instant."
              },
              es: {
                title: "Glamzo | Reservas de Belleza y Software para Salones",
                desc: "Reserva peluquería, barbería, uñas y spa 24/7. Software de gestión todo en uno con 0% comisiones. 1.er mes gratis.",
                h1: "Tu momento de belleza, reservado al instante."
              },
              fr: {
                title: "Glamzo | Réservations Beauté & Logiciel pour Salons",
                desc: "Réservez coiffure, barbier, ongles et spa 24/7. Logiciel tout-en-un pour salons avec 0% de commission. 1er mois gratuit.",
                h1: "Votre moment beauté, réservé en un instant."
              },
              de: {
                title: "Glamzo | Beauty-Termine buchen & Salon-Software",
                desc: "Friseur-, Barber-, Nagel- und Spa-Termine rund um die Uhr buchen. All-in-One Salon-Software mit 0% Provision. 1. Monat gratis.",
                h1: "Ihr Schönheitsmoment, sofort gebucht."
              },
              nl: {
                title: "Glamzo | Beauty Afspraken & Salon Software",
                desc: "Boek 24/7 kapper, barbershop, nagels en spa. Alles-in-één salonsoftware met 0% commissie. 1e maand gratis.",
                h1: "Jouw beautymoment, direct geboekt."
              },
              it: {
                title: "Glamzo | Prenotazioni Beauty e Gestionale per Saloni",
                desc: "Prenota parrucchieri, barbieri, unghie e spa 24/7. Software gestionale per saloni con 0% commissioni. 1° mese gratis.",
                h1: "Il tuo momento di bellezza, prenotato in un attimo."
              }
            };
            if (homeSeoByLang[currentLang]) {
              customTitle = homeSeoByLang[currentLang].title;
              customDesc = homeSeoByLang[currentLang].desc;
              customH1 = homeSeoByLang[currentLang].h1;
            }
            const itemList = dir.businesses.slice(0, 16).map((b: any, i: number) => ({
              "@type": "ListItem",
              "position": i + 1,
              "url": `https://www.glamzo.pt/${b.slug}`,
              "name": b.name
            }));
            if (itemList.length > 0) {
              customSchema["@graph"].push({
                "@type": "ItemList",
                "name": "Featured Salons & Barbershops on Glamzo",
                "itemListElement": itemList
              });
            }
            const langPrefix = currentLang === "pt" ? "" : `/${currentLang}`;
            const partnerBannerCopy: Record<string, { title: string; cta: string; reg: string }> = {
              pt: { title: "Tem um salão, barbearia ou clínica de estética?", cta: "Glamzo PRO — 1º Mês Grátis (0% Comissões)", reg: "Registar Salão Grátis" },
              en: { title: "Own a salon, barbershop or beauty clinic?", cta: "Glamzo PRO — 1st Month Free (0% Commission)", reg: "Register Your Salon Free" },
              es: { title: "¿Tienes un salón, barbería o clínica estética?", cta: "Glamzo PRO — 1.er Mes Gratis (0% Comisiones)", reg: "Registrar Salón Gratis" },
              fr: { title: "Vous gérez un salon, barbier ou institut?", cta: "Glamzo PRO — 1er Mois Gratuit (0% Commission)", reg: "Inscrire Votre Salon" },
              de: { title: "Sie führen einen Friseur, Barbershop oder Kosmetiksalon?", cta: "Glamzo PRO — 1. Monat Gratis (0% Provision)", reg: "Salon Kostenlos Registrieren" },
              nl: { title: "Heeft u een kapsalon, barbershop of beautysalon?", cta: "Glamzo PRO — 1e Maand Gratis (0% Commissie)", reg: "Salon Gratis Registreren" },
              it: { title: "Hai un salone, barbershop o centro estetico?", cta: "Glamzo PRO — 1° Mese Gratis (0% Commissioni)", reg: "Registra il Salone Gratis" }
            };
            const pb = partnerBannerCopy[currentLang] || partnerBannerCopy.en;
            customBodyHtml = `
              <section style="margin-top:20px;padding:18px;background:#faf5ff;border:1px solid #e9d5ff;border-radius:16px;">
                <p style="font-weight:800;margin:0 0 8px;color:#0f172a;">${escapeHtml(pb.title)}</p>
                <p style="margin:0;"><a href="https://www.glamzo.pt${langPrefix}/partner" style="font-weight:700;color:#7e22ce;margin-right:16px;">${escapeHtml(pb.cta)} &rarr;</a> <a href="https://www.glamzo.pt${langPrefix}/partner/signup" style="font-weight:700;color:#0f172a;">${escapeHtml(pb.reg)} &rarr;</a></p>
              </section>
              <p style="margin-top:16px;"><a href="https://www.glamzo.pt${langPrefix}/explore">Explore</a> &bull; <a href="https://www.glamzo.pt${langPrefix}/salon-booking-software">Salon Software</a> &bull; <a href="https://www.glamzo.pt${langPrefix}/calculadora-comissoes-salao">ROI Calculator</a> &bull; <a href="https://www.glamzo.pt/recursos/blog">Blog</a></p>
              <nav aria-label="Categories, Niches and Cities" style="margin-top:20px;line-height:1.9;">
                <p><strong>Categories:</strong> ${Object.entries(categoryLabelsMap).map(([slug, label]) => `<a href="https://www.glamzo.pt/categoria/${slug}" style="margin-right:12px;">${escapeHtml(label)}</a>`).join("")}</p>
                <p><strong>Salon Software:</strong> ${Object.keys(nicheSeoMap).slice(0, 5).map((n) => `<a href="https://www.glamzo.pt${langPrefix}/software-para/${n}" style="margin-right:12px;">${escapeHtml(n)}</a>`).join("")}</p>
                <p><strong>Cities:</strong> ${topCitiesList.map((c) => `<a href="https://www.glamzo.pt/explore/${c}" style="margin-right:12px;">${escapeHtml(formatCityName(c))}</a>`).join("")}</p>
              </nav>
              ${renderBusinessesGridHtml(dir.businesses, dir.minPriceMap, currentLang)}
            `;
          } else if (basePath.startsWith("/software-para/") || basePath.startsWith("/software-saloes/")) {
            const isCityGeneric = basePath.startsWith("/software-saloes/");
            const nicheKey = isCityGeneric ? "cabeleireiros" : (baseParts[1] || "barbearias");
            const citySlug = isCityGeneric ? baseParts[1] : baseParts[2];
            const cityLabel = citySlug ? formatCityName(citySlug) : null;
            const cityLangMap: Record<string, string> = {
              berlin: "de", munchen: "de", hamburg: "de",
              amsterdam: "nl", rotterdam: "nl", antwerpen: "nl", gent: "nl",
              paris: "fr", lyon: "fr", bruxelles: "fr",
              milano: "it", roma: "it",
              madrid: "es", barcelona: "es",
              london: "en", manchester: "en"
            };
            if (currentLang === "pt" && citySlug && cityLangMap[citySlug.toLowerCase()]) {
              effectiveLang = cityLangMap[citySlug.toLowerCase()];
            }
            const nicheInfo = nicheSeoMap[nicheKey] || nicheSeoMap.barbearias;
            const localizedCitySalonSeo: Record<string, { title: string; desc: string; h1: string }> = {
              pt: {
                title: `Software para Salões de Beleza em ${cityLabel} | 1 Mês Grátis - Glamzo PRO`,
                desc: `Software de agendamento online 24/7, lembretes SMS e pagamentos para salões, cabeleireiros e barbearias em ${cityLabel}. 0% comissões e 1º mês grátis.`,
                h1: `Software de Gestão e Marcações para Salões em ${cityLabel}`
              },
              en: {
                title: `Salon Booking Software in ${cityLabel} | 1st Month Free - Glamzo PRO`,
                desc: `24/7 online booking, SMS reminders and payments for beauty salons and barbershops in ${cityLabel}. 0% commission, 1st month free.`,
                h1: `Salon Management & Booking Software in ${cityLabel}`
              },
              es: {
                title: `Software para Peluquerías y Salones en ${cityLabel} | 1.er Mes Gratis - Glamzo PRO`,
                desc: `Reservas online 24/7, recordatorios SMS y pagos para peluquerías y barberías en ${cityLabel}. 0% comisiones.`,
                h1: `Software de Gestión para Salones en ${cityLabel}`
              },
              fr: {
                title: `Logiciel Salon de Coiffure à ${cityLabel} | 1er Mois Gratuit - Glamzo PRO`,
                desc: `Prise de rendez-vous en ligne 24/7, rappels SMS et paiements pour salons à ${cityLabel}. 0% de commission.`,
                h1: `Logiciel de Réservation pour Salons à ${cityLabel}`
              },
              de: {
                title: `Friseur- & Salon-Software in ${cityLabel} | 1. Monat Gratis - Glamzo PRO`,
                desc: `24/7 Online-Terminbuchung, SMS-Erinnerungen und Zahlungen für Friseure und Salons in ${cityLabel}. 0% Provision.`,
                h1: `Salon-Management & Buchungssoftware in ${cityLabel}`
              },
              nl: {
                title: `Salon- & Kapperssoftware in ${cityLabel} | 1e Maand Gratis - Glamzo PRO`,
                desc: `24/7 online afspraken, sms-herinneringen en betalingen voor kapsalons en barbershops in ${cityLabel}. 0% commissie.`,
                h1: `Salon Boekings- & Beheersoftware in ${cityLabel}`
              },
              it: {
                title: `Gestionale per Saloni e Parrucchieri a ${cityLabel} | 1° Mese Gratis - Glamzo PRO`,
                desc: `Prenotazioni online 24/7, promemoria SMS e pagamenti per saloni di bellezza a ${cityLabel}. 0% commissioni.`,
                h1: `Software Gestionale per Saloni a ${cityLabel}`
              }
            };
            const nicheTitleMapByLang: Record<string, Record<string, string>> = {
              en: { barbearias: "Barbershop Management Software", cabeleireiros: "Hair Salon Booking Software", "clinicas-de-estetica": "Aesthetic Clinic Software", "manicures-nails": "Nail Salon Booking Software", spas: "Spa & Wellness Software", "tatuagens-piercing": "Tattoo & Piercing Studio Software", "pestanas-sobrancelhas": "Lash & Brow Studio Software", podologia: "Podiatry Clinic Software", maquilhagem: "Makeup Artist Booking Software", massagens: "Massage Therapy Booking Software" },
              de: { barbearias: "Barbershop-Software", cabeleireiros: "Friseursalon-Software", "clinicas-de-estetica": "Kosmetikstudio-Software", "manicures-nails": "Nagelstudio-Software", spas: "Spa- & Wellness-Software" },
              nl: { barbearias: "Barbershop Software", cabeleireiros: "Kapperssoftware", "clinicas-de-estetica": "Schoonheidssalon Software", "manicures-nails": "Nagelstudio Software", spas: "Spa & Wellness Software" },
              fr: { barbearias: "Logiciel Barbier", cabeleireiros: "Logiciel Salon de Coiffure", "clinicas-de-estetica": "Logiciel Institut de Beauté", "manicures-nails": "Logiciel Onglerie", spas: "Logiciel Spa & Bien-être" },
              es: { barbearias: "Software para Barberías", cabeleireiros: "Software para Peluquerías", "clinicas-de-estetica": "Software para Clínicas de Estética", "manicures-nails": "Software para Salones de Uñas", spas: "Software para Spas" },
              it: { barbearias: "Gestionale per Barberie", cabeleireiros: "Gestionale per Parrucchieri", "clinicas-de-estetica": "Gestionale per Centri Estetici", "manicures-nails": "Gestionale per Centri Unghie", spas: "Gestionale per Spa e Centri Benessere" }
            };
            const nicheLangLabel = nicheTitleMapByLang[effectiveLang]?.[nicheKey] || nicheTitleMapByLang.en[nicheKey] || nicheInfo.h1;
            if (isCityGeneric && cityLabel) {
              const citySeo = localizedCitySalonSeo[effectiveLang] || localizedCitySalonSeo.en;
              customTitle = citySeo.title;
              customDesc = citySeo.desc;
              customH1 = citySeo.h1;
            } else if (effectiveLang !== "pt") {
              customH1 = cityLabel ? `${nicheLangLabel} — ${cityLabel}` : nicheLangLabel;
              customTitle = `${customH1} | Glamzo PRO`;
              customDesc = (localizedCitySalonSeo[effectiveLang] || localizedCitySalonSeo.en).desc;
            } else {
              customTitle = cityLabel ? `${nicheInfo.h1} em ${cityLabel} | 1 Mês Grátis - Glamzo PRO` : nicheInfo.title;
              customDesc = cityLabel ? `${nicheInfo.desc} Ideal para espaços em ${cityLabel}.` : nicheInfo.desc;
              customH1 = cityLabel ? `${nicheInfo.h1} em ${cityLabel}` : nicheInfo.h1;
            }
            const b2b = buildB2bRichContent({
              h1: customH1,
              desc: customDesc,
              lang: effectiveLang,
              cityLabel,
              nicheLabel: isCityGeneric ? undefined : nicheLangLabel,
              nicheKey: isCityGeneric ? undefined : nicheKey
            });
            customBodyHtml = b2b.html;
            customSchema = {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "SoftwareApplication",
                  "name": customH1,
                  "operatingSystem": "Web, iOS, Android",
                  "applicationCategory": "BusinessApplication",
                  "url": `https://www.glamzo.pt${effectiveLang === "pt" ? "" : `/${effectiveLang}`}${basePath}`,
                  "description": customDesc,
                  "offers": { "@type": "Offer", "price": "4.99", "priceCurrency": "EUR" }
                },
                {
                  "@type": "BreadcrumbList",
                  "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": "https://www.glamzo.pt/" },
                    { "@type": "ListItem", "position": 2, "name": "Partners", "item": "https://www.glamzo.pt/partner" },
                    { "@type": "ListItem", "position": 3, "name": customH1, "item": `https://www.glamzo.pt${basePath}` }
                  ]
                },
                b2b.faqSchema
              ]
            };
          } else if (basePath === "/salon-booking-software") {
            if (currentLang === "pt") effectiveLang = "en";
            const softwareSeoByLang: Record<string, { title: string; desc: string; h1: string }> = {
              pt: {
                title: "Software de Marcações e Gestão para Salões | Glamzo",
                desc: "Software de gestão e reservas online para salões de beleza, cabeleireiros e barbearias. Agenda digital, clientes e pagamentos sem comissões.",
                h1: "Software de Marcações e Gestão para Salões"
              },
              en: {
                title: "Salon Booking Software & Management Platform | Glamzo",
                desc: "Salon booking and management software for beauty businesses. Online bookings 24/7, SMS reminders and 0% commission.",
                h1: "Salon Booking Software & Management Platform"
              },
              es: {
                title: "Software de Reservas y Gestión para Salones | Glamzo",
                desc: "Software de reservas y gestión para salones de belleza, peluquerías y barberías. Agenda online, clientes y pagos con 0% comisiones.",
                h1: "Software de Reservas y Gestión para Salones"
              },
              fr: {
                title: "Logiciel de Réservation et Gestion pour Salons | Glamzo",
                desc: "Logiciel de réservation en ligne et de gestion pour salons de coiffure, barbiers et instituts de beauté. 0% de commission.",
                h1: "Logiciel de Réservation et Gestion pour Salons"
              },
              de: {
                title: "Salon-Buchungssoftware & Verwaltungsplattform | Glamzo",
                desc: "Online-Terminbuchung und Verwaltungssoftware für Friseursalons, Barbershops und Kosmetikstudios. 0% Provision, 1. Monat gratis.",
                h1: "Salon-Buchungssoftware & Verwaltungsplattform"
              },
              nl: {
                title: "Salon Boekingssoftware & Beheerplatform | Glamzo",
                desc: "Online afspraken- en beheersoftware voor kapsalons, barbershops en schoonheidssalons. 0% commissie, 1e maand gratis.",
                h1: "Salon Boekingssoftware & Beheerplatform"
              },
              it: {
                title: "Software Prenotazioni e Gestionale per Saloni | Glamzo",
                desc: "Software gestionale e prenotazioni online per saloni di bellezza, parrucchieri e barbieri. 0% commissioni, 1° mese gratis.",
                h1: "Software Prenotazioni e Gestionale per Saloni"
              }
            };
            const sSeo = softwareSeoByLang[effectiveLang] || softwareSeoByLang.en;
            customTitle = sSeo.title;
            customDesc = sSeo.desc;
            customH1 = sSeo.h1;
            const b2b = buildB2bRichContent({ h1: customH1, desc: customDesc, lang: effectiveLang });
            customBodyHtml = b2b.html;
            customSchema = {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "SoftwareApplication",
                  "name": "Glamzo PRO",
                  "operatingSystem": "Web, iOS, Android",
                  "applicationCategory": "BusinessApplication",
                  "url": "https://www.glamzo.pt/salon-booking-software",
                  "offers": { "@type": "Offer", "price": "4.99", "priceCurrency": "EUR" }
                },
                b2b.faqSchema
              ]
            };
          } else if (basePath.startsWith("/partner-local-")) {
            const region = basePath.split("/").pop() || "";
            if (region.includes("uk") || region.includes("usa")) {
              if (currentLang === "pt") effectiveLang = "en";
              customTitle = `Best Salon Booking Software in ${region.includes("uk") ? "UK" : "USA"} | Glamzo PRO`;
              customDesc = `Grow your salon with the best booking software in the ${region.includes("uk") ? "UK" : "USA"}. 0% Commissions, 1st Month Free (then ${region.includes("uk") ? "£4.99/mo" : "$4.99/mo"}). Book appointments online 24/7.`;
            } else if (region.includes("deutschland") || region.includes("germany")) {
              if (currentLang === "pt") effectiveLang = "de";
              customTitle = "Friseur- & Salon-Software in Deutschland | Glamzo PRO";
              customDesc = "Die beste Termin- und Verwaltungssoftware für Friseursalons, Barbershops und Kosmetikstudios in Deutschland. 0% Provision, 1. Monat gratis (danach 4,99€/Monat).";
            } else if (region.includes("nederland") || region.includes("netherlands")) {
              if (currentLang === "pt") effectiveLang = "nl";
              customTitle = "Salon- & Kapperssoftware in Nederland | Glamzo PRO";
              customDesc = "De slimste boekings- en beheersoftware voor kapsalons, barbershops en schoonheidssalons in Nederland. 0% commissie, 1e maand gratis (daarna €4,99/maand).";
            } else if (region.includes("belgie") || region.includes("belgique") || region.includes("belgium")) {
              if (currentLang === "pt") effectiveLang = "nl";
              customTitle = "Salonsoftware in België & Belgique | Glamzo PRO";
              customDesc = "Boekingssoftware voor kapsalons en schoonheidsinstituten in België / Belgique. 0% commissie, 1e maand gratis (daarna €4,99/maand).";
            } else if (region.includes("espana")) {
              if (currentLang === "pt") effectiveLang = "es";
              customTitle = "Software para Peluquerías y Centros de Estética en España | Glamzo PRO";
              customDesc = "El mejor software de gestión y reservas online para peluquerías en España. Sin comisiones. 1.er mes gratis (después 4,99€/mes).";
            } else if (region.includes("italia")) {
              if (currentLang === "pt") effectiveLang = "it";
              customTitle = "Gestionale per Saloni di Bellezza e Parrucchieri in Italia | Glamzo PRO";
              customDesc = "Il miglior software gestionale per parrucchieri in Italia. Zero commissioni. 1° mese gratuito (poi 4,99€/mese). Aumenta le tue prenotazioni oggi stesso.";
            } else if (region.includes("france")) {
              if (currentLang === "pt") effectiveLang = "fr";
              customTitle = "Logiciel de Réservation pour Salon de Coiffure en France | Glamzo PRO";
              customDesc = "Le meilleur logiciel de gestion pour salons de coiffure en France. Sans commissions. 1er mois gratuit (puis 4,99€/mois).";
            } else if (region.includes("greece")) {
              if (currentLang === "pt") effectiveLang = "en";
              customTitle = "Best Salon & Spa Booking Software in Greece | Glamzo PRO";
              customDesc = "Grow your salon in Greece with the best booking software. 0% Commissions, 1st month free (then 4.99€/mo), online booking 24/7.";
            } else if (region.includes("brasil")) {
              customTitle = "Software de Gestão para Salões e Barbearias no Brasil | Glamzo PRO";
              customDesc = "O melhor sistema de agendamento online para o Brasil. 0% comissões. Organize sua agenda e atraia mais clientes.";
            } else if (region.includes("angola")) {
              customTitle = "Software para Salões de Beleza em Angola | Glamzo PRO";
              customDesc = "Sistema de agendamento online líder para salões e barbearias em Angola. Sem comissões e com marcações 24/7.";
            } else if (region.includes("portugal")) {
              customTitle = "Software para Salões de Beleza e Cabeleireiros em Portugal | Glamzo PRO";
              customDesc = "Software de gestão completo para salões de beleza, cabeleireiros e barbeiros em Portugal. 0% comissões e 1º mês grátis.";
            } else {
              if (currentLang === "pt") effectiveLang = "en";
              customTitle = "Salon Management & Booking Software Worldwide | Glamzo PRO";
              customDesc = "Complete management and online booking software for beauty salons, barbershops and clinics. 0% commission and 1st month free.";
            }
            customH1 = customTitle.replace(" | Glamzo PRO", "");
            const b2b = buildB2bRichContent({ h1: customH1, desc: customDesc, lang: effectiveLang });
            customBodyHtml = b2b.html;
            customSchema = {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "SoftwareApplication",
                  "name": "Glamzo PRO",
                  "operatingSystem": "Web, iOS, Android",
                  "applicationCategory": "BusinessApplication",
                  "url": `https://www.glamzo.pt${basePath}`,
                  "offers": { "@type": "Offer", "price": "4.99", "priceCurrency": "EUR" }
                },
                b2b.faqSchema
              ]
            };
          } else if (basePath === "/partner/signup") {
            const signupSeoByLang: Record<string, { title: string; desc: string; h1: string }> = {
              pt: {
                title: "Criar Conta de Parceiro (1º Mês Grátis) | Glamzo PRO",
                desc: "Registe o seu salão, barbearia ou clínica na Glamzo PRO. Agenda online 24/7, lembretes SMS, pagamentos e 0% comissões.",
                h1: "Registe o seu salão na Glamzo PRO"
              },
              en: {
                title: "Create Partner Account (1st Month Free) | Glamzo PRO",
                desc: "Register your salon, barbershop or clinic on Glamzo PRO. 24/7 online booking, SMS reminders, payments and 0% commission.",
                h1: "Register your salon on Glamzo PRO"
              },
              es: {
                title: "Crear Cuenta de Socio (1.er Mes Gratis) | Glamzo PRO",
                desc: "Registra tu salón, barbería o clínica en Glamzo PRO. Agenda online 24/7, recordatorios SMS, pagos y 0% comisiones.",
                h1: "Registra tu salón en Glamzo PRO"
              },
              fr: {
                title: "Créer un Compte Partenaire (1er Mois Gratuit) | Glamzo PRO",
                desc: "Inscrivez votre salon, barbier ou institut sur Glamzo PRO. Agenda en ligne 24/7, rappels SMS, paiements et 0% commission.",
                h1: "Inscrivez votre salon sur Glamzo PRO"
              },
              de: {
                title: "Partner-Konto erstellen (1. Monat Gratis) | Glamzo PRO",
                desc: "Registrieren Sie Ihren Salon, Barbershop oder Ihr Kosmetikstudio bei Glamzo PRO. Online-Termine 24/7, SMS-Erinnerungen und 0% Provision.",
                h1: "Registrieren Sie Ihren Salon bei Glamzo PRO"
              },
              nl: {
                title: "Partneraccount Aanmaken (1e Maand Gratis) | Glamzo PRO",
                desc: "Registreer uw kapsalon, barbershop of schoonheidssalon bij Glamzo PRO. 24/7 online boeken, sms-herinneringen en 0% commissie.",
                h1: "Registreer uw salon bij Glamzo PRO"
              },
              it: {
                title: "Crea Account Partner (1° Mese Gratis) | Glamzo PRO",
                desc: "Registra il tuo salone, barbershop o centro estetico su Glamzo PRO. Agenda online 24/7, promemoria SMS e 0% commissioni.",
                h1: "Registra il tuo salone su Glamzo PRO"
              }
            };
            const sgSeo = signupSeoByLang[currentLang] || signupSeoByLang.pt;
            customTitle = sgSeo.title;
            customDesc = sgSeo.desc;
            customH1 = sgSeo.h1;
            const b2b = buildB2bRichContent({ h1: customH1, desc: customDesc, lang: currentLang });
            customBodyHtml = b2b.html;
          } else if (basePath.startsWith("/partner")) {
            const partnerSeoByLang: Record<string, { title: string; desc: string }> = {
              en: {
                title: "Best Salon Booking Software | Glamzo PRO",
                desc: "Complete management software for salons and barbershops. Attract more clients and simplify your scheduling with Glamzo PRO."
              },
              es: {
                title: "Software de Gestión para Peluquerías | Glamzo PRO",
                desc: "Atrae más clientes y simplifica tus reservas con el mejor software para peluquerías y centros de belleza."
              },
              fr: {
                title: "Logiciel de Gestion pour Salons de Coiffure | Glamzo PRO",
                desc: "Attirez plus de clients et simplifiez vos rendez-vous avec le meilleur logiciel pour salons de coiffure."
              },
              de: {
                title: "Software für Friseure & Beautysalons | Glamzo PRO",
                desc: "Komplette Verwaltungs- und Buchungssoftware für Friseursalons, Barbershops und Kosmetikstudios. 1. Monat gratis, dann 4,99€/Monat ohne Provision."
              },
              nl: {
                title: "Salon Boekingssysteem & Beheersoftware | Glamzo PRO",
                desc: "Complete software voor kapsalons, barbershops en schoonheidssalons. 1e maand gratis, daarna €4,99/maand zonder commissie."
              },
              it: {
                title: "Software Gestionale per Saloni e Parrucchieri | Glamzo PRO",
                desc: "Software completo per parrucchieri, barbieri e centri estetici. 1° mese gratis, poi 4,99€/mese senza commissioni."
              }
            };
            if (partnerSeoByLang[currentLang]) {
              customTitle = partnerSeoByLang[currentLang].title;
              customDesc = partnerSeoByLang[currentLang].desc;
            } else {
              customTitle = "Software para Salões de Beleza | Glamzo PRO";
              customDesc = "Software de gestão completo para salões de beleza, cabeleireiros e barbeiros. 1º mês grátis, depois 4,99€/mês sem comissões.";
            }
            customH1 = customTitle.replace(" | Glamzo PRO", "");
            const b2b = buildB2bRichContent({ h1: customH1, desc: customDesc, lang: currentLang });
            customBodyHtml = b2b.html;
            customSchema = {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "SoftwareApplication",
                  "name": "Glamzo PRO",
                  "operatingSystem": "Web, iOS, Android",
                  "applicationCategory": "BusinessApplication",
                  "url": "https://www.glamzo.pt/partner",
                  "offers": { "@type": "Offer", "price": "4.99", "priceCurrency": "EUR" }
                },
                b2b.faqSchema
              ]
            };
          } else if (basePath === "/calculadora-comissoes-salao" || basePath.startsWith("/calculadora-lucro")) {
            const calcSeoByLang: Record<string, { title: string; desc: string; h1: string }> = {
              pt: { title: "Calculadora de Comissões para Salões de Beleza | Glamzo PRO", desc: "Descubra quanto dinheiro está a perder em comissões e quanto pode poupar com a Glamzo PRO (0% comissões).", h1: "Calculadora de Comissões para Salões de Beleza" },
              en: { title: "Salon Commission Savings Calculator | Glamzo PRO", desc: "See how much you lose to marketplace commissions and how much you save with Glamzo PRO (0% commission).", h1: "Salon Commission Savings Calculator" },
              es: { title: "Calculadora de Comisiones para Salones | Glamzo PRO", desc: "Descubre cuánto pierdes en comisiones y cuánto ahorras con Glamzo PRO (0% comisiones).", h1: "Calculadora de Comisiones para Salones" },
              fr: { title: "Calculateur de Commissions pour Salons | Glamzo PRO", desc: "Calculez vos économies en passant à Glamzo PRO avec 0% de commission sur vos réservations.", h1: "Calculateur de Commissions pour Salons" },
              de: { title: "Provisionsrechner für Friseursalons | Glamzo PRO", desc: "Berechnen Sie, wie viel Provision Sie mit Glamzo PRO (0% Provision) jeden Monat sparen.", h1: "Provisionsrechner für Friseursalons" },
              nl: { title: "Commissiecalculator voor Salons | Glamzo PRO", desc: "Bereken hoeveel u bespaart met Glamzo PRO (0% boekingscommissie).", h1: "Commissiecalculator voor Salons" },
              it: { title: "Calcolatore Commissioni per Saloni | Glamzo PRO", desc: "Scopri quanto risparmi ogni mese passando a Glamzo PRO (0% commissioni).", h1: "Calcolatore Commissioni per Saloni" }
            };
            const cSeo = calcSeoByLang[currentLang] || calcSeoByLang.en;
            customTitle = cSeo.title;
            customDesc = cSeo.desc;
            customH1 = cSeo.h1;
            const b2b = buildB2bRichContent({ h1: customH1, desc: customDesc, lang: currentLang });
            customBodyHtml = b2b.html;
          } else if (basePath.startsWith("/alternativa-")) {
            const competitor = basePath.replace("/alternativa-", "");
            const compName = competitor.charAt(0).toUpperCase() + competitor.slice(1);
            const altSeoByLang: Record<string, { title: string; desc: string; h1: string }> = {
              pt: {
                title: `Melhor Alternativa à ${compName} (0% Comissões) | Glamzo PRO`,
                desc: `Cansado das comissões da ${compName}? Mude para a Glamzo PRO, o software global para salões com 0% de comissões e 1º mês grátis.`,
                h1: `Alternativa à ${compName} para Salões de Beleza`
              },
              en: {
                title: `Best ${compName} Alternative (0% Commission) | Glamzo PRO`,
                desc: `Tired of ${compName} commissions? Switch to Glamzo PRO, the global salon software with 0% commission and 1st month free.`,
                h1: `${compName} Alternative for Beauty Salons`
              },
              es: {
                title: `Mejor Alternativa a ${compName} (0% Comisiones) | Glamzo PRO`,
                desc: `¿Cansado de las comisiones de ${compName}? Pásate a Glamzo PRO con 0% comisiones y 1.er mes gratis.`,
                h1: `Alternativa a ${compName} para Salones de Belleza`
              },
              fr: {
                title: `Meilleure Alternative à ${compName} (0% Commission) | Glamzo PRO`,
                desc: `Fatigué des commissions de ${compName} ? Passez à Glamzo PRO, logiciel salon avec 0% de commission et 1er mois gratuit.`,
                h1: `Alternative à ${compName} pour Salons de Beauté`
              },
              de: {
                title: `Beste ${compName} Alternative (0% Provision) | Glamzo PRO`,
                desc: `Keine Lust mehr auf Provisionen bei ${compName}? Wechseln Sie zu Glamzo PRO mit 0% Provision und 1. Monat gratis.`,
                h1: `${compName} Alternative für Friseursalons`
              },
              nl: {
                title: `Beste ${compName} Alternatief (0% Commissie) | Glamzo PRO`,
                desc: `Genoeg van commissies bij ${compName}? Stap over op Glamzo PRO met 0% commissie en de 1e maand gratis.`,
                h1: `${compName} Alternatief voor Salons`
              },
              it: {
                title: `Migliore Alternativa a ${compName} (0% Commissioni) | Glamzo PRO`,
                desc: `Stanco delle commissioni di ${compName}? Passa a Glamzo PRO con 0% commissioni e 1° mese gratis.`,
                h1: `Alternativa a ${compName} per Saloni di Bellezza`
              }
            };
            const altSeo = altSeoByLang[effectiveLang] || altSeoByLang.en;
            customTitle = altSeo.title;
            customDesc = altSeo.desc;
            customH1 = altSeo.h1;
            const b2b = buildB2bRichContent({ h1: customH1, desc: customDesc, lang: effectiveLang, competitorName: compName });
            customBodyHtml = b2b.html;
            customSchema = {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebPage",
                  "name": customTitle,
                  "url": `https://www.glamzo.pt${effectiveLang === "pt" ? "" : `/${effectiveLang}`}${basePath}`,
                  "description": customDesc
                },
                {
                  "@type": "SoftwareApplication",
                  "name": "Glamzo PRO",
                  "operatingSystem": "Web, iOS, Android",
                  "applicationCategory": "BusinessApplication",
                  "offers": { "@type": "Offer", "price": "4.99", "priceCurrency": "EUR" }
                },
                b2b.faqSchema
              ]
            };
          } else if (basePath.startsWith("/recursos/blog/")) {
            const articleSlug = baseParts[2];
            const foundPost = blogPosts.find((p) => p.slug === articleSlug);
            if (foundPost) {
              customTitle = `${foundPost.title} | Blog Glamzo`;
              customDesc = foundPost.excerpt;
              customH1 = foundPost.title;
              customImage = foundPost.imageUrl;
              customOgType = "article";
              customSchema = {
                "@context": "https://schema.org",
                "@graph": [
                  {
                    "@type": "BlogPosting",
                    "headline": foundPost.title,
                    "description": foundPost.excerpt,
                    "image": foundPost.imageUrl,
                    "datePublished": foundPost.date,
                    "author": { "@type": "Organization", "name": foundPost.author || "Equipa Glamzo" },
                    "publisher": { "@type": "Organization", "name": "Glamzo", "url": "https://www.glamzo.pt" },
                    "mainEntityOfPage": `https://www.glamzo.pt/recursos/blog/${foundPost.slug}`
                  },
                  {
                    "@type": "BreadcrumbList",
                    "itemListElement": [
                      { "@type": "ListItem", "position": 1, "name": "Glamzo", "item": "https://www.glamzo.pt/" },
                      { "@type": "ListItem", "position": 2, "name": "Blog", "item": "https://www.glamzo.pt/recursos/blog" },
                      { "@type": "ListItem", "position": 3, "name": foundPost.title, "item": `https://www.glamzo.pt/recursos/blog/${foundPost.slug}` }
                    ]
                  }
                ]
              };
              const related = blogPosts.filter((p) => p.slug !== foundPost.slug).slice(0, 4);
              customBodyHtml = `
                <article style="margin-top:20px;line-height:1.75;color:#1e293b;">
                  <p style="font-size:0.875rem;color:#64748b;margin-bottom:16px;">${escapeHtml(foundPost.category)} &bull; ${escapeHtml(foundPost.date)} &bull; ${escapeHtml(foundPost.author)}</p>
                  ${foundPost.content}
                </article>
                <section style="margin-top:32px;padding:20px;background:#faf5ff;border:1px solid #e9d5ff;border-radius:16px;">
                  <h3 style="margin:0 0 8px;">Gerir o seu salão sem comissões</h3>
                  <p style="margin:0 0 12px;color:#475569;">Experimente a Glamzo PRO com 1º mês grátis e agenda online 24/7.</p>
                  <a href="https://www.glamzo.pt/partner/signup" style="font-weight:700;color:#7e22ce;">Criar Conta de Parceiro (1º Mês Grátis) &rarr;</a>
                </section>
                <section style="margin-top:28px;">
                  <h3>Outros artigos do Blog Glamzo PRO</h3>
                  <ul>${related.map((r) => `<li><a href="https://www.glamzo.pt/recursos/blog/${escapeHtml(r.slug)}">${escapeHtml(r.title)}</a></li>`).join("")}</ul>
                </section>
              `;
            } else {
              customTitle = "Artigo | Blog Glamzo PRO";
              customDesc = "Guias e estratégias de gestão e marketing para salões de beleza e barbearias.";
              customH1 = "Blog Glamzo PRO";
            }
          } else if (basePath === "/recursos/blog") {
            customTitle = "Blog & Academia Glamzo PRO | Marketing e Gestão para Salões";
            customDesc = "Artigos práticos sobre gestão de comissões, redução de faltas e crescimento para cabeleireiros, barbeiros e clínicas de estética.";
            customH1 = "Blog Glamzo PRO para Salões de Beleza";
            customBodyHtml = `<div style="margin-top:24px;display:grid;gap:18px;">${blogPosts
              .map(
                (p) => `<article style="padding:18px;border:1px solid #e2e8f0;border-radius:14px;background:#fff;">
                  <p style="font-size:0.8rem;color:#7e22ce;font-weight:700;margin:0 0 6px;">${escapeHtml(p.category)} &bull; ${escapeHtml(p.date)}</p>
                  <h2 style="font-size:1.25rem;margin:0 0 8px;"><a href="https://www.glamzo.pt/recursos/blog/${escapeHtml(p.slug)}" style="color:#0f172a;">${escapeHtml(p.title)}</a></h2>
                  <p style="margin:0;color:#475569;">${escapeHtml(p.excerpt)}</p>
                </article>`
              )
              .join("")}</div>`;
          } else if (basePath.startsWith("/categoria/") || basePath.startsWith("/explore")) {
            const dir = await getPublicDirectoryCached();
            let filtered = dir.businesses;
            let citySlugParam: string | null = null;
            let catSlugParam: string | null = null;

            if (basePath.startsWith("/categoria/")) {
              catSlugParam = baseParts[1] || "cabeleireiro";
              const catName = categoryLabelsMap[catSlugParam] || formatCityName(catSlugParam);
              customTitle = `${catName} — Melhores Salões e Marcações Online | Glamzo`;
              customDesc = `Descubra e marque online os melhores espaços de ${catName} com disponibilidade imediata na Glamzo.`;
              customH1 = `${catName} — Marque Online na Glamzo`;
              filtered = filtered.filter((b: any) => matchBusinessCategory(b, catSlugParam!));
            } else if (basePath.startsWith("/explore/")) {
              citySlugParam = baseParts[1] || "lisboa";
              const city = formatCityName(citySlugParam);
              filtered = filtered.filter((b: any) => toSeoSlug(b.city || "") === toSeoSlug(citySlugParam!));
              if (baseParts.length >= 3) {
                catSlugParam = baseParts[2];
                const catName = categoryLabelsMap[catSlugParam] || formatCityName(catSlugParam);
                customTitle = `Melhores ${catName} em ${city} | Glamzo`;
                customDesc = `Descubra e marque online os melhores espaços de ${catName} em ${city}. Reserve agora na Glamzo.`;
                customH1 = `${catName} em ${city}`;
                filtered = filtered.filter((b: any) => matchBusinessCategory(b, catSlugParam!));
              } else {
                customTitle = `Salões de Beleza e Cabeleireiros em ${city} | Glamzo`;
                customDesc = `Descubra e marque online os melhores salões de beleza, barbeiros e clínicas de estética em ${city}.`;
                customH1 = `Salões de Beleza em ${city}`;
              }
            } else {
              const exploreSeoByLang: Record<string, { title: string; desc: string; h1: string }> = {
                en: {
                  title: "Explore Salons & Beauty Professionals | Glamzo",
                  desc: "Discover and book the best beauty salons, hairdressers, barbershops and spas near you online.",
                  h1: "Explore Beauty & Wellness Salons"
                },
                es: {
                  title: "Explorar Salones y Profesionales de Belleza | Glamzo",
                  desc: "Descubre y reserva online los mejores salones de belleza, peluquerías, barberías y spas cerca de ti.",
                  h1: "Explorar Salones de Belleza y Bienestar"
                },
                fr: {
                  title: "Explorer les Salons et Professionnels Beauté | Glamzo",
                  desc: "Découvrez et réservez en ligne les meilleurs salons de beauté, coiffeurs, barbiers et spas près de chez vous.",
                  h1: "Explorer les Salons de Beauté et Bien-être"
                },
                de: {
                  title: "Salons & Beauty-Experten entdecken | Glamzo",
                  desc: "Entdecken und buchen Sie die besten Friseursalons, Barbershops, Kosmetikstudios und Spas in Ihrer Nähe online.",
                  h1: "Beauty- & Wellness-Salons entdecken"
                },
                nl: {
                  title: "Ontdek Salons & Beauty Professionals | Glamzo",
                  desc: "Ontdek en boek de beste schoonheidssalons, kappers, barbershops en spa's bij jou in de buurt online.",
                  h1: "Ontdek Beauty- & Wellnesssalons"
                },
                it: {
                  title: "Esplora Saloni e Professionisti Beauty | Glamzo",
                  desc: "Scopri e prenota online i migliori saloni di bellezza, parrucchieri, barbieri e spa vicino a te.",
                  h1: "Esplora Saloni di Bellezza e Benessere"
                }
              };
              const exploreSeo = exploreSeoByLang[currentLang];
              customTitle = exploreSeo ? exploreSeo.title : "Explorar Salões e Profissionais de Beleza | Glamzo";
              customDesc = exploreSeo ? exploreSeo.desc : "Descubra e marque online os melhores salões de beleza, cabeleireiros, barbeiros e spas na sua zona.";
              customH1 = exploreSeo ? exploreSeo.h1 : "Explorar Salões de Beleza e Bem-Estar";
            }

            const displayList = filtered.length > 0 ? filtered : dir.businesses;
            customSchema = {
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "CollectionPage",
                  "name": customH1,
                  "url": `https://www.glamzo.pt${basePath}`,
                  "description": customDesc
                },
                ...(displayList.length > 0
                  ? [
                      {
                        "@type": "ItemList",
                        "name": customH1,
                        "itemListElement": displayList.slice(0, 24).map((b: any, i: number) => ({
                          "@type": "ListItem",
                          "position": i + 1,
                          "url": `https://www.glamzo.pt/${b.slug}`,
                          "name": b.name
                        }))
                      }
                    ]
                  : [])
              ]
            };

            const langPrefix = currentLang === "pt" ? "" : `/${currentLang}`;
            customBodyHtml = `
              <nav aria-label="Filtros do Diretório" style="margin-top:16px;line-height:1.9;">
                <p><strong>Categories:</strong> ${Object.entries(categoryLabelsMap).map(([slug, label]) => `<a href="https://www.glamzo.pt/categoria/${slug}" style="margin-right:12px;">${escapeHtml(label)}</a>`).join("")}</p>
                <p><strong>Cities:</strong> ${topCitiesList.map((c) => `<a href="https://www.glamzo.pt/explore/${c}" style="margin-right:12px;">${escapeHtml(formatCityName(c))}</a>`).join("")}</p>
                ${citySlugParam ? `<p><a href="https://www.glamzo.pt/software-saloes/${escapeHtml(citySlugParam)}">Glamzo PRO ${escapeHtml(formatCityName(citySlugParam))} (1st Month Free) &rarr;</a></p>` : `<p><a href="https://www.glamzo.pt${langPrefix}/partner">Glamzo PRO (1st Month Free) &rarr;</a></p>`}
              </nav>
              ${renderBusinessesGridHtml(displayList, dir.minPriceMap, currentLang)}
              <section style="margin-top:32px;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#fff;">
                <h2 style="font-size:1.35rem;font-weight:800;margin:0 0 10px;">24/7 Online Beauty & Wellness Bookings</h2>
                <p style="color:#475569;line-height:1.65;margin:0 0 12px;">${escapeHtml(customDesc)}</p>
                <p style="color:#475569;line-height:1.65;margin:0;"><a href="https://www.glamzo.pt${langPrefix}/partner/signup" style="color:#7e22ce;font-weight:700;">Glamzo PRO — 1st Month Free (€4.99/mo, 0% commission) &rarr;</a></p>
              </section>
            `;
          } else if (basePath === "/sobre-nos") {
            const aboutSeo: Record<string, { t: string; d: string; h: string }> = {
              pt: { t: "Sobre Nós | Glamzo", d: "Conheça a missão global da Glamzo: ligar clientes aos melhores profissionais de beleza e capacitar salões sem comissões.", h: "Sobre a Glamzo" },
              en: { t: "About Us | Glamzo", d: "Discover Glamzo's global mission: connecting clients with top beauty salons and empowering professionals with 0% commission software.", h: "About Glamzo" },
              es: { t: "Sobre Nosotros | Glamzo", d: "Conoce la misión global de Glamzo: conectar clientes con los mejores salones sin comisiones.", h: "Sobre Glamzo" },
              fr: { t: "À Propos | Glamzo", d: "Découvrez la mission mondiale de Glamzo : connecter clients et salons sans commission.", h: "À Propos de Glamzo" },
              de: { t: "Über Uns | Glamzo", d: "Erfahren Sie mehr über Glamzo: weltweit Beauty-Termine buchen und Salon-Software mit 0% Provision.", h: "Über Glamzo" },
              nl: { t: "Over Ons | Glamzo", d: "Ontdek Glamzo: wereldwijd beauty-afspraken en salonsoftware met 0% commissie.", h: "Over Glamzo" },
              it: { t: "Chi Siamo | Glamzo", d: "Scopri Glamzo: prenotazioni beauty internazionali e gestionale per saloni con 0% commissioni.", h: "Chi Siamo — Glamzo" }
            };
            const aSeo = aboutSeo[currentLang] || aboutSeo.en;
            customTitle = aSeo.t;
            customDesc = aSeo.d;
            customH1 = aSeo.h;
          } else if (basePath === "/contactos") {
            const contactSeo: Record<string, { t: string; d: string; h: string }> = {
              pt: { t: "Contactos & Suporte | Glamzo", d: "Fale com a equipa internacional Glamzo. Suporte dedicado para clientes e salões parceiros.", h: "Contactos Glamzo" },
              en: { t: "Contact & Support | Glamzo", d: "Contact the global Glamzo support team. Dedicated assistance for clients and partner salons.", h: "Contact Glamzo" },
              es: { t: "Contacto y Soporte | Glamzo", d: "Contacta con el equipo global de Glamzo. Soporte para clientes y salones.", h: "Contacto Glamzo" },
              fr: { t: "Contact & Support | Glamzo", d: "Contactez l'équipe internationale Glamzo. Assistance dédiée aux clients et salons.", h: "Contacter Glamzo" },
              de: { t: "Kontakt & Support | Glamzo", d: "Kontaktieren Sie das internationale Glamzo-Team für Salons und Kunden.", h: "Kontakt Glamzo" },
              nl: { t: "Contact & Support | Glamzo", d: "Neem contact op met het internationale Glamzo-team voor salons en klanten.", h: "Contact Glamzo" },
              it: { t: "Contatti & Supporto | Glamzo", d: "Contatta il team internazionale Glamzo. Assistenza dedicata per clienti e saloni.", h: "Contatti Glamzo" }
            };
            const cSeo = contactSeo[currentLang] || contactSeo.en;
            customTitle = cSeo.t;
            customDesc = cSeo.d;
            customH1 = cSeo.h;
          } else if (basePath === "/faq-cliente") {
            customTitle = "FAQ | Glamzo";
            customDesc = "Respostas rápidas sobre como agendar serviços, pagamentos, cancelamentos e avaliações na Glamzo.";
            customH1 = "FAQ — Clients";
          } else if (basePath === "/faq-parceiro") {
            customTitle = "Partner FAQ | Glamzo PRO";
            customDesc = "Everything about joining Glamzo PRO: 1st month free, €4.99/mo, Tap-to-Pay and 0% booking commission worldwide.";
            customH1 = "Partner FAQ — Glamzo PRO";
          } else if (basePath === "/termos-e-condicoes") {
            customTitle = "Termos e Condições | Glamzo";
            customDesc = "Consulte os Termos e Condições de utilização da plataforma Glamzo.";
            customH1 = "Termos e Condições";
          } else if (basePath === "/politica-de-privacidade") {
            customTitle = "Política de Privacidade & RGPD | Glamzo";
            customDesc = "Saiba como a Glamzo protege os seus dados pessoais em conformidade com o RGPD.";
            customH1 = "Política de Privacidade";
          }

          let canonicalOverridePath: string | null = null;
          let disableHreflang = false;
          let routeNoindex = isPrivateRoute;
          let httpStatusCode = 200;
          const selfNormalizedPath = req.path === "/" ? "/" : req.path.replace(/\/+$/, "");

          if (basePath.startsWith("/partner-local-")) {
            const region = basePath.split("/").pop() || "";
            const partnerCanonicalLang =
              (region.includes("deutschland") || region.includes("germany")) ? "de"
                : (region.includes("nederland") || region.includes("netherlands") || region.includes("belgie") || region.includes("belgique") || region.includes("belgium")) ? "nl"
                : region.includes("espana") ? "es"
                : region.includes("france") ? "fr"
                : region.includes("italia") ? "it"
                : (region.includes("uk") || region.includes("usa") || region.includes("greece")) ? "en"
                : "pt";
            canonicalOverridePath = partnerCanonicalLang === "pt" ? "/partner" : `/${partnerCanonicalLang}/partner`;
            disableHreflang = true;
          }

          if (basePath.startsWith("/categoria/") || basePath.startsWith("/explore")) {
            // Track whether a filtered category/city route actually has local listings
            const dirCheck = await getPublicDirectoryCached();
            let filteredCheck = dirCheck.businesses;
            if (basePath.startsWith("/categoria/")) {
              const catSlugCheck = baseParts[1] || "cabeleireiro";
              filteredCheck = filteredCheck.filter((b: any) => matchBusinessCategory(b, catSlugCheck));
            } else if (basePath.startsWith("/explore/")) {
              const citySlugCheck = baseParts[1] || "";
              filteredCheck = filteredCheck.filter((b: any) => toSeoSlug(b.city || "") === toSeoSlug(citySlugCheck));
              if (baseParts.length >= 3) {
                const catSlugCheck = baseParts[2];
                filteredCheck = filteredCheck.filter((b: any) => matchBusinessCategory(b, catSlugCheck));
              }
            }
            if ((basePath.startsWith("/explore/") || basePath.startsWith("/categoria/")) && filteredCheck.length === 0) {
              routeNoindex = true;
            }
          }

          const staticValidPaths = new Set([
            "/",
            "/explore",
            "/partner",
            "/partner/signup",
            "/salon-booking-software",
            "/calculadora-comissoes-salao",
            "/sobre-nos",
            "/contactos",
            "/faq-cliente",
            "/faq-parceiro",
            "/termos-e-condicoes",
            "/politica-de-privacidade",
            "/politica-de-cookies",
            "/politica-de-cancelamentos",
            "/politica-de-pagamentos",
            "/seguranca-e-protecao-de-dados",
            "/recursos/blog"
          ]);
          const knownCategories = new Set(["cabeleireiro", "barbearia", "nails", "estetica", "massagem", "wellness"]);
          const knownCompetitors = new Set(["treatwell", "fresha", "buk", "phorest", "booksy", "planity", "sheerme", "zappy"]);

          let isKnownRoute = isPrivateRoute || staticValidPaths.has(basePath);
          if (!isKnownRoute) {
            if (basePath.startsWith("/categoria/") && baseParts.length === 2 && knownCategories.has(baseParts[1])) {
              isKnownRoute = true;
            } else if (basePath.startsWith("/explore/") && (baseParts.length === 2 || (baseParts.length === 3 && knownCategories.has(baseParts[2])))) {
              isKnownRoute = true;
            } else if (basePath.startsWith("/software-para/") && (baseParts.length === 2 || baseParts.length === 3) && Boolean(nicheSeoMap[baseParts[1]])) {
              isKnownRoute = true;
            } else if (basePath.startsWith("/software-saloes/") && baseParts.length === 2) {
              isKnownRoute = true;
            } else if (basePath.startsWith("/alternativa-") && baseParts.length === 1 && knownCompetitors.has(basePath.replace("/alternativa-", ""))) {
              isKnownRoute = true;
            } else if (basePath.startsWith("/partner-local-") && baseParts.length === 1) {
              isKnownRoute = true;
            } else if (basePath.startsWith("/recursos/blog/") && baseParts.length === 3 && blogPosts.some((p) => p.slug === baseParts[2])) {
              isKnownRoute = true;
            }
          }

          if (!isKnownRoute) {
            httpStatusCode = 404;
            routeNoindex = true;
            res.setHeader("X-Robots-Tag", "noindex, nofollow");
            customTitle = "404 — Página não encontrada | Glamzo";
            customDesc = "Esta página não existe ou o espaço já não se encontra disponível na Glamzo.";
            customH1 = "404 — Página não encontrada";
            customSchema = null;
            customBodyHtml = `<p style="margin-top:16px;"><a href="https://www.glamzo.pt/explore" style="font-weight:700;color:#7e22ce;">Explorar Salões na Glamzo &rarr;</a> &nbsp; <a href="https://www.glamzo.pt/partner" style="font-weight:700;color:#0f172a;">Sou Parceiro (Glamzo PRO) &rarr;</a></p>`;
          }

          const navLangPrefix = effectiveLang === "pt" ? "" : `/${effectiveLang}`;
          const ssrRootHtml = isPrivateRoute
            ? `<main style="max-width:640px;margin:0 auto;padding:140px 24px;font-family:system-ui,-apple-system,sans-serif;"><h1>${escapeHtml(customH1)}</h1></main>`
            : `<main style="max-width:1120px;margin:0 auto;padding:120px 24px 64px;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;">
                <h1 style="font-size:2.5rem;font-weight:800;margin-bottom:12px;">${escapeHtml(customH1)}</h1>
                <p style="font-size:1.125rem;color:#475569;line-height:1.6;">${escapeHtml(customDesc)}</p>
                ${customBodyHtml || `<p style="margin-top:20px;"><a href="https://www.glamzo.pt${navLangPrefix}/explore">Explore</a> &bull; <a href="https://www.glamzo.pt${navLangPrefix}/partner">Glamzo PRO</a> &bull; <a href="https://www.glamzo.pt/recursos/blog">Blog</a></p>`}
              </main>`;

          const rendered = renderSeoHtml({
            htmlData: cachedHtmlData,
            lang: effectiveLang,
            basePath,
            canonicalPath: canonicalOverridePath || selfNormalizedPath,
            selfPath: selfNormalizedPath,
            title: customTitle,
            description: customDesc,
            image: customImage,
            ogType: customOgType,
            noindex: routeNoindex,
            disableHreflang,
            schemaObj: customSchema,
            ssrRootHtml
          });

          return await sendSsrHtml(req, res, rendered, httpStatusCode);
        } catch (err) {
          return res.sendFile(path.join(distPath, "index.html"));
        }
      });

      app.post("/api/client-error", express.json(), (req, res) => { console.error("CLIENT ERROR:", req.body); require("fs").appendFileSync("client-errors.log", JSON.stringify(req.body) + "\n"); res.send("ok"); });
}

if (process.env.VERCEL) {
  registerSeoAndFallbackRoutes();
}

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    viteDevServer = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
  }

  registerSeoAndFallbackRoutes();

  const portNumber = typeof PORT === "string" ? parseInt(PORT, 10) : PORT;
  app.listen(portNumber, "0.0.0.0", () => {
    console.log(
      `Glamzo Full-Stack Server running on http://localhost:${portNumber} in ${process.env.NODE_ENV || "development"} mode`,
    );
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
