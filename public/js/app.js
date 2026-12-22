// SpendWise dashboard app (vanilla JS)
const CATEGORIES = ['Food', 'Transportation', 'Shopping', 'Education', 'Entertainment', 'Healthcare', 'Other'];
const CAT_COLORS = { Food: '#f59e0b', Transportation: '#3b82f6', Shopping: '#ec4899', Education: '#7c3aed', Entertainment: '#14b8a6', Healthcare: '#ef4444', Other: '#94a3b8' };
const CAT_ICONS = { Food: 'utensils', Transportation: 'bus', Shopping: 'shopping-bag', Education: 'graduation-cap', Entertainment: 'clapperboard', Healthcare: 'heart-pulse', Other: 'ellipsis' };
const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'AED', 'JPY', 'CAD', 'AUD'];
let CURRENCY = 'USD';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TITLES = {
  dashboard: ['Dashboard', 'Your spending this month'],
  transactions: ['Transactions', 'Every expense you have logged'],
  budget: ['Budget', 'Plan and track your monthly limit'],
  profile: ['Profile', 'Your account details'],
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const percentFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false });
const percent = (n) => {
  const formatted = percentFormatter.format(Number.isFinite(Number(n)) ? Number(n) : 0);
  return (formatted === '-0' ? '0' : formatted) + '%';
};
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY }).format(n || 0);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = () => window.lucide && lucide.createIcons();
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const prettyDate = (s) => { const [y, m, d] = s.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };

let currentView = 'dashboard';
let user = null;
let editingId = null;
let charts = {};
let expensesCache = [];

async function api(url, opts = {}) {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) { window.location.href = '/login.html'; throw new Error('Please log in again.'); }
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function toast(text, type = 'success') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = `<i data-lucide="${type === 'error' ? 'circle-alert' : 'circle-check'}" class="ic"></i><span>${esc(text)}</span>`;
  $('#toasts').appendChild(el);
  icons();
  setTimeout(() => el.remove(), 3500);
}

const loading = (msg = 'Loading…') => `<div class="loading"><div class="spinner"></div>${esc(msg)}</div>`;
const empty = (icon, title, hint) => `<div class="empty"><i data-lucide="${icon}" class="ic"></i><p><b>${esc(title)}</b></p><p>${esc(hint)}</p></div>`;
const catIcon = (c) => `<div class="cat-ico" style="background:${CAT_COLORS[c]}"><i data-lucide="${CAT_ICONS[c]}" class="ic"></i></div>`;

/* ---------- Navigation ---------- */
function setView(view) {
  currentView = view;
  $$('.view').forEach((v) => (v.hidden = v.id !== 'view-' + view));
  $$('.nav button').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  $('#page-title').textContent = TITLES[view][0];
  $('#page-sub').textContent = TITLES[view][1];
  $('#add-btn').hidden = view === 'profile' || view === 'budget';
  closeMenu();
  refresh();
}
function refresh() {
  ({ dashboard: loadDashboard, transactions: loadTransactions, budget: loadBudget, profile: loadProfile })[currentView]();
}
const closeMenu = () => { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); };

/* ---------- Dashboard ---------- */
async function loadDashboard() {
  $('#recent-list').innerHTML = loading();
  try {
    const { summary: s, byCategory, recent, trend } = await api('/api/dashboard');
    $('#s-spent').textContent = money(s.spent);
    $('#s-budget').textContent = s.budget > 0 ? money(s.budget) : 'Not set';
    const rem = $('#s-remaining');
    rem.textContent = s.budget > 0 ? money(s.remaining) : '–';
    rem.className = 'num' + (s.budget > 0 ? (s.remaining >= 0 ? ' pos' : ' neg') : '');
    $('#s-count').textContent = s.count;

    $('#dash-banner').innerHTML = budgetBanner(s);
    $('#cat-month').textContent = `${MONTHS[s.month - 1]} ${s.year}`;

    // Category doughnut
    destroyChart('cat');
    if (!byCategory.length) {
      $('#cat-body').innerHTML = empty('chart-pie', 'No spending yet this month', 'Add an expense to see your breakdown.');
    } else {
      $('#cat-body').innerHTML = `<div class="chart-box" style="height:190px"><canvas id="cat-chart" aria-label="Spending by category"></canvas></div>
        <div class="legend">${byCategory.map((c) => `<div><i style="background:${CAT_COLORS[c.category]}"></i>${esc(c.category)}<span>${money(c.total)}</span></div>`).join('')}</div>`;
      charts.cat = new Chart($('#cat-chart'), {
        type: 'doughnut',
        data: { labels: byCategory.map((c) => c.category), datasets: [{ data: byCategory.map((c) => c.total), backgroundColor: byCategory.map((c) => CAT_COLORS[c.category]), borderWidth: 3, borderColor: '#fff' }] },
        options: { maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${money(c.parsed)}` } } } },
      });
    }

    // Monthly trend bar chart
    destroyChart('trend');
    charts.trend = new Chart($('#trend-chart'), {
      type: 'bar',
      data: { labels: trend.map((t) => MONTHS[t.month - 1]), datasets: [{ label: 'Spent', data: trend.map((t) => t.total), backgroundColor: trend.map((_, i) => (i === trend.length - 1 ? '#5b4bff' : '#c9c4ff')), borderRadius: 8, maxBarThickness: 44 }] },
      options: {
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${money(c.parsed.y)}` } } },
        scales: { y: { beginAtZero: true, grid: { color: '#eef0f7' }, ticks: { callback: (v) => money(v).replace(/\.00$/, '') } }, x: { grid: { display: false } } },
      },
    });

    $('#recent-list').innerHTML = recent.length
      ? recent.map((t) => `<div class="tx">${catIcon(t.category)}<div class="t"><b>${esc(t.title)}</b><small>${esc(t.category)} · ${prettyDate(t.date)}</small></div><div class="amt">-${money(t.amount)}</div></div>`).join('')
      : empty('receipt', 'No transactions yet', 'Use “Add expense” to log your first one.');
    icons();
  } catch (err) {
    $('#recent-list').innerHTML = empty('circle-alert', 'Could not load your dashboard', err.message);
    icons();
  }
}
function destroyChart(k) { if (charts[k]) { charts[k].destroy(); charts[k] = null; } }

