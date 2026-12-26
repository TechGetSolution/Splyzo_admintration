'use strict';
/* Splyzo Admin Dashboard - backend API se connect, fail ho to demo data fallback */
const $ = (s) => document.querySelector(s);
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (o, keys, fallback = '') => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return fallback; };
const asList = (data, keys = []) => {
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    for (const k of [...keys, 'items', 'list', 'results', 'data']) if (Array.isArray(data[k])) return data[k];
  }
  return [];
};
const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d) ? esc(v) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/* Backend address: pehle browser mein save kiya hua (login/Settings se),
   warna config.js ka default, warna localhost:4000 */
let apiBase = localStorage.getItem('splyzo_api')
  || (window.SPLYZO_CONFIG && window.SPLYZO_CONFIG.API_BASE_URL)
  || 'http://localhost:4000/api/v1';
let token = localStorage.getItem('splyzo_admin_token') || '';
let demoMode = false;
let page = 'dashboard';
const cache = {};
/* Live update state (neeche live module dekho): known = pehle se dekhe hue ids
   (null = baseline abhi nahi bana), unseen = naye ids jo abhi us page par
   highlight hokar dikhe nahi hain (sidebar badge inhi ka count hai) */
let liveTimer = null;
let liveBusy = false;
let liveSilentRender = false;
let renderInFlight = null;
const liveKnown = { orders: null, bookings: null, quotes: null, suggestions: null };
const liveUnseen = { orders: new Set(), bookings: new Set(), quotes: new Set(), suggestions: new Set() };
const liveHighlightedOnDashboard = new Set();
/* API fail ho jaye to local changes yahan rehte hain, taaki page par turant dikhen */
const local = { suppliers: [], coupons: [], supplierStatus: {}, orderStatus: {}, bookingStatus: {}, suggestionStatus: {}, quoteReply: {} };

const DEMO = {
  stats: {
    totalCustomers: 3, totalSuppliers: 6, pendingSuppliers: 1, totalProducts: 6,
    totalOrders: 4, pendingOrders: 1, deliveredOrders: 1, totalRevenue: 73100,
    totalQuotes: 2, pendingQuotes: 1,
    totalServiceBookings: 3, pendingServiceBookings: 1,
    totalSuggestions: 3, pendingSuggestions: 2,
    ordersByStatus: ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']
      .map((s, i) => ({ status: s, count: [1, 1, 0, 1, 1, 0][i] })),
    recentOrders: [],
  },
  suppliers: [
    { id: 'sup-sharma', name: 'Sharma Traders', ownerName: 'Rajesh Sharma', phone: '9811111111', area: 'Lal Bazar', address: 'Shop 12, Lal Bazar Main Road', distanceKm: 0.8, rating: 4.8, ratingCount: 214, openNow: true, status: 'APPROVED', verified: true, categories: ['Cement', 'Bricks', 'Sand & Aggregate'], lat: 28.6139, lng: 77.2090 },
    { id: 'sup-gupta', name: 'Gupta Hardware', ownerName: 'Amit Gupta', phone: '9822222222', area: 'Lal Bazar', address: 'Shop 45, Hardware Gali, Lal Bazar', distanceKm: 1.4, rating: 4.6, ratingCount: 168, openNow: true, status: 'APPROVED', verified: true, categories: ['Steel', 'Hardware', 'Electrical'], lat: 28.6155, lng: 77.2115 },
    { id: 'sup-singh', name: 'Singh Paints & Tiles', ownerName: 'Harpreet Singh', phone: '9833333333', area: 'MG Road', address: 'MG Road, near City Mall', distanceKm: 2.2, rating: 4.7, ratingCount: 132, openNow: true, status: 'APPROVED', verified: true, categories: ['Paint', 'Tiles'], lat: 28.6200, lng: 77.2150 },
    { id: 'sup-khan', name: 'Khan Electricals', ownerName: 'Imran Khan', phone: '9844444444', area: 'Station Road', address: 'Station Road Market', distanceKm: 3.1, rating: 4.4, ratingCount: 89, openNow: false, status: 'APPROVED', verified: true, categories: ['Electrical', 'Lighting'], lat: 28.6080, lng: 77.2200 },
    { id: 'sup-yadav', name: 'Yadav Plumbing Store', ownerName: 'Manoj Yadav', phone: '9866666666', area: 'New Market', address: 'New Market, Block B', distanceKm: 4.5, rating: 4.5, ratingCount: 76, openNow: true, status: 'APPROVED', verified: true, categories: ['Plumbing', 'Sanitary'], lat: 28.6000, lng: 77.2000 },
    { id: 'sup-verma', name: 'Verma Building Store', ownerName: 'Sanjay Verma', phone: '9855555555', area: 'New Market', address: 'New Market, Block D', distanceKm: 1.9, rating: 0, ratingCount: 0, openNow: false, status: 'PENDING', verified: false, categories: ['Cement', 'Steel', 'Plywood'], lat: 28.6180, lng: 77.2030 },
  ],
  users: [
    { id: 'usr-customer', name: 'Demo Customer', phone: '9876543210', role: 'customer', address: 'House 21, Lal Bazar' },
    { id: 'usr-customer2', name: 'Priya Singh', phone: '9866666666', role: 'customer', address: 'MG Road' },
    { id: 'usr-customer3', name: 'Rohit Kumar', phone: '9877777777', role: 'customer', address: 'Station Road' },
  ],
  categories: ['Cement', 'Bricks', 'Steel', 'Sand & Aggregate', 'Paint', 'Electrical', 'Plumbing', 'Tiles', 'Plywood', 'Hardware', 'Sanitary', 'Lighting']
    .map((n, i) => ({ id: 'cat-' + i, name: n, slug: n.toLowerCase().replace(/[^a-z]+/g, '-'), icon: ['🏗️', '🧱', '🔩', '🏖️', '🎨', '⚡', '🚰', '⬜', '🪵', '🔧', '🚿', '💡'][i] })),
  products: [
    { id: 'prod-1', name: 'UltraTech PPC Cement 50kg', categoryName: 'Cement', supplierName: 'Sharma Traders', price: 385, unit: 'bag', stock: 500 },
    { id: 'prod-2', name: 'TMT Steel Bar 12mm Fe-550', categoryName: 'Steel', supplierName: 'Gupta Hardware', price: 68, unit: 'kg', stock: 5000 },
    { id: 'prod-3', name: 'Red Clay Bricks (Class A)', categoryName: 'Bricks', supplierName: 'Sharma Traders', price: 9, unit: 'piece', stock: 20000 },
    { id: 'prod-4', name: 'Asian Paints Apex 20L', categoryName: 'Paint', supplierName: 'Singh Paints & Tiles', price: 6850, unit: 'bucket', stock: 42 },
    { id: 'prod-5', name: 'Polycab Wire 1.5 sq mm (90m)', categoryName: 'Electrical', supplierName: 'Khan Electricals', price: 2150, unit: 'coil', stock: 120 },
    { id: 'prod-6', name: 'Kajaria Floor Tiles 2x2 ft', categoryName: 'Tiles', supplierName: 'Singh Paints & Tiles', price: 58, unit: 'sq ft', stock: 3000 },
  ],
  orders: [
    { id: 'ord-1001', contactName: 'Demo Customer', contactPhone: '9876543210', total: 7700, status: 'OUT_FOR_DELIVERY', paymentMethod: 'COD', deliveryType: 'EXPRESS', etaMinutes: 18, deliveryPartner: { name: 'Ramesh Kumar', phone: '9812345678' }, address: 'House 21, Lal Bazar', items: [{ name: 'UltraTech PPC Cement 50kg', quantity: 20, unit: 'bag' }] },
    { id: 'ord-1002', contactName: 'Priya Singh', contactPhone: '9866666666', total: 34000, status: 'CONFIRMED', paymentMethod: 'ONLINE', deliveryType: 'SCHEDULED', scheduledDate: '2026-12-26', address: 'MG Road', items: [{ name: 'TMT Steel Bar 12mm', quantity: 500, unit: 'kg' }] },
    { id: 'ord-1003', contactName: 'Rohit Kumar', contactPhone: '9877777777', total: 12500, status: 'DELIVERED', paymentMethod: 'ONLINE', deliveryType: 'STANDARD', deliveryPartner: { name: 'Sunil Yadav', phone: '9898765432' }, address: 'Station Road', items: [{ name: 'Asian Paints Apex 20L', quantity: 1, unit: 'bucket' }, { name: 'Kajaria Floor Tiles 2x2 ft', quantity: 90, unit: 'sq ft' }] },
    { id: 'ord-1004', contactName: 'Demo Customer', contactPhone: '9876543210', total: 18900, status: 'PLACED', paymentMethod: 'COD', deliveryType: 'EXPRESS', etaMinutes: 30, address: 'House 21, Lal Bazar', items: [{ name: 'Red Clay Bricks (Class A)', quantity: 2000, unit: 'piece' }] },
  ],
  quotes: [
    { id: 'quo-501', material: 'Cement', quantity: 200, unit: 'bag', note: 'Best bulk rate do', status: 'PENDING', supplierPrice: null },
    { id: 'quo-502', material: 'TMT Steel', quantity: 2, unit: 'ton', note: 'Site par delivery chahiye', status: 'RESPONDED', supplierPrice: 132000 },
  ],
  payments: [
    { id: 'pay-1001', orderId: 'ord-1001', amount: 7700, method: 'COD', status: 'PENDING' },
    { id: 'pay-1002', orderId: 'ord-1002', amount: 34000, method: 'ONLINE', status: 'PAID' },
    { id: 'pay-1003', orderId: 'ord-1003', amount: 12500, method: 'ONLINE', status: 'PAID' },
  ],
  bookings: [
    { id: 'bk-201', serviceName: 'Plumber', customerName: 'Demo Customer', phone: '9876543210', address: 'House 21, Lal Bazar', scheduledDate: '2026-12-26', timeSlot: '10:00 AM – 12:00 PM', status: 'PENDING', price: 499 },
    { id: 'bk-202', serviceName: 'Electrician', customerName: 'Priya Singh', phone: '9866666666', address: 'MG Road', scheduledDate: '2026-12-26', timeSlot: '2:00 PM – 4:00 PM', status: 'CONFIRMED', price: 399, expertName: 'Vikash Kumar' },
    { id: 'bk-203', serviceName: 'Painter', customerName: 'Rohit Kumar', phone: '9877777777', address: 'Station Road', scheduledDate: '2026-12-24', timeSlot: '9:00 AM – 1:00 PM', status: 'COMPLETED', price: 2999, expertName: 'Deepak Singh' },
  ],
  suggestions: [
    { id: 'sug-301', productName: 'Waterproofing Chemical (Dr. Fixit 20L)', customerName: 'Demo Customer', phone: '9876543210', quantity: 2, unit: 'bucket', note: 'Chhat ke liye chahiye', status: 'NEW', createdAt: '2026-12-24' },
    { id: 'sug-302', productName: 'Gypsum Board 12mm', customerName: 'Priya Singh', phone: '9866666666', quantity: 50, unit: 'sheet', note: 'False ceiling ke liye', status: 'NEW', createdAt: '2026-12-24' },
    { id: 'sug-303', productName: 'Asian Paints Apex 20L', customerName: 'Rohit Kumar', phone: '9877777777', quantity: 1, unit: 'bucket', note: '', status: 'ADDED', createdAt: '2026-12-23' },
  ],
  offersData: {
    offers: [
      { id: 'off-1', title: '30-Minute Express Delivery', description: 'Splyzo Store se cement, bricks aur hardware sirf 30 minute mein. Koi minimum quantity nahi.', discountText: 'Express', validTill: '2026-12-31' },
      { id: 'off-2', title: 'Cement par khaas rate', description: '100 bag se zyada cement order par bulk rate + free delivery.', discountText: 'Bulk rate', validTill: '2026-12-31' },
      { id: 'off-3', title: 'Pehla order offer', description: 'FIRST10 coupon se pehle order par 10% off (max ₹500).', discountText: '10% OFF', validTill: '2027-01-15' },
    ],
    coupons: [
      { id: 'cpn-1', code: 'FIRST10', discountPercent: 10, maxDiscount: 500, minOrder: 1000, validTill: '2027-01-15', active: true },
      { id: 'cpn-2', code: 'BUILD20', discountPercent: 20, maxDiscount: 2000, minOrder: 20000, validTill: '2026-12-31', active: true },
      { id: 'cpn-3', code: 'FREEDEL', discountPercent: 0, discountText: 'Free delivery', minOrder: 5000, validTill: '2026-12-31', active: true },
    ],
  },
  settings: { appName: 'Splyzo', deliveryFee: 199, freeDeliveryAbove: 5000, supportPhone: '1800-000-0000', supportEmail: 'support@splyzo.example' },
};
DEMO.stats.recentOrders = DEMO.orders;

