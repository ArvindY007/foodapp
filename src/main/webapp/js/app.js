/* js/app.js - single-file app logic for restaurants/menu/cart/checkout
   Place this file at js/app.js replacing any previous app.js.
   Adjust CONTEXT if your app path differs from /foodapp.
*/

(function () {
  // === Config / constants ===
  const CONTEXT = '/foodapp';           // webapp context path (change if different)
  const API_BASE = CONTEXT + '/api';
  const API_RESTAURANTS = API_BASE + '/restaurants';
  const CART_KEY = 'fd_cart';

  // === Utilities ===
  function escapeHtml(s) {
    return s ? String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]) : '';
  }
  function normalizeImageUrl(s) {
    if (!s) return s;
    return String(s).replace(/\\u003d/g, '=').replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/\\n/g, '').replace(/\\r/g, '').replace(/\\"/g, '"').replace(/\\\\/g, '\\').replace(/\\/g, '');
  }
  function slugify(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  async function fetchJson(url, opts) {
    const resp = await fetch(url, Object.assign({ credentials: 'same-origin' }, opts || {}));
    if (!resp.ok) {
      const text = await resp.text().catch(() => null);
      const err = new Error('HTTP ' + resp.status);
      err.status = resp.status;
      err.bodyText = text;
      throw err;
    }
    return await resp.json().catch(() => null);
  }

  // === CART (localStorage) ===
  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart || []));
    updateCartUI();
  }
  function clearCart() {
    localStorage.removeItem(CART_KEY);
    updateCartUI();
  }

  // addToCart: accepts { menuItemId, name, price } or similar
  function addToCart(item) {
    if (!item || (!item.menuItemId && !item.id && !item.menu_item_id)) {
      console.warn('addToCart: missing id', item);
      return;
    }
    const cart = getCart();
    const id = item.menuItemId || item.id || item.menu_item_id;
    const existing = cart.find(i => String(i.menuItemId) === String(id));
    if (existing) {
      existing.qty = (existing.qty || 1) + 1;
    } else {
      cart.push({
        menuItemId: Number(id),
        name: item.name || item.title || '',
        price: Number(item.price || item.unitPrice || item.unit_price || 0),
        qty: 1
      });
    }
    saveCart(cart);
    // quick feedback
    try { showToast('Added to cart: ' + (item.name || 'item')); } catch (e) { /* ignore */ }
  }

  // change quantity by delta (positive/negative)
  function changeQty(menuItemId, delta) {
    const cart = getCart();
    const idx = cart.findIndex(i => String(i.menuItemId) === String(menuItemId));
    if (idx === -1) return;
    cart[idx].qty = Math.max(0, (cart[idx].qty || 1) + delta);
    if (cart[idx].qty === 0) cart.splice(idx, 1);
    saveCart(cart);
  }

  // remove item by index (or menuItemId)
  function removeItemByIndex(index) {
    const cart = getCart();
    if (index < 0 || index >= cart.length) return;
    cart.splice(index, 1);
    saveCart(cart);
  }

  // === UI helpers: toast + modal ===
  function showToast(text, timeout = 2000) {
    try {
      let t = document.getElementById('fd_toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'fd_toast';
        t.style.position = 'fixed';
        t.style.left = '50%';
        t.style.bottom = '28px';
        t.style.transform = 'translateX(-50%)';
        t.style.padding = '10px 14px';
        t.style.background = 'rgba(17,24,39,0.95)';
        t.style.color = '#fff';
        t.style.borderRadius = '10px';
        t.style.zIndex = 99999;
        t.style.boxShadow = '0 10px 30px rgba(0,0,0,0.3)';
        document.body.appendChild(t);
      }
      t.textContent = text;
      t.style.opacity = '1';
      if (t._timeout) clearTimeout(t._timeout);
      t._timeout = setTimeout(() => { t.style.opacity = '0'; }, timeout);
    } catch (e) { console.log(text); }
  }

  function showCenteredModal(titleHtml, bodyHtml, okLabel = 'OK', onOk) {
    // overlay
    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.zIndex = 99999;
    overlay.style.background = 'rgba(0,0,0,0.45)';

    const box = document.createElement('div');
    box.style.background = '#fff';
    box.style.borderRadius = '12px';
    box.style.maxWidth = '560px';
    box.style.width = '92%';
    box.style.boxShadow = '0 20px 60px rgba(0,0,0,0.3)';
    box.style.padding = '20px';
    box.style.textAlign = 'left';

    const title = document.createElement('div');
    title.innerHTML = titleHtml;
    title.style.fontSize = '20px';
    title.style.marginBottom = '12px';
    title.style.fontWeight = 700;

    const body = document.createElement('div');
    body.innerHTML = bodyHtml;
    body.style.marginBottom = '18px';

    const actions = document.createElement('div');
    actions.style.textAlign = 'right';

    const ok = document.createElement('button');
    ok.textContent = okLabel;
    ok.style.background = '#ff5722';
    ok.style.color = '#fff';
    ok.style.padding = '8px 14px';
    ok.style.border = 'none';
    ok.style.borderRadius = '8px';
    ok.style.cursor = 'pointer';

    ok.addEventListener('click', () => {
      document.body.removeChild(overlay);
      if (typeof onOk === 'function') onOk();
    });

    actions.appendChild(ok);
    box.appendChild(title);
    box.appendChild(body);
    box.appendChild(actions);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
  }

  // === Cart drawer UI ===
  function updateCartUI() {
    const cart = getCart();
    const count = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0);
    // update all cart counters (IDs used across pages)
    document.querySelectorAll('#cartCountNum, #cartCountNumHeader, #cartCountMenu, #cartCount').forEach(el => {
      if (!el) return;
      // if element is a container text like "Cart: X", preserve label
      if (el.id === 'cartCount' || el.id === 'cartCountHeader' || el.id === 'cartCountMenu') {
        el.textContent = 'Cart: ' + count;
      } else {
        el.textContent = '' + count;
      }
    });

    const container = document.getElementById('cartItemsContainer');
    if (!container) return;
    container.innerHTML = '';

    if (!cart || cart.length === 0) {
      container.innerHTML = '<p class="empty-msg">Your cart is empty.</p>';
      const totalEl = document.getElementById('cartTotal');
      if (totalEl) totalEl.textContent = '0.00';
      return;
    }

    let total = 0;
    cart.forEach((it, idx) => {
      total += (Number(it.price) || 0) * (Number(it.qty) || 1);

      const row = document.createElement('div');
      row.className = 'cart-item';
      row.style.display = 'flex';
      row.style.justifyContent = 'space-between';
      row.style.alignItems = 'center';
      row.style.padding = '10px 6px';

      const left = document.createElement('div');
      left.className = 'left';
      left.innerHTML = `<div style="font-weight:700">${escapeHtml(it.name)}</div>
                        <div style="color:#6b7280;font-size:13px">₹${(Number(it.price) || 0).toFixed(0)}</div>`;

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '10px';

      // qty controls
      const qtyWrap = document.createElement('div');
      qtyWrap.className = 'qty-controls';
      qtyWrap.style.display = 'inline-flex';
      qtyWrap.style.alignItems = 'center';
      qtyWrap.style.background = '#fff';
      qtyWrap.style.borderRadius = '8px';
      qtyWrap.style.border = '1px solid #eee';

      const dec = document.createElement('button');
      dec.textContent = '−';
      dec.style.padding = '6px 10px';
      dec.style.border = '0';
      dec.style.background = 'transparent';
      dec.style.cursor = 'pointer';
      dec.addEventListener('click', () => changeQty(it.menuItemId, -1));

      const qtyVal = document.createElement('div');
      qtyVal.className = 'qty-value';
      qtyVal.style.minWidth = '28px';
      qtyVal.style.textAlign = 'center';
      qtyVal.style.fontWeight = '700';
      qtyVal.textContent = (it.qty || 1);

      const inc = document.createElement('button');
      inc.textContent = '+';
      inc.style.padding = '6px 10px';
      inc.style.border = '0';
      inc.style.background = 'transparent';
      inc.style.cursor = 'pointer';
      inc.addEventListener('click', () => changeQty(it.menuItemId, +1));

      qtyWrap.appendChild(dec);
      qtyWrap.appendChild(qtyVal);
      qtyWrap.appendChild(inc);

      const removeBtn = document.createElement('button');
      removeBtn.textContent = 'Remove';
      removeBtn.className = 'btn small';
      removeBtn.style.background = '#ff6b5e';
      removeBtn.style.color = '#fff';
      removeBtn.style.border = 'none';
      removeBtn.style.padding = '8px 10px';
      removeBtn.style.borderRadius = '8px';
      removeBtn.style.cursor = 'pointer';
      removeBtn.addEventListener('click', () => {
        const c = getCart();
        c.splice(idx, 1);
        saveCart(c);
      });

      right.appendChild(qtyWrap);
      right.appendChild(removeBtn);

      row.appendChild(left);
      row.appendChild(right);
      container.appendChild(row);
    });

    const totalEl = document.getElementById('cartTotal');
    if (totalEl) totalEl.textContent = '₹' + total.toFixed(2);
  }

  function openCartDrawer() {
    const drawer = document.getElementById('cartDrawer');
    const backdrop = document.getElementById('drawerBackdrop');
    if (!drawer || !backdrop) return;
    updateCartUI();
    backdrop.style.display = 'block';
    requestAnimationFrame(() => { backdrop.style.opacity = '1'; });
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
  }
  function closeCartDrawer() {
    const drawer = document.getElementById('cartDrawer');
    const backdrop = document.getElementById('drawerBackdrop');
    if (!drawer || !backdrop) return;
    drawer.classList.remove('open');
    backdrop.style.opacity = '0';
    setTimeout(() => { backdrop.style.display = 'none'; }, 260);
    drawer.setAttribute('aria-hidden', 'true');
  }

  // === Restaurants: load & render ===
  async function loadRestaurantsInto(selector) {
    const container = (typeof selector === 'string') ? document.querySelector(selector) : selector;
    if (!container) return;
    try {
      const data = await fetchJson(API_RESTAURANTS);
      data.forEach(r => {
        if (r.image_url) r.image_url = normalizeImageUrl(r.image_url);
        if (r.imageUrl) r.imageUrl = normalizeImageUrl(r.imageUrl);
        if (!r.imageUrl && r.image_url) r.imageUrl = r.image_url;
      });
      renderRestaurants(container, data);
    } catch (err) {
      // fallback sample data
      console.warn('Failed to load restaurants:', err && (err.bodyText || err.message));
      const SAMPLE = [
        { id: 1, name: 'Spice Hub', address: 'MG Road, Bangalore', image_url: CONTEXT + '/images/rest-spicehub.jpg' },
        { id: 2, name: 'Pizza Palace', address: 'Brigade Road, Bangalore', image_url: CONTEXT + '/images/rest-pizza.jpg' },
        { id: 3, name: 'Green Bowl', address: 'Koramangala, Bangalore', image_url: CONTEXT + '/images/rest-greenbowl.jpg' }
      ];
      renderRestaurants(container, SAMPLE);
    }
  }

  function renderRestaurants(container, list) {
    container.innerHTML = '';
    if (!Array.isArray(list) || list.length === 0) {
      container.innerHTML = '<p class="empty-msg">No restaurants available.</p>';
      return;
    }
    list.forEach((r, idx) => {
      const imgSrc = r.imageUrl || r.image_url || (CONTEXT + '/images/placeholder-restaurant.png');
      const card = document.createElement('div');
      card.className = 'restaurant-card gcard';
      card.innerHTML = `
        <div class="gcard-inner">
          <div class="rest-image"><img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(r.name||'')}"></div>
          <div class="restaurant-info">
            <h3>${escapeHtml(r.name)}</h3>
            <p>${escapeHtml(r.address || '')}</p>
            <div><button class="view-btn" data-id="${escapeHtml(r.id)}" data-name="${escapeHtml(r.name||'')}">View Menu</button></div>
          </div>
        </div>
      `;
      const imgEl = card.querySelector('img');
      imgEl.onerror = function () { this.onerror = null; this.src = CONTEXT + '/images/placeholder-restaurant.png'; };

      const btn = card.querySelector('.view-btn');
      if (btn) btn.addEventListener('click', () => {
        const rid = btn.getAttribute('data-id');
        const name = btn.getAttribute('data-name') || '';
        window.location.href = 'menu.html?restaurantId=' + encodeURIComponent(rid) + '&name=' + encodeURIComponent(name);
      });

      // small animation stagger
      card.style.animationDelay = (idx * 30) + 'ms';
      card.classList.add('animate-in');
      container.appendChild(card);
    });
  }

  // === Menu: load & render ===
  async function loadMenu(restaurantId) {
    const menuEl = document.getElementById('menuItems');
    if (!menuEl) return;
    menuEl.innerHTML = '<p>Loading menu...</p>';
    try {
      const data = await fetchJson(API_BASE + '/restaurants/' + encodeURIComponent(restaurantId) + '/menu');
      data.forEach(i => {
        if (i.image_url) i.image_url = normalizeImageUrl(i.image_url);
        if (i.imageUrl) i.imageUrl = normalizeImageUrl(i.imageUrl);
        if (!i.imageUrl && i.image_url) i.imageUrl = i.image_url;
      });
      renderMenuItems(menuEl, data);
      return;
    } catch (err) {
      console.warn('loadMenu API failed', err && (err.bodyText || err.message));
    }
    menuEl.innerHTML = '<p class="empty-msg">No menu items available.</p>';
  }

  function renderMenuItems(container, items) {
    container.innerHTML = '';
    if (!items || items.length === 0) {
      container.innerHTML = '<p class="empty-msg">No menu items available.</p>';
      return;
    }

    items.forEach((item, idx) => {
      const candidateDb = item.imageUrl || item.image_url || '';
      const localFilename = slugify(item.name || ('item-' + (item.id || Math.random()))) + '.jpg';
      const localPath = CONTEXT + '/images/menu/' + localFilename;
      const placeholder = CONTEXT + '/images/placeholder-menu.png';

      const wrapper = document.createElement('div');
      wrapper.className = 'menu-card gcard';
      wrapper.style.animationDelay = (idx * 30) + 'ms';

      wrapper.innerHTML = `
        <div class="gcard-inner">
          <div class="menu-thumb hover-zoom">
            <img src="${escapeHtml(candidateDb || localPath)}" alt="${escapeHtml(item.name||'')}">
          </div>
          <div class="menu-body">
            <h4 class="menu-title">${escapeHtml(item.name)}</h4>
            <div class="menu-desc">${escapeHtml(item.description||'')}</div>
            <div class="menu-meta">
              <div class="menu-price">₹${(item.price||0).toFixed(0)}</div>
              <button class="btn add-cart">Add to Cart</button>
            </div>
          </div>
        </div>
      `;

      const img = wrapper.querySelector('img');
      img.onerror = function () {
        if (this.src !== localPath) {
          this.src = localPath;
          this.onerror = function () { this.onerror = null; this.src = placeholder; };
        } else {
          this.onerror = null;
          this.src = placeholder;
        }
      };

      const addBtn = wrapper.querySelector('.add-cart');
      if (addBtn) addBtn.addEventListener('click', () => {
        addToCart({ menuItemId: item.id, name: item.name, price: Number(item.price || 0) });
      });

      container.appendChild(wrapper);
      setTimeout(() => wrapper.classList.add('animate-in'), 10);
    });
  }

  // === Checkout: attach form handlers & submit order ===
  async function submitOrderToServer(payload) {
    // returns parsed json or throws
    const resp = await fetch(CONTEXT + '/api/orders', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const text = await resp.text().catch(() => null);
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
    if (!resp.ok) {
      const err = new Error('Order submission failed');
      err.status = resp.status;
      err.body = text || '';
      err.json = json;
      throw err;
    }
    return json || { ok: true };
  }

  function attachCheckoutHandlers() {
    // open cart triggers
    document.querySelectorAll('[data-open-cart], #viewCheckoutBtn, #viewCheckoutBtnHeader, #viewCheckoutBtnMenu').forEach(b => {
      if (!b) return;
      b.addEventListener('click', (e) => { e.preventDefault(); openCartDrawer(); });
    });

    // wire drawer close buttons
    document.querySelectorAll('.drawer-close').forEach(b => b.addEventListener('click', closeCartDrawer));
    const backdrop = document.getElementById('drawerBackdrop');
    if (backdrop) backdrop.addEventListener('click', () => { closeCartDrawer(); });

    // clear cart, checkout from drawer
    document.querySelectorAll('#clearCartBtn').forEach(b => b.addEventListener('click', () => {
      if (confirm('Clear cart?')) clearCart();
    }));
    document.querySelectorAll('#checkoutBtnDrawer, #checkoutBtn').forEach(b => b.addEventListener('click', (e) => {
      e.preventDefault();
      // show modal form (we expect #checkoutModal in HTML)
      const cm = document.getElementById('checkoutModal');
      if (cm) {
        cm.style.display = 'flex';
      } else {
        // fallback: open cart drawer (user must have a form)
        openCartDrawer();
      }
    }));

    // cancel checkout modal
    document.querySelectorAll('#cancelCheckout').forEach(b => b.addEventListener('click', (e) => {
      e.preventDefault();
      const cm = document.getElementById('checkoutModal');
      if (cm) cm.style.display = 'none';
    }));

    // attach submit handlers to any #checkoutForm (support pages that include it)
    document.querySelectorAll('#checkoutForm').forEach(form => {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const cart = getCart();
        if (!cart || cart.length === 0) {
          alert('Cart is empty. Add items before placing an order.');
          return;
        }

        const name = (form.querySelector('#custName') || {}).value || '';
        const phone = (form.querySelector('#custPhone') || {}).value || '';
        const address = (form.querySelector('#custAddress') || {}).value || '';

        if (!name.trim() || !phone.trim() || !address.trim()) {
          alert('Please fill name, phone and address.');
          return;
        }

        // build payload
        const items = cart.map(ci => ({
          menuItemId: Number(ci.menuItemId),
          qty: Number(ci.qty || 1),
          unitPrice: Number(ci.price || ci.unitPrice || 0)
        }));
        const total = items.reduce((s, it) => s + (Number(it.unitPrice) || 0) * (Number(it.qty) || 0), 0);

        const payload = {
          customerName: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          total: total,
          items: items
        };

        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const json = await submitOrderToServer(payload);
          // success - clear cart and show a centered thank-you modal
          clearCart();
          const cm = document.getElementById('checkoutModal');
          if (cm) cm.style.display = 'none';
          const orderId = (json && json.orderId) ? json.orderId : null;
          const message = `<p>Thanks for ordering from <strong>FoodExpress</strong>! ${orderId ? ('Your order ID is <strong>' + orderId + '</strong>.') : ''}</p>
                           <p>We appreciate your choice — enjoy your meal! 🍽️</p>`;
          showCenteredModal('Thank you — order placed!', message, 'Close', () => { /* optional callback */ });
        } catch (err) {
          console.error('submit order error', err);
          // server returned JSON body maybe {ok:false, error:...}
          let serverMsg = 'Failed to place order';
          if (err.json && err.json.error) serverMsg = err.json.error;
          else if (err.body) serverMsg = err.body;
          alert('Failed to place order: ' + serverMsg);
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    });
  }

  // === Expose functions globally used by HTML pages ===
  window.loadRestaurantsInto = loadRestaurantsInto;
  window.loadMenu = loadMenu;
  window.addToCart = addToCart;
  window.getCart = getCart;
  window.openCartDrawer = openCartDrawer;
  window.closeCartDrawer = closeCartDrawer;
  window.updateCartUI = updateCartUI;
  window.clearCart = clearCart;

  // === Boot on DOM ready ===
  document.addEventListener('DOMContentLoaded', function () {
    // attach checkout/drawer handlers
    attachCheckoutHandlers();

    // wire header cart buttons if present
    document.getElementById('viewCheckoutBtn')?.addEventListener('click', openCartDrawer);
    document.getElementById('viewCheckoutBtnHeader')?.addEventListener('click', openCartDrawer);
    document.getElementById('viewCheckoutBtnMenu')?.addEventListener('click', openCartDrawer);

    // wire checkout button on home/menus (if any)
    document.querySelectorAll('[data-open-cart]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); openCartDrawer(); }));

    // initial UI update
    updateCartUI();

    // If page contains restaurants container (#restList) auto-load
    const restListEl = document.getElementById('restList');
    if (restListEl) loadRestaurantsInto('#restList');

    // If page contains menu items container (#menuItems) auto-load menu based on query param
    const menuEl = document.getElementById('menuItems');
    if (menuEl) {
      const params = new URLSearchParams(window.location.search);
      const rid = params.get('restaurantId');
      if (!rid) menuEl.innerHTML = '<p class="empty-msg">No restaurant selected.</p>';
      else loadMenu(rid);
    }
  });

})(); // EOF



