-- Demo items for local development only. Photos are added through /admin.
INSERT INTO items (sku, title, description, price_cents, category, size, measurements, composition, care, published) VALUES
  ('IR-0001', 'Linen wrap dress', 'Hand-dyed linen, wraps at the waist.', 18000, 'Dresses', 'S', '{"length":118,"chest":46}', '100% linen', 'Hand wash cold', 1),
  ('IR-0002', 'Wool cardigan', 'Chunky hand-knit cardigan with horn buttons.', 22000, 'Knitwear', 'M', '{"length":62,"chest":54,"sleeve":58}', '100% wool', 'Dry clean', 1),
  ('IR-0003', 'Silk scarf', 'Draft: not published yet.', 6000, 'Accessories', 'One size', '{"length":180}', '100% silk', 'Dry clean', 0);
UPDATE sku_counter SET next = 4 WHERE id = 1;
