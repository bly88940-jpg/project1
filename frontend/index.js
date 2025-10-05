/* index.js
   سكربت الواجهة - يتحكم بعرض المنتجات، السلة، نماذج، ومسارات وهمية للدفع.
   يعمل بدون باكند — يخزن البيانات محليًا باستخدام localStorage.
*/


/* ---------- Helpers وبيانات مبدئية ---------- */
const qs = (s, el = document) => el.querySelector(s);
const qsa = (s, el = document) => Array.from(el.querySelectorAll(s));
const $ = (id) => document.getElementById(id);

/* سنة في الفوتر */
document.getElementById('year').textContent = new Date().getFullYear();

const API = "http://localhost:4000/api";
const tokenKey = "user_token";
let currentUser = null;


/* معرض منتجات افتراضي — يمكنك التعديل أو إضافة منتجات عبر وضع المشرف */
const defaultProducts = [
  { id: 'p1', title: 'حساب Netflix (مشترك)', price: 5.00, category: 'stream', description: 'حساب نيتفليكس جاهز', stock: 8, account: 'email:net1@example.com\npass:net123' },
  { id: 'p2', title: 'حساب Roblox (نادر)', price: 10.00, category: 'games', description: 'حساب روبلوكس مع أبعاد إضافية', stock: 3, account: 'email:rbx1@example.com\npass:rbx123' },
  { id: 'p3', title: 'حساب Spotify (عائلي)', price: 3.00, category: 'music', description: 'حساب سبوتيفاي عائلي', stock: 12, account: 'email:spot1@example.com\npass:spot123' },
  { id: 'p4', title: 'حساب Netflix (محلي)', price: 6.50, category: 'stream', description: 'حساب نيتفليكس متعدد الأجهزة', stock: 1, account: 'email:net2@example.com\npass:net789' },
  { id: 'p5', title: 'حساب Steam (أساسي)', price: 8.75, category: 'games', description: 'حساب ستيم متعدد الألعاب', stock: 5, account: 'email:steam1@example.com\npass:steam123' },
  // نكرر بعض البنود لوجود قائمة أطول
  { id: 'p6', title: 'حساب Disney+', price: 4.50, category: 'stream', description: 'حساب Disney+ جاهز', stock: 6, account: 'email:dis1@example.com\npass:dis123' },
  { id: 'p7', title: 'حساب Xbox Live', price: 9.00, category: 'games', description: 'اشتراك Xbox Live', stock: 2, account: 'email:xbl1@example.com\npass:xbl123' },
  { id: 'p8', title: 'حساب Apple Music', price: 2.99, category: 'music', description: 'Apple Music اشتراك شهري', stock: 20, account: 'email:ap1@example.com\npass:ap123' },
  { id: 'p9', title: 'حساب Prime Video', price: 5.10, category: 'stream', description: 'Prime Video اشتراك', stock: 0, account: 'email:pv1@example.com\npass:pv123' },
  { id: 'p10', title: 'حساب Epic Games', price: 7.40, category: 'games', description: 'حساب Epic مع العاب', stock: 7, account: 'email:epic1@example.com\npass:epic123' }
];

/* تحميل أو إنشاء بيانات في localStorage */
function loadState(){
  const raw = localStorage.getItem('shop_state_v1');
  if(!raw){
    const state = { products: defaultProducts, cart: [], user: null, adminMode: false };
    localStorage.setItem('shop_state_v1', JSON.stringify(state));
    return state;
  }
  try { return JSON.parse(raw); } catch(e){ console.error('خطأ قراءة الحالة', e); return { products: defaultProducts, cart: [], user: null, adminMode: false }; }
}
function saveState(state){ localStorage.setItem('shop_state_v1', JSON.stringify(state)); }

/* global state */
let STATE = loadState();

