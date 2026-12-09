import { spawn } from 'child_process';
import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://fkpywjkatsxkgrmboald.supabase.co/';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrcHl3amthdHN4a2dybWJvYWxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyMjY1NzEsImV4cCI6MjA5NDgwMjU3MX0.6tkKlKXwoCPxeCI0yi-uRwYkN-nt41kAcJtr4uBuoMA';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

function getRealBlogRoutes() {
  try {
    const blogSrc = fs.readFileSync(path.resolve(__dirname, 'src/data/blogPosts.ts'), 'utf8');
    const matches = Array.from(blogSrc.matchAll(/slug:\s*["']([^"']+)["']/g));
    return matches.map((m) => `/recursos/blog/${m[1]}`);
  } catch {
    return [];
  }
}

function resolveExpectedLang(route) {
  const m = route.match(/^\/(en|es|fr|de|nl|it)(?=\/|$)/);
  if (m) return m[1];
  const lower = route.toLowerCase();
  if (lower.includes('partner-local-salon-software-deutschland')) return 'de';
  if (lower.includes('partner-local-salon-software-nederland') || lower.includes('partner-local-salon-software-belgie')) return 'nl';
  if (lower.includes('partner-local-gestionale-salone-italia')) return 'it';
  if (lower.includes('partner-local-logiciel-salon-coiffure-france')) return 'fr';
  if (lower.includes('partner-local-software-peluquerias-espana')) return 'es';
  if (
    lower.includes('partner-local-salon-software-uk') ||
    lower.includes('partner-local-salon-software-usa') ||
    lower.includes('partner-local-salon-software-greece') ||
    lower === '/salon-booking-software'
  ) {
    return 'en';
  }
  return 'pt';
}

const baseRoutes = [
  '/',
  '/explore',
  '/partner',
  '/salon-booking-software',
  '/calculadora-comissoes-salao',
  '/sobre-nos',
  '/contactos',
  '/faq-cliente',
  '/faq-parceiro',
  '/termos-e-condicoes',
  '/politica-de-privacidade',
  '/alternativa-treatwell',
  '/alternativa-fresha',
  '/alternativa-buk',
  '/alternativa-phorest',
  '/alternativa-booksy',
  '/alternativa-planity',
  '/software-para/barbearias',
  '/software-para/cabeleireiros',
  '/software-para/clinicas-de-estetica',
  '/software-para/manicures-nails',
  '/software-para/spas',
  '/software-para/tatuagens-piercing',
  '/software-para/pestanas-sobrancelhas',
  '/software-para/podologia',
  '/software-para/maquilhagem',
  '/software-para/massagens',
  '/software-saloes/lisboa',
  '/software-saloes/porto',
  '/categoria/cabeleireiro',
  '/categoria/barbearia',
  '/categoria/nails',
  '/categoria/estetica',
  '/categoria/massagem',
  '/categoria/wellness',
  '/recursos/blog',
  ...getRealBlogRoutes()
];

const PRERENDER_PORT = 3009;
const BASE_URL = `http://localhost:${PRERENDER_PORT}`;
const DIST_DIR = path.resolve(__dirname, 'dist');
const PRERENDER_DIR = path.resolve(DIST_DIR, 'prerendered');
if (fs.existsSync(PRERENDER_DIR)) {
  fs.rmSync(PRERENDER_DIR, { recursive: true, force: true });
}