function budgetBanner(s) {
  if (s.status === 'exceeded') return `<div class="banner exceeded"><i data-lucide="triangle-alert" class="ic"></i>You are over budget by ${money(Math.abs(s.remaining))} this month (${percent(s.percent)} of ${money(s.budget)}).</div>`;
  if (s.status === 'warning') return `<div class="banner warning"><i data-lucide="bell-ring" class="ic"></i>Heads up: you have used ${percent(s.percent)} of your ${money(s.budget)} budget. ${money(s.remaining)} left.</div>`;
  if (s.status === 'none') return `<div class="banner warning"><i data-lucide="target" class="ic"></i>No budget set for this month. <a href="#" data-goto="budget" style="margin-left:4px;color:inherit;font-weight:800">Set one now</a></div>`;
  return '';
}

/* ---------- Transactions ---------- */
async function loadTransactions() {
  const cat = $('#filter-cat').value || 'All';
  $('#tx-table').innerHTML = loading();
  try {
    const { expenses } = await api('/api/expenses?category=' + encodeURIComponent(cat));
    expensesCache = expenses;
    const total = expenses.reduce((a, e) => a + e.amount, 0);
    $('#tx-summary').textContent = expenses.length ? `${expenses.length} transactions · ${money(total)}` : '';
    if (!expenses.length) {
      $('#tx-table').innerHTML = empty('receipt', cat === 'All' ? 'No expenses yet' : `No ${cat} expenses`, cat === 'All' ? 'Add your first expense to get started.' : 'Try another category or add a new expense.');
    } else {
      $('#tx-table').innerHTML = `<table><thead><tr><th>Expense</th><th>Category</th><th>Date</th><th class="right">Amount</th><th class="right">Actions</th></tr></thead><tbody>
        ${expenses.map((e) => `<tr>
          <td><b>${esc(e.title)}</b>${e.description ? `<div class="muted" style="font-size:13px">${esc(e.description)}</div>` : ''}</td>
          <td><span class="pill" style="background:${CAT_COLORS[e.category]}22;color:${CAT_COLORS[e.category]}">${esc(e.category)}</span></td>
          <td>${prettyDate(e.date)}</td>
          <td class="right"><b>${money(e.amount)}</b></td>
          <td class="right"><button class="icon-btn" data-edit="${e.id}" title="Edit" aria-label="Edit ${esc(e.title)}"><i data-lucide="pencil" class="ic"></i></button>
            <button class="icon-btn del" data-del="${e.id}" title="Delete" aria-label="Delete ${esc(e.title)}"><i data-lucide="trash-2" class="ic"></i></button></td></tr>`).join('')}
        </tbody></table>`;
    }
    icons();
  } catch (err) {
    $('#tx-table').innerHTML = empty('circle-alert', 'Could not load transactions', err.message);
    icons();
  }
}

