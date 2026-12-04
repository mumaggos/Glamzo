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

const baseRoutes = [
  '/',
  '/explore',
  '/sobre-nos',
  '/contactos',
  '/faq-cliente',
  '/faq-parceiro',
  '/termos-e-condicoes',
  '/politica-de-privacidade',
  '/salon-booking-software',
  '/partner',
  '/partner/signup',
  '/partner-local-software-saloes-portugal',
  '/partner-local-salon-software-deutschland',
  '/partner-local-salon-software-nederland',
  '/partner-local-salon-software-belgie',
  '/partner-local-salon-software-uk',
  '/partner-local-salon-software-usa',
  '/partner-local-software-peluquerias-espana',
  '/partner-local-logiciel-salon-coiffure-france',
  '/partner-local-gestionale-salone-italia',
  '/partner-local-salon-software-greece',
  '/partner-local-software-saloes-brasil',
  '/partner-local-software-saloes-angola',
  '/calculadora-comissoes-salao',
  '/calculadora-lucro',
  '/alternativa-treatwell',
  '/alternativa-fresha',
  '/alternativa-buk',
  '/alternativa-phorest',
  '/alternativa-booksy',
  '/alternativa-planity',
  '/alternativa-sheerme',
  '/alternativa-zappy',
  '/software-saloes/lisboa',
  '/software-saloes/porto',
  '/software-saloes/braga',
  '/software-saloes/coimbra',
  '/software-saloes/faro',
  '/software-saloes/setubal',
  '/software-saloes/aveiro',
  '/software-saloes/leiria',
  '/software-saloes/funchal',
  '/software-saloes/almada',
  '/software-saloes/viseu',
  '/software-saloes/guimaraes',
  '/software-saloes/madrid',
  '/software-saloes/paris',
  '/software-saloes/berlin',
  '/software-saloes/amsterdam',
  '/software-saloes/bruxelles',
  '/software-saloes/antwerpen',
  '/software-saloes/milano',
  '/software-saloes/london',
  '/software-para/barbearias/lisboa',
  '/software-para/barbearias/porto',
  '/software-para/cabeleireiros/lisboa',
  '/software-para/cabeleireiros/porto',
  '/software-para/clinicas-de-estetica/lisboa',
  '/software-para/clinicas-de-estetica/porto',
  '/software-para/manicures-nails/lisboa',
  '/software-para/manicures-nails/porto',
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

  const defaultTopCities = ['lisboa', 'porto', 'braga', 'coimbra', 'faro', 'madrid', 'paris', 'berlin', 'amsterdam', 'bruxelles', 'antwerpen', 'milano', 'london'];
  const mergedCities = Array.from(new Set([...defaultTopCities, ...activeCities])).slice(0, 26);
  const activeCategories = ['cabeleireiro', 'barbearia', 'nails', 'estetica', 'massagem', 'wellness'];

  for (const city of mergedCities) {
    baseRoutes.push(`/explore/${city}`);
  }
  for (const cat of activeCategories) {
    baseRoutes.push(`/categoria/${cat}`);
  }

  const localizedBaseSet = new Set([
    '/',
    '/explore',
    '/partner',
    '/partner/signup',
    '/salon-booking-software',
    '/calculadora-comissoes-salao',
    '/sobre-nos',
    '/contactos',
    '/faq-parceiro'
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
    '/de/software-saloes/berlin',
    '/nl/software-saloes/amsterdam',
    '/nl/software-saloes/antwerpen',
    '/fr/software-saloes/paris',
    '/fr/software-saloes/bruxelles',
    '/it/software-saloes/milano',
    '/es/software-saloes/madrid',
    '/en/software-saloes/london',
    '/de/alternativa-treatwell',
    '/nl/alternativa-treatwell',
    '/en/alternativa-treatwell',
    '/fr/alternativa-planity',
    '/es/alternativa-treatwell',
    '/it/alternativa-treatwell'
  ].forEach((r) => routesSet.add(r));
  for (const slug of activeSlugs) {
    routesSet.add(`/${slug}`);
  }

  const routes = Array.from(routesSet);
  console.log(`Starting server for prerendering with ${routes.length} routes...`);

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
            const acceptLangMap = {
              '/en': 'en-US,en;q=0.9',
              '/es': 'es-ES,es;q=0.9',
              '/fr': 'fr-FR,fr;q=0.9',
              '/de': 'de-DE,de;q=0.9',
              '/nl': 'nl-NL,nl;q=0.9',
              '/it': 'it-IT,it;q=0.9',
            };
            const matchedPrefix = Object.keys(acceptLangMap).find((p) => route === p || route.startsWith(`${p}/`));
            await page.setExtraHTTPHeaders({
              'Accept-Language': matchedPrefix ? acceptLangMap[matchedPrefix] : 'pt-PT,pt;q=0.9'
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
              () => {
                const t = (document.title || '').trim();
                const root = document.getElementById('root');
                const hasHeadingOrContent = Boolean(root && (root.querySelector('h1, h2') || (root.innerText || '').trim().length > 80));
                const stillSpinning = Boolean(root && root.querySelector('.animate-spin'));
                return t.length > 0 && hasHeadingOrContent && !stillSpinning;
              },
              { timeout: 4000 }
            ).catch(() => {});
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
            console.error(`Failed to prerender ${route}:`, e.message || e);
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
