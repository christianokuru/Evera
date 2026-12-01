import { pool } from "./utils";

/** Remove everything the E2E run created (prefixed emails only). */
export default async function teardown() {
  await pool.query(`delete from coupon_redemption where email like 'e2e-%'`);
  await pool.query(`delete from "order" where email like 'e2e-%'`);
  await pool.query(`delete from subscriber where email like 'e2e-%'`);
  await pool.query(`delete from stock_alert where email like 'e2e-%'`);
  await pool.query(`delete from quiz_result where email like 'e2e-%'`);
  await pool.query(`delete from coupon where code like 'E2E%'`);
  await pool.query(`delete from "user" where email like 'e2e-%'`);
  await pool.query(`delete from product where slug like 'e2e-%' and id not in (select v.product_id from product_variant v join order_item oi on oi.variant_id = v.id)`);
  await pool.end();
}
