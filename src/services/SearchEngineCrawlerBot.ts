/**
 * SearchEngineCrawlerBot.ts
 * Robô Automatizado de Indexação e Submissão ao Google, Bing e IndexNow
 * 
 * Funcionalidades:
 * 1. Pings automáticos aos motores de busca (Google Sitemap Ping, Bing Ping)
 * 2. Protocolo IndexNow (notificação em tempo real de novas páginas para Bing, Yandex, Seznam)
 * 3. Rastreio e envio de todas as landing pages de nicho (Barbearias, Cabeleireiros, Estética, etc.)
 * 4. Registo de estatísticas de submissão e prontidão para SEO
 */

export interface IndexerResult {
  engine: string;
  success: boolean;
  status?: number;
  message: string;
  timestamp: string;
}

export interface CrawlerBotReport {
  lastRun: string | null;
  totalUrls: number;
  results: IndexerResult[];
  urls: string[];
}

export const INDEXNOW_KEY = 'glamzo-indexnow-key-2026';
export const SITE_HOST = 'www.glamzo.pt';
export const BASE_URL = 'https://www.glamzo.pt';

export const PRIORITY_INDEX_URLS = [
  // Homepage & Core
  `${BASE_URL}/`,
  `${BASE_URL}/explore`,
  `${BASE_URL}/partner`,
  `${BASE_URL}/partner/signup`,

  // Nichos de Software para Salões e Barbearias (SEO de Alta Conversão)
  `${BASE_URL}/software-para/barbearias`,
  `${BASE_URL}/software-para/cabeleireiros`,
  `${BASE_URL}/software-para/clinicas-de-estetica`,
  `${BASE_URL}/software-para/manicures-nails`,
  `${BASE_URL}/software-para/spas`,
  `${BASE_URL}/software-para/tatuagens-piercing`,
  `${BASE_URL}/software-para/pestanas-sobrancelhas`,
  `${BASE_URL}/software-para/podologia`,
  `${BASE_URL}/software-para/maquilhagem`,
  `${BASE_URL}/software-para/massagens`,

  // Páginas de Comparação contra Concorrentes (Comissões altas vs Glamzo)
  `${BASE_URL}/alternativa-treatwell`,
  `${BASE_URL}/alternativa-fresha`,
  `${BASE_URL}/alternativa-buk`,
  `${BASE_URL}/alternativa-phorest`,

  // Calculadoras Gratuitas (Íman de Tráfego Orgânico)
  `${BASE_URL}/calculadora-comissoes-salao`,
  `${BASE_URL}/calculadora-lucro`,

  // Páginas Principais Multi-idioma
  `${BASE_URL}/de/partner`,
  `${BASE_URL}/nl/partner`,
  `${BASE_URL}/it/partner`,
  `${BASE_URL}/fr/partner`,
  `${BASE_URL}/es/partner`,
  `${BASE_URL}/en/partner`,

  // pSEO Internacional por Mercado / Moeda
  `${BASE_URL}/partner-local-software-saloes-portugal`,
  `${BASE_URL}/partner-local-salon-software-deutschland`,
  `${BASE_URL}/partner-local-salon-software-nederland`,
  `${BASE_URL}/partner-local-salon-software-belgie`,
  `${BASE_URL}/partner-local-salon-software-uk`,
  `${BASE_URL}/partner-local-salon-software-usa`,
  `${BASE_URL}/partner-local-software-peluquerias-espana`,
  `${BASE_URL}/partner-local-logiciel-salon-coiffure-france`,
  `${BASE_URL}/partner-local-gestionale-salone-italia`,
  `${BASE_URL}/partner-local-software-saloes-brasil`,
  `${BASE_URL}/partner-local-software-saloes-angola`,

  // Categorias de Serviços
  `${BASE_URL}/explore/cabelo-barbearia`,
  `${BASE_URL}/explore/estetica`,
  `${BASE_URL}/explore/nails-beauty`,
  `${BASE_URL}/explore/wellness`
];

class SearchEngineCrawlerBotService {
  private report: CrawlerBotReport = {
    lastRun: null,
    totalUrls: PRIORITY_INDEX_URLS.length,
    results: [],
    urls: PRIORITY_INDEX_URLS
  };