/* ---------- DOM references ---------- */
const productList = $('productList');
const cartBtn = $('cartBtn');
const cartCount = $('cartCount');
const cartDialog = $('cartDialog');
const cartItemsWrap = $('cartItemsWrap');
const cartTotalEl = $('cartTotal');
const checkoutBtn = $('checkoutBtn');
const toastEl = $('toast');

const searchInput = $('searchInput');
const categoryFilter = $('categoryFilter');
const sortSelect = $('sortSelect');
const loadMoreBtn = $('loadMoreBtn');
const loadMoreWrap = $('loadMoreWrap');
const openAdminBtn = $('openAdminBtn');
const loginBtn = $('loginBtn');

const contactForm = $('contactForm');

/* ---------- UI Utilities ---------- */
function showToast(msg, ms = 2500){
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastEl.setAttribute('aria-hidden','false');
  setTimeout(()=>{ toastEl.classList.remove('show'); toastEl.setAttribute('aria-hidden','true'); }, ms);
}
function formatPrice(v){ return Number(v).toFixed(2); }

/* ---------- Product rendering وفلترة ---------- */
let currentPage = 1;
const PAGE_SIZE = 6;

function getFilteredSortedProducts(){
  const q = (searchInput.value || '').trim().toLowerCase();
  const cat = categoryFilter.value;
  const sort = sortSelect.value;
  let list = STATE.products.slice();
  if(q) list = list.filter(p => (p.title + ' ' + p.description).toLowerCase().includes(q));
  if(cat) list = list.filter(p => p.category === cat);
  if(sort === 'price-asc') list.sort((a,b)=>a.price-b.price);
  if(sort === 'price-desc') list.sort((a,b)=>b.price-a.price);
  return list;
}

function renderProducts(resetPage = false){
  if(resetPage) currentPage = 1;
  const list = getFilteredSortedProducts();
  const start = 0;
  const end = PAGE_SIZE * currentPage;
  const slice = list.slice(start, end);
  productList.innerHTML = '';
  slice.forEach(p => productList.appendChild(productCard(p)));
  // load more visibility
  if(end < list.length) loadMoreWrap.style.display = 'block'; else loadMoreWrap.style.display = 'none';
}

function productCard(p){
  const el = document.createElement('div');
  el.className = 'product';
  el.setAttribute('role','listitem');
  el.innerHTML = `
    <div class="p-head">
      <div class="thumb" aria-hidden="true">${p.title.charAt(0)}</div>
      <div class="p-info">
        <div class="p-title">${escapeHtml(p.title)}</div>
        <div class="p-meta">${escapeHtml(p.description)}</div>
      </div>
    </div>
    <div class="p-footer">
      <div>
        <div class="price">$${formatPrice(p.price)}</div>
        <div class="small">${p.stock > 0 ? 'المتاح: ' + p.stock : 'انتهى المخزون'}</div>
      </div>
      <div class="p-actions">
        <button class="btn small" data-buy="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>شراء</button>
        <button class="btn ghost small" data-view="${p.id}">عرض</button>
      </div>
    </div>
  `;
  // event delegation handled later
  return el;
}

/* ---------- Cart logic ---------- */
function updateCartCount(){
  const c = STATE.cart.reduce((s,i)=>s+i.qty,0);
  cartCount.textContent = c;
}
function calcTotal(){
  return STATE.cart.reduce((s,i)=>{
    const p = STATE.products.find(x=>x.id===i.productId);
    return s + (p ? p.price * i.qty : 0);
  }, 0);
}
function openCart() {
  renderCartItems();
  cartDialog.setAttribute('aria-hidden', 'false');
  cartDialog.style.display = 'flex';
}

function closeCart() {
  cartDialog.setAttribute('aria-hidden', 'true');
  cartDialog.style.display = 'none';
}