function toast(msg, ms = 3400) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); setTimeout(() => t.classList.add('hidden'), ms); }

async function api(path, opts = {}) {
  const res = await fetch(apiBase + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opts.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err = new Error(json.error || ('API error ' + res.status));
    err.status = res.status;
    throw err;
  }
  return json.data;
}
/* Har page par kaunsa data live backend se aaya aur kaunsa demo/local —
   page ke upar chip mein saaf dikhta hai (render() dekho) */
let pageSources = [];
const SOURCE_LABELS = {
  stats: 'Dashboard stats', suppliers: 'Store partners', users: 'Customers',
  categories: 'Categories', products: 'Products', orders: 'Orders',
  bookings: 'Service bookings', suggestions: 'Product suggestions',
  offersData: 'Offers/coupons', quotes: 'Bulk quotes', payments: 'Payments', settings: 'Settings',
};
async function load(path, demoKey) {
  if (!demoMode) {
    try { const data = await api(path); pageSources.push({ key: demoKey, live: true }); return data; }
    catch (e) {
      /* Sirf ye endpoint missing (404) hai to baaki dashboard live rehta hai,
         ye page demo data se khulega. Backend band/auth fail ho to poora Demo mode.
         Live auto-refresh (silent) mein fail ho to demo mein mat giro — purana
         page waise ka waisa rakho, agle 10 sec mein phir try hoga. */
      if (e.status !== 404) { if (liveSilentRender) throw e; setDemo(true); }
    }
  }
  pageSources.push({ key: demoKey, live: false });
  return JSON.parse(JSON.stringify(DEMO[demoKey]));
}
/* Naye endpoints ke liye: ek-ek karke try karo, sab fail to demo data — poora dashboard demo mode mein nahi jata */
async function loadTry(paths, demoKey) {
  if (!demoMode) {
    let lastErr = null;
    for (const p of paths) {
      try { const data = await api(p); pageSources.push({ key: demoKey, live: true }); return data; }
      catch (e) { lastErr = e; /* agla endpoint try karo */ }
    }
    /* Live auto-refresh mein backend hi band hai (404 nahi) to purana page rakho */
    if (liveSilentRender && lastErr && lastErr.status !== 404) throw lastErr;
  }
  pageSources.push({ key: demoKey, live: false });
  return JSON.parse(JSON.stringify(DEMO[demoKey]));
}
function setDemo(on) {
  demoMode = on;
  $('#demoBanner').classList.toggle('hidden', !on);
  const b = $('#modeBadge'); b.textContent = on ? '⚠️ Demo mode — demo data' : '● Live backend connected'; b.classList.toggle('demo', on);
  /* Demo mode mein live polling band; live backend par 10-sec polling shuru */
  if (on) stopLivePolling(); else startLivePolling();
}
async function mutate(fn, demoFn, successMsg) {
  if (!demoMode) { try { await fn(); toast(successMsg); return render(); } catch (e) { toast('Error: ' + e.message); return; } }
  demoFn(); toast(successMsg + ' (demo mode)'); render();
}
/* API try karo; endpoint na mile/fail ho to local change kar do taaki kaam ruke nahi */
async function mutateTry(fn, localFn, successMsg) {
  if (!demoMode) {
    try { await fn(); toast(successMsg); return render(); }
    catch (e) { localFn(); toast(successMsg + ' (API nahi mila — local/demo mein save hua)'); return render(); }
  }
  localFn(); toast(successMsg + ' (demo mode)'); render();
}