function toSlug(str) {
  if (!str) return "";
  return str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

(async () => {
  console.log('Fetching active cities and businesses from Supabase...');
  let activeCities = [];
  let activeSlugs = [];
  try {
    const { data } = await supabase
      .from('businesses')
      .select('city, slug')
      .eq('status', 'active')
      .or('public_page_enabled.is.null,public_page_enabled.eq.true')
      .limit(100);
    if (data && data.length > 0) {
      const citySet = new Set(data.map(d => toSlug(d.city)).filter(Boolean));
      activeCities = Array.from(citySet);
      activeSlugs = data.map(d => d.slug).filter(Boolean).slice(0, 30);
    }
  } catch (e) {
    console.error('Failed to fetch cities/businesses:', e);
  }

  // Only prerender /explore/:city routes that actually have active salons in Supabase
  for (const city of activeCities) {
    baseRoutes.push(`/explore/${city}`);
  }

  const localizedBaseSet = new Set([
    '/',
    '/explore',
    '/partner',
    '/salon-booking-software',
    '/calculadora-comissoes-salao',
    '/sobre-nos',
    '/contactos',
    '/faq-parceiro',
    '/software-para/barbearias',
    '/software-para/cabeleireiros',
    '/software-para/clinicas-de-estetica',
    '/software-para/manicures-nails',
    '/software-para/spas',
  ]);
  const routesSet = new Set();
  for (const r of baseRoutes) {
    routesSet.add(r);
    if (localizedBaseSet.has(r)) {
      for (const l of ['en', 'es', 'fr', 'de', 'nl', 'it']) {
        routesSet.add(`/${l}${r === '/' ? '' : r}`);
      }
    }
  }
  [
    '/es/software-saloes/madrid',
    '/es/software-saloes/barcelona',
    '/fr/software-saloes/paris',
    '/fr/software-saloes/bruxelles',
    '/de/software-saloes/berlin',
    '/de/software-saloes/munchen',
    '/nl/software-saloes/amsterdam',
    '/nl/software-saloes/antwerpen',
    '/it/software-saloes/milano',
    '/en/software-saloes/london',
    '/en/alternativa-treatwell',
    '/de/alternativa-treatwell',
    '/nl/alternativa-treatwell',
    '/es/alternativa-treatwell',
    '/fr/alternativa-planity',
    '/it/alternativa-treatwell'
  ].forEach((r) => routesSet.add(r));

  for (const slug of activeSlugs) {
    routesSet.add(`/${slug}`);
  }

  const routes = Array.from(routesSet);
  console.log(`Starting server for prerendering with ${routes.length} focused high-value routes...`);

  if (!fs.existsSync(PRERENDER_DIR)) {
    fs.mkdirSync(PRERENDER_DIR, { recursive: true });
  }

  const server = spawn('node', ['dist/server.cjs'], {
    env: { ...process.env, PORT: PRERENDER_PORT.toString(), DEFAULT_APP_PORT: PRERENDER_PORT.toString(), NODE_ENV: 'production', PRERENDER_MODE: 'true' }
  });

  await new Promise((resolve, reject) => {
    const startupTimeout = setTimeout(() => resolve(), 6000);
    server.stdout.on('data', (data) => {
      if (data.toString().includes(`running on http://localhost:${PRERENDER_PORT}`)) {
        clearTimeout(startupTimeout);
        setTimeout(resolve, 1500);
      }
    });
    server.stderr.on('data', (data) => {
      console.error(`Server Error: ${data}`);
    });
    server.on('error', reject);
  });

  console.log('Server started. Beginning prerender...');
  let browser;
  try {
    browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const CONCURRENCY = 6;
    const deadline = Date.now() + 90000;
    let processed = 0;

    for (let i = 0; i < routes.length; i += CONCURRENCY) {
      if (Date.now() > deadline) {
        console.log(`Prerender budget reached after ${processed}/${routes.length} routes; SSR will handle remaining dynamically.`);
        break;
      }
      const batch = routes.slice(i, i + CONCURRENCY);
      await Promise.all(
        batch.map(async (route) => {
          const context = await browser.createBrowserContext();
          const page = await context.newPage();
          try {
            const expectedLang = resolveExpectedLang(route);
            const acceptLangMap = {
              pt: 'pt-PT,pt;q=0.9',
              en: 'en-US,en;q=0.9',
              es: 'es-ES,es;q=0.9',
              fr: 'fr-FR,fr;q=0.9',
              de: 'de-DE,de;q=0.9',
              nl: 'nl-NL,nl;q=0.9',
              it: 'it-IT,it;q=0.9',
            };
            await page.setExtraHTTPHeaders({
              'Accept-Language': acceptLangMap[expectedLang] || 'pt-PT,pt;q=0.9'
            });
            await page.setRequestInterception(true);
            page.on('request', (req) => {
              const type = req.resourceType();
              const reqUrl = req.url();
              if (
                ['image', 'media', 'font'].includes(type) ||
                /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|googleadservices\.com|doubleclick\.net|google\.com\/ccm|connect\.facebook\.net/i.test(reqUrl)
              ) {
                req.abort();
              } else {
                req.continue();
              }
            });

            await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 10000 });
            await page.waitForFunction(
              (targetLang) => {
                const t = (document.title || '').trim();
                const root = document.getElementById('root');
                const readyLang = document.documentElement.dataset.i18nReady;
                const hasHeadingOrContent = Boolean(root && (root.querySelector('h1, h2') || (root.innerText || '').trim().length > 80));
                const stillSpinning = Boolean(root && root.querySelector('.animate-spin'));
                return t.length > 0 && readyLang === targetLang && hasHeadingOrContent && !stillSpinning;
              },
              { timeout: 6000 },
              expectedLang
            );
            await new Promise(resolve => setTimeout(resolve, 150));

            let html = await page.content();
            html = html
              .replace(/<script[^>]+src=["']https:\/\/maps\.googleapis\.com\/[^"']*["'][^>]*>\s*<\/script>/gi, '')
              .replace(/<script[^>]+src=["'][^"']*(?:doubleclick\.net|googleadservices\.com|google\.com\/ccm|localhost:3009)[^"']*["'][^>]*>\s*<\/script>/gi, '')
              .replace(/<style id="_goober">[\s\S]*?<\/style>/gi, '');
            const hasTitle = /<title[^>]*>[^<]+<\/title>/i.test(html);
            if (!hasTitle) {
              return;
            }
            const filePath = route === '/' ? 'index.html' : `${route.substring(1).replace(/\//g, '_')}.html`;
            fs.writeFileSync(path.join(PRERENDER_DIR, filePath), html);
            processed++;
          } catch (e) {
            console.error(`Skipped stale/incomplete prerender for ${route}:`, e.message || e);
          } finally {
            await context.close();
          }
        })
      );
    }
    console.log(`Prerendering complete (${processed}/${routes.length} routes saved)!`);
  } catch (err) {
    console.error('Prerender browser step skipped/failed safely:', err.message || err);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  process.exit(0);
})();
