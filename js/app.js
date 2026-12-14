const CATEGORIES = [
  { name: 'Овощи', emoji: '🥕' }, { name: 'Фрукты', emoji: '🍎' }, { name: 'Молочные', emoji: '🥛' },
  { name: 'Мясо', emoji: '🥩' }, { name: 'Бакалея', emoji: '🍚' }, { name: 'Напитки', emoji: '☕' }, { name: 'Другое', emoji: '•••' }
];
const $ = s => document.querySelector(s);
let items = [], filter = 'all', editingId = null, sortNewest = false, activeScreen = 'list', deferredPrompt = null;
const emojiFor = cat => (CATEGORIES.find(c => c.name === cat) || CATEGORIES.at(-1)).emoji;
function escapeHTML(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])) }
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2300) }
function counts() { return { total: items.length, done: items.filter(i => i.done).length, active: items.filter(i => !i.done).length } }
function render() {
  const c = counts(), pct = c.total ? Math.round(c.done / c.total * 100) : 0;
  $('#totalCount').textContent = c.total; $('#boughtCount').textContent = c.done; $('#remainingCount').textContent = c.active;
  $('#sideCount').textContent = c.active; $('#allTabCount').textContent = c.total; $('#activeTabCount').textContent = c.active; $('#doneTabCount').textContent = c.done;
  $('#progressLabel').textContent = pct + '% выполнено'; $('#progressFill').style.width = pct + '%'; $('#footerCount').textContent = `${c.total} ${plural(c.total, 'товар', 'товара', 'товаров')}`;
  $('#clearDone').disabled = !c.done; $('#listHint').textContent = c.active ? `Осталось купить ${c.active} ${plural(c.active, 'товар', 'товара', 'товаров')}` : 'Все покупки выполнены!';
  const query = $('#searchInput').value.trim().toLowerCase();
  let visible = items.filter(i => (filter === 'all' || (filter === 'active' && !i.done) || (filter === 'done' && i.done)) && i.name.toLowerCase().includes(query));
  visible.sort((a, b) => sortNewest ? b.created - a.created : a.created - b.created);
  $('#itemsList').innerHTML = visible.map(i => `<div class="item-row ${i.done ? 'done' : ''}" data-id="${i.id}">
    <label class="check-wrap"><input type="checkbox" class="toggle-done" ${i.done ? 'checked' : ''} aria-label="Отметить ${escapeHTML(i.name)} как купленный"><span class="checkmark"></span></label>
    <span class="product-emoji">${i.emoji || emojiFor(i.category)}</span><div class="item-info"><span class="item-name">${escapeHTML(i.name)} ${i.favorite ? '<span class="favorite-star">★</span>' : ''}</span><span class="item-meta">${escapeHTML(i.qty)} ${escapeHTML(i.unit)} · ${escapeHTML(i.category)}</span></div>
    <button class="more-btn" aria-label="Действия с товаром" title="Действия">···</button>
  </div>`).join('');
  $('#emptyState').hidden = visible.length !== 0;
  $('#itemsList').hidden = visible.length === 0;
  renderCategories(); renderStats();
}
function plural(n, a, b, c) { const x = n % 100, y = n % 10; if (x > 10 && x < 20) return c; if (y > 1 && y < 5) return b; if (y === 1) return a; return c }
function renderCategories() {
  const grid = $('#categoryGrid');
  grid.innerHTML = CATEGORIES.map(cat => { const arr = items.filter(i => i.category === cat.name), done = arr.filter(i => i.done).length, p = arr.length ? done / arr.length * 100 : 0; return `<button class="category-card" data-category="${cat.name}"><div class="category-top"><span class="category-emoji">${cat.emoji}</span><span class="category-total">${arr.length}</span></div><h3>${cat.name}</h3><p>${done} из ${arr.length} куплено</p><div class="category-bar"><span style="width:${p}%"></span></div></button>` }).join('');
  $('#itemCategory').innerHTML = CATEGORIES.map(c => `<option value="${c.name}">${c.emoji} ${c.name}</option>`).join('');
}
function renderStats() {
  const c = counts(), p = c.total ? Math.round(c.done / c.total * 100) : 0;
  $('#statsTotal').textContent = c.total; $('#statsBought').textContent = c.done; $('#statsPending').textContent = c.active; $('#donutPercent').textContent = p + '%';
  $('#donut').style.background = `conic-gradient(#15b981 ${p * 3.6}deg,#e9eff7 ${p * 3.6}deg)`;
  $('#statsCategories').innerHTML = CATEGORIES.map(cat => { const n = items.filter(i => i.category === cat.name).length; return n ? `<div class="stat-category-row"><span class="emoji">${cat.emoji}</span><span class="name">${cat.name}</span><span class="qty">${n} ${plural(n, 'товар', 'товара', 'товаров')}</span></div>` : '' }).join('') || '<p class="muted">Пока нет данных</p>';
}
function showScreen(name) {
  activeScreen = name; document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
  document.querySelectorAll('[data-screen]').forEach(b => b.classList.toggle('active', b.dataset.screen === name));
  $('#pageSubtitle').textContent = { list: 'Ваши покупки в одном месте', categories: 'Разложите покупки по отделам', stats: 'Ваш прогресс и результаты' }[name];
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function openModal(item = null) {
  editingId = item?.id || null; $('#modalTitle').textContent = item ? 'Редактировать товар' : 'Новый товар'; $('#saveItem').textContent = item ? 'Сохранить' : 'Добавить';
  $('#itemName').value = item?.name || ''; $('#itemQty').value = item?.qty || '1'; $('#itemUnit').value = item?.unit || 'шт.'; $('#itemCategory').value = item?.category || 'Фрукты'; $('#itemFavorite').checked = !!item?.favorite;
  $('#modalBackdrop').hidden = false; setTimeout(() => $('#itemName').focus(), 50);
}
function closeModal() { $('#modalBackdrop').hidden = true; editingId = null }
function updateConnection() {
  const online = navigator.onLine; $('#connectionText').textContent = online ? 'Вы в сети' : 'Нет подключения к интернету'; $('.status-dot').style.background = online ? '#18bd83' : '#ef5350';
  $('#onlinePill').innerHTML = online ? '<i></i> Онлайн' : '<i style="background:#ef5350"></i> Офлайн';
}
document.addEventListener('click', async e => {
  const nav = e.target.closest('[data-screen]'); if (nav) { showScreen(nav.dataset.screen); return }
  const chip = e.target.closest('[data-filter]'); if (chip) { filter = chip.dataset.filter; document.querySelectorAll('.filter-chip').forEach(x => x.classList.toggle('selected', x === chip)); render(); return }
  const row = e.target.closest('.item-row');
  if (row && e.target.closest('.more-btn')) { const id = row.dataset.id, item = items.find(x => x.id === id); const menu = document.createElement('div'); menu.className = 'item-menu'; menu.innerHTML = '<button class="mini-action edit">Изменить</button><button class="mini-action delete">Удалить</button>'; row.querySelector('.more-btn').replaceWith(menu); menu.querySelector('.edit').onclick = () => openModal(item); menu.querySelector('.delete').onclick = async () => { await ShoppingDB.remove(id); items = items.filter(x => x.id !== id); render(); toast('Товар удалён') }; return }
  if (row && e.target.closest('.toggle-done')) { const item = items.find(x => x.id === row.dataset.id); item.done = e.target.checked; await ShoppingDB.put(item); render(); return }
  const cat = e.target.closest('[data-category]'); if (cat) { filter = 'all'; $('#searchInput').value = ''; showScreen('list'); const name = cat.dataset.category; items = await ShoppingDB.getAll(); $('#searchInput').value = ''; $('#listHint').textContent = 'Категория: ' + name; $('#itemsList').innerHTML = items.filter(i => i.category === name).map(i => `<div class="item-row ${i.done ? 'done' : ''}" data-id="${i.id}"><label class="check-wrap"><input type="checkbox" class="toggle-done" ${i.done ? 'checked' : ''}><span class="checkmark"></span></label><span class="product-emoji">${i.emoji || emojiFor(i.category)}</span><div class="item-info"><span class="item-name">${escapeHTML(i.name)}</span><span class="item-meta">${escapeHTML(i.qty)} ${escapeHTML(i.unit)}</span></div><button class="more-btn">···</button></div>`).join(''); $('#emptyState').hidden = items.some(i => i.category === name); $('#itemsList').hidden = !items.some(i => i.category === name) }
});
$('#addMain').onclick = $('#emptyAdd').onclick = $('#categoryAdd').onclick = () => openModal();
$('#closeModal').onclick = $('#cancelModal').onclick = closeModal;
$('#modalBackdrop').addEventListener('click', e => { if (e.target === $('#modalBackdrop')) closeModal() });
$('#itemForm').addEventListener('submit', async e => {
  e.preventDefault(); const name = $('#itemName').value.trim(), qty = $('#itemQty').value;
  if (!name || Number(qty) <= 0) { toast('Проверьте название и количество'); return }
  const old = items.find(i => i.id === editingId);
  const item = { id: editingId || 'item-' + Date.now() + '-' + Math.random().toString(16).slice(2), name, qty, unit: $('#itemUnit').value, category: $('#itemCategory').value, emoji: emojiFor($('#itemCategory').value), done: old?.done || false, favorite: $('#itemFavorite').checked, created: old?.created || Date.now() };
  await ShoppingDB.put(item); items = await ShoppingDB.getAll(); closeModal(); render(); toast(old ? 'Изменения сохранены' : 'Товар добавлен');
});
$('#searchInput').addEventListener('input', render);
$('#sortBtn').onclick = () => { sortNewest = !sortNewest; render(); toast(sortNewest ? 'Сначала новые' : 'Сначала добавленные') };
$('#clearDone').onclick = async () => { await ShoppingDB.clearDone(); items = await ShoppingDB.getAll(); render(); toast('Купленные товары очищены') };
window.addEventListener('online', updateConnection); window.addEventListener('offline', updateConnection);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('#installBtn').hidden = false });
$('#installBtn').onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('#installBtn').hidden = true };
window.addEventListener('appinstalled', () => toast('Приложение установлено!'));
if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').then(() => console.info('Service Worker зарегистрирован')).catch(console.error)) }
(async () => { await ShoppingDB.init(); items = await ShoppingDB.getAll(); render(); updateConnection() })();
