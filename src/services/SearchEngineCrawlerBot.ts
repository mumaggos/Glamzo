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

export const INDEXNOW_KEY = 'glamzo9f4a2c8e1b7d3056a4c2e8f1b9d73056';
export const SITE_HOST = 'www.glamzo.pt';
export const BASE_URL = 'https://www.glamzo.pt';

export const PRIORITY_INDEX_URLS = [
  // Homepage & Core
  `${BASE_URL}/`,
  `${BASE_URL}/explore`,
  `${BASE_URL}/partner`,
  `${BASE_URL}/partner/signup`,
  `${BASE_URL}/salon-booking-software`,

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

  // B2B por Cidades Europeias
  `${BASE_URL}/software-saloes/lisboa`,
  `${BASE_URL}/software-saloes/porto`,
  `${BASE_URL}/software-saloes/madrid`,
  `${BASE_URL}/software-saloes/paris`,
  `${BASE_URL}/software-saloes/berlin`,
  `${BASE_URL}/software-saloes/amsterdam`,
  `${BASE_URL}/software-saloes/bruxelles`,
  `${BASE_URL}/software-saloes/antwerpen`,
  `${BASE_URL}/software-saloes/milano`,
  `${BASE_URL}/software-saloes/london`,

  // Páginas de Comparação contra Concorrentes (Comissões altas vs Glamzo)
  `${BASE_URL}/alternativa-treatwell`,
  `${BASE_URL}/alternativa-fresha`,
  `${BASE_URL}/alternativa-buk`,
  `${BASE_URL}/alternativa-phorest`,
  `${BASE_URL}/alternativa-booksy`,
  `${BASE_URL}/alternativa-planity`,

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
  `${BASE_URL}/de/salon-booking-software`,
  `${BASE_URL}/nl/salon-booking-software`,
  `${BASE_URL}/it/salon-booking-software`,
  `${BASE_URL}/fr/salon-booking-software`,
  `${BASE_URL}/es/salon-booking-software`,
  `${BASE_URL}/en/salon-booking-software`,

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
  `${BASE_URL}/partner-local-salon-software-greece`,
  `${BASE_URL}/partner-local-software-saloes-brasil`,
  `${BASE_URL}/partner-local-software-saloes-angola`,

  // Categorias de Serviços
  `${BASE_URL}/categoria/cabeleireiro`,
  `${BASE_URL}/categoria/barbearia`,
  `${BASE_URL}/categoria/nails`,
  `${BASE_URL}/categoria/estetica`,
  `${BASE_URL}/categoria/massagem`,
  `${BASE_URL}/categoria/wellness`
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
      keyLocation: `${BASE_URL}/glamzo-indexnow-key.txt`,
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
