-- Demo items for local development only: placeholder names and prices.
-- Photos are added through /admin.
INSERT INTO items (sku, title, description, price_cents, category, size, published, sort_order) VALUES
  ('IR-0001', 'Draped long-sleeve top', 'Placeholder description.', 12000, 'Tops', 'S', 1, 1),
  ('IR-0002', 'Sheer tank top', 'Placeholder description.', 9000, 'Tops', 'M', 1, 2),
  ('IR-0003', 'Long V-neck dress', 'Placeholder description.', 18000, 'Dresses', 'S', 1, 3);
UPDATE sku_counter SET next = 4 WHERE id = 1;
