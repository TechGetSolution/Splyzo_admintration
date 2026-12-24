'use strict';
/* Splyzo Admin Dashboard - backend API se connect, fail ho to demo data fallback */
const $ = (s) => document.querySelector(s);
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let apiBase = localStorage.getItem('splyzo_api') || 'http://localhost:4000/api/v1';
let token = localStorage.getItem('splyzo_admin_token') || '';
let demoMode = false;
let page = 'dashboard';
const cache = {};

const DEMO = {
  stats: { totalCustomers: 2, totalSuppliers: 5, pendingSuppliers: 1, totalProducts: 16, totalOrders: 3, pendingOrders: 0, deliveredOrders: 1, totalRevenue: 59700, totalQuotes: 2, pendingQuotes: 1,
    ordersByStatus: ['PLACED','CONFIRMED','PACKED','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'].map((s,i)=>({status:s,count:[0,1,0,1,1,0][i]})),
    recentOrders: [] },
  suppliers: [
    { id:'sup-sharma', name:'Sharma Traders', ownerName:'Rajesh Sharma', phone:'9811111111', area:'Lal Bazar', rating:4.8, status:'APPROVED', verified:true },
    { id:'sup-gupta', name:'Gupta Hardware', ownerName:'Amit Gupta', phone:'9822222222', area:'Lal Bazar', rating:4.6, status:'APPROVED', verified:true },
    { id:'sup-verma', name:'Verma Building Store', ownerName:'Sanjay Verma', phone:'9855555555', area:'New Market', rating:0, status:'PENDING', verified:false },
  ],
  users: [
    { id:'usr-customer', name:'Demo Customer', phone:'9876543210', role:'customer', address:'House 21, Lal Bazar' },
    { id:'usr-customer2', name:'Priya Singh', phone:'9866666666', role:'customer', address:'MG Road' },
  ],
  categories: ['Cement','Bricks','Steel','Sand & Aggregate','Paint','Electrical','Plumbing','Tiles'].map((n,i)=>({id:'cat-'+i,name:n,slug:n.toLowerCase(),icon:'📦'})),
  products: [
    { id:'prod-1', name:'UltraTech PPC Cement 50kg', categoryName:'Cement', supplierName:'Sharma Traders', price:385, unit:'bag', stock:500 },
    { id:'prod-2', name:'TMT Steel Bar 12mm Fe-550', categoryName:'Steel', supplierName:'Gupta Hardware', price:68, unit:'kg', stock:5000 },
    { id:'prod-3', name:'Red Clay Bricks (Class A)', categoryName:'Bricks', supplierName:'Sharma Traders', price:9, unit:'piece', stock:20000 },
  ],
  orders: [
    { id:'ord-1001', contactName:'Demo Customer', contactPhone:'9876543210', total:7700, status:'OUT_FOR_DELIVERY', paymentMethod:'COD', items:[{name:'UltraTech PPC Cement 50kg',quantity:20,unit:'bag'}] },
    { id:'ord-1002', contactName:'Priya Singh', contactPhone:'9866666666', total:34000, status:'CONFIRMED', paymentMethod:'ONLINE', items:[{name:'TMT Steel Bar 12mm',quantity:500,unit:'kg'}] },
  ],
  quotes: [{ id:'quo-501', material:'Cement', quantity:200, unit:'bag', note:'Best bulk rate do', status:'PENDING', supplierPrice:null }],
  payments: [
    { id:'pay-1001', orderId:'ord-1001', amount:7700, method:'COD', status:'PENDING' },
    { id:'pay-1002', orderId:'ord-1002', amount:34000, method:'ONLINE', status:'PAID' },
  ],
  settings: { appName:'Splyzo', deliveryFee:199, freeDeliveryAbove:5000, supportPhone:'1800-000-0000', supportEmail:'support@splyzo.example' },
};
DEMO.stats.recentOrders = DEMO.orders;

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); setTimeout(() => t.classList.add('hidden'), 3200); }

