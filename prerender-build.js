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

let baseRoutes = [
  '/',
  '/explore',
  '/sobre',
  '/contactos',
  '/partner',
  '/partner-local-software-saloes-portugal',
  '/partner-local-salon-software-uk',
  '/partner-local-salon-software-usa',
  '/partner-local-software-peluquerias-espana',
  '/partner-local-logiciel-salon-coiffure-france',
  '/partner-local-gestionale-salone-italia',
  '/partner-local-salon-software-greece',
  '/partner-local-software-saloes-brasil',
  '/partner-local-software-saloes-angola',
  '/calculadora-comissoes-salao',
  '/alternativa-treatwell',
  '/alternativa-fresha',
  '/alternativa-buk',
  '/alternativa-phorest',
  '/calculadora-lucro',
  '/recursos/blog',
  '/recursos/blog/como-reduzir-faltas-de-clientes-no-salao',
  '/recursos/blog/gestao-de-comissoes-cabeleireiro',
  '/recursos/blog/decoracao-de-barbearia-vintage-moderna',
  '/recursos/blog/gestao-de-redes-sociais-para-saloes',
  '/recursos/blog/contrato-de-trabalho-cabeleireiro',
  '/recursos/blog/software-de-faturacao-saloes-beleza',
  '/recursos/blog/fidelizacao-clientes-clinica-estetica'
];

const PRERENDER_PORT = 3009; // Use a different port to avoid conflicts with dev server during build in this env
const BASE_URL = `http://localhost:${PRERENDER_PORT}`;
const DIST_DIR = path.resolve(__dirname, 'dist');
const PRERENDER_DIR = path.resolve(DIST_DIR, 'prerendered');
if (fs.existsSync(PRERENDER_DIR)) { fs.rmSync(PRERENDER_DIR, { recursive: true, force: true }); }

// Map generic string to url friendly slug
function toSlug(str) {
  if (!str) return "";
  return str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

(async () => {
  console.log('Fetching active cities from Supabase...');
  let activeCities = [];
  try {
    const { data } = await supabase.from('businesses').select('city').eq('status', 'active');
    if (data && data.length > 0) {
      const citySet = new Set(data.map(d => toSlug(d.city)).filter(Boolean));
      activeCities = Array.from(citySet);
    }
  } catch(e) {
    console.error('Failed to fetch cities:', e);
  }
  
  if (activeCities.length === 0) {
    // Se a DB estiver vazia, geramos as básicas pedidas como teste (em prod terá dados reais)
    activeCities = ['lisboa', 'porto', 'braga', 'faro'];
  }

  const activeCategories = ['cabeleireiro', 'barbearia', 'nails', 'estetica', 'massagem', 'wellness'];
  
  for (const city of activeCities) {
    baseRoutes.push(`/explore/${city}`);
  }
  for (const cat of activeCategories) {
    baseRoutes.push(`/categoria/${cat}`);
  }

  const routes = [];
  for (const r of baseRoutes) {
    routes.push(r);
    routes.push(`/en${r === '/' ? '' : r}`);
  }

  console.log(`Starting server for prerendering with ${routes.length} routes...`);
  
  if (!fs.existsSync(PRERENDER_DIR)) { fs.mkdirSync(PRERENDER_DIR, { recursive: true }); }
  const server = spawn('node', ['dist/server.cjs'], {
    env: { ...process.env, PORT: PRERENDER_PORT.toString(), NODE_ENV: 'production', PRERENDER_MODE: 'true' }
  });
  
  await new Promise(resolve => {
    server.stdout.on('data', (data) => {
      if (data.toString().includes(`running on http://localhost:${PRERENDER_PORT}`)) {
        setTimeout(resolve, 5000);
      }
    });
    server.stderr.on('data', (data) => {
      console.error(`Server Error: ${data}`);
    });
  });
  
  console.log('Server started. Beginning prerender...');
  if (!fs.existsSync(PRERENDER_DIR)) {
    fs.mkdirSync(PRERENDER_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  
  for (const route of routes) {
    const page = await browser.newPage();
    try {
      console.log(`Prerendering ${route}...`);
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle0', timeout: 30000 });
      await new Promise(resolve => setTimeout(resolve, 1500)); // wait for translation state
      
      const html = await page.content();
      
      let filePath = '';
      if (route === '/') {
        filePath = 'index.html';
      } else {
        filePath = `${route.substring(1).replace(/\//g, '_')}.html`;
      }
      
      fs.writeFileSync(path.join(PRERENDER_DIR, filePath), html);
      console.log(`Saved ${filePath}`);
    } catch (e) {
      console.error(`Failed to prerender ${route}:`, e);
    } finally {
      await page.close();
    }
  }
  
  await browser.close();
  server.kill();
  console.log('Prerendering complete!');
  process.exit(0);
})();