const pill = (s) => {
  const map = { APPROVED: 'green', DELIVERED: 'green', PAID: 'green', RESPONDED: 'green', COMPLETED: 'green', ADDED: 'green', ACTIVE: 'green', PENDING: 'amber', PLACED: 'amber', NEW: 'amber', CONFIRMED: 'blue', PACKED: 'blue', OUT_FOR_DELIVERY: 'blue', REJECTED: 'red', CANCELLED: 'red', FAILED: 'red', INACTIVE: 'red' };
  return `<span class="pill ${map[s] || 'blue'}">${esc(String(s || '—').replaceAll('_', ' '))}</span>`;
};
const table = (heads, rows) => `<div class="card"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${heads.length}" class="muted">Koi data nahi hai</td></tr>`}</tbody></table></div>`;
const openBadge = (s) => s.openNow === false
  ? '<span class="pill red">Band hai</span>'
  : '<span class="pill green">Khula hai</span>';
const deliveryBadge = (o) => {
  const t = String(pick(o, ['deliveryType', 'delivery_type'], 'STANDARD')).toUpperCase();
  if (t.includes('EXPRESS')) return '<span class="pill orange-pill">⚡ Express 30-min</span>';
  if (t.includes('SCHEDUL')) return `<span class="pill blue">📅 Scheduled${o.scheduledDate ? ' · ' + fmtDate(o.scheduledDate) : ''}</span>`;
  return '<span class="pill blue">🚚 Standard delivery</span>';
};
const partnerName = (o) => {
  const p = pick(o, ['deliveryPartner', 'delivery_partner', 'rider', 'partner'], '');
  if (p) return typeof p === 'object' ? pick(p, ['name', 'partnerName'], '') : String(p);
  return pick(o, ['deliveryPartnerName'], '');
};
const partnerPhone = (o) => {
  const p = o.deliveryPartner;
  return p && typeof p === 'object' ? pick(p, ['phone', 'mobile'], '') : pick(o, ['deliveryPartnerPhone'], '');
};
const fmtTime = (v) => {
  if (!v) return '';
  const d = new Date(v);
  return isNaN(d) ? '' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

function orderTimeline(o) {
  const steps = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  const labels = { PLACED: 'Order mila', CONFIRMED: 'Confirm', PACKED: 'Pack hua', OUT_FOR_DELIVERY: 'Raste mein', DELIVERED: 'Deliver ho gaya' };
  if (o.status === 'CANCELLED') return `<div class="timeline cancelled">❌ Ye order cancel ho gaya hai</div>`;
  const idx = Math.max(0, steps.indexOf(o.status));
  const history = asList(o.statusHistory || o.timeline || [], []);
  const atOf = (st) => { const h = history.find(x => x && x.status === st); return h ? fmtTime(h.at || h.time || h.createdAt) : ''; };
  return `<div class="timeline">${steps.map((s, i) => `
    <div class="tl-step ${i < idx ? 'done' : i === idx ? 'current' : ''}">
      <div class="tl-dot">${i < idx ? '✓' : i + 1}</div><div class="tl-lbl">${labels[s]}</div>
      ${atOf(s) ? `<div class="tl-time">${atOf(s)}</div>` : ''}
    </div>${i < steps.length - 1 ? `<div class="tl-line ${i < idx ? 'done' : ''}"></div>` : ''}`).join('')}
  </div>`;
}

/* CSS se bana radial "map": beech mein Aap, aas-paas supplier pins distance ke hisaab se */
function supplierMap(list) {
  const withDist = list.map((s, i) => ({ ...s, _dist: Number(pick(s, ['distanceKm', 'distance_km', 'distance'], 0)) || (1 + i * 0.9) }));
  const maxDist = Math.max(1, ...withDist.map(s => s._dist));
  const pins = withDist.map((s, i) => {
    const angle = (i * 137.5 + 20) * Math.PI / 180;
    const radius = 14 + (s._dist / maxDist) * 30; // % mein, center se doori
    const left = 50 + Math.cos(angle) * radius;
    const top = 50 + Math.sin(angle) * radius * 0.8;
    const cls = s.status === 'PENDING' ? 'pending' : s.openNow === false ? 'closed' : 'open';
    return `<div class="map-pin ${cls}" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%" title="${esc(s.name)} — ${s._dist} km">
      <span class="pin-dot">📍</span><span class="pin-lbl">${esc(s.name)}<br><b>${s._dist} km</b></span></div>`;
  }).join('');
  return `<div class="card"><h2>🗺️ Store Partners (map view)</h2>
    <div class="supplier-map">
      <div class="map-ring r1"></div><div class="map-ring r2"></div><div class="map-ring r3"></div>
      <div class="map-center">📍<span>Aap</span></div>${pins}
    </div>
    <div class="map-legend">
      <span><i class="dot open"></i> Khula hai</span>
      <span><i class="dot closed"></i> Band hai</span>
      <span><i class="dot pending"></i> Approval pending</span>
      <span class="muted">Pin jitna door, partner dukaan utni door (approx view hai)</span>
    </div></div>`;
}

const pages = {
  async dashboard() {
    const raw = await load('/admin/stats', 'stats');
    const s = cache.stats = raw || {};
    let byStatus = s.ordersByStatus || [];
    if (byStatus && !Array.isArray(byStatus)) byStatus = Object.entries(byStatus).map(([status, count]) => ({ status, count }));
    const max = Math.max(1, ...byStatus.map(o => o.count || 0));
    /* Service bookings / suggestions count stats mein na ho to alag endpoint se try karo */
    let bookingsCount = pick(s, ['totalServiceBookings', 'serviceBookingsCount', 'totalBookings'], null);
    let bookingsPending = pick(s, ['pendingServiceBookings', 'pendingBookings'], null);
    if (bookingsCount === null || typeof bookingsCount === 'object') {
      const list = asList(await loadTry(['/services/bookings'], 'bookings'), ['bookings']);
      bookingsCount = list.length;
      bookingsPending = list.filter(b => b.status === 'PENDING').length;
    }
    let sugCount = pick(s, ['totalSuggestions', 'suggestionsCount', 'totalProductSuggestions'], null);
    let sugPending = pick(s, ['pendingSuggestions', 'newSuggestions'], null);
    if (sugCount === null || typeof sugCount === 'object') {
      const list = asList(await loadTry(['/admin/suggestions', '/suggestions'], 'suggestions'), ['suggestions']);
      sugCount = list.length;
      sugPending = list.filter(x => ['NEW', 'PENDING'].includes(String(x.status || 'NEW').toUpperCase())).length;
    }
    const recent = asList(s.recentOrders || [], ['orders']);
    /* Splyzo Store abhi khula hai ya band (backend /store/status) */
    let storeCard = '';
    if (!demoMode) {
      try {
        const st = await api('/store/status');
        storeCard = `<div class="card"><div class="store-status">
          <span>${st.isOpen ? '<span class="pill green">🟢 Splyzo Store khula hai</span>' : '<span class="pill red">🔴 Splyzo Store band hai</span>'}</span>
          <span>🕗 Timing: <b>${esc(st.openTime || '')} – ${esc(st.closeTime || '')}</b></span>
          <span>📍 Area: <b>${esc(st.areaName || '—')}</b></span>
          <span>⚡ Express delivery: <b>${st.expressDeliveryMinutes ?? 30} minute</b>${st.deliveryAvailable ? '' : ' <span class="muted">(abhi available nahi)</span>'}</span>
          <span class="muted">${esc(st.message || '')}</span>
        </div></div>`;
      } catch (e) { /* store status na mile to card chhupa do */ }
    }
    return storeCard + `
    <div class="grid">
      <div class="stat accent"><div class="num">${inr(s.totalRevenue)}</div><div class="lbl">Total revenue</div></div>
      <div class="stat"><div class="num">${s.totalOrders ?? 0}</div><div class="lbl">Total orders (${s.pendingOrders ?? 0} naye)</div></div>
      <div class="stat"><div class="num">${s.totalSuppliers ?? 0}</div><div class="lbl">Store Partners (${s.pendingSuppliers ?? 0} approval pending)</div></div>
      <div class="stat"><div class="num">${s.totalCustomers ?? 0}</div><div class="lbl">Customers</div></div>
      <div class="stat"><div class="num">${s.totalProducts ?? 0}</div><div class="lbl">Products</div></div>
      <div class="stat"><div class="num">${s.totalQuotes ?? 0}</div><div class="lbl">Bulk quotes (${s.pendingQuotes ?? 0} pending)</div></div>
      <div class="stat"><div class="num">${bookingsCount}</div><div class="lbl">🛠️ Service bookings (${bookingsPending ?? 0} pending)</div></div>
      <div class="stat"><div class="num">${sugCount}</div><div class="lbl">💡 Product suggestions (${sugPending ?? 0} nayi)</div></div>
    </div>
    <div class="card"><h2>Orders by status</h2>
      ${byStatus.map(o => `<div class="bar-row"><span class="lbl">${esc(String(o.status).replaceAll('_', ' '))}</span><div class="bar-track"><div class="bar-fill" style="width:${(o.count || 0) / max * 100}%"></div></div><b>${o.count || 0}</b></div>`).join('') || '<p class="muted">Abhi koi order nahi hai</p>'}
    </div>
    <div class="card"><h2>Recent orders</h2><table><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Total</th><th>Status</th></tr></thead>
    <tbody>${recent.map(o => `<tr data-live-id="orders:${esc(o.id)}"><td>${esc(o.id)}</td><td>${esc(pick(o, ['contactName', 'customerName', 'name']))}</td><td>${deliveryBadge(o)}</td><td>${inr(o.total)}</td><td>${pill(o.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Koi recent order nahi hai</td></tr>'}</tbody></table></div>`;
  },

  async suppliers() {
    const apiList = asList(await load('/admin/suppliers', 'suppliers'), ['suppliers']);
    const seen = new Set(apiList.map(s => s.id));
    const list = cache.suppliers = [...local.suppliers.filter(s => !seen.has(s.id)), ...apiList]
      .map(s => local.supplierStatus[s.id] ? { ...s, status: local.supplierStatus[s.id], verified: local.supplierStatus[s.id] === 'APPROVED' } : s);
    return `<p class="muted" style="margin:0 0 14px">Single-store model: customer ko sirf <b>Splyzo Store</b> dikhta hai — partner dukaanon ke naam sirf admin ke andar record ke liye hain.</p>`
    + supplierMap(list) + `
    <div class="card"><h2>➕ Naya store partner add karo</h2>
      <div class="form-grid">
        <div><label class="muted small">Partner dukaan ka naam *</label><input id="supName" placeholder="e.g. Sharma Traders"></div>
        <div><label class="muted small">Owner naam</label><input id="supOwner" placeholder="e.g. Rajesh Sharma"></div>
        <div><label class="muted small">Phone *</label><input id="supPhone" maxlength="10" inputmode="numeric" placeholder="98XXXXXXXX"></div>
        <div><label class="muted small">Area</label><input id="supArea" placeholder="e.g. Lal Bazar"></div>
        <div class="wide"><label class="muted small">Poora address</label><input id="supAddress" placeholder="Shop no, road, landmark"></div>
        <div><label class="muted small">Latitude (lat)</label><input id="supLat" type="number" step="any" placeholder="28.6139"></div>
        <div><label class="muted small">Longitude (lng)</label><input id="supLng" type="number" step="any" placeholder="77.2090"></div>
        <div class="wide"><label class="muted small">Categories (comma se alag karo)</label><input id="supCats" placeholder="Cement, Bricks, Steel"></div>
      </div>
      <button class="btn orange" style="margin-top:16px;padding:12px 26px" onclick="addSupplier()">Store partner add karo</button>
      <p class="muted small">Naya partner PENDING status mein jayega, phir neeche se Approve karo. (Backend mein abhi partner-add endpoint nahi hai — add kiya hua partner local/demo mein rahega, refresh par hat jayega.)</p>
    </div>` +
      table(['Partner dukaan (admin record)', 'Owner / Phone', 'Area / Address', 'Distance', 'Rating', 'Khula/Band', 'Categories', 'Status', 'Action'], list.map(s => `<tr>
      <td><b>${esc(s.name)}</b>${s.verified ? ' ✅' : ''}</td>
      <td>${esc(s.ownerName || '—')}<br><span class="muted">${esc(s.phone || '')}</span></td>
      <td>${esc(s.area || '—')}${s.address ? `<br><span class="muted small">${esc(s.address)}</span>` : ''}</td>
      <td>${pick(s, ['distanceKm', 'distance_km', 'distance'], '') !== '' ? pick(s, ['distanceKm', 'distance_km', 'distance']) + ' km' : '—'}</td>
      <td>${s.rating ? '⭐ ' + s.rating + (s.ratingCount ? ` <span class="muted">(${s.ratingCount})</span>` : '') : '—'}</td>
      <td>${openBadge(s)}</td>
      <td>${(Array.isArray(s.categories) ? s.categories : []).map(c => `<span class="chip">${esc(typeof c === 'object' ? c.name : c)}</span>`).join(' ') || '—'}</td>
      <td>${pill(s.status)}</td>
      <td><div class="btn-row">${s.status !== 'APPROVED' ? `<button class="btn green" onclick="approveSupplier('${esc(s.id)}',true)">Approve</button>` : ''}
          ${s.status !== 'REJECTED' ? `<button class="btn red" onclick="approveSupplier('${esc(s.id)}',false)">Reject</button>` : ''}</div></td></tr>`));
  },

  async customers() {
    const all = cache.users = asList(await load('/admin/users', 'users'), ['users']);
    const list = all.filter(u => !u.role || u.role === 'customer');
    return `<div class="grid">
      <div class="stat accent"><div class="num">${list.length}</div><div class="lbl">Total customers</div></div>
      <div class="stat"><div class="num">${all.filter(u => u.role === 'supplier').length}</div><div class="lbl">Store partner logins</div></div>
      <div class="stat"><div class="num">${all.filter(u => u.role === 'admin').length}</div><div class="lbl">Admin logins</div></div>
    </div>` + table(['Name', 'Phone', 'Address', 'Joined'], list.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.phone)}</td><td>${esc(u.address || '—')}</td><td>${u.createdAt ? fmtDate(u.createdAt) : '—'}</td></tr>`));
  },

  async categories() {
    const list = cache.categories = asList(await load('/categories', 'categories'), ['categories']);
    return `<div class="card"><h2>Nayi category add karo</h2><div class="row">
      <div><label class="muted small">Category name</label><input id="newCat" placeholder="e.g. Plywood"></div>
      <div><label class="muted small">Icon (emoji)</label><input id="newCatIcon" placeholder="🪵" maxlength="4"></div>
      <button class="btn orange" onclick="addCategory()">Add karo</button></div></div>` +
      table(['Icon', 'Name', 'Slug', 'Action'], list.map(c => `<tr><td>${esc(c.icon || '📦')}</td><td><b>${esc(c.name)}</b></td><td>${esc(c.slug || '')}</td>
        <td><button class="btn red" onclick="deleteCategory('${esc(c.id)}')">Delete</button></td></tr>`));
  },

  async products() {
    const list = cache.products = asList(await load('/admin/products', 'products'), ['products']);
    return `<input class="search" id="prodSearch" placeholder="🔍 Product search karo..." oninput="filterProducts(this.value)">` +
      `<div id="prodTable">${productTable(list)}</div>`;
  },

  async orders() {
    const list = (cache.orders = asList(await load('/admin/orders', 'orders'), ['orders']))
      .map(o => local.orderStatus[o.id] ? { ...o, status: local.orderStatus[o.id] } : o);
    /* Partner dukaan ka naam sirf admin record ke liye (customer ko Splyzo Store dikhta hai) */
    let partnerNames = {};
    if (!demoMode) {
      try { asList(await api('/admin/suppliers'), ['suppliers']).forEach(x => { partnerNames[x.id] = x.name; }); }
      catch (e) { /* naam na mile to sirf id dikhega */ }
    } else {
      DEMO.suppliers.forEach(x => { partnerNames[x.id] = x.name; });
    }
    const next = { PLACED: 'CONFIRMED', CONFIRMED: 'PACKED', PACKED: 'OUT_FOR_DELIVERY', OUT_FOR_DELIVERY: 'DELIVERED' };
    if (!list.length) return '<div class="card"><p class="muted">Abhi koi order nahi hai</p></div>';
    return list.map(o => {
      const partner = partnerName(o), pPhone = partnerPhone(o);
      const eta = pick(o, ['etaMinutes', 'eta_minutes', 'eta'], '');
      const items = asList(o.items || [], []);
      const shopName = pick(o, ['supplierName'], '') && o.supplierName !== 'Splyzo Store'
        ? o.supplierName : (partnerNames[o.supplierId] || '');
      return `<div class="card order-card" data-live-id="orders:${esc(o.id)}">
        <div class="order-head">
          <div><b>${esc(o.id)}</b> ${deliveryBadge(o)} ${pill(o.status)}</div>
          <div class="order-total">${inr(o.total)} <span class="muted small">· ${esc(o.paymentMethod || '')}</span></div>
        </div>
        <div class="order-meta">
          <span>👤 <b>${esc(pick(o, ['contactName', 'customerName', 'name']))}</b> ${esc(pick(o, ['contactPhone', 'phone']))}</span>
          ${o.address ? `<span>📍 ${esc(typeof o.address === 'object' ? pick(o.address, ['line', 'address', 'area']) : o.address)}</span>` : ''}
          ${shopName ? `<span>🏪 Partner dukaan (admin record): <b>${esc(shopName)}</b></span>` : ''}
          ${partner ? `<span>🛵 Delivery partner: <b>${esc(partner)}</b>${pPhone ? ' · ' + esc(pPhone) : ''}</span>` : '<span class="muted">🛵 Delivery partner abhi assign nahi hua</span>'}
          ${eta !== '' && eta !== null && o.status !== 'DELIVERED' && o.status !== 'CANCELLED' ? `<span>⏱️ ETA: <b>${esc(eta)} minute</b></span>` : ''}
          ${o.scheduledDate ? `<span>📅 Scheduled: <b>${fmtDate(o.scheduledDate)}</b></span>` : ''}
          ${o.createdAt ? `<span class="muted">🕗 ${fmtTime(o.createdAt)}</span>` : ''}
          ${o.couponCode ? `<span>🎟️ Coupon: <b>${esc(o.couponCode)}</b>${o.discount ? ' (−' + inr(o.discount) + ')' : ''}</span>` : ''}
          ${o.deliveryFee ? `<span class="muted">Delivery fee: ${inr(o.deliveryFee)}</span>` : ''}
        </div>
        <div class="order-items">${items.map(i => `${esc(pick(i, ['name', 'productName']))} × ${i.quantity ?? 1} ${esc(i.unit || '')}${i.price ? ` <span class="muted">(${inr(i.price)} × ${i.quantity ?? 1} = ${inr(i.price * (i.quantity ?? 1))})</span>` : ''}`).join('<br>') || '<span class="muted">Items nahi dikhe</span>'}</div>
        ${orderTimeline(o)}
        <div class="btn-row" style="margin-top:14px">
          ${next[o.status] ? `<button class="btn primary" onclick="setOrderStatus('${esc(o.id)}','${next[o.status]}')">Status aage badhao: ${next[o.status].replaceAll('_', ' ')} →</button>` : ''}
          <button class="btn ghost" onclick="showTracking('${esc(o.id)}')">📍 Live tracking dekho</button>
          ${!['DELIVERED', 'CANCELLED'].includes(o.status) ? `<button class="btn red" onclick="setOrderStatus('${esc(o.id)}','CANCELLED')">Order cancel karo</button>` : ''}
        </div>
        <div id="tracking-${esc(o.id)}"></div>
      </div>`;
    }).join('');
  },

  async bookings() {
    const list = (cache.bookings = asList(await loadTry(['/services/bookings', '/admin/service-bookings'], 'bookings'), ['bookings']))
      .map(b => local.bookingStatus[b.id] ? { ...b, status: local.bookingStatus[b.id] } : b);
    const pending = list.filter(b => b.status === 'PENDING').length;
    return `<div class="grid">
      <div class="stat accent"><div class="num">${list.length}</div><div class="lbl">Total service bookings</div></div>
      <div class="stat"><div class="num">${pending}</div><div class="lbl">Pending (confirm karna hai)</div></div>
      <div class="stat"><div class="num">${list.filter(b => b.status === 'COMPLETED').length}</div><div class="lbl">Completed</div></div>
    </div>` + table(['Booking', 'Service', 'Customer', 'Date / Time', 'Address', 'Expert', 'Price', 'Status', 'Action'], list.map(b => `<tr data-live-id="bookings:${esc(b.id)}">
      <td>${esc(b.id)}</td>
      <td><b>🛠️ ${esc(pick(b, ['serviceName', 'serviceType', 'service', 'name']))}</b></td>
      <td>${esc(pick(b, ['customerName', 'contactName', 'name']))}<br><span class="muted">${esc(pick(b, ['phone', 'contactPhone']))}</span></td>
      <td>${fmtDate(pick(b, ['scheduledDate', 'preferredDate', 'date', 'bookingDate']))}${pick(b, ['timeSlot', 'preferredTime', 'time']) ? `<br><span class="muted">${esc(pick(b, ['timeSlot', 'preferredTime', 'time']))}</span>` : ''}</td>
      <td>${esc(typeof b.address === 'object' ? pick(b.address, ['line', 'address', 'area']) : (b.address || '—'))}${b.note ? `<br><span class="muted small">📝 ${esc(b.note)}</span>` : ''}</td>
      <td>${esc(pick(b, ['expertName', 'expert', 'providerName'], '—'))}</td>
      <td>${pick(b, ['price', 'charge', 'amount', 'total'], '') !== '' ? inr(pick(b, ['price', 'charge', 'amount', 'total'])) : '—'}</td>
      <td>${pill(b.status)}</td>
      <td><div class="btn-row">
        ${b.status === 'PENDING' ? `<button class="btn green" onclick="setBookingStatus('${esc(b.id)}','CONFIRMED')">Confirm</button>` : ''}
        ${b.status === 'CONFIRMED' ? `<button class="btn navy" onclick="setBookingStatus('${esc(b.id)}','COMPLETED')">Complete</button>` : ''}
        ${!['COMPLETED', 'CANCELLED'].includes(b.status) ? `<button class="btn red" onclick="setBookingStatus('${esc(b.id)}','CANCELLED')">Cancel</button>` : ''}
      </div></td></tr>`));
  },

  async suggestions() {
    const list = (cache.suggestions = asList(await loadTry(['/admin/suggestions', '/suggestions'], 'suggestions'), ['suggestions']))
      .map(x => local.suggestionStatus[x.id] ? { ...x, status: local.suggestionStatus[x.id] } : x);
    const newCount = list.filter(x => ['NEW', 'PENDING'].includes(String(x.status || 'NEW').toUpperCase())).length;
    return `<div class="grid">
      <div class="stat accent"><div class="num">${list.length}</div><div class="lbl">Total product suggestions</div></div>
      <div class="stat"><div class="num">${newCount}</div><div class="lbl">Nayi (dekhni hai)</div></div>
      <div class="stat"><div class="num">${list.filter(x => x.status === 'ADDED').length}</div><div class="lbl">Catalog mein add ho gayi</div></div>
    </div>
    <p class="muted" style="margin:0 0 14px">Customer ne jo product maanga lekin catalog mein nahi mila — yahan dikhta hai. Add karne par <b>Added</b> mark karo. <span class="small">(Backend mein abhi suggestion-status endpoint nahi hai — mark local/demo mein save hoga.)</span></p>` +
      table(['Suggestion', 'Product maanga', 'Customer', 'Quantity', 'Note', 'Date', 'Status', 'Action'], list.map(x => {
        const st = String(x.status || 'NEW').toUpperCase() === 'PENDING' ? 'NEW' : String(x.status || 'NEW').toUpperCase();
        return `<tr data-live-id="suggestions:${esc(x.id)}">
      <td>${esc(x.id)}</td>
      <td><b>💡 ${esc(pick(x, ['productName', 'name', 'material', 'title']))}</b>${x.brand ? `<br><span class="muted small">${esc(x.brand)}</span>` : ''}${x.category ? `<br><span class="chip">${esc(x.category)}</span>` : ''}</td>
      <td>${esc(pick(x, ['customerName', 'contactName', 'name'], x.customerId || '—'))}<br><span class="muted">${esc(pick(x, ['phone', 'contactPhone']))}</span></td>
      <td>${esc(x.quantity ?? '—')}${x.unit && !String(x.quantity ?? '').includes(x.unit) ? ' ' + esc(x.unit) : ''}</td>
      <td>${esc(x.note || '—')}</td>
      <td>${x.createdAt ? fmtDate(x.createdAt) : '—'}</td>
      <td>${pill(st)}</td>
      <td><div class="btn-row">
        ${st !== 'ADDED' ? `<button class="btn green" onclick="setSuggestionStatus('${esc(x.id)}','ADDED')">Added ✓</button>` : ''}
        ${st !== 'REJECTED' ? `<button class="btn red" onclick="setSuggestionStatus('${esc(x.id)}','REJECTED')">Reject</button>` : ''}
        ${st !== 'NEW' ? `<button class="btn ghost" onclick="setSuggestionStatus('${esc(x.id)}','NEW')">New</button>` : ''}
      </div></td></tr>`;
      }));
  },

  async offers() {
    const data = cache.offersData = await loadTry(['/offers', '/admin/offers'], 'offersData');
    const offers = asList(data && data.offers !== undefined ? data.offers : data, ['offers']);
    const apiCoupons = asList(data && data.coupons !== undefined ? data.coupons : [], ['coupons']);
    const seen = new Set(apiCoupons.map(c => c.code));
    const coupons = [...local.coupons.filter(c => !seen.has(c.code)), ...apiCoupons];
    return `<div class="card"><h2>🎁 Chal rahe offers</h2>
      <div class="offer-grid">${offers.map(o => `<div class="offer-card">
        <div class="offer-tag">${esc(pick(o, ['discountText', 'discount', 'tag'], o.discountPercent ? o.discountPercent + '% OFF' : 'Offer'))}</div>
        <b>${esc(pick(o, ['title', 'name']))}</b>
        <p class="muted small">${esc(pick(o, ['subtitle', 'description', 'desc']))}</p>
        ${o.couponCode ? `<span class="coupon-code">${esc(o.couponCode)}</span> ` : ''}
        ${o.validTill || o.expiresAt ? `<span class="muted small">Valid till: ${fmtDate(o.validTill || o.expiresAt)}</span>` : ''}
      </div>`).join('') || '<p class="muted">Abhi koi offer nahi hai</p>'}</div></div>
    <div class="card"><h2>➕ Naya coupon add karo</h2>
      <div class="form-grid">
        <div><label class="muted small">Coupon code *</label><input id="cpnCode" placeholder="e.g. FIRST10" style="text-transform:uppercase"></div>
        <div><label class="muted small">Discount % *</label><input id="cpnPercent" type="number" min="1" max="100" placeholder="10"></div>
        <div><label class="muted small">Max discount (₹)</label><input id="cpnMax" type="number" placeholder="500"></div>
        <div><label class="muted small">Minimum order (₹)</label><input id="cpnMin" type="number" placeholder="1000"></div>
        <div><label class="muted small">Valid till</label><input id="cpnTill" type="date"></div>
      </div>
      <button class="btn orange" style="margin-top:16px;padding:12px 26px" onclick="addCoupon()">Coupon add karo</button>
      <p class="muted small">Backend mein abhi coupon-add endpoint nahi hai — naya coupon local/demo mein rahega, refresh par hat jayega. Chal rahe coupons backend se live aate hain.</p>
    </div>` +
      table(['Coupon code', 'Discount', 'Max discount', 'Minimum order', 'Valid till', 'Status'], coupons.map(c => `<tr>
      <td><span class="coupon-code">${esc(c.code)}</span></td>
      <td><b>${c.discountPercent ? c.discountPercent + '% off'
        : c.freeDelivery ? 'Free delivery'
        : c.type === 'PERCENT' && c.value ? c.value + '% off'
        : c.type === 'FLAT' && c.value ? inr(c.value) + ' off'
        : esc(pick(c, ['discountText', 'discount', 'title'], '—'))}</b></td>
      <td>${c.maxDiscount ? inr(c.maxDiscount) : '—'}</td>
      <td>${pick(c, ['minOrder', 'minSubtotal'], '') !== '' && pick(c, ['minOrder', 'minSubtotal']) ? inr(pick(c, ['minOrder', 'minSubtotal'])) : '—'}</td>
      <td>${(c.validTill || c.expiresAt) ? fmtDate(c.validTill || c.expiresAt) : '—'}</td>
      <td>${pill(c.active === false || c.isActive === false ? 'INACTIVE' : 'ACTIVE')}</td></tr>`));
  },

  async quotes() {
    const list = (cache.quotes = asList(await load('/admin/quotes', 'quotes'), ['quotes']))
      .map(q => local.quoteReply[q.id] ? { ...q, ...local.quoteReply[q.id] } : q);
    return `<div class="grid">
      <div class="stat accent"><div class="num">${list.length}</div><div class="lbl">Total bulk quotes</div></div>
      <div class="stat"><div class="num">${list.filter(q => q.status === 'PENDING').length}</div><div class="lbl">Pending (price dena hai)</div></div>
    </div>` + table(['Quote', 'Material', 'Quantity', 'Note / Delivery address', 'Partner price', 'Status', 'Action'], list.map(q => `<tr data-live-id="quotes:${esc(q.id)}">
      <td>${esc(q.id)}${q.createdAt ? `<br><span class="muted small">${fmtDate(q.createdAt)}</span>` : ''}</td>
      <td><b>${esc(q.material)}</b></td><td>${q.quantity} ${esc(q.unit)}</td>
      <td>${esc(q.note || '—')}${q.deliveryAddress ? `<br><span class="muted small">📍 ${esc(q.deliveryAddress)}</span>` : ''}</td>
      <td>${q.supplierPrice ? '<b>' + inr(q.supplierPrice) + '</b>' : '—'}${q.supplierMessage ? `<br><span class="muted small">${esc(q.supplierMessage)}</span>` : ''}</td>
      <td>${pill(q.status)}</td>
      <td>${q.status === 'PENDING' ? `<div class="btn-row"><input id="quotePrice-${esc(q.id)}" type="number" placeholder="Price ₹" style="width:110px;padding:8px"><button class="btn primary" onclick="respondQuote('${esc(q.id)}')">Price bhejo</button></div>` : ''}</td></tr>`));
  },

  async payments() {
    const list = cache.payments = asList(await load('/admin/payments', 'payments'), ['payments']);
    const paid = list.filter(p => p.status === 'PAID').reduce((s, p) => s + Number(p.amount || 0), 0);
    const pendingAmt = list.filter(p => p.status !== 'PAID').reduce((s, p) => s + Number(p.amount || 0), 0);
    return `<div class="grid"><div class="stat accent"><div class="num">${inr(paid)}</div><div class="lbl">Paid amount</div></div>
      <div class="stat"><div class="num">${inr(pendingAmt)}</div><div class="lbl">Pending amount (COD baki)</div></div>
      <div class="stat"><div class="num">${list.length}</div><div class="lbl">Total payments</div></div></div>` +
      table(['Payment', 'Order', 'Amount', 'Method', 'Provider', 'Date', 'Status'], list.map(p => `<tr><td>${esc(p.id)}</td><td>${esc(p.orderId)}</td><td><b>${inr(p.amount)}</b></td><td>${esc(p.method)}</td><td>${esc(p.provider || '—')}</td><td>${p.createdAt ? fmtDate(p.createdAt) : '—'}</td><td>${pill(p.status)}</td></tr>`));
  },

  async settings() {
    const s = cache.settings = await load('/admin/settings', 'settings');
    return `<div class="card"><h2>App settings</h2>
      <div class="row"><div><label class="muted small">Backend API URL (default config.js mein hai; yahan badla hua browser mein save hota hai)</label><input id="setApi" value="${esc(apiBase)}"></div></div>
      <div class="form-grid" style="margin-top:14px">
        <div><label class="muted small">Delivery fee (₹)</label><input id="setFee" type="number" value="${s.deliveryFee ?? ''}"></div>
        <div><label class="muted small">Express delivery fee (₹)</label><input id="setExpressFee" type="number" value="${s.expressDeliveryFee ?? ''}"></div>
        <div><label class="muted small">Scheduled delivery fee (₹)</label><input id="setScheduledFee" type="number" value="${s.scheduledDeliveryFee ?? ''}"></div>
        <div><label class="muted small">Free delivery above (₹)</label><input id="setFree" type="number" value="${s.freeDeliveryAbove ?? ''}"></div>
        <div><label class="muted small">Store khulne ka time</label><input id="setOpen" type="time" value="${esc(s.storeOpenTime || '08:00')}"></div>
        <div><label class="muted small">Store band hone ka time</label><input id="setClose" type="time" value="${esc(s.storeCloseTime || '22:00')}"></div>
        <div><label class="muted small">Delivery area naam</label><input id="setArea" value="${esc(s.areaName || '')}"></div>
        <div><label class="muted small">Delivery radius (km) — iske bahar 30-min delivery nahi</label><input id="setRadius" type="number" step="any" value="${s.deliveryRadiusKm ?? ''}"></div>
        <div><label class="muted small">Store naam (customer ko yahi dikhta hai)</label><input id="setStoreName" value="${esc(s.storeName || 'Splyzo Store')}"></div>
        <div><label class="muted small">Support phone</label><input id="setPhone" value="${esc(s.supportPhone || '')}"></div>
        <div><label class="muted small">Support email</label><input id="setEmail" value="${esc(s.supportEmail || '')}"></div>
      </div>
      <button class="btn orange" style="margin-top:18px;padding:12px 26px" onclick="saveSettings()">Save karo</button>
      <p class="muted small">API URL badla hai to save ke baad logout karke dobara login karo. Payment gateway (Razorpay) aur SMS (MSG91/Twilio) keys backend ke .env mein lagenge — yahan nahi.</p></div>`;
  },
};

function productTable(list) {
  return table(['Product', 'Category', 'Store / Partner (admin record)', 'Price', 'Stock', 'Action'], list.map(p => {
    const eff = pick(p, ['effectivePrice', 'discountPrice'], '');
    const showPrice = eff !== '' && eff !== null && Number(eff) < Number(p.price) ? Number(eff) : Number(p.price);
    return `<tr>
    <td><b>${esc(p.name)}</b>${p.brand ? `<br><span class="muted small">${esc(p.brand)}</span>` : ''}${p.isBestSeller ? ' <span class="pill orange-pill">Best seller</span>' : ''}${p.isTrending ? ' <span class="pill green">Trending</span>' : ''}</td>
    <td>${esc(p.categoryName || (p.category && p.category.name) || '')}</td>
    <td>${esc(p.supplierName || (p.supplier && p.supplier.name) || p.storeName || 'Splyzo Store')}</td>
    <td><b>${inr(showPrice)}</b>/${esc(p.unit)}${showPrice < Number(p.price) ? `<br><span class="muted small"><s>${inr(p.price)}</s>${p.discountPercent ? ' · ' + p.discountPercent + '% off' : ''}</span>` : ''}</td>
    <td>${p.stock} ${esc(p.unit)}${p.stock < 50 ? ' ⚠️' : ''}</td>
    <td><button class="btn red" onclick="deleteProduct('${esc(p.id)}')">Delete</button></td></tr>`;
  }));
}
window.filterProducts = (q) => { $('#prodTable').innerHTML = productTable((cache.products || []).filter(p => (p.name + ' ' + (p.brand || '') + ' ' + (p.categoryName || '')).toLowerCase().includes(q.toLowerCase()))); };

window.approveSupplier = (id, approved) => mutateTry(
  async () => {
    try { await api(`/admin/suppliers/${id}/${approved ? 'approve' : 'reject'}`, { method: 'PATCH', body: JSON.stringify({ approved }) }); }
    catch (e) { await api(`/admin/suppliers/${id}/approve`, { method: 'PATCH', body: JSON.stringify({ approved }) }); }
  },
  () => {
    local.supplierStatus[id] = approved ? 'APPROVED' : 'REJECTED';
    const s = DEMO.suppliers.find(x => x.id === id) || local.suppliers.find(x => x.id === id);
    if (s) { s.status = local.supplierStatus[id]; s.verified = approved; }
  },
  approved ? 'Store partner approve ho gaya ✅' : 'Store partner reject ho gaya');

window.addSupplier = () => {
  const name = $('#supName').value.trim(), phone = $('#supPhone').value.trim();
  if (!name) return toast('Partner dukaan ka naam likho');
  if (!/^\d{10}$/.test(phone)) return toast('Phone 10 digit ka likho');
  const body = {
    name, ownerName: $('#supOwner').value.trim(), phone,
    area: $('#supArea').value.trim(), address: $('#supAddress').value.trim(),
    lat: $('#supLat').value === '' ? null : Number($('#supLat').value),
    lng: $('#supLng').value === '' ? null : Number($('#supLng').value),
    categories: $('#supCats').value.split(',').map(c => c.trim()).filter(Boolean),
  };
  mutateTry(
    () => api('/admin/suppliers', { method: 'POST', body: JSON.stringify(body) }),
    () => local.suppliers.unshift({ id: 'sup-local-' + Date.now(), ...body, rating: 0, ratingCount: 0, openNow: false, status: 'PENDING', verified: false, distanceKm: 1.0 }),
    'Store partner add ho gaya ✅ (PENDING — approve karna baaki hai)');
};

window.addCategory = () => {
  const name = $('#newCat').value.trim(); if (!name) return toast('Category name likho');
  mutate(() => api('/admin/categories', { method: 'POST', body: JSON.stringify({ name, icon: $('#newCatIcon').value || '📦' }) }),
    () => DEMO.categories.push({ id: 'cat-' + Date.now(), name, slug: name.toLowerCase(), icon: $('#newCatIcon').value || '📦' }), 'Category add ho gayi ✅');
};
window.deleteCategory = (id) => mutate(() => api(`/admin/categories/${id}`, { method: 'DELETE' }),
  () => { DEMO.categories = DEMO.categories.filter(c => c.id !== id); }, 'Category delete ho gayi');
window.deleteProduct = (id) => mutate(() => api(`/admin/products/${id}`, { method: 'DELETE' }),
  () => { DEMO.products = DEMO.products.filter(p => p.id !== id); }, 'Product delete ho gaya');

window.setOrderStatus = (id, status) => mutateTry(
  () => api(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  () => {
    local.orderStatus[id] = status;
    const o = DEMO.orders.find(x => x.id === id); if (o) o.status = status;
  },
  'Order status update: ' + status.replaceAll('_', ' '));

/* Backend GET /orders/:id/tracking — status, ETA, bachi doori, delivery partner */
window.showTracking = async (id) => {
  const box = document.getElementById('tracking-' + id);
  if (!box) return;
  box.innerHTML = '<div class="tracking-box">📍 Tracking load ho raha hai…</div>';
  const order = (cache.orders || []).find(o => o.id === id) || {};
  if (demoMode) {
    box.innerHTML = `<div class="tracking-box">📍 <b>Demo mode tracking</b> — Status: <b>${esc(String(order.status || '').replaceAll('_', ' '))}</b>${partnerName(order) ? ` · Delivery partner: <b>${esc(partnerName(order))}</b>` : ''}${order.etaMinutes ? ` · ETA: <b>${order.etaMinutes} minute</b>` : ''}<br><span class="muted small">Backend chalne par yahan real tracking (ETA, bachi doori, location) aayegi.</span></div>`;
    return;
  }
  try {
    const t = await api(`/orders/${id}/tracking`);
    const loc = t.currentLocation;
    box.innerHTML = `<div class="tracking-box">📍 <b>${esc(t.message || 'Tracking')}</b>
      <div class="order-meta" style="margin:8px 0 0">
        <span>Status: <b>${esc(String(t.status || '').replaceAll('_', ' '))}</b></span>
        ${t.etaMinutes !== null && t.etaMinutes !== undefined ? `<span>⏱️ ETA: <b>${t.etaMinutes} minute</b></span>` : ''}
        ${t.remainingKm !== null && t.remainingKm !== undefined ? `<span>🛣️ Bachi doori: <b>${t.remainingKm} km</b></span>` : ''}
        ${t.deliveryPartner ? `<span>🛵 Delivery partner: <b>${esc(t.deliveryPartner.name)}</b>${t.deliveryPartner.phone ? ' · ' + esc(t.deliveryPartner.phone) : ''}</span>` : ''}
        ${t.supplier ? `<span>🏪 Partner dukaan (admin record): <b>${esc(t.supplier.name)}</b></span>` : ''}
        ${loc ? `<span class="muted">Current location: ${Number(loc.latitude).toFixed(4)}, ${Number(loc.longitude).toFixed(4)}</span>` : ''}
      </div></div>`;
  } catch (e) {
    box.innerHTML = `<div class="tracking-box">📍 Tracking nahi mila: ${esc(e.message)}</div>`;
  }
};

window.respondQuote = (id) => {
  const price = Number(document.getElementById('quotePrice-' + id)?.value);
  if (!price || price <= 0) return toast('Sahi price likho (₹)');
  mutateTry(
    () => api(`/quotes/${id}/respond`, { method: 'PATCH', body: JSON.stringify({ price }) }),
    () => {
      local.quoteReply[id] = { supplierPrice: price, status: 'RESPONDED' };
      const q = DEMO.quotes.find(x => x.id === id);
      if (q) { q.supplierPrice = price; q.status = 'RESPONDED'; }
    },
    'Quote price bhej diya ✅: ' + inr(price));
};

window.setBookingStatus = (id, status) => mutateTry(
  () => api(`/services/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  () => {
    local.bookingStatus[id] = status;
    const b = DEMO.bookings.find(x => x.id === id); if (b) b.status = status;
  },
  'Booking status update: ' + status);

