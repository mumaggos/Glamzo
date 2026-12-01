import cron from "node-cron";
import { createClient } from "@supabase/supabase-js";

const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || "glamzo9f4a2c8e1b7d3056a4c2e8f1b9d73056").trim();

async function runDailyIndexNowSync() {
  try {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || "https://fkpywjkatsxkgrmboald.supabase.co/";
    const envKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
    const key =
      envKey && envKey.length >= 50
        ? envKey
        : "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrcHl3amthdHN4a2dybWJvYWxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyMjY1NzEsImV4cCI6MjA5NDgwMjU3MX0.6tkKlKXwoCPxeCI0yi-uRwYkN-nt41kAcJtr4uBuoMA";

    const sb = createClient(supabaseUrl, key);
    const { data: stores } = await sb
      .from("businesses")
      .select("slug")
      .eq("status", "active")
      .or("public_page_enabled.is.null,public_page_enabled.eq.true")
      .order("updated_at", { ascending: false })
      .limit(50);

    const storeUrls = Array.isArray(stores)
      ? stores.filter((s: any) => s?.slug).map((s: any) => `https://www.glamzo.pt/${s.slug}`)
      : [];

    const urlList = [
      "https://www.glamzo.pt/",
      "https://www.glamzo.pt/explore",
      "https://www.glamzo.pt/partner",
      "https://www.glamzo.pt/partner/signup",
      "https://www.glamzo.pt/recursos/blog",
      "https://www.glamzo.pt/calculadora-comissoes-salao",
      "https://www.glamzo.pt/alternativa-treatwell",
      "https://www.glamzo.pt/alternativa-fresha",
      "https://www.glamzo.pt/alternativa-booksy",
      "https://www.glamzo.pt/alternativa-planity",
      "https://www.glamzo.pt/software-saloes/lisboa",
      "https://www.glamzo.pt/software-saloes/porto",
      "https://www.glamzo.pt/software-saloes/braga",
      ...storeUrls,
    ].slice(0, 100);

    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: "www.glamzo.pt",
        key: INDEXNOW_KEY,
        keyLocation: "https://www.glamzo.pt/glamzo-indexnow-key.txt",
        urlList,
      }),
    });
  } catch (err) {
    console.warn("[Cron] Daily IndexNow sync warning:", err);
  }
}

export function setupCronJobs() {
  if (process.env.NODE_ENV !== "production" || process.env.PRERENDER_MODE === "true" || process.env.VERCEL) {
    return;
  }

  // Daily 08:00 UTC automatic search engine URL freshness ping
  cron.schedule("0 8 * * *", () => {
    void runDailyIndexNowSync();
  });
}
