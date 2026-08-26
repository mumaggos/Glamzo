import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const routes = [
  '/',
  '/explore',
  '/sobre',
  '/contactos',
  '/partner',
  '/en',
  '/en/explore',
  '/en/sobre',
  '/en/contactos',
  '/en/partner',
];

const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}`;
const DIST_DIR = path.resolve(__dirname, 'dist');
const PRERENDER_DIR = path.resolve(DIST_DIR, 'prerendered');

(async () => {
  if (!fs.existsSync(PRERENDER_DIR)) {
    fs.mkdirSync(PRERENDER_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  
  for (const route of routes) {
    const page = await browser.newPage();
    try {
      console.log(`Prerendering ${route}...`);
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle0', timeout: 30000 });
      
      // Give it a small extra wait for any dynamic content to settle
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const html = await page.content();
      
      // Compute file path
      const filePath = route === '/' ? 'index.html' : `${route.substring(1).replace(/\//g, '_')}.html`;
      fs.writeFileSync(path.join(PRERENDER_DIR, filePath), html);
      console.log(`Saved ${filePath}`);
    } catch (e) {
      console.error(`Failed to prerender ${route}:`, e);
    } finally {
      await page.close();
    }
  }
  
  await browser.close();
  console.log('Prerendering complete!');
})();
