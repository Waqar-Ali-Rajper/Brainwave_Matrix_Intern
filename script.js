/* Modern Expense Tracker
   features: add/edit/delete, filters, search, charts, dark-mode, csv import/export
   Single-file script that works with index.html and style.css above.
*/

const STORAGE_KEY = 'exp_tracker_v2';
const THEME_KEY = 'exp_tracker_theme';

// DOM
const txForm = document.getElementById('txForm');
const descEl = document.getElementById('desc');
const categoryEl = document.getElementById('category');
const amountEl = document.getElementById('amount');
const dateEl = document.getElementById('date');
const saveBtn = document.getElementById('saveBtn');
const resetBtn = document.getElementById('resetBtn');

const searchInput = document.getElementById('searchInput');
const viewSelect = document.getElementById('viewSelect');
const filterCategory = document.getElementById('filterCategory');
const startDate = document.getElementById('startDate');
const endDate = document.getElementById('endDate');
const applyFilter = document.getElementById('applyFilter');
const clearFilter = document.getElementById('clearFilter');

const transList = document.getElementById('transList');
const balanceEl = document.getElementById('balance');
const totalIncomeEl = document.getElementById('totalIncome');
const totalExpenseEl = document.getElementById('totalExpense');
const lastSavedEl = document.getElementById('lastSaved');

const pieCtx = document.getElementById('pieChart').getContext('2d');
const barCtx = document.getElementById('barChart').getContext('2d');

const themeToggle = document.getElementById('themeToggle');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const csvFile = document.getElementById('csvFile');
const clearAllBtn = document.getElementById('clearAllBtn');

let transactions = [];
let editId = null;
let pieChart = null;
let barChart = null;

/* ---------- Utilities ---------- */
function uid() { return 't' + Math.random().toString(36).slice(2,9); }
function fmtCurrency(n){
  const num = Number(n) || 0;
  const sign = num < 0 ? '-' : '';
  return sign + '$' + Math.abs(num).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
}
function saveToStorage(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  lastSavedEl.textContent = new Date().toLocaleTimeString();
}
function loadFromStorage(){
  const raw = localStorage.getItem(STORAGE_KEY);
  transactions = raw ? JSON.parse(raw) : [];
  // seed a few items if empty
  if(transactions.length === 0){
    const today = new Date();
    transactions = [
      {id: uid(), description:'Salary', category:'Salary', amount:1800, date: formatDate(addMonths(today,-1))},
      {id: uid(), description:'Groceries', category:'Food', amount:-72.35, date: formatDate(addDays(today,-10))},
      {id: uid(), description:'Cinema', category:'Entertainment', amount:-14.50, date: formatDate(addDays(today,-3))},
      {id: uid(), description:'Bus pass', category:'Transport', amount:-8.00, date: formatDate(addDays(today,-1))},
    ];
    saveToStorage();
  }
}
function formatDate(d){
  const dt = new Date(d);
  const mm = String(dt.getMonth()+1).padStart(2,'0');
  const dd = String(dt.getDate()).padStart(2,'0');
  return `${dt.getFullYear()}-${mm}-${dd}`;
}
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x }
function addMonths(d,n){ const x=new Date(d); x.setMonth(x.getMonth()+n); return x }

/* ---------- Theme ---------- */
function applyTheme(theme){
  if(theme === 'light') document.documentElement.classList.add('light');
  else document.documentElement.classList.remove('light');
  localStorage.setItem(THEME_KEY, theme);
}
themeToggle.addEventListener('click', ()=>{
  const cur = localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  const next = cur === 'light' ? 'dark' : 'light';
  applyTheme(next);
});
const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
applyTheme(savedTheme);