async function api(path, opts = {}) {
  const res = await fetch(apiBase + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opts.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new Error(json.error || ('API error ' + res.status));
  return json.data;
}
async function load(path, demoKey) {
  if (!demoMode) { try { return await api(path); } catch (e) { setDemo(true); } }
  return JSON.parse(JSON.stringify(DEMO[demoKey]));
}
function setDemo(on) {
  demoMode = on;
  $('#demoBanner').classList.toggle('hidden', !on);
  const b = $('#modeBadge'); b.textContent = on ? 'Demo data mode' : 'Live API connected'; b.classList.toggle('demo', on);
}
async function mutate(fn, demoFn, successMsg) {
  if (!demoMode) { try { await fn(); toast(successMsg); return render(); } catch (e) { toast('Error: ' + e.message); return; } }
  demoFn(); toast(successMsg + ' (demo mode)'); render();
}

const pill = (s) => {
  const map = { APPROVED:'green', DELIVERED:'green', PAID:'green', RESPONDED:'green', PENDING:'amber', PLACED:'amber', CONFIRMED:'blue', PACKED:'blue', OUT_FOR_DELIVERY:'blue', REJECTED:'red', CANCELLED:'red', FAILED:'red' };
  return `<span class="pill ${map[s] || 'blue'}">${esc(String(s).replaceAll('_',' '))}</span>`;
};
const table = (heads, rows) => `<div class="card"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || '<tr><td colspan="9" class="muted">Koi data nahi hai</td></tr>'}</tbody></table></div>`;

const pages = {
  async dashboard() {
    const s = cache.stats = await load('/admin/stats', 'stats');
    const max = Math.max(1, ...s.ordersByStatus.map(o => o.count));
    return `
    <div class="grid">
      <div class="stat accent"><div class="num">${inr(s.totalRevenue)}</div><div class="lbl">Total revenue</div></div>
      <div class="stat"><div class="num">${s.totalOrders}</div><div class="lbl">Total orders (${s.pendingOrders} new)</div></div>
      <div class="stat"><div class="num">${s.totalSuppliers}</div><div class="lbl">Suppliers (${s.pendingSuppliers} approval pending)</div></div>
      <div class="stat"><div class="num">${s.totalCustomers}</div><div class="lbl">Customers</div></div>
      <div class="stat"><div class="num">${s.totalProducts}</div><div class="lbl">Products</div></div>
      <div class="stat"><div class="num">${s.totalQuotes}</div><div class="lbl">Bulk quotes (${s.pendingQuotes} pending)</div></div>
    </div>
    <div class="card"><h2>Orders by status</h2>
      ${s.ordersByStatus.map(o => `<div class="bar-row"><span class="lbl">${esc(o.status.replaceAll('_',' '))}</span><div class="bar-track"><div class="bar-fill" style="width:${o.count/max*100}%"></div></div><b>${o.count}</b></div>`).join('')}
    </div>
    <div class="card"><h2>Recent orders</h2><table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
    <tbody>${(s.recentOrders||[]).map(o=>`<tr><td>${esc(o.id)}</td><td>${esc(o.contactName)}</td><td>${inr(o.total)}</td><td>${pill(o.status)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  async suppliers() {
    const list = cache.suppliers = await load('/admin/suppliers', 'suppliers');
    return table(['Shop','Owner','Phone','Area','Rating','Status','Action'], list.map(s => `<tr>
      <td><b>${esc(s.name)}</b>${s.verified ? ' ✅' : ''}</td><td>${esc(s.ownerName)}</td><td>${esc(s.phone)}</td><td>${esc(s.area)}</td>
      <td>${s.rating ? '⭐ ' + s.rating : '—'}</td><td>${pill(s.status)}</td>
      <td>${s.status !== 'APPROVED' ? `<button class="btn green" onclick="approveSupplier('${s.id}',true)">Approve</button>` : ''}
          ${s.status !== 'REJECTED' ? `<button class="btn red" onclick="approveSupplier('${s.id}',false)">Reject</button>` : ''}</td></tr>`));
  },
  async customers() {
    const list = (cache.users = await load('/admin/users', 'users')).filter(u => u.role === 'customer');
    return table(['Name','Phone','Address','Joined'], list.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.phone)}</td><td>${esc(u.address || '—')}</td><td>${u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}</td></tr>`));
  },
  async categories() {
    const list = cache.categories = await load('/categories', 'categories');
    return `<div class="card"><h2>Nayi category add karo</h2><div class="row">
      <div><label class="muted small">Category name</label><input id="newCat" placeholder="e.g. Plywood"></div>
      <div><label class="muted small">Icon (emoji)</label><input id="newCatIcon" placeholder="🪵" maxlength="4"></div>
      <button class="btn orange" onclick="addCategory()">Add karo</button></div></div>` +
      table(['Icon','Name','Slug','Action'], list.map(c => `<tr><td>${esc(c.icon || '📦')}</td><td><b>${esc(c.name)}</b></td><td>${esc(c.slug)}</td>
        <td><button class="btn red" onclick="deleteCategory('${c.id}')">Delete</button></td></tr>`));
  },
  async products() {
    const list = cache.products = await load('/admin/products', 'products');
    return `<input class="search" id="prodSearch" placeholder="🔍 Product search karo..." oninput="filterProducts(this.value)">` +
      `<div id="prodTable">${productTable(list)}</div>`;
  },
  async orders() {
    const list = cache.orders = await load('/admin/orders', 'orders');
    const next = { PLACED:'CONFIRMED', CONFIRMED:'PACKED', PACKED:'OUT_FOR_DELIVERY', OUT_FOR_DELIVERY:'DELIVERED' };
    return table(['Order','Customer','Items','Total','Payment','Status','Action'], list.map(o => `<tr>
      <td>${esc(o.id)}</td><td><b>${esc(o.contactName)}</b><br><span class="muted">${esc(o.contactPhone)}</span></td>
      <td>${o.items.map(i=>`${esc(i.name)} × ${i.quantity} ${esc(i.unit)}`).join('<br>')}</td>
      <td><b>${inr(o.total)}</b></td><td>${esc(o.paymentMethod)}</td><td>${pill(o.status)}</td>
      <td>${next[o.status] ? `<button class="btn navy" onclick="setOrderStatus('${o.id}','${next[o.status]}')">${next[o.status].replaceAll('_',' ')} →</button>` : ''}</td></tr>`));
  },
  async quotes() {
    const list = cache.quotes = await load('/admin/quotes', 'quotes');
    return table(['Quote','Material','Quantity','Note','Supplier price','Status'], list.map(q => `<tr>
      <td>${esc(q.id)}</td><td><b>${esc(q.material)}</b></td><td>${q.quantity} ${esc(q.unit)}</td><td>${esc(q.note || '—')}</td>
      <td>${q.supplierPrice ? inr(q.supplierPrice) : '—'}</td><td>${pill(q.status)}</td></tr>`));
  },
  async payments() {
    const list = cache.payments = await load('/admin/payments', 'payments');
    const paid = list.filter(p=>p.status==='PAID').reduce((s,p)=>s+p.amount,0);
    return `<div class="grid"><div class="stat accent"><div class="num">${inr(paid)}</div><div class="lbl">Paid amount</div></div>
      <div class="stat"><div class="num">${list.length}</div><div class="lbl">Total payments</div></div></div>` +
      table(['Payment','Order','Amount','Method','Status'], list.map(p => `<tr><td>${esc(p.id)}</td><td>${esc(p.orderId)}</td><td><b>${inr(p.amount)}</b></td><td>${esc(p.method)}</td><td>${pill(p.status)}</td></tr>`));
  },
  async settings() {
    const s = cache.settings = await load('/admin/settings', 'settings');
    return `<div class="card"><h2>App settings</h2>
      <div class="row"><div><label class="muted small">Backend API URL</label><input id="setApi" value="${esc(apiBase)}"></div></div>
      <div class="row" style="margin-top:14px">
        <div><label class="muted small">Delivery fee (₹)</label><input id="setFee" type="number" value="${s.deliveryFee}"></div>
        <div><label class="muted small">Free delivery above (₹)</label><input id="setFree" type="number" value="${s.freeDeliveryAbove}"></div>
        <div><label class="muted small">Support phone</label><input id="setPhone" value="${esc(s.supportPhone)}"></div>
        <div><label class="muted small">Support email</label><input id="setEmail" value="${esc(s.supportEmail)}"></div>
      </div>
      <button class="btn orange" style="margin-top:18px;padding:12px 26px" onclick="saveSettings()">Save karo</button>
      <p class="muted small">Payment gateway (Razorpay) aur SMS (MSG91/Twilio) keys backend ke .env mein lagenge — yahan nahi.</p></div>`;
  },
};
function productTable(list) {
  return table(['Product','Category','Supplier','Price','Stock','Action'], list.map(p => `<tr>
    <td><b>${esc(p.name)}</b></td><td>${esc(p.categoryName || '')}</td><td>${esc(p.supplierName || '')}</td>
    <td>${inr(p.price)}/${esc(p.unit)}</td><td>${p.stock} ${esc(p.unit)}${p.stock < 50 ? ' ⚠️' : ''}</td>
    <td><button class="btn red" onclick="deleteProduct('${p.id}')">Delete</button></td></tr>`));
}
window.filterProducts = (q) => { $('#prodTable').innerHTML = productTable((cache.products||[]).filter(p => p.name.toLowerCase().includes(q.toLowerCase()))); };
window.approveSupplier = (id, approved) => mutate(
  () => api(`/admin/suppliers/${id}/approve`, { method:'PATCH', body: JSON.stringify({ approved }) }),
  () => { const s = DEMO.suppliers.find(x=>x.id===id); if (s) { s.status = approved?'APPROVED':'REJECTED'; s.verified = approved; } },
  approved ? 'Supplier approve ho gaya ✅' : 'Supplier reject ho gaya');
window.addCategory = () => {
  const name = $('#newCat').value.trim(); if (!name) return toast('Category name likho');
  mutate(() => api('/admin/categories', { method:'POST', body: JSON.stringify({ name, icon: $('#newCatIcon').value || '📦' }) }),
    () => DEMO.categories.push({ id:'cat-'+Date.now(), name, slug:name.toLowerCase(), icon: $('#newCatIcon').value || '📦' }), 'Category add ho gayi ✅');
};
window.deleteCategory = (id) => mutate(() => api(`/admin/categories/${id}`, { method:'DELETE' }),
  () => { DEMO.categories = DEMO.categories.filter(c=>c.id!==id); }, 'Category delete ho gayi');
window.deleteProduct = (id) => mutate(() => api(`/admin/products/${id}`, { method:'DELETE' }),
  () => { DEMO.products = DEMO.products.filter(p=>p.id!==id); }, 'Product delete ho gaya');
window.setOrderStatus = (id, status) => mutate(
  () => api(`/orders/${id}/status`, { method:'PATCH', body: JSON.stringify({ status }) }),
  () => { const o = DEMO.orders.find(x=>x.id===id); if (o) o.status = status; }, 'Order status update: ' + status);
window.saveSettings = () => {
  apiBase = $('#setApi').value.trim().replace(/\/$/, ''); localStorage.setItem('splyzo_api', apiBase);
  const body = { deliveryFee:Number($('#setFee').value), freeDeliveryAbove:Number($('#setFree').value), supportPhone:$('#setPhone').value, supportEmail:$('#setEmail').value };
  mutate(() => api('/admin/settings', { method:'PATCH', body: JSON.stringify(body) }), () => Object.assign(DEMO.settings, body), 'Settings save ho gayi ✅');
};

const titles = { dashboard:'Dashboard', suppliers:'Suppliers', customers:'Customers', categories:'Categories', products:'Products', orders:'Orders', quotes:'Bulk Quotes', payments:'Payments', settings:'Settings' };
async function render() {
  $('#pageTitle').textContent = titles[page];
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  $('#content').innerHTML = '<p class="muted">Load ho raha hai…</p>';
  try { $('#content').innerHTML = await pages[page](); }
  catch (e) { $('#content').innerHTML = `<div class="card">Error: ${esc(e.message)}</div>`; }
}
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => { page = b.dataset.page; $('#sidebar').classList.remove('open'); render(); }));
$('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
$('#logoutBtn').addEventListener('click', () => { localStorage.removeItem('splyzo_admin_token'); token=''; location.reload(); });

async function login() {
  apiBase = $('#loginApi').value.trim().replace(/\/$/, ''); localStorage.setItem('splyzo_api', apiBase);
  const phone = $('#loginPhone').value.trim(), otp = $('#loginOtp').value.trim();
  $('#loginMsg').textContent = 'Login ho raha hai…';
  try {
    const data = await api('/auth/verify-otp', { method:'POST', body: JSON.stringify({ phone, otp, role:'admin' }) });
    token = data.token; localStorage.setItem('splyzo_admin_token', token);
    $('#adminName').textContent = data.user.name + ' (' + data.user.phone + ')';
    setDemo(false);
  } catch (e) {
    if (otp !== '123456') { $('#loginMsg').textContent = '❌ ' + e.message; return; }
    $('#adminName').textContent = 'Splyzo Admin (demo)';
    setDemo(true);
  }
  $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden');
  render();
}
$('#loginBtn').addEventListener('click', login);
$('#loginApi').value = apiBase;
if (token) { $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden'); setDemo(false); render(); }
