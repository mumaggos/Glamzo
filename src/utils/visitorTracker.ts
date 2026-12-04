export type VisitorEventType =
  | 'page_view'
  | 'scroll_depth'
  | 'cta_click'
  | 'funnel_step'
  | 'session_end';

export interface VisitorEventPayload {
  sessionId: string;
  visitorId: string;
  eventType: VisitorEventType;
  path: string;
  title?: string;
  label?: string;
  scrollDepth?: number;
  durationMs?: number;
  stage?: string;
  referrer?: string;
  lang?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  hasAdClick?: boolean;
  ts: number;
}

const SESSION_KEY = 'glamzo_vt_session';
const VISITOR_KEY = 'glamzo_vt_visitor';
const IGNORED_PREFIXES = ['/admin', '/staff', '/chamadas', '/api'];

let queue: VisitorEventPayload[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let currentPagePath = '';
let currentPageEnteredAt = Date.now();
let currentPageMaxScroll = 0;
let currentPageRecordedThresholds = new Set<number>();
let listenersBound = false;

function getOrCreateId(storage: Storage | undefined, key: string, prefix: string): string {
  try {
    if (!storage) return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
    const existing = storage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
        : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    storage.setItem(key, generated);
    return generated;
  } catch {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

const TELEMETRY_CRAWLER_REGEX = /bot|crawl|spider|slurp|googlebot|adsbot-google|mediapartners-google|bingbot|yandex|duckduck|baidu|applebot|headlesschrome|lighthouse|facebookexternalhit|facebot|whatsapp|instagram|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|pinterest|chatgpt-user|oai-searchbot|claude-web|claudebot|perplexity|ahrefs|semrush|screaming|siteimprove|gtmetrix|pingdom|curl\/|wget\/|python-requests|scrapy/i;

function isTelemetryCrawler(): boolean {
  return typeof navigator !== 'undefined' && TELEMETRY_CRAWLER_REGEX.test(navigator.userAgent || '');
}

function shouldTrackPath(pathname: string): boolean {
  if (!pathname || typeof window === 'undefined') return false;
  if (isTelemetryCrawler()) return false;
  return !IGNORED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function getAcquisitionContext() {
  if (typeof window === 'undefined') {
    return { referrer: '', lang: 'pt', utmSource: '', utmMedium: '', utmCampaign: '', hasAdClick: false };
  }
  const params = new URLSearchParams(window.location.search);
  const storedUtm = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('glamzo_vt_utm') || '{}');
    } catch {
      return {};
    }
  })();

  const utmSource = params.get('utm_source') || storedUtm.utmSource || '';
  const utmMedium = params.get('utm_medium') || storedUtm.utmMedium || '';
  const utmCampaign = params.get('utm_campaign') || storedUtm.utmCampaign || '';
  const hasAdClick = Boolean(
    params.get('gclid') ||
      params.get('gad_source') ||
      params.get('wbraid') ||
      params.get('gbraid') ||
      params.get('fbclid') ||
      storedUtm.hasAdClick
  );
  const referrer = document.referrer && !document.referrer.includes(window.location.host)
    ? document.referrer.slice(0, 200)
    : storedUtm.referrer || '';

  try {
    sessionStorage.setItem(
      'glamzo_vt_utm',
      JSON.stringify({ utmSource, utmMedium, utmCampaign, hasAdClick, referrer })
    );
  } catch {}

  return {
    referrer,
    lang: (navigator.language || 'pt').slice(0, 12),
    utmSource: utmSource.slice(0, 80),
    utmMedium: utmMedium.slice(0, 80),
    utmCampaign: utmCampaign.slice(0, 100),
    hasAdClick,
  };
}

function enqueue(event: VisitorEventPayload) {
  queue.push(event);
  if (queue.length >= 6) {
    flushVisitorEvents(false);
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushVisitorEvents(false);
    }, 2500);
  }
}

export function flushVisitorEvents(useBeacon = false) {
  if (typeof window === 'undefined' || queue.length === 0) return;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const batch = queue.splice(0, 20);
  const payload = JSON.stringify({ events: batch });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/analytics/track', blob);
      if (sent) return;
    } catch {}
  }

  try {
    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: useBeacon,
    }).catch(() => {});
  } catch {}
}

