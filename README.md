# Splyzo Admin Dashboard Website

Responsive admin website — navy (#0B2E5F) / orange (#FF7A00) design. Desktop, tablet aur mobile par chalta hai (mobile par sidebar ☰ menu se khulta hai).
Koi build step nahi hai — plain HTML/CSS/JS hai, isliye kahin bhi host ho jayega.

## Chalao
```bash
# 1) Pehle backend chalao (dusre terminal mein)
cd ../backend && npm install && npm start     # http://localhost:4000

# 2) Phir dashboard
cd admin_dashboard
npm start                                     # http://localhost:5173
```
Browser mein `http://localhost:5173` kholo.

## Demo login
- Mobile: `9999999999` (admin)
- OTP: `123456` (demo mode — koi real SMS nahi jata)
- API URL login screen par badal sakte ho (default `http://localhost:4000/api/v1`)

Backend band ho to dashboard **demo data** se khul jata hai aur upar warning banner dikhta hai — design/flow check karne ke liye theek hai, lekin approve/reject jaise changes save nahi honge.

## Pages
- **Dashboard** — revenue, orders, suppliers, customers, products, quotes stats + orders-by-status chart + recent orders
- **Suppliers** — list, approve / reject (Verma Building Store pending mein milega)
- **Customers** — customer list
- **Categories** — add / delete
- **Products** — search, stock warning, delete
- **Orders** — status aage badhao (PLACED → CONFIRMED → PACKED → OUT FOR DELIVERY → DELIVERED)
- **Bulk Quotes** — quote requests aur supplier price
- **Payments** — paid total + payment list
- **Settings** — API URL, delivery fee, free-delivery limit, support contact

## Files
- `index.html` — login + layout
- `styles.css` — navy/orange responsive design
- `app.js` — API connection + demo fallback + saare pages
- `server.js` — zero-dependency static server (port 5173, `PORT` env se badal sakte ho)

## Real keys ke bina kya nahi chalega
- Real SMS OTP (MSG91/Twilio) aur online payment (Razorpay) — keys backend ke `.env` mein lagenge, dashboard mein nahi.
- Production hosting ke liye is folder ko kisi bhi static host (Vercel/Netlify/Nginx) par daal do aur Settings mein live backend API URL set karo.