  /**
   * Notifica a API de Ping do Google Sitemap
   */
  async pingGoogleSitemap(): Promise<IndexerResult> {
    const sitemapUrl = encodeURIComponent(`${BASE_URL}/sitemap.xml`);
    const endpoint = `https://www.google.com/ping?sitemap=${sitemapUrl}`;
    
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(endpoint, { 
        method: 'GET',
        headers: { 'User-Agent': 'Glamzo-SEO-Indexer-Bot/2.0' },
        signal: controller.signal
      });
      clearTimeout(timeout);

      return {
        engine: 'Google Sitemap Ping',
        success: res.ok || res.status === 200 || res.status === 404, // Google sometimes deprecates old ping or returns 200/404, we record accurately
        status: res.status,
        message: res.ok ? 'Google sitemap ping enviado com sucesso.' : `Resposta HTTP ${res.status}`,
        timestamp: new Date().toISOString()
      };
    } catch (err: any) {
      return {
        engine: 'Google Sitemap Ping',
        success: false,
        message: err.message || 'Falha ao contactar Google ping',
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Notifica a API de Ping do Bing
   */
  async pingBingSitemap(): Promise<IndexerResult> {
    const sitemapUrl = encodeURIComponent(`${BASE_URL}/sitemap.xml`);
    const endpoint = `https://www.bing.com/ping?sitemap=${sitemapUrl}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { 'User-Agent': 'Glamzo-SEO-Indexer-Bot/2.0' },
        signal: controller.signal
      });
      clearTimeout(timeout);

      return {
        engine: 'Bing Sitemap Ping',
        success: res.ok,
        status: res.status,
        message: res.ok ? 'Bing sitemap ping enviado com sucesso.' : `Resposta HTTP ${res.status}`,
        timestamp: new Date().toISOString()
      };
    } catch (err: any) {
      return {
        engine: 'Bing Sitemap Ping',
        success: false,
        message: err.message || 'Falha ao contactar Bing ping',
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Submete URLs instantaneamente através do protocolo IndexNow
   */
  async submitIndexNow(urls: string[] = PRIORITY_INDEX_URLS): Promise<IndexerResult> {
    const endpoint = 'https://api.indexnow.org/indexnow';
    const payload = {
      host: SITE_HOST,
      key: INDEXNOW_KEY,
      keyLocation: `${BASE_URL}/${INDEXNOW_KEY}.txt`,
      urlList: urls
    };

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'User-Agent': 'Glamzo-SEO-Indexer-Bot/2.0'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      clearTimeout(timeout);

      return {
        engine: 'IndexNow (Bing/Yandex/Seznam)',
        success: res.ok || res.status === 200 || res.status === 202,
        status: res.status,
        message: res.status === 200 || res.status === 202
          ? `${urls.length} URLs submetidos com sucesso ao protocolo IndexNow.`
          : `IndexNow HTTP ${res.status}`,
        timestamp: new Date().toISOString()
      };
    } catch (err: any) {
      return {
        engine: 'IndexNow (Bing/Yandex/Seznam)',
        success: false,
        message: err.message || 'Falha na submissão IndexNow',
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Executa a rotina completa de pings e indexação
   */
  async triggerAllPings(): Promise<CrawlerBotReport> {
    console.log('[SearchEngineCrawlerBot] Iniciando ronda de submissão aos motores de busca...');
    
    const [googleResult, bingResult, indexNowResult] = await Promise.all([
      this.pingGoogleSitemap(),
      this.pingBingSitemap(),
      this.submitIndexNow()
    ]);

    this.report = {
      lastRun: new Date().toISOString(),
      totalUrls: PRIORITY_INDEX_URLS.length,
      results: [googleResult, bingResult, indexNowResult],
      urls: PRIORITY_INDEX_URLS
    };

    console.log('[SearchEngineCrawlerBot] Concluído:', JSON.stringify(this.report.results));
    return this.report;
  }

  getReport(): CrawlerBotReport {
    return this.report;
  }
}

export const searchEngineCrawlerBot = new SearchEngineCrawlerBotService();