function computeScrollDepth(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const docEl = document.documentElement;
  const scrollTop = window.scrollY || docEl.scrollTop || 0;
  const docHeight = Math.max(1, docEl.scrollHeight);
  return Math.min(100, Math.max(0, Math.round(((scrollTop + window.innerHeight * 0.25) / docHeight) * 100)));
}

function emitPageLeaveSummary(useBeacon: boolean) {
  if (!currentPagePath || !shouldTrackPath(currentPagePath)) return;
  const durationMs = Math.max(0, Math.min(3600000, Date.now() - currentPageEnteredAt));
  const ctx = getAcquisitionContext();
  enqueue({
    sessionId: getOrCreateId(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined, SESSION_KEY, 'vs'),
    visitorId: getOrCreateId(typeof localStorage !== 'undefined' ? localStorage : undefined, VISITOR_KEY, 'vv'),
    eventType: 'session_end',
    path: currentPagePath,
    scrollDepth: currentPageMaxScroll,
    durationMs,
    ...ctx,
    ts: Date.now(),
  });
  if (useBeacon) {
    flushVisitorEvents(true);
  }
}

function bindGlobalListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  let scrollTicking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (scrollTicking || !currentPagePath || !shouldTrackPath(currentPagePath)) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        scrollTicking = false;
        const pct = computeScrollDepth();
        if (pct > currentPageMaxScroll) {
          currentPageMaxScroll = pct;
        }
        for (const threshold of [25, 50, 75, 90]) {
          if (pct >= threshold && !currentPageRecordedThresholds.has(threshold)) {
            currentPageRecordedThresholds.add(threshold);
            const ctx = getAcquisitionContext();
            enqueue({
              sessionId: getOrCreateId(sessionStorage, SESSION_KEY, 'vs'),
              visitorId: getOrCreateId(localStorage, VISITOR_KEY, 'vv'),
              eventType: 'scroll_depth',
              path: currentPagePath,
              scrollDepth: threshold,
              durationMs: Math.max(0, Date.now() - currentPageEnteredAt),
              ...ctx,
              ts: Date.now(),
            });
          }
        }
      });
    },
    { passive: true }
  );

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      emitPageLeaveSummary(true);
    }
  });

  window.addEventListener('pagehide', () => {
    emitPageLeaveSummary(true);
  });
}

export function trackPageVisit(pathname: string, title?: string) {
  if (!shouldTrackPath(pathname)) return;
  bindGlobalListeners();

  if (currentPagePath && currentPagePath !== pathname) {
    emitPageLeaveSummary(false);
  }

  currentPagePath = pathname;
  currentPageEnteredAt = Date.now();
  currentPageMaxScroll = 0;
  currentPageRecordedThresholds = new Set<number>();

  const ctx = getAcquisitionContext();
  enqueue({
    sessionId: getOrCreateId(sessionStorage, SESSION_KEY, 'vs'),
    visitorId: getOrCreateId(localStorage, VISITOR_KEY, 'vv'),
    eventType: 'page_view',
    path: pathname,
    title: (title || (typeof document !== 'undefined' ? document.title : '')).slice(0, 120),
    ...ctx,
    ts: Date.now(),
  });
  flushVisitorEvents(false);
}

export function trackVisitorEvent(
  eventType: Exclude<VisitorEventType, 'page_view' | 'session_end'>,
  label: string,
  stage?: string
) {
  if (typeof window === 'undefined') return;
  const pathname = window.location.pathname;
  if (!shouldTrackPath(pathname)) return;
  bindGlobalListeners();

  const ctx = getAcquisitionContext();
  enqueue({
    sessionId: getOrCreateId(sessionStorage, SESSION_KEY, 'vs'),
    visitorId: getOrCreateId(localStorage, VISITOR_KEY, 'vv'),
    eventType,
    path: pathname,
    label: label.slice(0, 100),
    stage: stage ? stage.slice(0, 60) : undefined,
    scrollDepth: currentPageMaxScroll,
    durationMs: Math.max(0, Date.now() - currentPageEnteredAt),
    ...ctx,
    ts: Date.now(),
  });
  flushVisitorEvents(false);
}
