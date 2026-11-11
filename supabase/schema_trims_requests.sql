-- ============================================================
-- Trims Request & Allocation Table for Sourcing & Floor TLs
-- ============================================================

CREATE TABLE IF NOT EXISTS trims_requests (
  id BIGSERIAL PRIMARY KEY,
  module TEXT NOT NULL,
  so_li TEXT NOT NULL,
  customer TEXT,
  style TEXT,
  requested_qty NUMERIC NOT NULL DEFAULT 0,
  issued_qty NUMERIC NOT NULL DEFAULT 0,
  leader_name TEXT NOT NULL,
  trims_variety TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'READY_FOR_ISSUE', 'ISSUED', 'CANCELLED'
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for speedy queries by module and so_li
CREATE INDEX IF NOT EXISTS idx_trims_requests_so_li ON trims_requests (so_li);
CREATE INDEX IF NOT EXISTS idx_trims_requests_module ON trims_requests (module);
CREATE INDEX IF NOT EXISTS idx_trims_requests_status ON trims_requests (status);

-- Enable Row Level Security
ALTER TABLE trims_requests ENABLE ROW LEVEL SECURITY;

-- Allow public / anon read and write access
DROP POLICY IF EXISTS "Allow anon read trims_requests" ON trims_requests;
CREATE POLICY "Allow anon read trims_requests" ON trims_requests FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow anon insert trims_requests" ON trims_requests;
CREATE POLICY "Allow anon insert trims_requests" ON trims_requests FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon update trims_requests" ON trims_requests;
CREATE POLICY "Allow anon update trims_requests" ON trims_requests FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow anon delete trims_requests" ON trims_requests;
CREATE POLICY "Allow anon delete trims_requests" ON trims_requests FOR DELETE USING (true);