window.setSuggestionStatus = (id, status) => mutateTry(
  async () => {
    try { await api(`/admin/suggestions/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
    catch (e) { await api(`/suggestions/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }); }
  },
  () => {
    local.suggestionStatus[id] = status;
    const x = DEMO.suggestions.find(s => s.id === id); if (x) x.status = status;
  },
  'Suggestion mark ho gayi: ' + status);

window.addCoupon = () => {
  const code = $('#cpnCode').value.trim().toUpperCase();
  const discountPercent = Number($('#cpnPercent').value);
  if (!code) return toast('Coupon code likho');
  if (!discountPercent || discountPercent < 1 || discountPercent > 100) return toast('Discount % 1 se 100 ke beech likho');
  const body = {
    code, discountPercent, type: 'PERCENT', value: discountPercent,
    title: discountPercent + '% off',
    maxDiscount: $('#cpnMax').value === '' ? null : Number($('#cpnMax').value),
    minOrder: $('#cpnMin').value === '' ? 0 : Number($('#cpnMin').value),
    minSubtotal: $('#cpnMin').value === '' ? 0 : Number($('#cpnMin').value),
    validTill: $('#cpnTill').value || null, active: true,
  };
  mutateTry(
    async () => {
      try { await api('/admin/coupons', { method: 'POST', body: JSON.stringify(body) }); }
      catch (e) {
        try { await api('/offers/coupons', { method: 'POST', body: JSON.stringify(body) }); }
        catch (e2) { await api('/coupons', { method: 'POST', body: JSON.stringify(body) }); }
      }
    },
    () => local.coupons.unshift({ id: 'cpn-local-' + Date.now(), ...body }),
    'Coupon add ho gaya ✅: ' + code);
};

