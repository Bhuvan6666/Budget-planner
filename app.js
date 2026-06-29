/* ============================================================
   BudgetFlow — app.js
   Budget Planner with Data Visualizations
   ElevateLabs Web Dev Internship — Project 6

   FEATURES:
   ✅ Add income & expense transactions
   ✅ Delete transactions
   ✅ Filter by month, category, type
   ✅ Pie chart — expenses by category (Chart.js)
   ✅ Bar chart — monthly income vs expenses (Chart.js)
   ✅ Summary cards (total income, expenses, balance, savings rate)
   ✅ Savings goals with progress bars
   ✅ localStorage — data persists on refresh
   ✅ Tab navigation
   ✅ Toast notifications
   ============================================================ */


/* ============================================================
   SECTION 1 — STATE
   All app data lives here. Loaded from localStorage on start.
   ============================================================ */

let transactions = JSON.parse(localStorage.getItem('bf-transactions')) || [];
let goals        = JSON.parse(localStorage.getItem('bf-goals'))        || [];
let activeType   = 'income';    // Currently selected type (income/expense)
let pieChartInst = null;        // Chart.js pie chart instance
let barChartInst = null;        // Chart.js bar chart instance


/* ============================================================
   SECTION 2 — DOM REFERENCES
   ============================================================ */

// Form inputs
const descEl     = document.getElementById('desc');
const amountEl   = document.getElementById('amount');
const categoryEl = document.getElementById('category');
const dateEl     = document.getElementById('date');
const addBtn     = document.getElementById('addBtn');

// Error spans
const descErr     = document.getElementById('descErr');
const amountErr   = document.getElementById('amountErr');
const categoryErr = document.getElementById('categoryErr');

// Type toggle buttons
const typeIncome  = document.getElementById('typeIncome');
const typeExpense = document.getElementById('typeExpense');

// Summary cards
const totalIncomeEl  = document.getElementById('totalIncome');
const totalExpenseEl = document.getElementById('totalExpense');
const netBalanceEl   = document.getElementById('netBalance');
const savingsRateEl  = document.getElementById('savingsRate');

// Lists
const recentListEl      = document.getElementById('recentList');
const allTransactionsEl = document.getElementById('allTransactions');
const goalsListEl       = document.getElementById('goalsList');

// Filters
const monthFilter    = document.getElementById('monthFilter');
const categoryFilter = document.getElementById('categoryFilter');
const typeFilter     = document.getElementById('typeFilter');
const clearAllBtn    = document.getElementById('clearAllBtn');

// Goals form
const goalNameEl   = document.getElementById('goalName');
const goalTargetEl = document.getElementById('goalTarget');
const goalSavedEl  = document.getElementById('goalSaved');
const addGoalBtn   = document.getElementById('addGoalBtn');

// Tabs
const navItems    = document.querySelectorAll('.nav-item');
const tabContents = document.querySelectorAll('.tab-content');

// Charts
const pieCtx   = document.getElementById('pieChart');
const barCtx   = document.getElementById('barChart');
const pieEmpty = document.getElementById('pieEmpty');
const barEmpty = document.getElementById('barEmpty');

// Toast
const toastEl = document.getElementById('toast');


/* ============================================================
   SECTION 3 — INIT
   Set today's date as default and render everything on load
   ============================================================ */

function init() {
  // Set default date to today
  dateEl.value = new Date().toISOString().split('T')[0];
  render();
}

init();


/* ============================================================
   SECTION 4 — SAVE TO LOCALSTORAGE
   Called after every data change
   ============================================================ */

function save() {
  localStorage.setItem('bf-transactions', JSON.stringify(transactions));
  localStorage.setItem('bf-goals',        JSON.stringify(goals));
}


/* ============================================================
   SECTION 5 — FORMAT HELPERS
   ============================================================ */

