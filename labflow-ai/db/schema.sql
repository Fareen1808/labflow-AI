-- LabFlow AI schema (PostgreSQL). Run: psql labflow -f db/schema.sql
DROP TABLE IF EXISTS audit_log, stock_movements, approvals, purchase_requests,
                     inventory_batches, materials, users CASCADE;

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('employee','manager','admin')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE materials (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  category    TEXT NOT NULL,
  unit        TEXT NOT NULL,                       -- L, kg, g, pcs
  min_stock   NUMERIC(12,2) NOT NULL CHECK (min_stock >= 0),     -- reorder trigger
  target_stock NUMERIC(12,2) NOT NULL,                           -- refill-up-to level
  unit_price  NUMERIC(12,2) NOT NULL DEFAULT 0,
  CHECK (target_stock >= min_stock)
);

CREATE TABLE inventory_batches (
  id           SERIAL PRIMARY KEY,
  material_id  INT NOT NULL REFERENCES materials(id),
  batch_number TEXT NOT NULL,
  quantity     NUMERIC(12,2) NOT NULL CHECK (quantity >= 0),
  expiry_date  DATE,
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (material_id, batch_number)
);
CREATE INDEX idx_batches_material_expiry ON inventory_batches (material_id, expiry_date);

CREATE TABLE purchase_requests (
  id            SERIAL PRIMARY KEY,
  material_id   INT NOT NULL REFERENCES materials(id),
  quantity      NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
  needed_by     DATE,
  priority      TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected','received')),
  source        TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','ai','auto')),
  ai_reason     TEXT,                              -- plain-English explanation
  requested_by  INT NOT NULL REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_pr_status ON purchase_requests (status);

CREATE TABLE approvals (
  id          SERIAL PRIMARY KEY,
  request_id  INT NOT NULL REFERENCES purchase_requests(id),
  approver_id INT NOT NULL REFERENCES users(id),
  decision    TEXT NOT NULL CHECK (decision IN ('approved','rejected')),
  comment     TEXT,
  decided_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE stock_movements (
  id          SERIAL PRIMARY KEY,
  batch_id    INT NOT NULL REFERENCES inventory_batches(id),
  change_qty  NUMERIC(12,2) NOT NULL,             -- +in / -out
  reason      TEXT NOT NULL CHECK (reason IN ('received','consumed','adjustment','expired')),
  request_id  INT REFERENCES purchase_requests(id),
  user_id     INT NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Extra table beyond the original six: who did what, when.
CREATE TABLE audit_log (
  id         SERIAL PRIMARY KEY,
  user_id    INT REFERENCES users(id),
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  INT,
  details    JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
