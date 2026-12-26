# Splyzo Admin Dashboard Website

Splyzo Store ka admin panel — **Fresh Green theme** (customer app jaisa): primary green `#1E9E4A`, orange `#FF7A00`, cream background `#F6FBF3`. Login screen ka background logo ke navy `#062158` se match hai.
Plain HTML/CSS/JS hai, koi build step nahi — desktop, tablet aur mobile par chalta hai (mobile par sidebar ☰ menu se khulta hai).

**Single-store model:** customer ko sirf **Splyzo Store** dikhta hai, dukaanon ke naam nahi. Admin ke andar partner dukaanon ka record **Store Partners** page par rehta hai (approve/reject yahin se hota hai).

## Chalane ke steps

### Option A: Backend ke saath real (live) data — asli tareeka
```bash
# 1) Pehle backend chalao (ek terminal mein)
cd ../backend
npm install        # sirf pehli baar
npm start          # http://localhost:4000

# 2) Phir dashboard (dusre terminal mein)
cd ../admin_dashboard
npm start          # http://localhost:5173
```
1. Browser mein `http://localhost:5173` kholo.
2. Login: mobile `9999999999`, OTP `123456` (demo OTP — real SMS nahi jata), API URL default `http://localhost:4000/api/v1` — **Login karo** dabao.
3. Upar badge **"● Live backend connected"** aur har page par **"● Live backend data"** chip dikhega — matlab real backend data aa raha hai.
4. Dashboard port badalna ho to: `PORT=8080 npm start`.

### Option B: Sirf dashboard (demo data)
```bash
cd admin_dashboard
npm start          # http://localhost:5173
```
Backend band ho to bhi login ho jayega (OTP `123456`), lekin upar peela **"⚠️ Demo mode"** banner, badge aur har page par demo chip saaf dikhega — ye demo data hai, real nahi. Changes (approve, status, coupon add waghera) sirf usi page session mein rahenge, refresh par reset ho jayenge.

## Backend address (API URL) kahan badle?
Default address ek hi jagah hai: **`config.js`** file mein `API_BASE_URL` (default `http://localhost:4000/api/v1`).
- Backend dusre computer par hai (same Wi-Fi): `config.js` mein us computer ka IP likho, e.g. `http://192.168.1.10:4000/api/v1`.
- Live server par hai: `https://api.example.com/api/v1` jaisa address likho.
- Login screen aur Settings page par bhi API URL badal sakte ho — wahan badla hua address browser mein save ho jata hai aur `config.js` wale default se upar rehta hai. Wapas default par aana ho to browser ka site data clear karo.

## Pages — kya real backend se hai, kya demo/local
Har page ke upar chip batata hai data live hai ya demo/local. Backend chalne par:

| Page | Real backend se | Demo/local fallback (backend mein endpoint nahi hai) |
|---|---|---|
| Dashboard | Stats (`/admin/stats`), store khula/band (`/store/status`), bookings/suggestions count | — |
| Store Partners | List + map, **Approve/Reject** (`/admin/suppliers`) | Naya partner add — `POST /admin/suppliers` backend mein nahi hai, local/demo mein rahega |
| Customers | Customer list + counts (`/admin/users`) | — |
| Categories | List, add, delete (`/categories`, `/admin/categories`) | — |
| Products | List, search, price/discount, stock, delete (`/admin/products`) | — |
| Orders | Orders, tracking timeline (time ke saath), delivery partner, ETA, **Live tracking** (`/orders/:id/tracking`), status aage badhana / cancel (`PATCH /orders/:id/status`) | — |
| Service Bookings | List, Confirm/Complete/Cancel (`/services/bookings`) | — |
| Product Suggestions | List (`/admin/suggestions`) | Added/Reject mark — status endpoint backend mein nahi hai, local/demo mein save hoga |
| Offers / Coupons | Chal rahe offers + coupons (`/offers`) | Naya coupon add — coupon-add endpoint backend mein nahi hai, local/demo mein rahega |
| Bulk Quotes | List + price bhejna (`/admin/quotes`, `PATCH /quotes/:id/respond`) | — |
| Payments | Payment list, paid/pending total (`/admin/payments`) | — |
| Settings | Delivery fees, store timing, area, delivery radius, support contact (`/admin/settings`) | — |

Backend band ho ya koi ek endpoint na mile, to wo page demo data se khul jata hai aur chip/banner mein saaf likha aata hai — baaki pages live rehte hain.

## Demo login
- Mobile: `9999999999` (admin)
- OTP: `123456` (demo mode — koi real SMS nahi jata)
- Galat OTP par backend error dikhayega; backend band ho aur OTP `123456` ho to Demo mode khulega.

## Files
- `index.html` — login + layout + sidebar
- `config.js` — **backend API address (default yahan badlo)**
- `styles.css` — Fresh Green theme, store partners map, tracking timeline, offer cards
- `app.js` — backend API connection + demo fallback + saare pages
- `server.js` — zero-dependency static server (port 5173, `PORT` env se badal sakte ho)
- `logo.png`, `favicon.png` — Splyzo logo

## Real keys ke bina kya nahi chalega
- Real SMS OTP (MSG91/Twilio) aur online payment (Razorpay) — keys backend ke `.env` mein lagenge, dashboard mein nahi.
- Store Partners map abhi approximate CSS view hai (distance ke hisaab se pin). Real Google Map chahiye to baad mein lat/lng se jod sakte hain.
- Production hosting ke liye is folder ko kisi bhi static host (Vercel/Netlify/Nginx) par daal do aur `config.js` mein live backend API URL set karo.