// Format number as Indian Rupees
function fmt(num) {
  return '₹' + Number(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

// Format date nicely
function fmtDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Category to emoji map
const CAT_EMOJI = {
  Salary: '💼', Freelance: '💻', Investment: '📈', 'Other Income': '💵',
  Food: '🍕', Rent: '🏠', Transport: '🚗', Shopping: '🛍️',
  Health: '💊', Entertainment: '🎬', Education: '📚',
  Utilities: '💡', Other: '📦'
};


/* ============================================================
   SECTION 6 — FILTER TRANSACTIONS
   Returns filtered array based on month, category, type
   ============================================================ */

function getFiltered() {
  const month    = monthFilter.value;
  const category = categoryFilter ? categoryFilter.value : 'all';
  const type     = typeFilter     ? typeFilter.value     : 'all';

  return transactions.filter(tx => {
    // Month filter
    if (month !== 'all') {
      const txMonth = new Date(tx.date + 'T00:00:00').getMonth();
      if (txMonth !== parseInt(month)) return false;
    }
    // Category filter
    if (category !== 'all' && tx.category !== category) return false;
    // Type filter
    if (type !== 'all' && tx.type !== type) return false;

    return true;
  });
}


/* ============================================================
   SECTION 7 — RENDER SUMMARY CARDS
   ============================================================ */

function renderSummary() {
  const filtered = getFiltered();

  const income  = filtered.filter(t => t.type === 'income').reduce((s,t) => s + t.amount, 0);
  const expense = filtered.filter(t => t.type === 'expense').reduce((s,t) => s + t.amount, 0);
  const balance = income - expense;
  const rate    = income > 0 ? Math.round((balance / income) * 100) : 0;

  totalIncomeEl.textContent  = fmt(income);
  totalExpenseEl.textContent = fmt(expense);
  netBalanceEl.textContent   = fmt(balance);
  savingsRateEl.textContent  = rate + '%';

  // Colour balance
  netBalanceEl.style.color = balance >= 0 ? 'var(--green)' : 'var(--red)';
  savingsRateEl.style.color = rate >= 20 ? 'var(--green)' : rate >= 0 ? 'var(--amber)' : 'var(--red)';
}


/* ============================================================
   SECTION 8 — RENDER CHARTS
   ============================================================ */

// Colours for pie chart slices
const PIE_COLORS = [
  '#10b981','#3b82f6','#f59e0b','#ef4444',
  '#8b5cf6','#ec4899','#14b8a6','#f97316',
  '#06b6d4','#84cc16'
];

function renderCharts() {
  const filtered = getFiltered();
  const expenses = filtered.filter(t => t.type === 'expense');

  // ---- PIE CHART (expenses by category) ----
  const catTotals = {};
  expenses.forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
  });

  const pieLabels = Object.keys(catTotals);
  const pieData   = Object.values(catTotals);

  if (pieLabels.length === 0) {
    pieEmpty.classList.remove('hide');
    document.querySelector('#pieChart').closest('.chart-wrap').classList.remove('show');
    if (pieChartInst) { pieChartInst.destroy(); pieChartInst = null; }
  } else {
    pieEmpty.classList.add('hide');
    document.querySelector('#pieChart').closest('.chart-wrap').classList.add('show');

    if (pieChartInst) pieChartInst.destroy();

    pieChartInst = new Chart(pieCtx, {
      type: 'doughnut',
      data: {
        labels: pieLabels,
        datasets: [{
          data: pieData,
          backgroundColor: PIE_COLORS.slice(0, pieLabels.length),
          borderWidth: 2,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: {
              font: { family: 'Plus Jakarta Sans', size: 12 },
              usePointStyle: true,
              pointStyle: 'circle'
            }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${fmt(ctx.parsed)}`
            }
          }
        }
      }
    });
  }

  // ---- BAR CHART (monthly income vs expenses) ----
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthlyIncome  = new Array(12).fill(0);
  const monthlyExpense = new Array(12).fill(0);

  // Use ALL transactions for bar chart (not filtered by month)
  transactions.forEach(t => {
    const m = new Date(t.date + 'T00:00:00').getMonth();
    if (t.type === 'income')  monthlyIncome[m]  += t.amount;
    if (t.type === 'expense') monthlyExpense[m] += t.amount;
  });

  // Only show months with data
  const activeMonths = months.filter((_, i) => monthlyIncome[i] > 0 || monthlyExpense[i] > 0);

  if (activeMonths.length === 0) {
    barEmpty.classList.remove('hide');
    document.querySelector('#barChart').closest('.chart-wrap').classList.remove('show');
    if (barChartInst) { barChartInst.destroy(); barChartInst = null; }
  } else {
    barEmpty.classList.add('hide');
    document.querySelector('#barChart').closest('.chart-wrap').classList.add('show');

    const activeIdx = months.reduce((acc, m, i) => {
      if (monthlyIncome[i] > 0 || monthlyExpense[i] > 0) acc.push(i);
      return acc;
    }, []);

    if (barChartInst) barChartInst.destroy();

    barChartInst = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels: activeIdx.map(i => months[i]),
        datasets: [
          {
            label: 'Income',
            data: activeIdx.map(i => monthlyIncome[i]),
            backgroundColor: '#10b981',
            borderRadius: 6,
            borderSkipped: false
          },
          {
            label: 'Expenses',
            data: activeIdx.map(i => monthlyExpense[i]),
            backgroundColor: '#ef4444',
            borderRadius: 6,
            borderSkipped: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { font: { family: 'Plus Jakarta Sans', size: 12 }, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: (v) => '₹' + v.toLocaleString('en-IN'),
              font: { family: 'Plus Jakarta Sans' }
            },
            grid: { color: '#f3f4f6' }
          },
          x: {
            ticks: { font: { family: 'Plus Jakarta Sans' } },
            grid: { display: false }
          }
        }
      }
    });
  }
}


/* ============================================================
   SECTION 9 — RENDER TRANSACTION ITEMS
   ============================================================ */

function txHTML(tx) {
  const emoji = CAT_EMOJI[tx.category] || '💳';
  const sign  = tx.type === 'income' ? '+' : '−';

  return `
    <div class="transaction-item" data-id="${tx.id}">
      <div class="tx-icon ${tx.type}">${emoji}</div>
      <div class="tx-info">
        <div class="tx-desc">${tx.desc}</div>
        <div class="tx-meta">${tx.category} · ${fmtDate(tx.date)}</div>
      </div>
      <div class="tx-amount ${tx.type}">${sign}${fmt(tx.amount)}</div>
      <button class="tx-delete" data-id="${tx.id}" title="Delete">✕</button>
    </div>
  `;
}

function renderTransactions() {
  const filtered = getFiltered();
  const recent   = [...filtered].sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

  // Recent list (dashboard tab)
  recentListEl.innerHTML = recent.length
    ? recent.map(txHTML).join('')
    : `<div class="empty-state"><div class="empty-icon">📭</div><p>No transactions yet. Add your first one!</p></div>`;

  // All transactions list
  const all = [...filtered].sort((a,b) => new Date(b.date) - new Date(a.date));
  allTransactionsEl.innerHTML = all.length
    ? all.map(txHTML).join('')
    : `<div class="empty-state"><div class="empty-icon">📭</div><p>No transactions match your filters.</p></div>`;

  // Wire up delete buttons
  document.querySelectorAll('.tx-delete').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = parseInt(btn.dataset.id);
      transactions = transactions.filter(t => t.id !== id);
      save();
      render();
      showToast('🗑 Transaction deleted');
    });
  });
}


/* ============================================================
   SECTION 10 — RENDER GOALS
   ============================================================ */

function renderGoals() {
  if (goals.length === 0) {
    goalsListEl.innerHTML = `<div class="empty-state"><div class="empty-icon">🎯</div><p>No goals yet. Add your first savings goal above!</p></div>`;
    return;
  }

  goalsListEl.innerHTML = goals.map(g => {
    const pct      = Math.min(Math.round((g.saved / g.target) * 100), 100);
    const remaining = Math.max(g.target - g.saved, 0);

    return `
      <div class="goal-card">
        <div class="goal-header">
          <div class="goal-name">${g.name}</div>
          <div class="goal-emoji">🎯</div>
        </div>
        <div class="goal-amounts">
          <span class="goal-saved">${fmt(g.saved)}</span>
          <span class="goal-target">of ${fmt(g.target)}</span>
        </div>
        <div class="goal-progress-wrap">
          <div class="goal-progress-fill" style="width: ${pct}%"></div>
        </div>
        <div class="goal-pct">${pct}% achieved</div>
        <div class="goal-remaining">₹${remaining.toLocaleString('en-IN')} remaining</div>
        <button class="goal-delete" data-id="${g.id}">🗑 Delete Goal</button>
      </div>
    `;
  }).join('');

  // Wire delete buttons
  document.querySelectorAll('.goal-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = parseInt(btn.dataset.id);
      goals = goals.filter(g => g.id !== id);
      save();
      renderGoals();
      showToast('🗑 Goal deleted');
    });
  });
}


/* ============================================================
   SECTION 11 — MASTER RENDER
   Calls all render functions together
   ============================================================ */

function render() {
  renderSummary();
  renderCharts();
  renderTransactions();
  renderGoals();
}


/* ============================================================
   SECTION 12 — ADD TRANSACTION
   ============================================================ */

function validateAndAdd() {
  let valid = true;

  // Clear previous errors
  descErr.textContent     = '';
  amountErr.textContent   = '';
  categoryErr.textContent = '';

  const desc     = descEl.value.trim();
  const amount   = parseFloat(amountEl.value);
  const category = categoryEl.value;
  const date     = dateEl.value || new Date().toISOString().split('T')[0];

  if (!desc) {
    descErr.textContent = '⚠ Description required';
    valid = false;
  }

  if (!amountEl.value || isNaN(amount) || amount <= 0) {
    amountErr.textContent = '⚠ Enter a valid amount';
    valid = false;
  }

  if (!category) {
    categoryErr.textContent = '⚠ Select a category';
    valid = false;
  }

  if (!valid) return;

  // Create transaction object
  const tx = {
    id:       Date.now(),
    type:     activeType,
    desc,
    amount,
    category,
    date
  };

  transactions.unshift(tx);
  save();
  render();

  // Clear form
  descEl.value   = '';
  amountEl.value = '';
  categoryEl.value = '';

  showToast(`✅ ${activeType === 'income' ? 'Income' : 'Expense'} added — ${fmt(amount)}`);
}


/* ============================================================
   SECTION 13 — ADD GOAL
   ============================================================ */

function addGoal() {
  const nameErr   = document.getElementById('goalNameErr');
  const targetErr = document.getElementById('goalTargetErr');

  nameErr.textContent   = '';
  targetErr.textContent = '';

  const name   = goalNameEl.value.trim();
  const target = parseFloat(goalTargetEl.value);
  const saved  = parseFloat(goalSavedEl.value) || 0;

  let valid = true;

  if (!name) { nameErr.textContent = '⚠ Goal name required'; valid = false; }
  if (!goalTargetEl.value || isNaN(target) || target <= 0) {
    targetErr.textContent = '⚠ Enter target amount'; valid = false;
  }

  if (!valid) return;

  goals.push({
    id: Date.now(),
    name,
    target,
    saved: Math.min(saved, target)
  });

  save();
  renderGoals();

  goalNameEl.value   = '';
  goalTargetEl.value = '';
  goalSavedEl.value  = '';

  showToast('🎯 Goal added!');
}


/* ============================================================
   SECTION 14 — TOAST NOTIFICATION
   ============================================================ */

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), 2500);
}


/* ============================================================
   SECTION 15 — EVENT LISTENERS
   ============================================================ */

// Add transaction
addBtn.addEventListener('click', validateAndAdd);

// Enter key in inputs
[descEl, amountEl].forEach(el => {
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') validateAndAdd(); });
});

// Type toggle
typeIncome.addEventListener('click', () => {
  activeType = 'income';
  typeIncome.classList.add('active');
  typeExpense.classList.remove('active');
});

typeExpense.addEventListener('click', () => {
  activeType = 'expense';
  typeExpense.classList.add('active');
  typeIncome.classList.remove('active');
});

// Filters
monthFilter.addEventListener('change', render);
if (categoryFilter) categoryFilter.addEventListener('change', render);
if (typeFilter)     typeFilter.addEventListener('change', render);

// Clear all
clearAllBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to delete ALL transactions? This cannot be undone.')) {
    transactions = [];
    save();
    render();
    showToast('🗑 All transactions cleared');
  }
});

// Add goal
addGoalBtn.addEventListener('click', addGoal);

// Tab navigation
navItems.forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    const tab = item.dataset.tab;
    switchTab(tab);
  });
});

// "View All" link
document.querySelector('.view-all').addEventListener('click', (e) => {
  e.preventDefault();
  switchTab('transactions');
});

function switchTab(tab) {
  navItems.forEach(n => n.classList.toggle('active', n.dataset.tab === tab));
  tabContents.forEach(t => t.classList.toggle('active', t.id === `tab-${tab}`));
  document.getElementById('pageTitle').textContent =
    tab === 'dashboard' ? 'Dashboard' :
    tab === 'transactions' ? 'All Transactions' : 'Savings Goals';
  document.getElementById('pageSubtitle').textContent =
    tab === 'dashboard' ? 'Your financial overview' :
    tab === 'transactions' ? 'Manage your income and expenses' : 'Track your savings progress';
}
