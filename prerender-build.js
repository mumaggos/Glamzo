import { spawn } from 'child_process';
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
  '/en/partner'
];

const PRERENDER_PORT = 3001; // Use a different port to avoid conflicts with dev server during build in this env
const BASE_URL = `http://localhost:${PRERENDER_PORT}`;
const DIST_DIR = path.resolve(__dirname, 'dist');
const PRERENDER_DIR = path.resolve(DIST_DIR, 'prerendered');

(async () => {
  console.log('Starting server for prerendering...');
  
  const server = spawn('node', ['dist/server.cjs'], {
    env: { ...process.env, PORT: PRERENDER_PORT.toString(), NODE_ENV: 'production', PRERENDER_MODE: 'true' }
  });
  
  await new Promise(resolve => {
    server.stdout.on('data', (data) => {
      if (data.toString().includes(`running on http://localhost:${PRERENDER_PORT}`)) {
        resolve();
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
  server.kill();
  console.log('Prerendering complete!');
  process.exit(0);
})();