function renderCartItems() {
  cartItemsWrap.innerHTML = '';

  if (STATE.cart.length === 0) {
    cartItemsWrap.innerHTML = '<p>السلة فارغة</p>';
    cartTotalEl.textContent = formatPrice(0);
    return;
  }

  STATE.cart.forEach(item => {
    const product = STATE.products.find(p => p.id === item.productId);
    if (!product) return;

    const row = document.createElement('div');
    row.className = 'cart-row';
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'center';
    row.style.padding = '8px 0';

    row.innerHTML = `
      <div>
        <div style="font-weight:700">${escapeHtml(product.title)}</div>
        <div style="color:#666;font-size:0.95rem">${escapeHtml(product.description || '')}</div>
      </div>
      <div style="text-align:right">
        <div>$${formatPrice(product.price)} x ${item.qty}</div>
        <div style="margin-top:6px">
          <button class="btn small" data-cart-action="decrease" data-id="${product.id}">-</button>
          <button class="btn small" data-cart-action="increase" data-id="${product.id}">+</button>
          <button class="btn ghost small" data-cart-action="remove" data-id="${product.id}">حذف</button>
        </div>
      </div>
    `;

    cartItemsWrap.appendChild(row);
  });

  updateCartTotal();
}

// ================= تحديث المجموع الكلي =================
function updateCartTotal() {
  const total = STATE.cart.reduce((sum, item) => {
    const product = STATE.products.find(p => p.id === item.productId);
    return product ? sum + product.price * item.qty : sum;
  }, 0);
  cartTotalEl.textContent = formatPrice(total);
}

// ================= إضافة أحداث الأزرار =================
cartItemsWrap.addEventListener('click', e => {
  const btn = e.target.closest('button[data-cart-action]');
  if (!btn) return;

  const action = btn.getAttribute('data-cart-action');
  const id = btn.getAttribute('data-id');

  const cartItem = STATE.cart.find(i => i.productId === id);
  if (!cartItem) return;

  if (action === 'increase') cartItem.qty++;
  else if (action === 'decrease') {
    cartItem.qty--;
    if (cartItem.qty <= 0) STATE.cart = STATE.cart.filter(i => i.productId !== id);
  }
  else if (action === 'remove') {
    STATE.cart = STATE.cart.filter(i => i.productId !== id);
  }

  saveState(STATE);
  renderCartItems();
});
  updateCartCount();
  ;
  cartTotalEl.textContent = formatPrice(calcTotal());


/* ---------- Event handlers ---------- */
document.addEventListener('click', (e) => {
  // شراء منتج من الشبكة
  const buyBtn = e.target.closest('[data-buy]');
  if(buyBtn){
    const pid = buyBtn.getAttribute('data-buy');
    addToCart(pid,1);
    showToast('تمّت إضافة المنتج إلى السلة');
    return;
  }
  // عرض منتج
  const viewBtn = e.target.closest('[data-view]');
  if(viewBtn){
    const pid = viewBtn.getAttribute('data-view');
    viewProduct(pid);
    return;
  }
  // فتح السلة
  if(e.target.closest('#cartBtn')){ openCart(); return; }
  // غلق الديالوجات
  if(e.target.matches('[data-close]') || e.target.closest('[data-close]')) {
    const target = e.target.getAttribute ? e.target.getAttribute('data-close') : null;
    if(target === 'cartDialog' || e.target.closest('[data-close]')) closeCart();
    return;
  }
  // تعديل السلة
  if(e.target.closest('[data-cart-incr]')){
    const id = e.target.closest('[data-cart-incr]').getAttribute('data-cart-incr');
    addToCart(id, 1);
    renderCartItems();
    updateCartCount();
    saveState(STATE);
    return;
  }
  if(e.target.closest('[data-cart-decr]')){
    const id = e.target.closest('[data-cart-decr]').getAttribute('data-cart-decr');
    changeCartQty(id, -1);
    renderCartItems();
    updateCartCount();
    saveState(STATE);
    return;
  }
  if(e.target.closest('[data-cart-remove]')){
    const id = e.target.closest('[data-cart-remove]').getAttribute('data-cart-remove');
    removeFromCart(id);
    renderCartItems();
    updateCartCount();
    saveState(STATE);
    return;
  }
});