window.saveSettings = () => {
  apiBase = $('#setApi').value.trim().replace(/\/$/, ''); localStorage.setItem('splyzo_api', apiBase);
  const body = {
    deliveryFee: Number($('#setFee').value), expressDeliveryFee: Number($('#setExpressFee').value),
    scheduledDeliveryFee: Number($('#setScheduledFee').value), freeDeliveryAbove: Number($('#setFree').value),
    storeOpenTime: $('#setOpen').value, storeCloseTime: $('#setClose').value, areaName: $('#setArea').value.trim(),
    deliveryRadiusKm: Number($('#setRadius').value), storeName: $('#setStoreName').value.trim(),
    supportPhone: $('#setPhone').value, supportEmail: $('#setEmail').value,
  };
  mutate(() => api('/admin/settings', { method: 'PATCH', body: JSON.stringify(body) }), () => Object.assign(DEMO.settings, body), 'Settings save ho gayi ✅');
};

const titles = { dashboard: 'Dashboard', suppliers: 'Store Partners', customers: 'Customers', categories: 'Categories', products: 'Products', orders: 'Orders', bookings: 'Service Bookings', suggestions: 'Product Suggestions', offers: 'Offers / Coupons', quotes: 'Bulk Quotes', payments: 'Payments', settings: 'Settings' };