/* ---------- Budget ---------- */
function budgetMonthYear() {
  const [y, m] = ($('#b-month').value || '').split('-').map(Number);
  return { year: y, month: m };
}
async function loadBudget() {
  if (!$('#b-month').value) $('#b-month').value = todayStr().slice(0, 7);
  const { month, year } = budgetMonthYear();
  $('#budget-card').innerHTML = loading();
  try {
    const { budget: b } = await api(`/api/budget?month=${month}&year=${year}`);
    $('#b-amount').value = b.budget > 0 ? b.budget : '';
    const label = `${MONTHS[b.month - 1]} ${b.year}`;
    if (b.status === 'none') {
      $('#budget-card').innerHTML = `<h3>${label}</h3>${empty('target', 'No budget for this month', 'Enter an amount and save to start tracking.')}<p class="muted" style="text-align:center">Spent so far: <b>${money(b.spent)}</b> across ${b.count} transactions</p>`;
    } else {
      const w = Math.min(100, b.percent);
      $('#budget-card').innerHTML = `<div class="card-head"><h3>${label}</h3><span class="pill" style="${b.status === 'exceeded' ? 'background:var(--red-soft);color:var(--red)' : b.status === 'warning' ? 'background:var(--amber-soft);color:var(--amber)' : 'background:var(--green-soft);color:var(--green)'}">${b.status === 'exceeded' ? 'Over budget' : b.status === 'warning' ? 'Nearly there' : 'On track'}</span></div>
        ${budgetBanner(b).replace('banner', 'banner" style="margin-top:0;margin-bottom:16px').replace(/<a [^>]*>.*?<\/a>/, '')}
        <div class="progress ${b.status}" role="progressbar" aria-valuenow="${Math.round(b.percent)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${w}%"></i></div>
        <p class="muted" style="margin:8px 0 18px">${percent(b.percent)} of budget used</p>
        <div class="kv" style="grid-template-columns:1fr auto"><span>Budget</span><b>${money(b.budget)}</b></div>
        <div class="kv" style="grid-template-columns:1fr auto"><span>Spent</span><b>${money(b.spent)}</b></div>
        <div class="kv" style="grid-template-columns:1fr auto"><span>Remaining</span><b class="${b.remaining >= 0 ? 'num pos' : 'num neg'}" style="font-size:inherit">${money(b.remaining)}</b></div>`;
    }
    icons();
  } catch (err) {
    $('#budget-card').innerHTML = empty('circle-alert', 'Could not load budget', err.message);
    icons();
  }
}

/* ---------- Profile ---------- */
async function loadProfile() {
  $('#profile-card').innerHTML = loading();
  try {
    const { user: u } = await api('/api/auth/me');
    CURRENCY = SUPPORTED_CURRENCIES.includes(u.preferredCurrency) ? u.preferredCurrency : 'USD';
    user = u;
    const since = (u.created_at || '').slice(0, 10);
    $('#profile-card').innerHTML = `<div class="profile-head"><div class="avatar">${esc(u.name.charAt(0).toUpperCase())}</div><div><h3 style="font-size:20px">${esc(u.name)}</h3><p class="muted">${esc(u.email)}</p></div></div>
      <div style="margin-top:20px"><div class="kv"><span>Name</span><b>${esc(u.name)}</b></div><div class="kv"><span>Email</span><b>${esc(u.email)}</b></div>${since ? `<div class="kv"><span>Member since</span><b>${prettyDate(since)}</b></div>` : ''}</div>
      <div class="field" style="margin-top:16px"><label for="legacy-currency">Application currency</label>
        <select id="legacy-currency">${SUPPORTED_CURRENCIES.map(code => '<option value="' + code + '">' + code + '</option>').join('')}</select>
      </div>
      <div id="legacy-currency-confirm" hidden>
        <p class="muted">Changing currency relabels existing amounts. Their numerical values are not converted.</p>
        <div class="modal-actions"><button class="btn btn-ghost" id="currency-cancel">Cancel</button><button class="btn btn-primary" id="currency-confirm">Confirm change</button></div>
      </div>
      <button class="btn btn-danger" id="logout-btn"  style="margin-top:8px"><i data-lucide="log-out" class="ic"></i> Log out</button>`;
    const select = $('#legacy-currency');
    const confirmation = $('#legacy-currency-confirm');
    select.value = CURRENCY;
    select.addEventListener('change', () => { confirmation.hidden = select.value === CURRENCY; });
    $('#currency-cancel').addEventListener('click', () => {
      select.value = CURRENCY;
      confirmation.hidden = true;
    });
    $('#currency-confirm').addEventListener('click', async () => {
      const next = select.value;
      select.disabled = true;
      $('#currency-confirm').disabled = true;
      $('#currency-cancel').disabled = true;
      try {
        const result = await api('/api/settings', { method: 'PUT', body: { preferredCurrency: next } });
        CURRENCY = result.preferredCurrency;
        user.preferredCurrency = CURRENCY;
        toast('Application currency updated.');
      } catch (err) {
        select.value = CURRENCY;
        toast(err.message, 'error');
      } finally {
        select.disabled = false;
        $('#currency-confirm').disabled = false;
        $('#currency-cancel').disabled = false;
        confirmation.hidden = true;
      }
    });
    $('#logout-btn').addEventListener('click', logout);
    icons();
  } catch (err) {
    $('#profile-card').innerHTML = empty('circle-alert', 'Could not load profile', err.message);
    icons();
  }
}

