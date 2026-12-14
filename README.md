# Amriza Foods

Use Node 24.13 or newer. Run `npm ci`, then `npm run dev` for the storefront preview. Vite does not accept orders. For a production build run `npm run build` then `npm start`. The Node service listens on 127.0.0.1:3000 by default and serves only dist and the API. Set HOST and PORT for your host.

## Before taking orders

- Replace the four example 100 g products, prices, images and copy with approved information. Keep the existing catalogue order because saved carts use array positions. When adding products, update the scroll steps, hero palette and category mapping. Change the cart version if replacing or reordering items.
- Add your business contact details, product labels, privacy notice, return terms and delivery policies. Decide who will confirm stock, shipping fees and payment by phone. Checkout creates a request only. It reserves available stock in the order transaction. Payment and shipment are handled manually.
- Run a single server on persistent storage behind HTTPS. Keep the database outside the web root and source tree. Restrict access to the service account, arrange backups and a customer data retention process. The built-in Node SQLite module is experimental in Node 24.13. For multiple replicas move orders to shared storage first. Configure proxy rate limiting for your network. With the default Express settings requests from one reverse proxy share a rate limit.
- Inject ADMIN_TOKEN as a unique random server secret of at least 32 characters, and ORDER_DB as an absolute SQLite file path in an existing private directory. Set ALLOW_ORDERS=true only after verification. Do not prefix these with VITE_. Restart the server. Unset ALLOW_ORDERS to stop accepting new requests while retaining the inbox.
- Visit /admin.html on the production server and enter the token to view or update requests. The page keeps it in memory only. This is a single-operator order inbox. Use Inventory to add real stock before enabling orders. New live products start at zero. My orders stores the last 30 request IDs and separate access keys in the browser. Clearing browser storage loses private access. Keep the device private. Older orders without an access key retain basic status only.

## Checks

Run `npm test` with the dev server at localhost:5173 and Chrome installed. Run `npm run test:orders` for a production build and a test with a disposable local SQLite file and random credentials. Never use real customer data for tests.

## Integration points

The catalogue is in catalog.js. Store interactions and checkout are in store.js. The POST /api/orders handler in server.js validates the quantities and recomputes the subtotal from the server catalogue. The UUID is the unique request key. Keep those checks and unique constraints when replacing SQLite with Supabase. Use stable product IDs and authenticated access with server-side authorization before adding customer accounts. Add separate payment and delivery states with verified provider events when those services are ready. Keep provider secrets on the server.

## Recipe offers

The amounts in pricing.js are sample rupee prices. Review margins before enabling orders. Paneer Butter Masala is ₹299 for three pouches, Dal Tadka is ₹149 for two and Punjabi Chole is ₹349 for all four. Only spice pouches are sold. Food photos illustrate serving ideas. The cart chooses the largest combined discount without counting a pouch twice. Each server request is priced again. Update the independent expectations in tests/pricing.mjs if offer prices change.


## End-to-end demo

Run npm run demo to start http://127.0.0.1:3017. The first run creates 50 sample pouches per product and an admin token in the local .amriza-demo folder under the user profile. Use fictitious details only. Keep admin-token.txt private.

1. Add a combo, open checkout, review sample details and send a test request.
2. Open /admin.html in a second tab. Use Inventory to change quantities. Agree delivery costs first, enter the fee in whole rupees and save Confirmed. This assigns a unique pro forma number and locks the fee.
3. Open My orders on the original browser and refresh. Download the PDF. The admin can download it too. Seller details and order prices are captured for the document. Payment and fulfilment status update on each download.
4. The operator records Packed, Dispatched, then Delivered. Enter the courier reference manually. Record Paid only when funds have actually been received. A buyer can cancel a Requested order or request a return after delivery. Cancellations before dispatch release stock. A return does not automatically put food back on sale. Record Refunded after handling the refund outside the app. No automatic money movement occurs.

## Launch checks and remaining work

- Set SELLER_NAME, SELLER_ADDRESS and SELLER_FSSAI from verified records. Have the seller's tax adviser confirm final billing, product classifications, tax treatment, place of supply, discounts, shipping and returns. The app produces pro forma PDFs only. Use a separate verified process for statutory invoices and credit notes. Test fonts for all intended languages before accepting addresses in those scripts.
- Review pending reservations regularly. They hold stock until cancelled or fulfilled. Define who handles returns, failed deliveries, offline payments, refunds and support. SMS and email notifications remain to be integrated.
- Keep demo data separate from real orders. Never enable SANDBOX on the public host. Configure TLS, backups with a tested restore, monitoring and alerts. Run load and security tests in staging. Replace the shared admin token with individual roles and MFA for multiple staff. Add verified recovery for cross-device history.
- Add catalogue management, stable SKU identifiers and product batch and expiry records before expanding beyond four products. Keep product names stable until stock identifiers are migrated. Earlier orders created before stock control must be reconciled manually.
- Confirm the production flow with a test shipment, settlement and refund before opening sales. Supabase, carrier and gateway integrations are deferred.
