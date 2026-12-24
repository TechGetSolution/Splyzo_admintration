# Splyzo Admin Dashboard Website

Responsive admin website — navy (#0B2E5F) / orange (#FF7A00) design. Desktop, tablet aur mobile par chalta hai (mobile par sidebar ☰ menu se khulta hai).
Koi build step nahi hai — plain HTML/CSS/JS hai, isliye kahin bhi host ho jayega. Supplier map bhi CSS se bana hai, koi external map library nahi hai.

## Subah demo check — step by step

### Option A: Sirf dashboard (demo data) — sabse aasan
```bash
cd admin_dashboard
npm start          # http://localhost:5173
```
1. Browser mein `http://localhost:5173` kholo.
2. Login screen par mobile `9999999999` aur OTP `123456` pehle se bhara milega — **Login karo** dabao.
3. Backend band hai, isliye upar peela banner aayega: *"Backend API se connect nahi hua — demo data dikha raha hai"*. Ye normal hai.
4. Har page demo data se khulega aur buttons kaam karenge (approve/reject, status badalna, naya supplier/coupon add karna — sab local/demo mein hoga, page refresh par reset ho jayega).

### Option B: Backend ke saath live data
```bash
# 1) Pehle backend chalao (alag terminal mein)
cd ../backend && npm install && npm start     # http://localhost:4000

# 2) Phir dashboard (dusre terminal mein)
cd admin_dashboard
npm start                                     # http://localhost:5173
```
1. Browser mein `http://localhost:5173` kholo.
2. Mobile `9999999999`, OTP `123456`, API URL `http://localhost:4000/api/v1` (default) — **Login karo**.
3. Upar badge **"Live API connected"** dikhega aur peela banner nahi aayega — matlab real backend data aa raha hai.
4. Koi naya endpoint backend mein abhi na bana ho to wo page demo/local data se chal jayega, baaki pages live rahenge. Change karne par toast mein likha aayega ki API nahi mila aur local save hua.

Port badalna ho to: `PORT=8080 npm start` (dashboard), backend ka port uske apne setup se badlega — phir login screen/Settings mein API URL bhi badal do.

## Demo login
- Mobile: `9999999999` (admin)
- OTP: `123456` (demo mode — koi real SMS nahi jata)
- API URL login screen par badal sakte ho (default `http://localhost:4000/api/v1`)

## Pages
- **Dashboard** — revenue, orders, suppliers, customers, products, bulk quotes, **service bookings aur product suggestions** ke stat cards + orders-by-status chart + recent orders (delivery type badge ke saath)
- **Suppliers** — upar **nearby suppliers ka map view** (beech mein "Aap", aas-paas pins distance ke saath; hara = khula, grey = band, orange = approval pending), **naya supplier add form** (naam, owner, phone, area, address, lat, lng, categories — PENDING mein jata hai), aur table (distance, rating + reviews, khula/band badge, categories, status, approve/reject)
- **Customers** — customer list
- **Categories** — add / delete (Cement se Lighting tak 12 categories demo mein)
- **Products** — search, stock warning, delete
- **Orders** — har order ka card: **delivery type badge** (⚡ Express 30-min / 📅 Scheduled / 🚚 Standard), **tracking timeline** (Order mila → Confirm → Pack hua → Raste mein → Deliver ho gaya), **delivery partner ka naam + phone**, **ETA (minute)**, address, items, aur "Status aage badhao" button
- **Service Bookings** 🆕 — plumber/electrician/painter jaisi bookings ki list; Pending ko **Confirm**, Confirmed ko **Complete**, ya **Cancel** karo
- **Product Suggestions** 🆕 — customer ne jo product maanga lekin catalog mein nahi mila; **Added ✓ / Reject / New** mark karo
- **Offers / Coupons** 🆕 — chal rahe offers ke cards, coupon codes ki list (discount, max discount, minimum order, valid till), aur **naya coupon add form**
- **Bulk Quotes** — quote requests aur supplier price
- **Payments** — paid total + payment list
- **Settings** — API URL, delivery fee, free-delivery limit, support contact

## Backend API (jo dashboard use karta hai)
Base: `http://localhost:4000/api/v1`, response `{ success, data }`, login ke baad Bearer token.
- `POST /auth/verify-otp` — admin login
- `GET /admin/stats` — dashboard stats (service bookings / suggestions count yahan ho to wahi use hota hai, warna alag endpoint se)
- `GET /admin/suppliers`, `POST /admin/suppliers` (naya supplier), `PATCH /admin/suppliers/:id/approve` | `/reject`
- `GET /admin/users`, `GET /categories`, `POST/DELETE /admin/categories`, `GET /admin/products`, `DELETE /admin/products/:id`
- `GET /admin/orders`, `PATCH /orders/:id/status`
- `GET /services/bookings`, `PATCH /services/bookings/:id/status` (`PENDING/CONFIRMED/COMPLETED/CANCELLED`)
- `GET /admin/suggestions` (na mile to `GET /suggestions`), status ke liye `PATCH .../suggestions/:id/status`
- `GET /offers` (`{ offers, coupons }`), naya coupon `POST /admin/coupons` (na mile to `/offers/coupons`, `/coupons` try hota hai)
- `GET /admin/quotes`, `GET /admin/payments`, `GET/PATCH /admin/settings`

Har jagah demo fallback hai: backend band ho ya koi endpoint na mile, to page demo data se khulta hai aur changes local mein ho jate hain.

## Files
- `index.html` — login + layout + sidebar
- `styles.css` — navy/orange responsive design, supplier map, tracking timeline, offer cards
- `app.js` — API connection + demo fallback + saare pages
- `server.js` — zero-dependency static server (port 5173, `PORT` env se badal sakte ho)

## Real keys ke bina kya nahi chalega
- Real SMS OTP (MSG91/Twilio) aur online payment (Razorpay) — keys backend ke `.env` mein lagenge, dashboard mein nahi.
- Supplier map abhi approximate CSS view hai (distance ke hisaab se pin). Real Google Map chahiye to baad mein lat/lng se jod sakte hain.
- Production hosting ke liye is folder ko kisi bhi static host (Vercel/Netlify/Nginx) par daal do aur Settings mein live backend API URL set karo.