/* Checkout (دفع وهمي) */
checkoutBtn.addEventListener('click', async () => {
  if(STATE.cart.length === 0){ showToast('السلة فارغة'); return; }
  // خطوة بسيطة: نفحص المخزون ثم نقلل المخزون، ونعرض تفاصيل الحسابات المفعّلة
  const outOfStock = STATE.cart.find(it => {
    const p = STATE.products.find(x=>x.id===it.productId);
    return !p || p.stock < it.qty;
  });
  if(outOfStock){ showToast('بعض المنتجات غير متوفرة بعد. حدّث السلة'); return; }

  // تحاكي عملية الدفع (انتظار قصير)
  showToast('جارٍ معالجة الدفع...', 1500);
  await delay(900);

  // نقّدم التسليم: ننقص المخزون وننشئ "تذكرة" استلام
  const receipts = [];
  STATE.cart.forEach(it => {
    const p = STATE.products.find(x=>x.id===it.productId);
    if(p){
      p.stock = Math.max(0, p.stock - it.qty);
      const delivered = {
        productId: p.id,
        title: p.title,
        account: p.account || '[لا يوجد بيانات]',
        qty: it.qty
      };
      receipts.push(delivered);
    }
  });

  // تهيئة رسالة العرض
  let msg = 'تمت عملية الشراء بنجاح!\\n\\nتفاصيل التسليم:\\n\\n';
  receipts.forEach(r => {
    msg += `• ${r.title} (x${r.qty})\\n${r.account}\\n-----------\\n`;
  });

  // تفريغ السلة
  STATE.cart = [];
  saveState(STATE);
  renderProducts();
  renderCartItems();
  updateCartCount();

  // عرض النتائج في نافذة منبثقة مبسطة
  alert(msg);
});

/* Add to cart helper */
function addToCart(productId, qty = 1){
  const p = STATE.products.find(x=>x.id===productId);
  if(!p) return;
  const ex = STATE.cart.find(i=>i.productId===productId);
  if(ex){
    ex.qty = Math.min((ex.qty || 0) + qty, p.stock || 9999);
  } else {
    STATE.cart.push({ productId, qty: Math.min(qty, p.stock || 9999) });
  }
  saveState(STATE);
  updateCartCount();
}

/* remove */
function removeFromCart(productId){
  STATE.cart = STATE.cart.filter(i=>i.productId !== productId);
  saveState(STATE);
  updateCartCount();
}
function changeCartQty(productId, delta){
  const it = STATE.cart.find(i=>i.productId===productId);
  if(!it) return;
  it.qty = Math.max(0, it.qty + delta);
  if(it.qty === 0) removeFromCart(productId);
  saveState(STATE);
}

/* View product (modal) - بسيط */
function viewProduct(productId){
  const p = STATE.products.find(x=>x.id===productId);
  if(!p) return showToast('المنتج غير موجود');
  // Create simple modal using built-in dialog
  const dlg = document.createElement('div');
  dlg.className = 'dialog';
  dlg.style.display = 'flex';
  dlg.innerHTML = `
    <div class="dialog-panel" role="document" aria-label="تفاصيل المنتج">
      <header class="dialog-header"><h4>${escapeHtml(p.title)}</h4><button class="close" id="tmpClose">✕</button></header>
      <div class="dialog-body">
        <p><strong>وصف:</strong> ${escapeHtml(p.description)}</p>
        <p><strong>السعر:</strong> $${formatPrice(p.price)}</p>
        <p><strong>المخزون:</strong> ${p.stock}</p>
        <pre style="background:#f3f4f6;padding:10px;border-radius:8px">${escapeHtml(p.account || '[لا توجد بيانات]')}</pre>
      </div>
      <footer class="dialog-footer"><div></div><div><button class="btn" id="tmpBuy">شراء</button> <button class="btn ghost" id="tmpClose2">إغلاق</button></div></footer>
    </div>
  `;
  document.body.appendChild(dlg);
  function removeDlg(){ dlg.remove(); }
  dlg.querySelector('#tmpClose').addEventListener('click', removeDlg);
  dlg.querySelector('#tmpClose2').addEventListener('click', removeDlg);
  dlg.querySelector('#tmpBuy').addEventListener('click', ()=>{ addToCart(p.id,1); showToast('تمت إضافة المنتج'); removeDlg(); });
}

