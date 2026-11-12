-- ============================================================
-- Trims Materials Master Table (SAP Material Numbers per SO_LI)
-- ============================================================

CREATE TABLE IF NOT EXISTS trims_materials (
  id BIGSERIAL PRIMARY KEY,
  so_li TEXT NOT NULL,
  material TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for speedy joins by SO_LI
CREATE INDEX IF NOT EXISTS idx_trims_materials_so_li ON trims_materials (so_li);

-- Enable Row Level Security
ALTER TABLE trims_materials ENABLE ROW LEVEL SECURITY;

-- Allow anon read and write
DROP POLICY IF EXISTS "Allow anon read trims_materials" ON trims_materials;
CREATE POLICY "Allow anon read trims_materials" ON trims_materials FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow anon insert trims_materials" ON trims_materials;
CREATE POLICY "Allow anon insert trims_materials" ON trims_materials FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon update trims_materials" ON trims_materials;
CREATE POLICY "Allow anon update trims_materials" ON trims_materials FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow anon delete trims_materials" ON trims_materials;
CREATE POLICY "Allow anon delete trims_materials" ON trims_materials FOR DELETE USING (true);