/* ---------- Render / UI ---------- */
function renderList(filtered = null){
  const list = (filtered || transactions)
    .sort((a,b)=> new Date(b.date) - new Date(a.date));

  transList.innerHTML = '';
  if(list.length === 0){
    const empty = document.createElement('div');
    empty.className = 'muted small';
    empty.textContent = 'No transactions found.';
    transList.appendChild(empty);
    return;
  }

  list.forEach(tx=>{
    const li = document.createElement('li');
    li.className = 'trans-item';
    li.tabIndex = 0;
    const avatar = document.createElement('div');
    avatar.className = 'avatar cat-' + tx.category.replace(/\s+/g,'');
    avatar.textContent = tx.category[0] || '•';

    const meta = document.createElement('div');
    meta.className = 'trans-meta';
    const title = document.createElement('div'); title.className = 'title'; title.textContent = tx.description;
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = `${tx.category} • ${tx.date}`;
    meta.appendChild(title); meta.appendChild(sub);

    const right = document.createElement('div'); right.style.display='flex'; right.style.gap='8px'; right.style.alignItems='center';
    const amt = document.createElement('div'); amt.className='trans-amt'; amt.textContent = fmtCurrency(tx.amount);
    if(tx.amount < 0) amt.style.color = 'var(--danger)';
    else amt.style.color = 'var(--accent-2)';

    const editBtn = document.createElement('button'); editBtn.className='btn ghost'; editBtn.textContent='Edit';
    editBtn.addEventListener('click', (e)=>{ e.stopPropagation(); openEdit(tx.id); });

    const delBtn = document.createElement('button'); delBtn.className='btn ghost'; delBtn.textContent='Delete';
    delBtn.addEventListener('click', (e)=>{ e.stopPropagation(); if(confirm('Delete transaction?')) { removeTx(tx.id) } });

    right.appendChild(amt); right.appendChild(editBtn); right.appendChild(delBtn);

    li.appendChild(avatar); li.appendChild(meta); li.appendChild(right);

    // click entire item to edit
    li.addEventListener('click', ()=> openEdit(tx.id));

    transList.appendChild(li);
  });
}

function calculateSummary(filtered = null){
  // If filtered provided, base summary on it; otherwise all transactions for current month
  const now = new Date();
  const currentMonth = now.getMonth()+1, currentYear = now.getFullYear();

  const source = filtered || transactions.filter(t=>{
    const d = new Date(t.date);
    return d.getFullYear()===currentYear && (d.getMonth()+1)===currentMonth;
  });

  const income = source.filter(t=>t.amount>0).reduce((s,t)=>s+t.amount,0);
  const expense = source.filter(t=>t.amount<0).reduce((s,t)=>s+t.amount,0);
  const balance = income + expense;

  totalIncomeEl.textContent = fmtCurrency(income);
  totalExpenseEl.textContent = fmtCurrency(Math.abs(expense));
  balanceEl.textContent = fmtCurrency(balance);
}

/* ---------- Charts ---------- */
function drawCharts(filtered = null){
  const data = filtered || transactions;

  // Pie: category breakdown (sum of absolute expenses per category; show income as separate)
  const catMap = {};
  data.forEach(t=>{
    if(!catMap[t.category]) catMap[t.category]=0;
    catMap[t.category]+= t.amount;
  });

  const catLabels = Object.keys(catMap);
  const catValues = catLabels.map(k=> Math.abs(catMap[k]));

  if(pieChart) pieChart.destroy();
  pieChart = new Chart(pieCtx, {
    type:'pie',
    data:{
      labels: catLabels,
      datasets:[{ data: catValues }]
    },
    options:{responsive:true,plugins:{legend:{position:'bottom'}}}
  });

  // Bar: last 6 months net
  const now = new Date();
  const months = [];
  const monthKeys = [];
  for(let i=5;i>=0;i--){
    const d = addMonths(now,-i);
    months.push(d.toLocaleString(undefined,{month:'short', year:'numeric'}));
    monthKeys.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
  }
  const monthMap = {}; monthKeys.forEach(k=>monthMap[k]=0);
  data.forEach(t=>{
    const d = new Date(t.date); const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    if(key in monthMap) monthMap[key]+= t.amount;
  });
  const monthValues = monthKeys.map(k=> monthMap[k]);

  if(barChart) barChart.destroy();
  barChart = new Chart(barCtx, {
    type:'bar',
    data:{
      labels: months,
      datasets:[{label:'Net', data:monthValues, borderRadius:6}]
    },
    options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true}}}
  });
}

/* ---------- CRUD ---------- */
function addTx(tx){
  transactions.push(tx);
  saveToStorage();
  refreshUI();
}
function updateTx(id, data){
  const idx = transactions.findIndex(t=>t.id===id);
  if(idx>-1){
    transactions[idx] = {...transactions[idx], ...data};
    saveToStorage();
    refreshUI();
  }
}
function removeTx(id){
  transactions = transactions.filter(t=>t.id!==id);
  saveToStorage();
  refreshUI();
}
function clearAll(){
  if(!confirm('Clear all transactions? This cannot be undone.')) return;
  transactions = [];
  saveToStorage();
  refreshUI();
}