/* ---------- Search/filters events ---------- */
searchInput.addEventListener('input', ()=>{ renderProducts(true); });
categoryFilter.addEventListener('change', ()=>{ renderProducts(true); });
sortSelect.addEventListener('change', ()=>{ renderProducts(true); });
loadMoreBtn.addEventListener('click', ()=>{ currentPage++; renderProducts(false); });





/* ---------- Contact form ---------- */
contactForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('cname').value.trim();
  const email = $('cemail').value.trim();
  const message = $('cmsg').value.trim();
  if(!name || !email) return showToast('املأ الاسم و البريد');
  // لاحقاً يمكن ارسالها لباكند — الآن نخزن محلياً ونعرض رسالة
  const msgs = JSON.parse(localStorage.getItem('contact_msgs_v1') || '[]');
  msgs.push({ name, email, message, date: new Date().toISOString() });
  localStorage.setItem('contact_msgs_v1', JSON.stringify(msgs));
  contactForm.reset();
  showToast('تم إرسال رسالتك — سنتواصل معك عبر البريد (محاكاة)');
});

/* ---------- Admin mode (محلي) ---------- */
openAdminBtn.addEventListener('click', () => {
  // بسيطة: ندخل رمز admin محلي
  const code = prompt('أدخل رمز المسؤول للوصول لوضع الإدارة:');
  if(code === 'admin123'){ STATE.adminMode = true; saveState(STATE); openAdminPanel(); } else showToast('رمز غير صحيح');
});

function openAdminPanel(){
  if(!STATE.adminMode) return;
  // نافذة الإدارة البسيطة
  const dlg = document.createElement('div');
  dlg.className = 'dialog';
  dlg.style.display = 'flex';
  dlg.innerHTML = `
    <div class="dialog-panel">
      <header class="dialog-header"><h4>لوحة الإدارة (محلي)</h4><button class="close" id="admClose">✕</button></header>
      <div class="dialog-body">
        <p>إضافة منتج جديد:</p>
        <div style="display:grid;gap:8px">
          <input id="adm_title" placeholder="عنوان المنتج" />
          <input id="adm_price" placeholder="السعر" type="number" />
          <input id="adm_stock" placeholder="المخزون" type="number" />
          <input id="adm_cat" placeholder="الفئة (stream/games/music)" />
          <textarea id="adm_desc" placeholder="الوصف"></textarea>
          <textarea id="adm_account" placeholder="بيانات الحساب (ستعرض فور الشراء)"></textarea>
          <div style="display:flex;gap:8px"><button class="btn" id="admAdd">أضف المنتج</button><button class="btn ghost" id="admClose2">إغلاق</button></div>
        </div>
        <hr/>
        <h4>المنتجات الحالية</h4>
        <div id="admList"></div>
      </div>
    </div>
  `;
  document.body.appendChild(dlg);
  const close = ()=>dlg.remove();
  dlg.querySelector('#admClose').addEventListener('click', close);
  dlg.querySelector('#admClose2').addEventListener('click', close);
  const admList = dlg.querySelector('#admList');
  function refreshList(){
    admList.innerHTML = '';
    STATE.products.forEach(p=>{
      const row = document.createElement('div');
      row.style.display='flex';row.style.justifyContent='space-between';row.style.alignItems='center';row.style.padding='6px 0';
      row.innerHTML = `<div><strong>${escapeHtml(p.title)}</strong> — $${formatPrice(p.price)} — ${p.stock} قطعة</div><div><button class="btn small" data-del="${p.id}">حذف</button></div>`;
      admList.appendChild(row);
    });
    // attach delete handlers
    qsa('[data-del]', admList).forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const id = btn.getAttribute('data-del');
        STATE.products = STATE.products.filter(x=>x.id!==id);
        saveState(STATE);
        refreshList();
        renderProducts(true);
        showToast('حُذِف المنتج');
      });
    });
  }
  dlg.querySelector('#admAdd').addEventListener('click', ()=>{
    const t = dlg.querySelector('#adm_title').value.trim();
    const pr = Number(dlg.querySelector('#adm_price').value) || 0;
    const st = Number(dlg.querySelector('#adm_stock').value) || 1;
    const cat = dlg.querySelector('#adm_cat').value.trim() || 'misc';
    const desc = dlg.querySelector('#adm_desc').value.trim();
    const acct = dlg.querySelector('#adm_account').value.trim();
    if(!t) return alert('ادخل عنوان المنتج');
    const id = 'p' + Date.now();
    STATE.products.unshift({ id, title: t, price: pr, stock: st, category: cat, description: desc, account: acct });
    saveState(STATE);
    refreshList();
    renderProducts(true);
    showToast('تم إضافة المنتج');
    // clear
    dlg.querySelector('#adm_title').value='';dlg.querySelector('#adm_price').value='';dlg.querySelector('#adm_stock').value='';dlg.querySelector('#adm_desc').value='';dlg.querySelector('#adm_account').value='';
  });
  refreshList();
}