/* ============================================================
   Live update — har 10 sec backend check, bina page refresh kiye
   ------------------------------------------------------------
   - Khula page Dashboard / Orders / Service Bookings / Bulk Quotes /
     Product Suggestions ho to wahi page chup-chaap (bina "Load ho
     raha hai" flash, scroll jagah par) dobara render hota hai.
   - Chaaron list (orders/bookings/quotes/suggestions) har tick par
     check hoti hain, taaki dusre page par hote hue bhi naya item
     aaye to sidebar menu par count badge + toast dikhe. Us page par
     jaane par nayi rows highlight hoti hain aur badge saaf ho jata hai.
   - User kuch type/edit kar raha ho (field focus mein hai ya kuch
     likha hua hai, jaise quote ka price) to page render NAHI hota —
     sirf badge + toast badhta hai; typing khatam hote hi agle tick
     par page update + highlight ho jata hai. Form wale baaki pages
     (Settings, Suppliers, Offers, Categories, Products) kabhi
     auto-render nahi hote, wahan bhi sirf badge/toast aata hai.
   - Demo mode mein polling bilkul band (setDemo dekho).
   - Backend beech mein band ho jaye to purana page waise ka waisa
     rehta hai (demo data se nahi badalta), agle tick par phir try.
   ============================================================ */
