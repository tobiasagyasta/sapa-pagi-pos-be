// $1: requested lines, $2: generated order number, $3: authenticated cashier.
// A single statement gives validation and both inserts the same database snapshot.
export const CREATE_ORDER_SQL = `
WITH lines AS (
  SELECT uuid_generate_v4() AS id, input.position, m.id AS menu_id,
         m.name, m.price, m.is_available, input.quantity,
         NULLIF(input.notes, '') AS notes, m.price * input.quantity AS subtotal
  FROM jsonb_to_recordset($1::jsonb)
    AS input("menuId" uuid, quantity integer, notes text, position integer)
  LEFT JOIN menus m ON m.id = input."menuId" AND m."deletedAt" IS NULL
), validation AS (
  SELECT count(*) = 0 OR count(menu_id) <> count(*) AS missing,
         (array_agg(name ORDER BY position) FILTER (WHERE NOT is_available))[1] AS unavailable,
         sum(subtotal)::integer AS subtotal
  FROM lines
), current_settings AS (
  SELECT tax_enabled, tax_percentage FROM settings ORDER BY "updatedAt" DESC LIMIT 1
), defaults AS (
  INSERT INTO settings (tax_enabled, tax_percentage)
  SELECT true, 11 FROM validation
  WHERE NOT missing AND unavailable IS NULL AND NOT EXISTS (SELECT FROM current_settings)
  RETURNING tax_enabled, tax_percentage
), pricing AS (
  SELECT subtotal, CASE WHEN tax_enabled THEN tax_percentage ELSE 0 END AS rate
  FROM validation CROSS JOIN (
    SELECT * FROM current_settings UNION ALL SELECT * FROM defaults
  ) AS config
  WHERE NOT missing AND unavailable IS NULL
), totals AS (
  SELECT subtotal, rate, round(subtotal::numeric * rate / 100)::integer AS tax
  FROM pricing
), new_order AS (
  INSERT INTO orders (order_number, cashier_id, subtotal, tax_amount, tax_percentage_snapshot, total)
  SELECT $2, $3, subtotal, tax, rate, subtotal + tax FROM totals
  RETURNING id, order_number AS "orderNumber", cashier_id AS "cashierId", subtotal,
            tax_amount AS "taxAmount", tax_percentage_snapshot AS "taxPercentageSnapshot",
            total, status, "createdAt", "updatedAt"
), new_items AS (
  INSERT INTO order_items (id, order_id, menu_id, menu_name_snapshot, price_snapshot,
                           quantity, subtotal, notes)
  SELECT l.id, o.id, l.menu_id, l.name, l.price, l.quantity, l.subtotal, l.notes
  FROM new_order o CROSS JOIN lines l
  RETURNING id, order_id AS "orderId", menu_id AS "menuId",
            menu_name_snapshot AS "menuNameSnapshot", price_snapshot AS "priceSnapshot",
            quantity, subtotal, notes
)
SELECT v.missing, v.unavailable, o.*,
       (SELECT json_agg(i ORDER BY l.position) FROM new_items i JOIN lines l USING (id)) AS items
FROM validation v LEFT JOIN new_order o ON true
`;