async function logout() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
  window.location.href = '/login.html';
}

/* ---------- Expense modal ---------- */
function openModal(expense) {
  editingId = expense ? expense.id : null;
  $('#modal-title').textContent = expense ? 'Edit expense' : 'Add expense';
  $('#modal-msg').innerHTML = '';
  $('#f-title').value = expense ? expense.title : '';
  $('#f-amount').value = expense ? expense.amount : '';
  $('#f-date').value = expense ? expense.date : todayStr();
  $('#f-category').value = expense ? expense.category : CATEGORIES[0];
  $('#f-desc').value = expense && expense.description ? expense.description : '';
  $('#modal').hidden = false;
  $('#f-title').focus();
}
const closeModal = () => { $('#modal').hidden = true; };

async function saveExpense(e) {
  e.preventDefault();
  const body = {
    title: $('#f-title').value.trim(),
    amount: $('#f-amount').value,
    category: $('#f-category').value,
    date: $('#f-date').value,
    description: $('#f-desc').value.trim(),
  };
  const fail = (m) => { $('#modal-msg').innerHTML = `<div class="alert error">${esc(m)}</div>`; };
  if (!body.title) return fail('Enter a title.');
  if (!(Number(body.amount) > 0)) return fail('Enter an amount greater than 0.');
  if (!body.date) return fail('Choose a date.');
  const btn = $('#modal-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    await api(editingId ? `/api/expenses/${editingId}` : '/api/expenses', { method: editingId ? 'PUT' : 'POST', body });
    closeModal();
    toast(editingId ? 'Expense updated' : 'Expense added');
    refresh();
  } catch (err) {
    fail(err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Save expense';
  }
}

async function deleteExpense(id) {
  const e = expensesCache.find((x) => x.id === id);
  if (!confirm(`Delete “${e ? e.title : 'this expense'}”? This cannot be undone.`)) return;
  try {
    await api('/api/expenses/' + id, { method: 'DELETE' });
    toast('Expense deleted');
    refresh();
  } catch (err) { toast(err.message, 'error'); }
}

async function saveBudget(ev) {
  ev.preventDefault();
  const { month, year } = budgetMonthYear();
  const amount = $('#b-amount').value;
  if (!month || !year) return toast('Choose a month.', 'error');
  if (amount === '' || Number(amount) < 0) return toast('Enter a budget of 0 or more.', 'error');
  const btn = $('#b-save');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    await api('/api/budget', { method: 'PUT', body: { month, year, amount: Number(amount) } });
    toast('Budget saved');
    loadBudget();
  } catch (err) { toast(err.message, 'error'); }
  finally { btn.disabled = false; btn.textContent = 'Save budget'; }
}

/* ---------- Init ---------- */
async function init() {
  const cats = CATEGORIES.map((c) => `<option>${c}</option>`).join('');
  $('#f-category').innerHTML = cats;
  $('#filter-cat').innerHTML = '<option value="All">All categories</option>' + cats;

  try { user = (await api('/api/auth/me')).user; CURRENCY = SUPPORTED_CURRENCIES.includes(user.preferredCurrency) ? user.preferredCurrency : 'USD'; } catch { return; }
  $('#side-name').textContent = user.name;
  $('#side-email').textContent = user.email;
  $('#side-avatar').textContent = user.name.charAt(0).toUpperCase();

  $$('.nav button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  document.addEventListener('click', (e) => {
    const goto = e.target.closest('[data-goto]');
    if (goto) { e.preventDefault(); setView(goto.dataset.goto); }
    const ed = e.target.closest('[data-edit]');
    if (ed) openModal(expensesCache.find((x) => x.id === Number(ed.dataset.edit)));
    const del = e.target.closest('[data-del]');
    if (del) deleteExpense(Number(del.dataset.del));
  });
  $('#add-btn').addEventListener('click', () => openModal());
  $('#modal-cancel').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  $('#expense-form').addEventListener('submit', saveExpense);
  $('#filter-cat').addEventListener('change', loadTransactions);
  $('#budget-form').addEventListener('submit', saveBudget);
  $('#b-month').addEventListener('change', loadBudget);
  $('#logout-side').addEventListener('click', logout);
  $('#menu-btn').addEventListener('click', () => { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); });
  $('#scrim').addEventListener('click', closeMenu);

  icons();
  setView('dashboard');
}
init();