const LIVE_SOURCES = {
  orders: { paths: ['/admin/orders'], toast: '🧾 Naya order aaya' },
  bookings: { paths: ['/services/bookings', '/admin/service-bookings'], toast: '🛠️ Nayi service booking aayi' },
  quotes: { paths: ['/admin/quotes'], toast: '💬 Naya bulk quote aaya' },
  suggestions: { paths: ['/admin/suggestions', '/suggestions'], toast: '💡 Nayi product suggestion aayi' },
};
const liveItemId = (x) => (x && x.id !== undefined && x.id !== null && x.id !== '') ? String(x.id) : null;

function setLiveBadge(text) {
  const el = $('#liveBadge');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('hidden', !text);
}
function updateNavBadge(key) {
  const btn = document.querySelector(`#nav button[data-page="${key}"]`);
  if (!btn) return;
  const n = liveUnseen[key].size;
  let badge = btn.querySelector('.nav-badge');
  if (!n) { if (badge) badge.remove(); return; }
  if (!badge) { badge = document.createElement('span'); badge.className = 'nav-badge'; btn.appendChild(badge); }
  badge.textContent = n > 99 ? '99+' : String(n);
}
function highlightLiveRows(key, ids) {
  if (!ids.size) return;
  document.querySelectorAll('#content [data-live-id]').forEach(el => {
    const v = el.dataset.liveId || '';
    if (v.startsWith(key + ':') && ids.has(v.slice(key.length + 1))) el.classList.add('live-new');
  });
}
/* Page render hone ke baad: nayi rows highlight karo, us page ka badge saaf
   karo, aur dikhe hue ids ko "known" mein daal do (dobara toast na aaye) */
