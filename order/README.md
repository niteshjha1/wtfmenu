# Wht D Fork online ordering

Serve the repository root over HTTPS or localhost. Open /order.html. Menu and home link to this page. No build step.

The page reads the public Google Sheet as CSV on each visit. Keep Menu ID values unique and stable. The fallback menu.csv is a snapshot of that export. Replace it when prices change. Check the source sheet's Crown Pizza prices (MENU-079 through 081) before launch. The site preserves the listed prices. Section artwork is illustrative and generated for this menu. Fonts and licenses are in order/fonts.

## Receiving orders

By default, the customer reviews and sends a WhatsApp draft to the number in site-config.js. Staff must verify availability, prices and payment. Opening WhatsApp does not confirm an order. Only item IDs and counts are stored locally.

Edit settings.js to enable delivery and specify a fee in rupees. For manual UPI, supply a verified business UPI ID and/or put a merchant QR image in this folder and set qr to 'order/merchant-qr.png'. Verify the recipient and test on a phone before launch. The reference number is a claim only. Check the actual credit in the merchant account before fulfilling. Leave both blank for pay in person only.

## Future Android integration

Set endpoint only after deploying an HTTPS order service. This replaces WhatsApp. POST JSON includes requestId (UUID), lines [{id, quantity}], mode, location, customer, phone, notes, method, optional utr and total (INR). Respond with HTTP 2xx and JSON containing orderId after durable storage. Allow the site's origin in CORS. Deduplicate requestId, validate quantities, look up canonical items and recalculate totals and delivery charges server-side. Reject stale prices. Require merchant verification or signed provider confirmation before marking paid. Keep customer data in staff-only storage and notify the authenticated Android app. No server, payment verification or Android client is deployed here.

## Test

Run python tests/order.py from the repository root with Python Playwright and /usr/bin/chromium. Sheet, order endpoint and WhatsApp are intercepted. No real orders are sent.