/* ------------------- Auth helpers (append to js/app.js) ------------------- */

/**
 * loadCurrentUser() - calls GET /foodapp/api/auth/me
 * and toggles header UI: .guest-only / .user-only
 */
async function loadCurrentUser() {
  try {
    const res = await fetch('/foodapp/api/auth/me', { credentials: 'same-origin' });
    const j = await res.json();
    if (j && j.ok && j.loggedIn) {
      // show user area
      document.querySelectorAll('.guest-only').forEach(e => e.style.display = 'none');
      document.querySelectorAll('.user-only').forEach(e => e.style.display = 'inline-flex');
      document.querySelectorAll('.user-name').forEach(e => e.textContent = j.name || '');
      return true;
    } else {
      document.querySelectorAll('.guest-only').forEach(e => e.style.display = 'inline-flex');
      document.querySelectorAll('.user-only').forEach(e => e.style.display = 'none');
      return false;
    }
  } catch (err) {
    console.warn('auth check failed', err);
    return false;
  }
}

/**
 * ensureLoggedIn() - return true if session exists; if not, prompt redirect to login
 */
async function ensureLoggedIn(redirectIfNot=true) {
  const ok = await loadCurrentUser();
  if (!ok && redirectIfNot) {
    if (confirm('You need to login to continue. Go to login page?')) {
      window.location.href = 'login.html';
    }
  }
  return ok;
}

/* wire logout button */
document.addEventListener('DOMContentLoaded', () => {
  const logout = document.getElementById('logoutBtn');
  if (logout) logout.addEventListener('click', async () => {
    try {
      await fetch('/foodapp/api/auth', { method: 'DELETE', credentials: 'same-origin' });
    } catch(e) { console.warn(e); }
    // update UI
    await loadCurrentUser();
    window.location.reload();
  });

  // call initial auth check once page loads
  loadCurrentUser();
});

/* helper to call before opening checkout */
async function requireLoginBeforeCheckout(openFn) {
  const logged = await ensureLoggedIn(false);
  if (!logged) {
    if (confirm('You must be logged in to checkout. Go to login page?')) window.location.href='login.html';
    return false;
  }
  if (typeof openFn === 'function') openFn();
  return true;
}

