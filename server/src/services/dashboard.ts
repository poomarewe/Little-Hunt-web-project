import type { Database } from '../db/database.js';

// Order snapshots, rather than current catalog prices, are the source of sales totals.
export async function dashboard(db: Database, days: number) {
  const result = await db.query(
    `WITH period AS (
       SELECT (now() AT TIME ZONE 'Asia/Bangkok')::date AS today
     ), orders AS (
       SELECT c.id,c.member_id,c.confirmed_at,
         (c.confirmed_at AT TIME ZONE 'Asia/Bangkok')::date AS day,
         COALESCE(sum(i.quantity*i.unit_price),0) AS total,
         COALESCE(sum(i.quantity),0)::int AS quantity
       FROM carts c LEFT JOIN cart_items i ON i.cart_id=c.id
       WHERE c.status='confirmed' AND c.confirmed_at<=now()
       GROUP BY c.id
     ), selected AS (
       SELECT o.* FROM orders o,period p WHERE o.day>=p.today-($1::int-1)
     )
     SELECT json_build_object(
       'days',$1::int,
       'timeZone','Asia/Bangkok',
       'revenue',(SELECT COALESCE(sum(total),0)::numeric(20,2)::text FROM selected),
       'orderCount',(SELECT count(*)::int FROM selected),
       'itemsSold',(SELECT COALESCE(sum(quantity),0)::int FROM selected),
       'averageOrder',(SELECT COALESCE(avg(total),0)::numeric(20,2)::text FROM selected),
       'allTimeRevenue',(SELECT COALESCE(sum(total),0)::numeric(20,2)::text FROM orders),
       'productCount',(SELECT count(*)::int FROM products),
       'memberCount',(SELECT count(*)::int FROM members WHERE role='member'),
       'daily',COALESCE((SELECT json_agg(d ORDER BY d.date) FROM (
         SELECT to_char(p.today-g.day_offset,'YYYY-MM-DD') AS date,
           COALESCE(sum(s.total),0)::numeric(20,2)::text AS revenue,
           count(s.id)::int AS orders
         FROM period p CROSS JOIN generate_series(0,$1::int-1) AS g(day_offset)
         LEFT JOIN selected s ON s.day=p.today-g.day_offset
         GROUP BY p.today,g.day_offset
       ) d),'[]'::json),
       'recentOrders',COALESCE((SELECT json_agg(r ORDER BY r."confirmedAt" DESC,r.id) FROM (
         SELECT s.id,s.confirmed_at AS "confirmedAt",s.quantity,
           s.total::numeric(20,2)::text AS total,m.name AS "memberName"
         FROM selected s JOIN members m ON m.id=s.member_id
         ORDER BY s.confirmed_at DESC,s.id LIMIT 5
       ) r),'[]'::json),
       'topProducts',COALESCE((SELECT json_agg(t ORDER BY t.quantity DESC,t.id) FROM (
         SELECT i.product_id AS id,(array_agg(i.product_name ORDER BY s.confirmed_at DESC,s.id))[1] AS name,
           sum(i.quantity)::int AS quantity,sum(i.quantity*i.unit_price)::numeric(20,2)::text AS revenue
         FROM cart_items i JOIN selected s ON s.id=i.cart_id
         GROUP BY i.product_id ORDER BY quantity DESC,i.product_id LIMIT 5
       ) t),'[]'::json)
     ) AS dashboard`,
    [days],
  );
  return result.rows[0].dashboard;
}
