-- Products a test makes for itself (2026-12-07). No two tests share data: a
-- test that buys, restocks or refunds makes its own product through the test
-- hook POST /api/bank/test/products (bank/index.js), owned by its run key, so
-- the shop's own 48 products are never changed by a test and two tests, or
-- two copies of one test, never buy the same thing.
--
-- owner_run_key is empty for the shop's own products and holds the run key
-- for a test's product. The catalogue lists show only the shop's own; a
-- test's product is reached by its id alone.
ALTER TABLE bank_shop_products ADD COLUMN owner_run_key text;

-- The shop's own ids stay sku-001 to sku-048; a test's product is
-- test-<12 letters and digits>, and only a test's product may have one.
ALTER TABLE bank_shop_products DROP CONSTRAINT bank_shop_products_id_check;
ALTER TABLE bank_shop_products ADD CONSTRAINT bank_shop_products_id_check CHECK (
  (owner_run_key IS NULL AND id ~ '^sku-[0-9]{3}$')
  OR (owner_run_key IS NOT NULL AND id ~ '^test-[a-z0-9]{12}$')
);
