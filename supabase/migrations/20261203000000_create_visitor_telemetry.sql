-- Real Visitor & Funnel Telemetry Store
CREATE TABLE IF NOT EXISTS public.site_visitor_events (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'scroll_depth', 'cta_click', 'funnel_step', 'session_end')),
  path TEXT NOT NULL,
  title TEXT,
  label TEXT,
  stage TEXT,
  scroll_depth INTEGER DEFAULT 0,
  duration_ms INTEGER DEFAULT 0,
  country TEXT DEFAULT 'XX',
  device TEXT DEFAULT 'desktop',
  lang TEXT DEFAULT 'pt',
  source TEXT DEFAULT 'Direct',
  referrer TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  has_ad_click BOOLEAN DEFAULT FALSE,
  ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_visitor_events_created_at ON public.site_visitor_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_visitor_events_session_id ON public.site_visitor_events (session_id);
CREATE INDEX IF NOT EXISTS idx_site_visitor_events_path ON public.site_visitor_events (path);

ALTER TABLE public.site_visitor_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public telemetry insert" ON public.site_visitor_events;
CREATE POLICY "Allow public telemetry insert"
  ON public.site_visitor_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow admin read telemetry" ON public.site_visitor_events;
CREATE POLICY "Allow admin read telemetry"
  ON public.site_visitor_events
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
    )
  );