/* ---------- Filters ---------- */
function applyFilters(){
  let filtered = transactions.slice();

  // viewSelect
  const view = viewSelect.value;
  if(view === 'income') filtered = filtered.filter(t=>t.amount>0);
  if(view === 'expense') filtered = filtered.filter(t=>t.amount<0);

  // category
  const cat = filterCategory.value;
  if(cat && cat !== 'all') filtered = filtered.filter(t=>t.category === cat);

  // search
  const q = (searchInput.value || '').trim().toLowerCase();
  if(q) filtered = filtered.filter(t=> t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q));

  // date range
  if(startDate.value) filtered = filtered.filter(t=> new Date(t.date) >= new Date(startDate.value));
  if(endDate.value) filtered = filtered.filter(t=> new Date(t.date) <= new Date(endDate.value));

  renderList(filtered);
  calculateSummary(filtered);
  drawCharts(filtered);
}

function clearFilters(){
  searchInput.value = '';
  viewSelect.value = 'all';
  filterCategory.value = 'all';
  startDate.value = '';
  endDate.value = '';
  refreshUI();
}

/* ---------- Edit flow ---------- */
function openEdit(id){
  const tx = transactions.find(t=>t.id===id);
  if(!tx) return;
  editId = id;
  descEl.value = tx.description;
  categoryEl.value = tx.category;
  amountEl.value = tx.amount;
  dateEl.value = tx.date;
  saveBtn.textContent = 'Update';
  window.scrollTo({top:0,behavior:'smooth'});
}

/* ---------- CSV import/export ---------- */
function exportCSV(){
  if(transactions.length===0) return alert('No transactions to export.');
  const header = ['id','description','category','amount','date'];
  const rows = transactions.map(t => header.map(h=> JSON.stringify(t[h] ?? '')).join(','));
  const csv = [header.join(',')].concat(rows).join('\n');
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `transactions_${new Date().toISOString().slice(0,10)}.csv`; a.click();
  URL.revokeObjectURL(url);
}
function handleImportFile(file){
  const reader = new FileReader();
  reader.onload = (e)=>{
    try{
      const text = e.target.result;
      const lines = text.split(/\r?\n/).filter(Boolean);
      const header = lines.shift().split(',').map(s=>s.replace(/(^"|"$)/g,''));
      const imported = lines.map(line=>{
        const items = line.split(',').map(s=>s.replace(/(^"|"$)/g,''));
        const obj = {}; header.forEach((h,i)=> obj[h]=items[i]);
        return { id: obj.id || uid(), description: obj.description||'', category: obj.category||'Other', amount: parseFloat(obj.amount)||0, date: obj.date || formatDate(new Date()) }
      });
      transactions = transactions.concat(imported);
      saveToStorage(); refreshUI(); alert('Import complete');
    } catch(err){ alert('Import failed: ' + err.message); }
  };
  reader.readAsText(file);
}

/* ---------- Helpers ---------- */
function resetForm(){
  editId = null;
  txForm.reset();
  saveBtn.textContent = 'Save';
  // default date = today
  dateEl.value = formatDate(new Date());
}

/* ---------- Refresh UI ---------- */
function refreshUI(){
  renderList();
  calculateSummary();
  drawCharts();
}

/* ---------- Handlers / Events ---------- */
txForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const d = descEl.value.trim();
  const cat = categoryEl.value;
  const amt = parseFloat(amountEl.value);
  const dt = dateEl.value;
  if(!d || isNaN(amt) || !dt) return alert('Please fill valid values');

  if(editId){
    updateTx(editId, { description: d, category: cat, amount: amt, date: dt });
  } else {
    addTx({ id: uid(), description: d, category: cat, amount: amt, date: dt });
  }
  resetForm();
});

resetBtn.addEventListener('click', resetForm);
applyFilter.addEventListener('click', applyFilters);
clearFilter.addEventListener('click', clearFilters);
searchInput.addEventListener('input', ()=> { /* live search */ applyFilters(); });
viewSelect.addEventListener('change', applyFilters);
filterCategory.addEventListener('change', applyFilters);

exportBtn.addEventListener('click', exportCSV);
importBtn.addEventListener('click', ()=> csvFile.click());
csvFile.addEventListener('change', (e)=> { if(e.target.files[0]) handleImportFile(e.target.files[0]); e.target.value=''; });

clearAllBtn.addEventListener('click', clearAll);

/* Keyboard shortcut: N opens new (focus desc) */
window.addEventListener('keydown', (e)=>{ if(e.key.toLowerCase()==='n' && !e.metaKey && !e.ctrlKey){ descEl.focus(); } });

/* ---------- Init ---------- */
(function init(){
  loadFromStorage();
  // default date field
  dateEl.value = formatDate(new Date());
  renderList();
  calculateSummary();
  drawCharts();
})();