function afterLiveRender() {
  if (LIVE_SOURCES[page]) {
    highlightLiveRows(page, liveUnseen[page]);
    liveUnseen[page].clear();
    updateNavBadge(page);
    if (page === 'orders') liveHighlightedOnDashboard.clear();
    if (!demoMode) { /* demo ids baseline mein gaye to live par jhoothe toast aayenge */
      const ids = (cache[page] || []).map(liveItemId).filter(Boolean);
      if (liveKnown[page] === null) liveKnown[page] = new Set(ids);
      else ids.forEach(id => liveKnown[page].add(id));
    }
  } else if (page === 'dashboard') {
    /* Recent orders mein naya order highlight karo, lekin Orders ka badge
       tab tak rakho jab tak Orders page khud na khule */
    const fresh = new Set([...liveUnseen.orders].filter(id => !liveHighlightedOnDashboard.has(id)));
    highlightLiveRows('orders', fresh);
    fresh.forEach(id => liveHighlightedOnDashboard.add(id));
  }
}
/* User type/edit kar raha hai? Focus wala field, ya kuch likha hua field
   (value uski shuru wali value se alag hai) — dono par render roko */
function isEditingContent() {
  const c = $('#content');
  if (!c) return false;
  const ae = document.activeElement;
  if (ae && c.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
  return [...c.querySelectorAll('input, textarea, select')].some(el =>
    el.type !== 'checkbox' && el.type !== 'radio' && String(el.value ?? '') !== String(el.defaultValue ?? ''));
}
async function fetchLiveList(key) {
  for (const p of LIVE_SOURCES[key].paths) {
    try { return asList(await api(p), [key]); } catch (e) { /* agla endpoint / agla tick */ }
  }
  return null; /* endpoint nahi mila ya backend band — is tick par chhodo */
}
async function liveTick(baselineOnly = false) {
  if (demoMode || liveBusy || renderInFlight) return;
  if (!baselineOnly && $('#appView').classList.contains('hidden')) return;
  liveBusy = true;
  try {
    const results = {};
    await Promise.all(Object.keys(LIVE_SOURCES).map(async (k) => { results[k] = await fetchLiveList(k); }));
    if (demoMode) return;
    const messages = [];
    let anyLive = false;
    for (const key of Object.keys(LIVE_SOURCES)) {
      const list = results[key];
      if (!list) continue;
      anyLive = true;
      const ids = list.map(liveItemId).filter(Boolean);
      if (liveKnown[key] === null) { liveKnown[key] = new Set(ids); continue; } /* pehli baar: baseline, toast nahi */
      const fresh = ids.filter(id => !liveKnown[key].has(id));
      fresh.forEach(id => { liveKnown[key].add(id); liveUnseen[key].add(id); });
      if (fresh.length && !baselineOnly) messages.push(LIVE_SOURCES[key].toast + (fresh.length > 1 ? ` (${fresh.length})` : ''));
      updateNavBadge(key);
    }
    if (baselineOnly) return;
    if (messages.length) toast('🔔 ' + messages.join(' · '), 5200);
    if (!anyLive) { setLiveBadge('⚠️ Backend se connect nahi ho raha — live update phir try karega'); return; }
    /* Sirf live pages auto-render hote hain; baaki (form wale) pages par
       sirf upar wala badge/toast — user ka kaam nahi bigadta */
    if (page !== 'dashboard' && !LIVE_SOURCES[page]) { setLiveBadge('🔄 Live update ON · har 10 sec'); return; }
    if (isEditingContent()) { setLiveBadge('⏸️ Live update ruka hai — typing/edit chal raha hai'); return; }
    if (page !== 'dashboard' && !results[page]) return; /* is page ka endpoint fail — purana page rakho */
    setLiveBadge('🔄 Live update ON · har 10 sec');
    await render({ silent: true });
  } finally { liveBusy = false; }
}
function startLivePolling() {
  if (liveTimer || demoMode) return;
  setLiveBadge('🔄 Live update ON · har 10 sec');
  liveTick(true); /* baseline: jo pehle se hai us par toast/badge nahi */
  liveTimer = setInterval(() => liveTick(false), 10000);
}
function stopLivePolling() {
  if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
  setLiveBadge('');
  Object.keys(liveUnseen).forEach(k => { liveUnseen[k].clear(); updateNavBadge(k); });
  liveHighlightedOnDashboard.clear();
}

async function render(opts = {}) {
  const silent = !!opts.silent;
  if (renderInFlight) {
    if (silent) return; /* manual render chal raha hai — ye tick chhodo */
    try { await renderInFlight; } catch (e) { /* phir apna render karo */ }
    return render(opts);
  }
  const run = (async () => {
    const startPage = page;
    if (!silent) {
      $('#pageTitle').textContent = titles[page] || 'Dashboard';
      document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
      $('#content').innerHTML = '<p class="muted">Load ho raha hai…</p>';
    }
    pageSources = [];
    liveSilentRender = silent;
    try {
      const html = await pages[startPage]();
      if (page !== startPage) return; /* beech mein page badal gaya — purana result phenko */
      /* Page ke upar saaf chip: data live backend se hai ya demo/local se */
      const demoParts = [...new Set(pageSources.filter(x => !x.live).map(x => SOURCE_LABELS[x.key] || x.key))];
      const chip = demoMode
        ? '<div><span class="source-note demo">⚠️ Demo mode — ye page demo data se hai, real backend data nahi hai</span></div>'
        : demoParts.length
          ? `<div><span class="source-note demo">⚠️ Kuch hissa demo/local data se hai: ${esc(demoParts.join(', '))} (backend endpoint nahi mila) — baaki live hai</span></div>`
          : '<div><span class="source-note live">● Live backend data</span></div>';
      /* Silent refresh mein scroll jagah aur khula tracking box bacha kar rakho */
      const scrollY = silent ? window.scrollY : 0;
      const openTracking = {};
      if (silent) document.querySelectorAll('#content [id^="tracking-"]').forEach(el => { if (el.innerHTML) openTracking[el.id] = el.innerHTML; });
      $('#content').innerHTML = chip + html;
      if (silent) {
        Object.entries(openTracking).forEach(([id, boxHtml]) => { const el = document.getElementById(id); if (el) el.innerHTML = boxHtml; });
        window.scrollTo(0, scrollY);
      }
      afterLiveRender();
    } catch (e) {
      if (!silent && page === startPage) $('#content').innerHTML = `<div class="card">Error: ${esc(e.message)}</div>`;
      /* silent fail: purana page waise ka waisa, agle tick par phir try */
    } finally { liveSilentRender = false; }
  })();
  renderInFlight = run;
  try { await run; } finally { if (renderInFlight === run) renderInFlight = null; }
}
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => { page = b.dataset.page; $('#sidebar').classList.remove('open'); render(); }));
$('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
$('#logoutBtn').addEventListener('click', () => { localStorage.removeItem('splyzo_admin_token'); token = ''; location.reload(); });

async function login() {
  apiBase = $('#loginApi').value.trim().replace(/\/$/, ''); localStorage.setItem('splyzo_api', apiBase);
  const phone = $('#loginPhone').value.trim(), otp = $('#loginOtp').value.trim();
  if (!/^\d{10}$/.test(phone)) { $('#loginMsg').textContent = '❌ Mobile number 10 digit ka likho'; return; }
  $('#loginBtn').disabled = true;
  $('#loginMsg').textContent = 'Login ho raha hai…';
  try {
    const data = await api('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ phone, otp, role: 'admin' }) });
    token = data.token; localStorage.setItem('splyzo_admin_token', token);
    $('#adminName').textContent = data.user.name + ' (' + data.user.phone + ')';
    setDemo(false);
  } catch (e) {
    $('#loginBtn').disabled = false;
    if (e.status) {
      /* Backend chal raha hai lekin login fail (galat OTP waghera) — demo mein mat ghuso */
      $('#loginMsg').textContent = '❌ ' + e.message;
      return;
    }
    /* Backend band hai: demo OTP se Demo mode mein kholo, saaf banner ke saath */
    if (otp !== '123456') {
      $('#loginMsg').textContent = '❌ Backend se connect nahi hua. Demo mode ke liye OTP 123456 use karo, ya backend chalao (cd backend && npm start).';
      return;
    }
    $('#adminName').textContent = 'Splyzo Admin (demo)';
    setDemo(true);
  }
  $('#loginBtn').disabled = false;
  $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden');
  render();
}
$('#loginBtn').addEventListener('click', login);
$('#loginApi').value = apiBase;
/* Pehle se login hai to token backend se verify karo; backend band ho to Demo mode banner */
(async () => {
  if (!token) return;
  $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden');
  try {
    const me = await api('/me');
    $('#adminName').textContent = me.name + ' (' + me.phone + ')';
    setDemo(false);
  } catch (e) {
    if (e.status === 401 || e.status === 403) {
      /* Token purana/galat — wapas login screen */
      localStorage.removeItem('splyzo_admin_token'); token = '';
      $('#appView').classList.add('hidden'); $('#loginView').classList.remove('hidden');
      $('#loginMsg').textContent = 'Session khatam ho gaya — dobara login karo.';
      return;
    }
    $('#adminName').textContent = 'Splyzo Admin (demo)';
    setDemo(true);
  }
  render();
})();
