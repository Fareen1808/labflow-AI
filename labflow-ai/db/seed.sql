-- Users are created by `node server/src/seed-users.js` (needs bcrypt hashes).
-- Material + batch demo data matching the interview story:
INSERT INTO materials (name, category, unit, min_stock, target_stock, unit_price) VALUES
 ('Ethanol',       'Solvent',  'L',  10, 30, 450),
 ('Glucose',       'Nutrient', 'kg', 10, 40, 120),
 ('Yeast extract', 'Nutrient', 'kg',  5, 15, 900),
 ('Agar powder',   'Media',    'kg',  2, 6, 2200),
 ('Petri dishes',  'Consumable','pcs',200,600, 8);

INSERT INTO inventory_batches (material_id, batch_number, quantity, expiry_date)
SELECT id, 'ETH-001', 5,  CURRENT_DATE + 200 FROM materials WHERE name='Ethanol';
INSERT INTO inventory_batches (material_id, batch_number, quantity, expiry_date)
SELECT id, 'GLU-001', 25, CURRENT_DATE + 365 FROM materials WHERE name='Glucose';
INSERT INTO inventory_batches (material_id, batch_number, quantity, expiry_date)
SELECT id, 'YE-001',  1,  CURRENT_DATE + 5   FROM materials WHERE name='Yeast extract';  -- expiring soon
INSERT INTO inventory_batches (material_id, batch_number, quantity, expiry_date)
SELECT id, 'YE-002',  1,  CURRENT_DATE + 90  FROM materials WHERE name='Yeast extract';
INSERT INTO inventory_batches (material_id, batch_number, quantity, expiry_date)
SELECT id, 'AG-001',  4,  CURRENT_DATE + 400 FROM materials WHERE name='Agar powder';
INSERT INTO inventory_batches (material_id, batch_number, quantity, expiry_date)
SELECT id, 'PD-001',  450, NULL FROM materials WHERE name='Petri dishes';