/* ---------- Utilities إضافية ---------- */
function delay(ms){ return new Promise(r=>setTimeout(r, ms)); }
function escapeHtml(str){
  if(!str) return '';
  return String(str).replace(/[&<>"']/g, function(m){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]); });
}

/* ---------- Keyboard shortcuts ---------- */
// S لفتح البحث، C لفتح السلة، A لوضع المسؤول (اختياري)
document.addEventListener('keydown', (e)=>{
  if(e.key === 's' || e.key === 'S'){ e.preventDefault(); searchInput.focus(); showToast('ابحث الآن'); }
  if(e.key === 'c' || e.key === 'C'){ openCart(); }
  if(e.key === 'a' || e.key === 'A'){ openAdminBtn.click(); }
});

/* ---------- Initial render ---------- */
renderProducts(true);
updateCartCount();
renderCartItems();

/* ---------- Small enhancement: lazy add intersection observer for thumbnails ---------- */
/* (في هذا المثال الرموز بسيطة لذلك نعرض حرف، لكن نقيم الهيكل لسهولة الاضافة لاحقاً) */
try {
  const observer = new IntersectionObserver(entries=>{
    entries.forEach(ent=>{
      if(ent.isIntersecting){
        ent.target.classList.add('in-view');
        observer.unobserve(ent.target);
      }
    });
  }, { rootMargin: '50px' });
  qsa('.thumb').forEach(t => observer.observe(t));
} catch(e){ /* إذا لم يدعم المتصفح، لا مشكلة */ }




function showDialog(id) {
  document.getElementById(id).setAttribute("aria-hidden", "false");
}
function hideDialog(id) {
  document.getElementById(id).setAttribute("aria-hidden", "true");
}






async function verifySession() {
  const token = localStorage.getItem(tokenKey);
  if (!token) return;
  try {
    const res = await fetch(`${API}/verify`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();
    if (data.valid) {
      setCurrentUser({ username: data.username });
      updateLoginUI();
    } else {
      localStorage.removeItem(tokenKey);
    }
  } catch {
    localStorage.removeItem(tokenKey);
  }
}
verifySession();






// =======================
// 🔹 التنقل بين النوافذ
// =======================
document.getElementById("loginBtn").addEventListener("click", () => showDialog("loginDialog"));
document.getElementById("openRegisterDialog").addEventListener("click", () => {
  hideDialog("loginDialog");
  showDialog("registerDialog");
});
document.getElementById("backToLoginBtn").addEventListener("click", () => {
  hideDialog("registerDialog");
  showDialog("loginDialog");
});







const usersKey = "local_users_v1";  // لتخزين الحسابات
const sessionKey = "local_session_v1"; // لتخزين جلسة المستخدم الحالي

// تحميل الحسابات
function loadUsers() {
  try { return JSON.parse(localStorage.getItem(usersKey)) || []; }
  catch(e){ return []; }
}
function saveUsers(users) { localStorage.setItem(usersKey, JSON.stringify(users)); }

// الجلسة الحالية
function getCurrentUser() {
  return JSON.parse(localStorage.getItem(sessionKey)) || null;
}
function setCurrentUser(user) {
  localStorage.setItem(sessionKey, JSON.stringify(user));
}
function clearCurrentUser() {
  localStorage.removeItem(sessionKey);
}

// تحديث واجهة الدخول / اسم المستخدم
function updateLoginUI() {
  const user = getCurrentUser();
  if(user){
    loginBtn.textContent = `مرحباً ${user.username}`;
  } else {
    loginBtn.textContent = 'دخول';
  }
}
updateLoginUI();

// تسجيل الدخول
document.getElementById("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const uname = document.getElementById("username").value.trim();
  const pwd = document.getElementById("password").value.trim();

  try {
    const res = await fetch(`${API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: uname, password: pwd })
    });
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem(tokenKey, data.token);
      setCurrentUser({ username: data.username });
      updateLoginUI();
      hideDialog("loginDialog");
      showToast(`مرحباً ${data.username}`);
    } else {
      alert(data.error || "خطأ في تسجيل الدخول");
    }
  } catch (err) {
    console.error(err);
    alert("خطأ في الاتصال بالسيرفر");
  }
});

// تسجيل حساب جديد
document.getElementById("registerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const uname = document.getElementById("regUsername").value.trim();
  const pwd = document.getElementById("regPassword").value.trim();
  const confirm = document.getElementById("regConfirmPassword").value.trim();
  if (pwd !== confirm) return alert("كلمة السر والتأكيد لا تتطابق");

  try {
    const res = await fetch(`${API}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: uname, password: pwd })
    });
    const data = await res.json();
    if (res.ok) {
      showToast("تم إنشاء الحساب بنجاح، يمكنك تسجيل الدخول");
      hideDialog("registerDialog");
      showDialog("loginDialog");
    } else alert(data.error || "حدث خطأ");
  } catch (err) {
    console.error(err);
    alert("خطأ في الاتصال بالسيرفر");
  }
});


// عند الضغط على زر الدخول الرئيسي
loginBtn.addEventListener("click", ()=>{
  if(getCurrentUser()){
    if(confirm("هل تريد تسجيل الخروج؟")){
      clearCurrentUser();
      updateLoginUI();
      showToast("تم تسجيل الخروج");
    }
  } else {
    showDialog("loginDialog");
  }
});

/* ---------- تعديل شراء المنتجات لتتطلب تسجيل دخول ---------- */
function requireLogin(action){
  const user = getCurrentUser();
  if(!user){
    showToast('سجّل دخول أولاً');
    showDialog("loginDialog");
    return false;
  }
  return true;
}


document.addEventListener('click', (e)=>{
  const buyBtn = e.target.closest('[data-buy]');
  if(buyBtn){
    if(!requireLogin()) return;   
    const pid = buyBtn.getAttribute('data-buy');
    addToCart(pid,1);
    showToast('تمّت إضافة المنتج إلى السلة');
    return;
  }
});
checkoutBtn.addEventListener('click', ()=>{
  if(!requireLogin()) return;
});



setInterval(()=>{ saveState(STATE); }, 5000);


