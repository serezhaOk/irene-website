-- Items: every piece exists once. Money is stored in euro cents.
CREATE TABLE items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  sku           TEXT    NOT NULL UNIQUE,            -- e.g. IR-0042, also the URL slug
  title         TEXT    NOT NULL DEFAULT '',
  description   TEXT    NOT NULL DEFAULT '',
  price_cents   INTEGER NOT NULL DEFAULT 0,
  category      TEXT    NOT NULL DEFAULT '',
  size          TEXT    NOT NULL DEFAULT '',
  measurements  TEXT    NOT NULL DEFAULT '{}',      -- JSON: {"length": 70, "chest": 52, ...} in cm
  composition   TEXT    NOT NULL DEFAULT '',
  care          TEXT    NOT NULL DEFAULT '',
  published     INTEGER NOT NULL DEFAULT 0,         -- 0 = draft, 1 = published
  status        TEXT    NOT NULL DEFAULT 'available'
                CHECK (status IN ('available', 'reserved', 'sold')),
  reserved_until  INTEGER,                          -- unix seconds; reservation is void after this
  reservation_token TEXT,                           -- id of the checkout attempt holding the reservation
  checkout_session_id TEXT,                         -- its Stripe Checkout session
  sold_at       INTEGER,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at    INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX items_listing ON items (published, status, sort_order);

CREATE TABLE photos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id     INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  r2_key      TEXT    NOT NULL UNIQUE,
  width       INTEGER,
  height      INTEGER,
  position    INTEGER NOT NULL DEFAULT 0,             -- 0 = cover
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX photos_item ON photos (item_id, position);

CREATE TABLE orders (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  stripe_session_id  TEXT    NOT NULL UNIQUE,
  stripe_payment_intent TEXT,
  status             TEXT    NOT NULL DEFAULT 'paid'
                     CHECK (status IN ('paid', 'shipped', 'delivered', 'returned', 'refunded')),
  zone               TEXT    NOT NULL,                -- home | us | world
  country            TEXT,
  customer_name      TEXT,
  customer_email     TEXT,
  shipping_address   TEXT,                            -- JSON from Stripe
  amount_total       INTEGER,                         -- in the currency the buyer paid
  currency           TEXT,
  amount_eur_cents   INTEGER,                         -- items + shipping (+ duties) in EUR
  tracking_number    TEXT,
  note               TEXT,
  created_at         INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at         INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE order_items (
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id      INTEGER NOT NULL REFERENCES items(id),
  sku          TEXT    NOT NULL,
  title        TEXT    NOT NULL,
  price_cents  INTEGER NOT NULL,
  PRIMARY KEY (order_id, item_id)
);

-- Cookieless analytics: no visitor ids, no IPs, only what happened and when.
CREATE TABLE events (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  day     TEXT    NOT NULL,                           -- YYYY-MM-DD (UTC)
  type    TEXT    NOT NULL CHECK (type IN ('pageview', 'item_view', 'cart_add', 'cart_remove', 'checkout_start')),
  path    TEXT,
  sku     TEXT,
  ts      INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX events_day ON events (day, type);

CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
INSERT INTO settings (key, value) VALUES
  ('shop_paused',          '0'),
  ('shipping_home_cents',  '500'),
  ('shipping_world_cents', '1500'),
  ('shipping_us_cents',    '2500'),
  ('us_duty_percent',      '15');

-- Running number for SKUs.
CREATE TABLE sku_counter (id INTEGER PRIMARY KEY CHECK (id = 1), next INTEGER NOT NULL);
INSERT INTO sku_counter (id, next) VALUES (1, 1);
