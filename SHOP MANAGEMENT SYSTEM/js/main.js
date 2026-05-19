// ShopPro v5.3 - Role-based permissions (Manager / HR separated)
const SUPER_CODE = 'SUPER2024', ADMIN_CODE = 'ADMIN2024', MAX_ADMINS = 3;
const APP_VERSION = '5.3';

const ALL_PERMISSIONS = [
  { id: 'sales_only', label: 'Sales Only (restrict)', group: 'restrict', desc: 'Limits user to stock view + sales only' },
  { id: 'record_sales', label: 'Record Sales', group: 'inventory', desc: 'Record product sales' },
  { id: 'view_stock', label: 'View Stock', group: 'inventory', desc: 'View products and quantities' },
  { id: 'manage_products', label: 'Manage Products', group: 'inventory', desc: 'Add, edit, delete products and categories' },
  { id: 'manage_hr', label: 'Manage Attendance', group: 'hr', desc: 'Check-in/out and attendance records' },
  { id: 'view_attendance', label: 'View Attendance', group: 'hr', desc: 'View attendance tables (read-only)' },
  { id: 'manage_employees', label: 'Manage Employees', group: 'hr', desc: 'Add or remove shop employees (not system admins)' },
  { id: 'manage_users', label: 'Manage System Users', group: 'admin', desc: 'Create admins and assign roles' },
  { id: 'view_reports', label: 'View Reports', group: 'reports', desc: 'Reports and analytics' },
  { id: 'export_data', label: 'Export Data', group: 'reports', desc: 'Download CSV exports' },
  { id: 'view_activity_log', label: 'Activity Log', group: 'admin', desc: 'View system activity log' },
  { id: 'access_settings', label: 'Own Account Settings', group: 'account', desc: 'Profile and password' },
  { id: 'manage_shop', label: 'Shop Settings', group: 'admin', desc: 'Shop name, currency, alerts' }
];

const ROLE_DEFAULTS = {
  superadmin: ALL_PERMISSIONS.map(p => p.id).filter(id => id !== 'sales_only'),
  admin: ALL_PERMISSIONS.map(p => p.id).filter(id => id !== 'sales_only'),
  manager: ['record_sales', 'view_stock', 'manage_products', 'view_reports', 'export_data', 'access_settings'],
  hr: ['view_attendance', 'manage_hr', 'manage_employees', 'view_reports', 'export_data', 'access_settings'],
  sales: ['record_sales', 'view_stock', 'access_settings']
};

const ROLE_CYCLE = ['admin', 'manager', 'hr', 'sales'];

// ========== INIT ==========
function initData() {
  if (!localStorage.getItem('superAdmin'))
    localStorage.setItem('superAdmin', JSON.stringify({
      id: 1000, firstName: 'Master', lastName: 'Admin', email: 'super@shop.com',
      password: 'super123', role: 'superadmin', status: 'active', permissions: [], deniedPermissions: []
    }));
  if (!localStorage.getItem('users'))
    localStorage.setItem('users', JSON.stringify([
      { id: 1, firstName: 'Admin', lastName: 'One', email: 'admin@shop.com', password: 'admin123', role: 'admin', status: 'active', permissions: [], deniedPermissions: [] },
      { id: 2, firstName: 'Store', lastName: 'Manager', email: 'manager@shop.com', password: 'manager123', role: 'manager', status: 'active', permissions: [], deniedPermissions: [] },
      { id: 3, firstName: 'Sales', lastName: 'Person', email: 'sales@shop.com', password: 'sales123', role: 'sales', status: 'active', permissions: [], deniedPermissions: [] },
      { id: 4, firstName: 'HR', lastName: 'Manager', email: 'hr@shop.com', password: 'hr123', role: 'hr', status: 'active', permissions: [], deniedPermissions: [] }
    ]));
  if (!localStorage.getItem('products'))
    localStorage.setItem('products', JSON.stringify([
      { id: 1, name: 'Organic Coffee', category: 'Beverages', price: 12.99, quantity: 50, lowStockAlert: 10, desc: 'Premium Arabica' },
      { id: 2, name: 'Fresh Milk', category: 'Dairy', price: 3.99, quantity: 100, lowStockAlert: 20, desc: 'Whole milk 1L' },
      { id: 3, name: 'Wheat Bread', category: 'Bakery', price: 2.49, quantity: 5, lowStockAlert: 15, desc: 'Fresh baked' },
      { id: 4, name: 'Tomato Sauce', category: 'Snacks', price: 4.99, quantity: 8, lowStockAlert: 20, desc: 'Italian 500ml' },
      { id: 5, name: 'Mineral Water', category: 'Beverages', price: 1.99, quantity: 200, lowStockAlert: 30, desc: 'Spring 500ml' },
      { id: 6, name: 'Chocolate Bar', category: 'Snacks', price: 2.99, quantity: 75, lowStockAlert: 15, desc: 'Dark 100g' },
      { id: 7, name: 'Orange Juice', category: 'Beverages', price: 4.49, quantity: 0, lowStockAlert: 20, desc: 'Fresh 1L' },
      { id: 8, name: 'Cheddar Cheese', category: 'Dairy', price: 5.99, quantity: 25, lowStockAlert: 10, desc: 'Aged 200g' }
    ]));
  if (!localStorage.getItem('attendance')) localStorage.setItem('attendance', '[]');
  if (!localStorage.getItem('salesHistory')) localStorage.setItem('salesHistory', '[]');
  if (!localStorage.getItem('employeeHistory')) localStorage.setItem('employeeHistory', '[]');
  if (!localStorage.getItem('categories'))
    localStorage.setItem('categories', JSON.stringify(['Beverages', 'Dairy', 'Bakery', 'Snacks']));
  if (!localStorage.getItem('activityLog')) localStorage.setItem('activityLog', '[]');
  if (!localStorage.getItem('shopSettings'))
    localStorage.setItem('shopSettings', JSON.stringify({
      shopName: 'ShopPro', currency: '$', lowStockEmail: '', timezone: 'local'
    }));
}

// ========== HELPERS ==========
const $ = id => document.getElementById(id);
const currentUser = () => { try { return JSON.parse(localStorage.getItem('currentUser')); } catch (e) { return null; } };

function normalizeUserPerms(user) {
  if (!user) return user;
  if (!Array.isArray(user.permissions)) user.permissions = [];
  if (!Array.isArray(user.deniedPermissions)) user.deniedPermissions = [];
  user.permissions = user.permissions.map(p => (p === 'manage_attendance' ? 'manage_hr' : p));
  user.deniedPermissions = user.deniedPermissions.map(p => (p === 'manage_attendance' ? 'manage_hr' : p));
  return user;
}

function getRoleDefaults(role) {
  return [...(ROLE_DEFAULTS[role] || [])];
}

function getEffectivePermissions(user) {
  if (!user) return [];
  user = normalizeUserPerms(user);
  if (user.role === 'superadmin' || user.role === 'admin') {
    return getRoleDefaults(user.role);
  }
  if (user.permissions.includes('sales_only')) {
    return ['record_sales', 'view_stock', 'access_settings'];
  }
  const base = getRoleDefaults(user.role);
  const merged = [...new Set([...base, ...user.permissions])].filter(p => p !== 'sales_only');
  return merged.filter(p => !user.deniedPermissions.includes(p));
}

function userHasPermission(user, permId) {
  if (!user) return false;
  return getEffectivePermissions(user).includes(permId);
}

function hasPerm(permId) {
  return userHasPermission(currentUser(), permId);
}

function syncCurrentUserPermissions() {
  const cur = currentUser();
  if (!cur) return;
  const users = JSON.parse(localStorage.getItem('users') || '[]');
  const sa = JSON.parse(localStorage.getItem('superAdmin') || 'null');
  let stored = users.find(u => u.id === cur.id);
  if (!stored && sa && sa.id === cur.id) stored = sa;
  if (stored) {
    normalizeUserPerms(stored);
    cur.permissions = stored.permissions;
    cur.deniedPermissions = stored.deniedPermissions;
  }
  cur.effectivePermissions = getEffectivePermissions(cur);
  localStorage.setItem('currentUser', JSON.stringify(cur));
}

function migrateStoredUsers() {
  const users = JSON.parse(localStorage.getItem('users') || '[]').map(normalizeUserPerms);
  localStorage.setItem('users', JSON.stringify(users));
  const sa = JSON.parse(localStorage.getItem('superAdmin') || 'null');
  if (sa) localStorage.setItem('superAdmin', JSON.stringify(normalizeUserPerms(sa)));
  const cur = currentUser();
  if (cur) syncCurrentUserPermissions();
}

const isSuper = () => { const u = currentUser(); return u && u.role === 'superadmin'; };
const isAdmin = () => { const u = currentUser(); return u && (u.role === 'admin' || u.role === 'superadmin'); };
const isManager = () => currentUser()?.role === 'manager';
const isHR = () => currentUser()?.role === 'hr';
const isSalesOnly = () => hasPerm('sales_only') || (currentUser()?.permissions?.includes('sales_only') && !isAdmin());
const canSell = () => hasPerm('record_sales');
const canViewStock = () => hasPerm('view_stock') || hasPerm('manage_products');
const canManageProducts = () => hasPerm('manage_products');
const canManageHR = () => hasPerm('manage_hr');
const canViewAttendance = () => hasPerm('view_attendance') || hasPerm('manage_hr');
const canManageEmployees = () => hasPerm('manage_employees') || hasPerm('manage_hr');
const canManageUsers = () => hasPerm('manage_users');
const canViewReports = () => hasPerm('view_reports');
const canExportData = () => hasPerm('export_data');
const canViewActivityLog = () => hasPerm('view_activity_log');
const canAccessSettings = () => hasPerm('access_settings') || !!currentUser();
const canManageShop = () => hasPerm('manage_shop');
const canManageAttendance = () => canManageHR();
const adminCount = () => { const u = JSON.parse(localStorage.getItem('users') || '[]'); return u.filter(x => x.role === 'admin' && x.status === 'active').length; };
const canAddAdmin = () => adminCount() < MAX_ADMINS;
const roleDisp = r => ({
  superadmin: '👑 Super Admin', admin: 'Administrator', manager: 'Store Manager',
  sales: 'Sales Person', hr: 'HR Manager'
}[r] || r);
const roleBadgeClass = r => ({ manager: 'badge-manager', hr: 'badge-hr', sales: 'badge-sales', admin: 'badge-admin', superadmin: 'badge-super' }[r] || '');
function getShopSettings() {
  return JSON.parse(localStorage.getItem('shopSettings') || '{"shopName":"ShopPro","currency":"$","lowStockEmail":"","timezone":"local"}');
}
function saveShopSettings(settings) {
  localStorage.setItem('shopSettings', JSON.stringify(settings));
}
function applyShopBranding() {
  const name = getShopSettings().shopName || 'ShopPro';
  document.querySelectorAll('.sidebar-header span').forEach(el => { el.textContent = name; });
}
const fmt$ = v => {
  const sym = getShopSettings().currency || '$';
  return sym + parseFloat(v).toFixed(2);
};

// Toast notification
function toast(msg, type = 'info') {
  const old = document.querySelector('.toast'); if (old) old.remove();
  const d = document.createElement('div'); d.className = 'toast toast-' + type;
  d.style.cssText = `position:fixed;top:20px;right:20px;padding:12px 20px;border-radius:8px;color:#fff;z-index:9999;background:${
    type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#4A90E2'};box-shadow:0 4px 12px rgba(0,0,0,0.3);`;
  d.textContent = msg; document.body.appendChild(d);
  setTimeout(() => d.remove(), 3000);
}

// Activity logging
function logActivity(action, user) {
  try {
    const log = JSON.parse(localStorage.getItem('activityLog') || '[]');
    log.push({
      id: Date.now(),
      timestamp: new Date().toISOString(),
      action: action,
      user: user || (currentUser() ? `${currentUser().firstName} ${currentUser().lastName}` : 'System')
    });
    if (log.length > 500) log.splice(0, log.length - 500);
    localStorage.setItem('activityLog', JSON.stringify(log));
  } catch(e) { console.error('Log failed:', e); }
}

// ========== AUTH ==========
function checkAuth() {
  const u = localStorage.getItem('currentUser');
  const p = location.pathname.split('/').pop();
  if (!u && !['index.html', 'login.html', 'register.html', ''].includes(p)) location.href = 'login.html';
  return u ? JSON.parse(u) : null;
}
function logout() {
  logActivity('User logged out', currentUser()?.firstName);
  localStorage.removeItem('currentUser');
  location.href = 'login.html';
}

// Login
const loginForm = $('loginForm');
if (loginForm) {
  addEventListener('load', () => { const p = $('loginPassword'); if (p) p.value = ''; });
  loginForm.addEventListener('submit', e => {
    e.preventDefault();
    const email = $('loginEmail').value.trim(), pw = $('loginPassword').value;
    if (!email || !pw) { toast('Fill all fields', 'error'); return; }
    const sa = JSON.parse(localStorage.getItem('superAdmin'));
    if (sa && sa.email === email && sa.password === pw && sa.status === 'active') {
      const sess = normalizeUserPerms({ id: sa.id, firstName: sa.firstName, lastName: sa.lastName, email: sa.email, role: sa.role, status: sa.status, permissions: sa.permissions || [], deniedPermissions: sa.deniedPermissions || [] });
      localStorage.setItem('currentUser', JSON.stringify(sess)); syncCurrentUserPermissions(); $('loginPassword').value = '';
      logActivity('Super Admin logged in', sa.firstName);
      toast('👑 Welcome Super Admin!', 'success'); setTimeout(() => location.href = 'dashboard.html', 800); return;
    }
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const user = users.find(u => u.email === email && u.password === pw && u.status === 'active');
    if (user) {
      const sess = normalizeUserPerms({ id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role, status: user.status, permissions: user.permissions || [], deniedPermissions: user.deniedPermissions || [] });
      localStorage.setItem('currentUser', JSON.stringify(sess)); syncCurrentUserPermissions(); $('loginPassword').value = '';
      logActivity('User logged in', user.firstName);
      toast(`Welcome ${user.firstName}!`, 'success'); setTimeout(() => location.href = 'dashboard.html', 800);
    } else { toast('Invalid credentials', 'error'); $('loginPassword').value = ''; }
  });
}

// Register
const regForm = $('registerForm');
if (regForm) {
  regForm.addEventListener('submit', e => {
    e.preventDefault();
    if (!canAddAdmin()) { toast(`Max ${MAX_ADMINS} admins allowed`, 'error'); return; }
    const fn = $('firstName').value.trim(), ln = $('lastName').value.trim(), email = $('registerEmail').value.trim(),
          code = $('adminCode').value.trim(), pw = $('registerPassword').value, cpw = $('confirmPassword').value;
    if (!fn || !ln || !email || !code || !pw) { toast('Fill all fields', 'error'); return; }
    if (code !== ADMIN_CODE) { toast('Invalid admin code', 'error'); return; }
    if (pw.length < 8) { toast('Min 8 chars password', 'error'); return; }
    if (pw !== cpw) { toast('Passwords mismatch', 'error'); return; }
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    if (users.find(u => u.email === email)) { toast('Email exists', 'error'); return; }
    users.push({ id: Date.now(), firstName: fn, lastName: ln, email, password: pw, role: 'admin', status: 'active', permissions: [], deniedPermissions: [] });
    localStorage.setItem('users', JSON.stringify(users));
    logActivity('New admin registered: ' + fn + ' ' + ln, 'System');
    toast(`Admin created (${adminCount()}/${MAX_ADMINS})`, 'success'); regForm.reset();
    setTimeout(() => location.href = 'login.html', 1500);
  });
}

// Toggle password visibility
document.addEventListener('click', e => {
  if (e.target.classList.contains('toggle-password')) {
    const id = e.target.dataset.target, input = $(id);
    if (input) { input.type = input.type === 'password' ? 'text' : 'password'; e.target.classList.toggle('fa-eye'); e.target.classList.toggle('fa-eye-slash'); }
  }
});

// Sidebar toggle
function toggleSidebar() { const s = $('sidebar'); if (s) s.classList.toggle('show'); }
window.addEventListener('click', e => { if (e.target.classList.contains('modal')) e.target.classList.remove('show'); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAllModals();
  if (e.key === 'Enter' && e.target.closest('.sidebar-dark-toggle')) toggleDarkMode();
});

// ========== SUPER ADMIN PANEL ==========
function loadSAPanel() {
  const panel = $('superAdminControls');
  if (!panel) return;
  if (isSuper()) {
    panel.style.display = 'block';
    panel.innerHTML = `
      <div style="background:#fff;border:3px solid #dc3545;border-radius:12px;padding:25px;margin-bottom:25px;box-shadow:0 4px 15px rgba(220,53,69,0.3);">
        <h2 style="color:#dc3545;"><i class="fas fa-crown"></i> Super Admin Panel</h2>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:15px;margin-top:20px;">
          <div style="background:#fff3cd;padding:15px;border-radius:8px;border:2px solid #ffc107;">
            <h4><i class="fas fa-redo"></i> Reset Demo</h4>
            <button onclick="resetToDemo()" style="width:100%;padding:10px;background:#ffc107;color:#333;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Reset Demo</button>
          </div>
          <div style="background:#f8d7da;padding:15px;border-radius:8px;border:2px solid #dc3545;">
            <h4><i class="fas fa-skull"></i> Clear All Data</h4>
            <button onclick="clearAllData()" style="width:100%;padding:10px;background:#dc3545;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Clear All</button>
          </div>
        </div>
      </div>`;
  } else panel.style.display = 'none';
}

function clearAllData() {
  if (!isSuper()) return toast('Only Super Admin', 'error');
  if (!confirm('⚠️ Delete ALL data?')) return;
  if (prompt('Type DELETE EVERYTHING') !== 'DELETE EVERYTHING') return;
  const sa = JSON.parse(localStorage.getItem('superAdmin'));
  const cur = JSON.parse(localStorage.getItem('currentUser') || 'null');
  const darkMode = localStorage.getItem('darkMode');
  const shopSettings = localStorage.getItem('shopSettings');
  localStorage.clear();
  if (darkMode) localStorage.setItem('darkMode', darkMode);
  if (shopSettings) localStorage.setItem('shopSettings', shopSettings);
  if (sa) localStorage.setItem('superAdmin', JSON.stringify(sa));
  if (cur && cur.role === 'superadmin') localStorage.setItem('currentUser', JSON.stringify(cur));
  localStorage.setItem('users', '[]'); localStorage.setItem('products', '[]');
  localStorage.setItem('attendance', '[]'); localStorage.setItem('salesHistory', '[]');
  localStorage.setItem('employeeHistory', '[]');
  localStorage.setItem('categories', JSON.stringify(['Beverages', 'Dairy', 'Bakery', 'Snacks']));
  localStorage.setItem('activityLog', '[]');
  logActivity('All data cleared by Super Admin', cur?.firstName);
  toast('All data cleared', 'success'); setTimeout(() => location.reload(), 1500);
}

function resetToDemo() {
  if (!isSuper()) return;
  if (!confirm('Reset to demo?')) return;
  const sa = JSON.parse(localStorage.getItem('superAdmin'));
  const darkMode = localStorage.getItem('darkMode');
  const shopSettings = localStorage.getItem('shopSettings');
  localStorage.clear();
  if (sa) localStorage.setItem('superAdmin', JSON.stringify(sa));
  if (darkMode) localStorage.setItem('darkMode', darkMode);
  if (shopSettings) localStorage.setItem('shopSettings', shopSettings);
  initData();
  logActivity('Demo data restored', 'System');
  toast('Demo restored', 'success'); setTimeout(() => location.reload(), 1500);
}

// ========== PROMOTE/DEMOTE/PERMISSIONS ==========
function promoteToSA(uid) {
  if (!isSuper()) return toast('Only Super Admin', 'error');
  const code = prompt('Enter Super Admin secret:'); if (code !== SUPER_CODE) return toast('Wrong code', 'error');
  const users = JSON.parse(localStorage.getItem('users') || '[]'); const u = users.find(x => x.id === uid);
  if (!u) return; if (u.role === 'superadmin') return toast('Already Super', 'info');
  if (confirm(`Promote ${u.firstName}?`)) {
    u.role = 'superadmin'; localStorage.setItem('users', JSON.stringify(users));
    logActivity('Promoted to Super Admin: ' + u.firstName, currentUser().firstName);
    toast('Promoted!', 'success'); loadUsers(); loadSAPanel();
  }
}
function demoteSA(uid) {
  if (!isSuper()) return;
  const sa = JSON.parse(localStorage.getItem('superAdmin')); if (sa && uid === sa.id) return toast('Cannot demote Master', 'error');
  if (currentUser() && currentUser().id === uid) return toast('Cannot demote self', 'error');
  const users = JSON.parse(localStorage.getItem('users') || '[]'); const u = users.find(x => x.id === uid);
  if (!u) return; if (confirm(`Demote ${u.firstName}?`)) {
    u.role = 'admin'; localStorage.setItem('users', JSON.stringify(users));
    logActivity('Demoted from Super Admin: ' + u.firstName, currentUser().firstName);
    toast('Demoted', 'success'); loadUsers(); loadSAPanel();
  }
}
function toggleSalesOnly(uid) {
  if (!isSuper()) return;
  const users = JSON.parse(localStorage.getItem('users') || '[]');
  const u = users.find(x => x.id === uid);
  if (!u) return;
  normalizeUserPerms(u);
  if (u.permissions.includes('sales_only')) {
    u.permissions = u.permissions.filter(p => p !== 'sales_only');
    toast(`Sales-only removed from ${u.firstName}`, 'success');
  } else {
    u.permissions = ['sales_only'];
    u.deniedPermissions = [];
    toast(`${u.firstName} restricted to sales only`, 'success');
  }
  localStorage.setItem('users', JSON.stringify(users));
  if (currentUser()?.id === uid) syncCurrentUserPermissions();
  logActivity('Sales Only ' + (u.permissions.includes('sales_only') ? 'enabled' : 'disabled') + ' for ' + u.firstName, currentUser()?.firstName);
  loadUsers();
}

// ========== DASHBOARD ==========
function loadDashboard() {
  const u = checkAuth(); if (!u) return;
  if (isSalesOnly()) { location.href = 'stock.html'; return; }
  const userEl = $('currentUser');
  if (userEl) {
    const badge = isSuper() ? '<span class="role-pill badge-super">👑 SUPER</span>' :
      `<span class="role-pill ${roleBadgeClass(u.role)}">${roleDisp(u.role)}</span>`;
    userEl.innerHTML = `${u.firstName} ${u.lastName} ${badge}`;
  }
  renderLowStockAlerts();
  const prod = JSON.parse(localStorage.getItem('products') || '[]'), users = JSON.parse(localStorage.getItem('users') || '[]');
  $('totalProducts').textContent = prod.length;
  const stockValuePriceTimesQty = prod.reduce((s,p) => s + (Number(p.price) || 0) * (Number(p.quantity) || 0), 0);
  $('stockValue').textContent = fmt$(stockValuePriceTimesQty);
  $('lowStock').textContent = prod.filter(p => p.quantity > 0 && p.quantity <= p.lowStockAlert).length;
  $('totalUsers').textContent = users.length + 1;
  const tbody = $('recentProducts'); if (tbody) {
    tbody.innerHTML = ''; prod.slice().reverse().forEach(p => {
      const st = p.quantity === 0 ? 'Out' : p.quantity <= p.lowStockAlert ? 'Low' : 'In';
      const cl = p.quantity === 0 ? 'text-danger' : p.quantity <= p.lowStockAlert ? 'text-warning' : 'text-success';
      const total = (Number(p.price) || 0) * (Number(p.quantity) || 0);
      tbody.innerHTML += `<tr><td>${p.name}</td><td>${p.category}</td><td>${fmt$(p.price)}</td><td>${p.quantity}</td><td>${fmt$(total)}</td><td class="${cl}">${st}</td></tr>`;
    });
  }
  loadSAPanel();
}

function renderLowStockAlerts() {
  const box = $('lowStockAlerts');
  if (!box || !canViewStock()) return;
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  const low = prods.filter(p => p.quantity > 0 && p.quantity <= (p.lowStockAlert || 10));
  const out = prods.filter(p => p.quantity === 0);
  if (!low.length && !out.length) { box.innerHTML = ''; box.style.display = 'none'; return; }
  box.style.display = 'block';
  let html = '<h3><i class="fas fa-bell"></i> Stock Alerts</h3><ul class="alert-list">';
  out.forEach(p => { html += `<li class="alert-out"><b>${p.name}</b> — out of stock</li>`; });
  low.forEach(p => { html += `<li class="alert-low"><b>${p.name}</b> — ${p.quantity} left (alert at ${p.lowStockAlert || 10})</li>`; });
  html += '</ul>';
  if (canManageProducts()) {
    html += `<button type="button" class="btn-primary" onclick="location.href='stock.html'" style="margin-top:10px;"><i class="fas fa-boxes"></i> Manage Stock</button>`;
  }
  box.innerHTML = html;
}

// ========== STOCK ==========
function loadProducts() {
  if (!canViewStock() && !canSell()) { location.href = 'dashboard.html'; return; }
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  loadCategoriesIntoSelects();
  const tbody = $('productsTable'); if (!tbody) return;
  const search = ($('searchProduct')?.value || '').toLowerCase(),
        cat = $('filterCategory')?.value || '', stk = $('filterStock')?.value || '';
  let filt = prods.filter(p => p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search));
  if (cat) filt = filt.filter(p => p.category === cat);
  if (stk === 'low') filt = filt.filter(p => p.quantity > 0 && p.quantity <= p.lowStockAlert);
  else if (stk === 'out') filt = filt.filter(p => p.quantity === 0);
  else if (stk === 'available') filt = filt.filter(p => p.quantity > p.lowStockAlert);
  updateStockStats(prods); loadSalesHistory();
  tbody.innerHTML = '';
  if (!filt.length) { tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;">No products</td></tr>'; return; }
  const restricted = isSalesOnly();
  const canSellNow = canSell();
  const canManage = canManageProducts();
  const addBtn = document.querySelector('.btn-primary[onclick*="openProductModal"]');
  if (addBtn) addBtn.style.display = (canManage && !restricted) ? '' : 'none';
  const saleBtn = document.querySelector('.btn-sale');
  if (saleBtn) saleBtn.style.display = canSellNow ? 'inline-flex' : 'none';
  const clearSalesBtn = $('clearSalesHistoryBtn');
  if (clearSalesBtn) clearSalesBtn.style.display = canManage ? 'inline-flex' : 'none';
  const manageCatBtn = $('manageCategoriesBtn');
  if (manageCatBtn) manageCatBtn.style.display = canManage ? 'inline-flex' : 'none';
  let totalSum = 0;
  filt.forEach(p => {
    const st = p.quantity === 0 ? 'Out' : p.quantity <= p.lowStockAlert ? 'Low' : 'In';
    const cl = p.quantity === 0 ? 'color:#dc3545' : p.quantity <= p.lowStockAlert ? 'color:#f57c00' : 'color:#28a745';
    const sellAction = canSellNow ? `<button onclick="openSellProduct(${p.id})" style="color:#28a745;"><i class="fas fa-shopping-cart"></i></button>` : '';
    const actions = restricted ? sellAction :
      `${sellAction}
       ${canManage ? `<button onclick="editProduct(${p.id})"><i class="fas fa-edit"></i></button>
       <button onclick="adjustStock(${p.id})" style="color:#f57c00;"><i class="fas fa-plus-circle"></i></button>
       <button onclick="deleteProduct(${p.id})" style="color:#dc3545;"><i class="fas fa-trash"></i></button>` : ''}`;
    const total = (Number(p.price) || 0) * (Number(p.quantity) || 0);
    totalSum += total;
    tbody.innerHTML += `<tr><td>#${p.id}</td><td><b>${p.name}</b></td><td>${p.category}</td><td>${fmt$(p.price)}</td><td>${p.quantity}</td><td>${fmt$(total)}</td><td style="${cl};font-weight:bold;">${st}</td><td>${actions}</td></tr>`;
  });
  const totalSumEl = $('productsTotalSum'); if (totalSumEl) totalSumEl.textContent = fmt$(totalSum);
}

// ========== CATEGORIES ==========
function getCategories() { return JSON.parse(localStorage.getItem('categories') || '[]'); }
function saveCategories(arr) { localStorage.setItem('categories', JSON.stringify(arr)); }
function loadCategoriesIntoSelects() {
  const cats = getCategories();
  const prodSel = $('productCategory'); if (prodSel) { prodSel.innerHTML = '<option value="">Select Category</option>'; cats.forEach(c => prodSel.innerHTML += `<option value="${c}">${c}</option>`); }
  const filter = $('filterCategory'); if (filter) { filter.innerHTML = '<option value="">All Categories</option>'; cats.forEach(c => filter.innerHTML += `<option value="${c}">${c}</option>`); }
}
function openCategoryModal() { if (!canManageProducts()) return toast('Permission denied', 'error'); $('categoryModal').classList.add('show'); renderCategoriesList(); }
function closeCategoryModal() { $('categoryModal').classList.remove('show'); }
function renderCategoriesList() {
  const list = $('categoryList'); if (!list) return; const cats = getCategories(); list.innerHTML = '';
  if (!cats.length) { list.innerHTML = '<li style="padding:8px 0;">No categories</li>'; return; }
  cats.forEach((c, i) => { list.innerHTML += `<li style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid #eee;"><span>${c}</span><span><button onclick="editCategory(${i})" style="margin-right:8px;">Edit</button><button onclick="deleteCategory(${i})">Delete</button></span></li>`; });
}
function addCategoryFromInput() {
  if (!canManageProducts()) return toast('Permission denied', 'error');
  const v = ($('newCategory')?.value || '').trim();
  if (!v) { toast('Enter category', 'error'); return; }
  const cats = getCategories(); if (cats.includes(v)) { toast('Category exists', 'error'); return; }
  cats.push(v); saveCategories(cats); $('newCategory').value = ''; renderCategoriesList(); loadCategoriesIntoSelects();
  logActivity('Category added: ' + v, currentUser().firstName);
  toast('Category added', 'success');
}
function renameCategoryOnProducts(oldName, newName) {
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  let changed = 0;
  prods.forEach(p => {
    if (p.category === oldName) { p.category = newName; changed++; }
  });
  if (changed) localStorage.setItem('products', JSON.stringify(prods));
  return changed;
}
function editCategory(index) {
  if (!canManageProducts()) return toast('Permission denied', 'error');
  const cats = getCategories(); const oldName = cats[index];
  const v = prompt('Edit category', oldName); if (v === null) return;
  const nv = v.trim(); if (!nv) { toast('Invalid', 'error'); return; }
  if (nv !== oldName && cats.includes(nv)) { toast('Already exists', 'error'); return; }
  cats[index] = nv; saveCategories(cats);
  const updated = renameCategoryOnProducts(oldName, nv);
  renderCategoriesList(); loadCategoriesIntoSelects();
  if ($('productsTable')) loadProducts();
  logActivity(`Category renamed: ${oldName} → ${nv}${updated ? ` (${updated} products)` : ''}`, currentUser()?.firstName);
  toast(updated ? `Category updated (${updated} products)` : 'Category updated', 'success');
}
function deleteCategory(index) {
  if (!canManageProducts()) return toast('Permission denied', 'error');
  const cats = getCategories(); const name = cats[index];
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  const inUse = prods.filter(p => p.category === name).length;
  if (inUse && !confirm(`"${name}" is used by ${inUse} product(s). Delete anyway? Products will keep the old category name.`)) return;
  if (!inUse && !confirm('Delete category?')) return;
  cats.splice(index, 1); saveCategories(cats); renderCategoriesList(); loadCategoriesIntoSelects();
  logActivity('Category deleted: ' + name, currentUser()?.firstName);
  toast('Category deleted', 'success');
}

function clearSalesHistory() {
  if (!canManageProducts()) return toast('Permission denied', 'error');
  if (!confirm('Clear all sales history?')) return;
  localStorage.setItem('salesHistory', '[]');
  logActivity('Sales history cleared', currentUser().firstName);
  toast('Sales history cleared', 'success'); loadSalesHistory();
}
function updateStockStats(prods) {
  const set = (id, val) => { const el = $(id); if (el) el.textContent = val; };
  set('totalProductsCount', prods.length);
  set('totalStockValue', fmt$(prods.reduce((s,p) => s + (Number(p.price) || 0) * (Number(p.quantity) || 0), 0)));
  set('lowStockCount', prods.filter(p => p.quantity > 0 && p.quantity <= p.lowStockAlert).length);
  set('outOfStockCount', prods.filter(p => p.quantity === 0).length);
}
function openProductModal() { if (!canManageProducts()) return toast('Permission denied', 'error'); $('productForm').reset(); $('productId').value = ''; $('modalTitle').textContent = 'Add Product'; $('productModal').classList.add('show'); }
function closeProductModal() { $('productModal').classList.remove('show'); }
function editProduct(id) { if (!canManageProducts()) return; const p = JSON.parse(localStorage.getItem('products') || '[]').find(x => x.id === id); if (!p) return; $('productId').value = p.id; $('productName').value = p.name; $('productCategory').value = p.category; $('productPrice').value = p.price; $('productQuantity').value = p.quantity; $('lowStockAlert').value = p.lowStockAlert || 10; $('productDescription').value = p.desc || ''; $('modalTitle').textContent = 'Edit Product'; $('productModal').classList.add('show'); }
function deleteProduct(id) {
  if (!canManageProducts()) return;
  if (!confirm('Delete?')) return;
  let prods = JSON.parse(localStorage.getItem('products') || '[]');
  const p = prods.find(x => x.id === id);
  prods = prods.filter(p => p.id !== id);
  localStorage.setItem('products', JSON.stringify(prods));
  logActivity('Product deleted: ' + (p ? p.name : 'Unknown'), currentUser().firstName);
  toast('Deleted', 'success'); loadProducts();
}
function adjustStock(id) {
  if (!canManageProducts()) return;
  const prods = JSON.parse(localStorage.getItem('products') || '[]'); const p = prods.find(x => x.id === id);
  if (!p) return;
  const oldQty = p.quantity;
  const adj = prompt(`Current: ${p.quantity}\nAmount (+/-):`, '0');
  if (adj === null) return;
  const n = parseInt(p.quantity) + parseInt(adj);
  if (isNaN(n)) return toast('Invalid', 'error');
  if (n < 0) return toast('Negative stock', 'error');
  p.quantity = n; localStorage.setItem('products', JSON.stringify(prods));
  logActivity(`Stock adjusted: ${p.name} from ${oldQty} to ${n}`, currentUser().firstName);
  toast('Stock updated', 'success'); loadProducts();
}
const prodForm = $('productForm');
if (prodForm) prodForm.addEventListener('submit', e => {
  e.preventDefault(); if (!canManageProducts()) return;
  const id = $('productId').value, name = $('productName').value.trim(), cat = $('productCategory').value,
        price = parseFloat($('productPrice').value), qty = parseInt($('productQuantity').value),
        alert = parseInt($('lowStockAlert').value) || 10, desc = $('productDescription').value.trim();
  if (!name || !cat || isNaN(price) || isNaN(qty)) { toast('Fill correctly', 'error'); return; }
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  if (id) {
    const idx = prods.findIndex(p => p.id === parseInt(id));
    if (idx !== -1) { prods[idx] = { ...prods[idx], name, category: cat, price, quantity: qty, lowStockAlert: alert, desc }; toast('Updated', 'success'); }
  } else {
    prods.push({ id: Date.now(), name, category: cat, price, quantity: qty, lowStockAlert: alert, desc }); toast('Added', 'success');
  }
  localStorage.setItem('products', JSON.stringify(prods));
  logActivity(`${id ? 'Updated' : 'Added'} product: ${name}`, currentUser().firstName);
  closeProductModal(); loadProducts();
});

// Sales
function openSellModal() { if (!canSell()) return toast('Sales access only', 'error'); $('sellForm').reset(); $('productInfo').style.display = 'none'; $('saleSummary').style.display = 'none'; populateSellDropdown(); $('sellModal').classList.add('show'); }
function closeSellModal() { $('sellModal').classList.remove('show'); }
function openSellProduct(pid) { if (!canSell()) return toast('Sales access only', 'error'); openSellModal(); const sel = $('sellProduct'); if (sel) { sel.value = pid; updateProductInfo(); } }
function populateSellDropdown() { const sel = $('sellProduct'); if (!sel) return; const prods = JSON.parse(localStorage.getItem('products') || '[]'); sel.innerHTML = '<option value="">Choose product</option>'; prods.forEach(p => { if (p.quantity > 0) sel.innerHTML += `<option value="${p.id}">${p.name} (Stock:${p.quantity})</option>`; }); }
function updateProductInfo() { const pid = $('sellProduct').value; const prods = JSON.parse(localStorage.getItem('products') || '[]'); const p = prods.find(x => x.id === parseInt(pid)); const info = $('productInfo'); if (p && info) { info.style.display = 'block'; $('currentStock').textContent = p.quantity; $('unitPrice').textContent = fmt$(p.price); } else if (info) info.style.display = 'none'; }
document.addEventListener('input', e => { if (e.target.id === 'sellQuantity') { const pid = $('sellProduct').value, qty = parseInt(e.target.value) || 0; if (pid && qty > 0) { const p = JSON.parse(localStorage.getItem('products') || '[]').find(x => x.id === parseInt(pid)); if (p) { $('totalAmount').textContent = fmt$(p.price * qty); $('saleSummary').style.display = 'block'; } } else $('saleSummary').style.display = 'none'; } if (e.target.id === 'sellProduct') updateProductInfo(); });
const sellForm = $('sellForm');
if (sellForm) sellForm.addEventListener('submit', e => {
  e.preventDefault(); if (!canSell()) return toast('Sales access only', 'error');
  const pid = parseInt($('sellProduct').value), qty = parseInt($('sellQuantity').value), cust = $('customerName').value || 'Walk-in';
  if (!pid) return toast('Select product', 'error'); if (!qty || qty <= 0) return toast('Invalid quantity', 'error');
  const prods = JSON.parse(localStorage.getItem('products') || '[]'); const p = prods.find(x => x.id === pid);
  if (!p) return; if (qty > p.quantity) return toast(`Only ${p.quantity} left`, 'error');
  const user = currentUser(); const soldBy = user ? `${user.firstName} ${user.lastName}` : 'Unknown';
  p.quantity -= qty; localStorage.setItem('products', JSON.stringify(prods));
  const sale = { id: Date.now(), ts: new Date().toISOString(), productId: pid, productName: p.name, quantity: qty, unitPrice: p.price, total: p.price * qty, customer: cust, soldBy };
  const hist = JSON.parse(localStorage.getItem('salesHistory') || '[]'); hist.push(sale); localStorage.setItem('salesHistory', JSON.stringify(hist));
  logActivity(`Sale: ${p.name} x${qty} - ${fmt$(sale.total)}`, soldBy);
  toast(`Sold! Total ${fmt$(sale.total)}`, 'success'); closeSellModal(); loadProducts();
});
function loadSalesHistory() { const tbody = $('salesHistory'); if (!tbody) return; const hist = JSON.parse(localStorage.getItem('salesHistory') || '[]').slice(-10).reverse(); tbody.innerHTML = hist.length ? hist.map(s => `<tr><td>${new Date(s.ts).toLocaleString()}</td><td><b>${s.productName}</b></td><td>${s.quantity}</td><td>${fmt$(s.unitPrice)}</td><td><b>${fmt$(s.total)}</b></td><td>${s.soldBy}</td></tr>`).join('') : '<tr><td colspan="6" style="text-align:center;">No sales</td></tr>'; }

// ========== ATTENDANCE ==========
function updateTime() { const el = $('currentTime'); if (el) el.textContent = new Date().toLocaleString(); }
function loadAttendancePage() {
  if (isSalesOnly()) { location.href = 'stock.html'; return; }
  if (!canViewAttendance()) { location.href = 'dashboard.html'; return; }
  checkAuth(); updateTime(); setInterval(updateTime, 1000);
  const canHr = canManageHR();
  const canEmp = canManageEmployees();
  const checkSection = document.querySelector('.check-section');
  if (checkSection) checkSection.style.display = canHr ? '' : 'none';
  const addBtn = $('addEmployeeBtn'); if (addBtn) addBtn.style.display = canEmp ? 'inline-flex' : 'none';
  const clrBtn = $('clearEmployeeHistoryBtn'); if (clrBtn) clrBtn.style.display = canHr ? 'inline-flex' : 'none';
  const readOnlyNote = $('attendanceReadOnlyNote');
  if (readOnlyNote) readOnlyNote.style.display = (!canHr && canViewAttendance()) ? 'block' : 'none';
  loadAttTable(); updateAttSummary(); populateEmpDrops();
}
function clearEmployeeHistory() {
  if (!canManageHR()) return toast('Permission denied', 'error');
  if (!confirm('Clear all employee history?')) return;
  localStorage.setItem('employeeHistory', '[]'); localStorage.setItem('attendance', '[]');
  logActivity('Employee history cleared', currentUser().firstName);
  toast('Employee history cleared', 'success');
  const body = $('employeeHistory'); if (body) body.innerHTML = '<tr><td colspan="5" style="text-align:center;">No records</td></tr>';
  loadAttTable(); updateAttSummary(); populateEmpDrops();
}
function getEmployees() { return JSON.parse(localStorage.getItem('users') || '[]').filter(u => u.role !== 'admin' && u.role !== 'superadmin' && u.status === 'active'); }
function populateEmpDrops() {
  const emps = getEmployees();
  const aSel = $('attendanceEmployee'), hSel = $('historyEmployee');
  if (aSel) { aSel.innerHTML = '<option value="">Choose employee</option>'; emps.forEach(e => aSel.innerHTML += `<option value="${e.id}">${e.firstName} ${e.lastName} (${roleDisp(e.role)})</option>`); }
  if (hSel) { hSel.innerHTML = '<option value="">Select Employee</option>'; emps.forEach(e => hSel.innerHTML += `<option value="${e.id}">${e.firstName} ${e.lastName}</option>`); }
}
function checkIn() {
  if (!canManageHR()) return toast('Permission denied', 'error');
  const eid = $('attendanceEmployee').value; if (!eid) return toast('Select employee', 'error');
  const emp = getEmployees().find(e => e.id === parseInt(eid)); if (!emp) return;
  const today = new Date().toISOString().split('T')[0], now = new Date(), time = now.toTimeString().split(' ')[0];
  const att = JSON.parse(localStorage.getItem('attendance') || '[]');
  if (att.find(a => a.userId === emp.id && a.date === today)) return toast('Already checked in', 'error');
  const late = now.getHours() >= 9 && now.getMinutes() > 15;
  att.push({ id: Date.now(), userId: emp.id, userName: `${emp.firstName} ${emp.lastName}`, role: emp.role, date: today, checkIn: time, checkOut: null, status: late ? 'late' : 'present', hours: 0 });
  localStorage.setItem('attendance', JSON.stringify(att));
  logActivity(`${emp.firstName} checked in (${late ? 'late' : 'present'})`, currentUser().firstName);
  toast(`${emp.firstName} checked in`, 'success'); loadAttTable(); updateAttSummary();
  try { const eh = JSON.parse(localStorage.getItem('employeeHistory') || '[]'); eh.push({ id: Date.now(), userId: emp.id, userName: `${emp.firstName} ${emp.lastName}`, event: 'checkin', date: today, time, status: late ? 'late' : 'present' }); localStorage.setItem('employeeHistory', JSON.stringify(eh)); } catch(e) {}
}
function checkOut() {
  if (!canManageHR()) return toast('Permission denied', 'error');
  const eid = $('attendanceEmployee').value; if (!eid) return;
  const emp = getEmployees().find(e => e.id === parseInt(eid)); if (!emp) return;
  const today = new Date().toISOString().split('T')[0], now = new Date(), time = now.toTimeString().split(' ')[0];
  const att = JSON.parse(localStorage.getItem('attendance') || '[]');
  const rec = att.find(a => a.userId === emp.id && a.date === today && !a.checkOut);
  if (!rec) return toast('Not checked in', 'error');
  const cin = new Date(`${today}T${rec.checkIn}`), hrs = ((now - cin) / 3600000).toFixed(2);
  rec.checkOut = time; rec.hours = parseFloat(hrs);
  localStorage.setItem('attendance', JSON.stringify(att));
  logActivity(`${emp.firstName} checked out (${hrs}h)`, currentUser().firstName);
  toast(`${emp.firstName} out, ${hrs}h`, 'success'); loadAttTable(); updateAttSummary();
  try { const eh = JSON.parse(localStorage.getItem('employeeHistory') || '[]'); eh.push({ id: Date.now(), userId: emp.id, userName: `${emp.firstName} ${emp.lastName}`, event: 'checkout', date: today, checkIn: rec.checkIn, checkOut: time, hours: parseFloat(hrs), status: rec.status }); localStorage.setItem('employeeHistory', JSON.stringify(eh)); } catch(e) {}
}
function updateAttSummary() {
  const today = new Date().toISOString().split('T')[0]; const att = JSON.parse(localStorage.getItem('attendance') || '[]'); const emps = getEmployees();
  const todayRecs = att.filter(a => a.date === today); const ids = todayRecs.map(r => r.userId);
  const activeRecs = todayRecs.filter(r => !r.checkOut);
  const set = (id, val) => { const el = $(id); if (el) el.textContent = val; };
  set('presentCount', activeRecs.filter(r => r.status === 'present').length);
  set('lateCount', activeRecs.filter(r => r.status === 'late').length);
  set('absentCount', emps.filter(e => !ids.includes(e.id)).length);
}
function loadAttTable() {
  const tbody = $('attendanceTable'); if (!tbody) return;
  const today = new Date().toISOString().split('T')[0]; const att = JSON.parse(localStorage.getItem('attendance') || '[]'); const emps = getEmployees();
  const todayRecs = att.filter(a => a.date === today); tbody.innerHTML = '';
  if (!emps.length) { tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">No employees</td></tr>'; return; }
  emps.forEach(emp => {
    const rec = todayRecs.find(r => r.userId === emp.id); let st, cin, cout, hrs;
    if (rec) { cin = rec.checkIn || '-'; cout = rec.checkOut || '-'; hrs = rec.hours || '-';
      if (rec.checkOut) { st = '<span style="color:#6c757d;font-weight:bold;">CHECKED OUT</span>'; }
      else { const cl = rec.status === 'present' ? '#28a745' : '#f57c00'; st = `<span style="color:${cl};font-weight:bold;">${rec.status.toUpperCase()}</span>`; }
    } else { cin = cout = hrs = '-'; st = '<span style="color:#dc3545;font-weight:bold;">ABSENT</span>'; }
    const rmBtn = canManageEmployees() ? `<button type="button" onclick="removeEmployee(${emp.id})" style="color:#dc3545;"><i class="fas fa-user-minus"></i></button>` : '';
    tbody.innerHTML += `<tr><td><b>${emp.firstName} ${emp.lastName}</b></td><td>${roleDisp(emp.role)}</td><td>${cin}</td><td>${cout}</td><td>${st}</td><td>${hrs}</td><td>${rmBtn}</td></tr>`;
  });
}
function loadEmployeeHistory() {
  const eid = $('historyEmployee').value, date = $('historyDate').value, body = $('employeeHistory'); if (!body) return;
  if (!eid) { toast('Select employee', 'error'); return; }
  let recs = JSON.parse(localStorage.getItem('attendance') || '[]').filter(a => a.userId === parseInt(eid));
  if (date) recs = recs.filter(a => a.date === date);
  recs.sort((a,b) => new Date(b.date) - new Date(a.date)); recs = recs.slice(0,30);
  body.innerHTML = recs.length ? recs.map(r => `<tr><td>${r.date}</td><td>${r.checkIn || '-'}</td><td>${r.checkOut || '-'}</td><td style="color:${r.status === 'present' ? '#28a745' : '#f57c00'}">${r.status.toUpperCase()}</td><td>${r.hours || '-'}</td></tr>`).join('') : '<tr><td colspan="5" style="text-align:center;">No records</td></tr>';
}
function removeEmployee(eid) {
  if (!canManageEmployees()) return toast('Permission denied', 'error');
  if (confirm('Remove?')) {
    let users = JSON.parse(localStorage.getItem('users') || '[]');
    const emp = users.find(u => u.id === eid);
    users = users.filter(u => u.id !== eid);
    localStorage.setItem('users', JSON.stringify(users));
    logActivity('Employee removed: ' + (emp ? emp.firstName : 'Unknown'), currentUser().firstName);
    toast('Removed', 'success'); loadAttTable(); updateAttSummary(); populateEmpDrops();
  }
}
function openAddEmpModal() {
  if (!canManageEmployees()) return toast('Permission denied', 'error');
  const form = $('addEmployeeForm'); const modal = $('addEmployeeModal');
  if (form && modal) { form.reset(); modal.classList.add('show'); }
}
function closeAddEmpModal() { const modal = $('addEmployeeModal'); if (modal) modal.classList.remove('show'); }
function closeAddEmployeeModal() { closeAddEmpModal(); }

// ========== USERS ==========
function loadUsers() {
  if (!canManageUsers()) { location.href = 'dashboard.html'; return; }
  const tbody = $('usersTable'); if (!tbody) return;
  const users = JSON.parse(localStorage.getItem('users') || '[]'); const sa = JSON.parse(localStorage.getItem('superAdmin')); const cur = currentUser();
  tbody.innerHTML = '';
  if (sa) { const isMe = cur && cur.id === sa.id; tbody.innerHTML += `<tr style="background:#fff5f5"><td>#${sa.id}</td><td><b>${sa.firstName} ${sa.lastName}</b> <span style="background:#dc3545;color:#fff;padding:2px 8px;border-radius:10px;">👑 MASTER</span></td><td>${sa.email}</td><td>Super Admin</td><td>ACTIVE</td><td>${isMe ? 'You' : ''}</td></tr>`; }
  users.forEach(u => {
    const isMe = cur && cur.id === u.id; const isSA = u.role === 'superadmin'; let actions = '';
    if (!isMe) {
      actions += `<button onclick="toggleUserStatus(${u.id})"><i class="fas fa-power-off"></i></button>
                  <button onclick="changeUserRole(${u.id})"><i class="fas fa-user-edit"></i></button>`;
      if (isSuper()) {
        if (isSA) actions += `<button onclick="demoteSA(${u.id})" style="color:#dc3545;"><i class="fas fa-level-down-alt"></i></button>`;
        else if (u.role === 'admin') actions += `<button onclick="promoteToSA(${u.id})" style="color:#ffc107;"><i class="fas fa-crown"></i></button>`;
        const hasSO = u.permissions && u.permissions.includes('sales_only');
        actions += `<button onclick="toggleSalesOnly(${u.id})" style="color:${hasSO ? '#dc3545' : '#28a745'};"><i class="fas ${hasSO ? 'fa-lock' : 'fa-lock-open'}"></i></button>`;
        actions += `<button onclick="deleteUser(${u.id})" style="color:#dc3545;"><i class="fas fa-trash"></i></button>`;
      } else if (u.role !== 'superadmin') actions += `<button onclick="deleteUser(${u.id})" style="color:#dc3545;"><i class="fas fa-trash"></i></button>`;
    } else actions = '<span>You</span>';
    const saBadge = isSA ? ' <span style="background:#dc3545;color:#fff;padding:2px 6px;border-radius:10px;">SUPER</span>' : '';
    const soBadge = (u.permissions && u.permissions.includes('sales_only')) ? ' <span style="background:#ffc107;color:#333;padding:2px 6px;border-radius:10px;">Sales Only</span>' : '';
    tbody.innerHTML += `<tr><td>#${u.id}</td><td><b>${u.firstName} ${u.lastName}</b>${saBadge}${soBadge}</td><td>${u.email}</td><td>${roleDisp(u.role)}</td><td style="color:${u.status === 'active' ? '#28a745' : '#dc3545'}">${u.status.toUpperCase()}</td><td>${actions}</td></tr>`;
  });
}
function openAddUserModal() { if (!canManageUsers()) return; $('addUserForm').reset(); $('addUserModal').classList.add('show'); }
function closeAddUserModal() { $('addUserModal').classList.remove('show'); }
function toggleUserStatus(uid) {
  if (!canManageUsers()) return;
  const users = JSON.parse(localStorage.getItem('users') || '[]'); const u = users.find(x => x.id === uid);
  if (u) {
    u.status = u.status === 'active' ? 'inactive' : 'active';
    localStorage.setItem('users', JSON.stringify(users));
    logActivity(`User status changed: ${u.firstName} -> ${u.status}`, currentUser().firstName);
    toast('Status changed', 'success'); loadUsers();
  }
}
function changeUserRole(uid) {
  if (!canManageUsers()) return;
  const users = JSON.parse(localStorage.getItem('users') || '[]'); const u = users.find(x => x.id === uid);
  if (!u) return; if (u.role === 'superadmin' && !isSuper()) return toast('Only Super Admin', 'error');
  if (u.role === 'superadmin') return toast('Change role via Super Admin panel', 'info');
  const idx = ROLE_CYCLE.indexOf(u.role);
  const nRole = ROLE_CYCLE[(idx < 0 ? 0 : idx + 1) % ROLE_CYCLE.length];
  if (nRole === 'admin' && u.role !== 'admin' && !canAddAdmin()) return toast(`Max ${MAX_ADMINS} admins`, 'error');
  if (confirm(`Change to ${roleDisp(nRole)}?`)) {
    u.role = nRole; localStorage.setItem('users', JSON.stringify(users));
    logActivity(`Role changed: ${u.firstName} -> ${nRole}`, currentUser().firstName);
    toast('Role updated', 'success'); loadUsers();
  }
}
function deleteUser(uid) {
  if (!canManageUsers()) return;
  const cur = currentUser(); if (cur && cur.id === uid) return toast('Cannot delete self', 'error');
  if (confirm('Delete?')) {
    let users = JSON.parse(localStorage.getItem('users') || '[]');
    const u = users.find(x => x.id === uid);
    users = users.filter(u => u.id !== uid);
    localStorage.setItem('users', JSON.stringify(users));
    logActivity('User deleted: ' + (u ? u.firstName : 'Unknown'), currentUser().firstName);
    toast('Deleted', 'success'); loadUsers();
  }
}

// ========== REPORTS ==========
function loadReports() {
  if (isSalesOnly()) { location.href = 'stock.html'; return; }
  if (!canViewReports()) { location.href = 'dashboard.html'; return; }
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  const sales = JSON.parse(localStorage.getItem('salesHistory') || '[]');
  const set = (id,val) => { const el = $(id); if (el) el.textContent = val; };
  set('reportTotalProducts', prods.length);
  set('reportStockValue', fmt$(prods.reduce((s,p) => s + (Number(p.price) || 0) * (Number(p.quantity) || 0), 0)));
  set('reportLowStock', prods.filter(p => p.quantity > 0 && p.quantity <= p.lowStockAlert).length);
  set('reportTotalSales', sales.length);
  set('reportSalesRevenue', fmt$(sales.reduce((s, x) => s + (Number(x.total) || 0), 0)));
  const sum = $('stockSummary'); if (sum) {
    const cats = {}; prods.forEach(p => { if (!cats[p.category]) cats[p.category] = {c:0,v:0}; cats[p.category].c++; cats[p.category].v += p.price * p.quantity; });
    let h = '<table class="table"><thead><tr><th>Category</th><th>Items</th><th>Value</th></tr></thead><tbody>';
    for (const [k,d] of Object.entries(cats)) h += `<tr><td><b>${k}</b></td><td>${d.c}</td><td>${fmt$(d.v)}</td></tr>`;
    h += '</tbody></table>'; sum.innerHTML = h;
  }
  const salesSum = $('salesSummary'); if (salesSum) {
    if (!sales.length) {
      salesSum.innerHTML = '<p style="text-align:center;color:#666;padding:20px;">No sales recorded yet</p>';
    } else {
      const recent = sales.slice().reverse().slice(0, 15);
      let h = '<table class="table"><thead><tr><th>Date</th><th>Product</th><th>Qty</th><th>Total</th><th>Sold By</th></tr></thead><tbody>';
      recent.forEach(s => {
        h += `<tr><td>${new Date(s.ts).toLocaleString()}</td><td><b>${s.productName}</b></td><td>${s.quantity}</td><td>${fmt$(s.total)}</td><td>${s.soldBy}</td></tr>`;
      });
      h += '</tbody></table>'; salesSum.innerHTML = h;
    }
  }
  document.querySelectorAll('.reports-export-btn').forEach(btn => {
    btn.style.display = canExportData() ? 'inline-flex' : 'none';
  });
  const alertBtn = $('reportsLowStockBtn');
  if (alertBtn) alertBtn.style.display = (canViewReports() && canManageProducts()) ? 'inline-flex' : 'none';
}

// ========== SETTINGS & PERMISSIONS ==========
function loadSettings() {
  const u = currentUser(); if (!u) return;
  const div = $('profileInfo');
  const eff = getEffectivePermissions(u);
  if (div) {
    div.innerHTML = `${isSuper() ? '<p style="color:#dc3545;">👑 Master Super Admin</p>' : ''}
    <p><b>Name:</b> ${u.firstName} ${u.lastName}</p><p><b>Email:</b> ${u.email}</p>
    <p><b>Role:</b> <span class="role-pill ${roleBadgeClass(u.role)}">${roleDisp(u.role)}</span></p>
    <p style="margin-top:8px;color:#666;font-size:0.9em;">${isManager() ? 'Inventory & sales — no HR tools by default.' : ''}${isHR() ? 'Attendance & employees — no inventory by default.' : ''}</p>`;
  }
  const accessEl = $('myAccessList');
  if (accessEl) {
    const labels = ALL_PERMISSIONS.filter(p => p.id !== 'sales_only' && eff.includes(p.id)).map(p => p.label);
    accessEl.innerHTML = labels.length
      ? `<ul class="access-list">${labels.map(l => `<li><i class="fas fa-check"></i> ${l}</li>`).join('')}</ul>`
      : '<p style="color:#666;">No permissions assigned.</p>';
  }
  const s = getShopSettings();
  document.querySelectorAll('.sidebar-header span').forEach(el => { el.textContent = s.shopName || 'ShopPro'; });
  const shopCard = $('shopSettingsCard');
  if (shopCard) shopCard.style.display = canManageShop() ? 'block' : 'none';
  const shopNameEl = $('shopName'); if (shopNameEl) shopNameEl.value = s.shopName || 'ShopPro';
  const currencyEl = $('shopCurrency'); if (currencyEl) currencyEl.value = s.currency || '$';
  const emailEl = $('lowStockEmail'); if (emailEl) emailEl.value = s.lowStockEmail || '';
  const panel = $('permissionsPanel');
  if (panel) {
    if (isAdmin()) { panel.style.display = 'block'; renderPermissionsPanel(); }
    else { panel.style.display = 'none'; }
  }
  const adminTools = $('adminToolsPanel');
  if (adminTools) adminTools.style.display = isAdmin() ? 'block' : 'none';
}

function closeAllModals() {
  document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show'));
}

function saveShopSettingsForm(e) {
  if (e) e.preventDefault();
  if (!canManageShop()) return toast('Only admins can change shop settings', 'error');
  const shopName = ($('shopName')?.value || '').trim();
  const currency = ($('shopCurrency')?.value || '$').trim() || '$';
  const lowStockEmail = ($('lowStockEmail')?.value || '').trim();
  if (!shopName) return toast('Shop name is required', 'error');
  saveShopSettings({ shopName, currency, lowStockEmail, timezone: 'local' });
  document.querySelectorAll('.sidebar-header span').forEach(el => { el.textContent = shopName; });
  logActivity('Shop settings updated', currentUser()?.firstName);
  toast('Settings saved', 'success');
}

function renderPermissionsPanel() {
  const container = $('permissionsList'); if (!container) return;
  const allUsers = JSON.parse(localStorage.getItem('users') || '[]').map(normalizeUserPerms);
  const sa = JSON.parse(localStorage.getItem('superAdmin'));
  const cols = ALL_PERMISSIONS;
  let html = `<p class="perm-hint">Role defaults apply automatically. Check = granted · Role tag = included by role · Uncheck role default = denied.</p>`;
  html += `<div class="perm-table-wrap"><table class="perm-matrix"><thead><tr><th>User / Role</th>${cols.map(p => `<th title="${p.desc}">${p.label}</th>`).join('')}</tr></thead><tbody>`;
  if (sa) {
    html += `<tr class="perm-row-master"><td><b>${sa.firstName} ${sa.lastName}</b> <span class="role-pill badge-super">MASTER</span></td>`;
    cols.forEach(() => html += `<td class="perm-cell">✅</td>`);
    html += `</tr>`;
  }
  allUsers.forEach(user => {
    if (user.role === 'superadmin') return;
    normalizeUserPerms(user);
    const defaults = getRoleDefaults(user.role);
    const effective = getEffectivePermissions(user);
    const isSelf = currentUser() && currentUser().id === user.id;
    html += `<tr><td><b>${user.firstName} ${user.lastName}</b><br><span class="role-pill ${roleBadgeClass(user.role)}">${roleDisp(user.role)}</span>${isSelf ? ' <em>(you)</em>' : ''}</td>`;
    cols.forEach(perm => {
      const on = effective.includes(perm.id);
      const fromRole = defaults.includes(perm.id) && !(user.deniedPermissions || []).includes(perm.id);
      const title = fromRole ? 'Default for ' + roleDisp(user.role) : (on ? 'Extra grant' : 'Not granted');
      html += `<td class="perm-cell" title="${title}"><label class="permission-checkbox">
        <input type="checkbox" data-userid="${user.id}" data-permission="${perm.id}" ${on ? 'checked' : ''} onchange="updatePermission(this)">
        ${fromRole ? '<span class="perm-role-tag">R</span>' : ''}</label></td>`;
    });
    html += `</tr>`;
  });
  html += '</tbody></table></div>';
  html += `<div class="role-defaults-legend"><h4>Role defaults</h4>
    <p><span class="role-pill badge-manager">Manager</span> Sales, stock, products, reports, export</p>
    <p><span class="role-pill badge-hr">HR</span> Attendance, employees, reports (no inventory)</p>
    <p><span class="role-pill badge-sales">Sales</span> Record sales, view stock</p>
  </div>`;
  container.innerHTML = html;
}

function updatePermission(checkbox) {
  const userId = parseInt(checkbox.dataset.userid, 10);
  const permission = checkbox.dataset.permission;
  const isChecked = checkbox.checked;
  const users = JSON.parse(localStorage.getItem('users') || '[]');
  const user = users.find(u => u.id === userId);
  if (!user) return;
  normalizeUserPerms(user);
  const defaults = getRoleDefaults(user.role);
  if (defaults.includes(permission)) {
    if (isChecked) user.deniedPermissions = user.deniedPermissions.filter(p => p !== permission);
    else if (!user.deniedPermissions.includes(permission)) user.deniedPermissions.push(permission);
  } else {
    if (isChecked) {
      if (!user.permissions.includes(permission)) user.permissions.push(permission);
    } else {
      user.permissions = user.permissions.filter(p => p !== permission);
    }
  }
  if (permission === 'sales_only' && isChecked) {
    user.permissions = ['sales_only'];
    user.deniedPermissions = [];
  } else if (permission === 'sales_only' && !isChecked) {
    user.permissions = user.permissions.filter(p => p !== 'sales_only');
  }
  localStorage.setItem('users', JSON.stringify(users));
  const cur = currentUser();
  if (cur && cur.id === userId) {
    cur.permissions = [...user.permissions];
    cur.deniedPermissions = [...user.deniedPermissions];
    cur.effectivePermissions = getEffectivePermissions(cur);
    localStorage.setItem('currentUser', JSON.stringify(cur));
  }
  logActivity(`Permission "${permission}" ${isChecked ? 'enabled' : 'disabled'} for ${user.firstName}`, currentUser()?.firstName);
  toast(`Updated ${user.firstName}`, 'success');
  renderPermissionsPanel();
}

// Change password
const cpForm = $('changePasswordForm');
if (cpForm) cpForm.addEventListener('submit', e => {
  e.preventDefault();
  const curPw = $('currentPassword').value, newPw = $('newPassword').value, conf = $('confirmNewPassword').value;
  const u = currentUser();
  if (isSuper()) {
    const sa = JSON.parse(localStorage.getItem('superAdmin'));
    if (curPw !== sa.password) return toast('Wrong password', 'error');
    if (newPw.length < 8) return toast('Min 8 chars', 'error');
    if (newPw !== conf) return toast('Mismatch', 'error');
    sa.password = newPw; localStorage.setItem('superAdmin', JSON.stringify(sa));
  } else {
    const users = JSON.parse(localStorage.getItem('users') || '[]'); const fu = users.find(x => x.id === u.id);
    if (!fu || curPw !== fu.password) return toast('Wrong password', 'error');
    if (newPw.length < 8) return toast('Min 8 chars', 'error');
    if (newPw !== conf) return toast('Mismatch', 'error');
    fu.password = newPw; localStorage.setItem('users', JSON.stringify(users));
  }
  logActivity('Password changed', currentUser().firstName);
  toast('Password updated', 'success'); cpForm.reset();
});

// ========== DARK MODE ==========
function setDarkMode(enabled) {
  const method = enabled ? 'add' : 'remove';
  document.documentElement.classList[method]('dark-mode');
  if (document.body) document.body.classList[method]('dark-mode');
  localStorage.setItem('darkMode', enabled ? 'enabled' : 'disabled');
  document.querySelectorAll('#darkModeIcon').forEach(icon => {
    icon.className = enabled ? 'fas fa-sun' : 'fas fa-moon';
  });
}
function toggleDarkMode() {
  setDarkMode(!document.documentElement.classList.contains('dark-mode'));
}
function applySavedDarkMode() {
  setDarkMode(localStorage.getItem('darkMode') === 'enabled');
}

// ========== CSV IMPORT ==========
function parseCSVLine(line) {
  const result = [];
  let cur = '', inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === ',' && !inQuotes) { result.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  result.push(cur.trim());
  return result.map(v => v.replace(/^"|"$/g, ''));
}
function openCSVImport() {
  if (!canManageProducts()) return toast('Permission denied', 'error');
  const input = $('csvFileInput');
  if (input) { input.value = ''; input.click(); }
}
function handleCSVImport(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const lines = (e.target.result || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) return toast('CSV must have a header and at least one row', 'error');
      const prods = JSON.parse(localStorage.getItem('products') || '[]');
      let added = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCSVLine(lines[i]);
        if (cols.length < 4) continue;
        const name = cols[1] || cols[0];
        const category = cols[2] || 'General';
        const price = parseFloat(cols[3]);
        const quantity = parseInt(cols[4], 10);
        if (!name || isNaN(price) || isNaN(quantity)) continue;
        prods.push({
          id: Date.now() + i,
          name,
          category,
          price,
          quantity,
          lowStockAlert: parseInt(cols[5], 10) || 10,
          desc: cols[6] || ''
        });
        added++;
      }
      if (!added) return toast('No valid rows found in CSV', 'error');
      localStorage.setItem('products', JSON.stringify(prods));
      logActivity(`Imported ${added} products from CSV`, currentUser()?.firstName);
      toast(`Imported ${added} product(s)`, 'success');
      loadProducts();
    } catch (err) {
      console.error(err);
      toast('Failed to parse CSV file', 'error');
    }
    event.target.value = '';
  };
  reader.readAsText(file);
}

// ========== ACTIVITY LOG PAGE ==========
function loadLogs() {
  const logs = JSON.parse(localStorage.getItem('activityLog') || '[]');
  const table = $('logsTable');
  const tbody = table ? table.querySelector('tbody') : null;
  if (!tbody) return;
  tbody.innerHTML = '';
  if (logs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;padding:30px;">No activity recorded yet</td></tr>';
    return;
  }
  logs.reverse().forEach(log => {
    tbody.innerHTML += `<tr><td>${new Date(log.timestamp).toLocaleString()}</td><td><b>${log.user}</b></td><td>${log.action}</td></tr>`;
  });
}
function clearActivityLog() {
  if (!canViewActivityLog() || !isAdmin()) return toast('Only admins', 'error');
  if (!confirm('Clear entire activity log?')) return;
  localStorage.setItem('activityLog', '[]');
  logActivity('Activity log cleared', currentUser().firstName);
  toast('Activity log cleared', 'success'); loadLogs();
}

// ========== CSV EXPORT ==========
function downloadCSV(filename, data) {
  const blob = new Blob([data], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
function exportProductsCSV() {
  if (!canExportData()) return toast('Permission denied', 'error');
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  let csv = 'ID,Name,Category,Price,Quantity,LowStockAlert,Description\n';
  prods.forEach(p => { csv += `${p.id},"${p.name}","${p.category}",${p.price},${p.quantity},${p.lowStockAlert || 10},"${p.desc || ''}"\n`; });
  downloadCSV('products.csv', csv); toast('Products exported', 'success');
}
function exportSalesCSV() {
  if (!canExportData()) return toast('Permission denied', 'error');
  const sales = JSON.parse(localStorage.getItem('salesHistory') || '[]');
  let csv = 'ID,Timestamp,Product,Quantity,UnitPrice,Total,Customer,SoldBy\n';
  sales.forEach(s => { csv += `${s.id},"${new Date(s.ts).toLocaleString()}","${s.productName}",${s.quantity},${s.unitPrice},${s.total},"${s.customer || ''}","${s.soldBy}"\n`; });
  downloadCSV('sales_history.csv', csv); toast('Sales exported', 'success');
}

// ========== LOW STOCK EMAIL ALERT ==========
function lowStockEmailAlert() {
  const prods = JSON.parse(localStorage.getItem('products') || '[]');
  const low = prods.filter(p => p.quantity > 0 && p.quantity <= p.lowStockAlert);
  if (low.length === 0) return toast('No low stock items', 'info');
  const shop = getShopSettings();
  const subject = encodeURIComponent(`Low Stock Alert - ${shop.shopName || 'ShopPro'}`);
  const body = encodeURIComponent('The following products are low on stock:\n\n' + low.map(p => `- ${p.name} (Qty: ${p.quantity})`).join('\n'));
  const to = shop.lowStockEmail ? encodeURIComponent(shop.lowStockEmail) : '';
  window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
}

// ========== REINITIALIZE SYSTEM ==========
function reinitializeSystem() {
  if (!isAdmin()) return toast('Only admins', 'error');
  if (!confirm('This will reset all data to defaults. Continue?')) return;
  const sa = JSON.parse(localStorage.getItem('superAdmin'));
  const cur = currentUser();
  const darkMode = localStorage.getItem('darkMode');
  const shopSettings = localStorage.getItem('shopSettings');
  localStorage.clear();
  if (sa) localStorage.setItem('superAdmin', JSON.stringify(sa));
  if (darkMode) localStorage.setItem('darkMode', darkMode);
  if (shopSettings) localStorage.setItem('shopSettings', shopSettings);
  initData();
  if (cur) {
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const stillExists = users.find(u => u.id === cur.id);
    if (stillExists) localStorage.setItem('currentUser', JSON.stringify(stillExists));
  }
  logActivity('System reinitialized', cur?.firstName || 'System');
  toast('System reinitialized', 'success'); setTimeout(() => location.reload(), 1000);
}

// ========== INIT & ROUTING ==========
document.addEventListener('DOMContentLoaded', () => {
  try {
    initData();
    migrateStoredUsers();
    const page = location.pathname.split('/').pop();
    
    if (!['index.html', 'login.html', 'register.html', ''].includes(page)) {
      const u = checkAuth(); if (!u) return;
      syncCurrentUserPermissions();
      if (isSalesOnly() && page !== 'stock.html') { location.href = 'stock.html'; return; }
      if (page === 'stock.html' && !canViewStock() && !canSell()) { location.href = 'dashboard.html'; return; }
      if (page === 'users.html' && !canManageUsers()) { location.href = 'dashboard.html'; return; }
      if (page === 'attendance.html' && !canViewAttendance()) { location.href = 'dashboard.html'; return; }
      if (page === 'reports.html' && !canViewReports()) { location.href = 'dashboard.html'; return; }
      if (page === 'logs.html' && !canViewActivityLog()) { location.href = 'dashboard.html'; return; }
    }
    
    // Sidebar link visibility
    try {
      const userLinks = {
        'stock.html': canViewStock() || canSell(),
        'users.html': canManageUsers(),
        'attendance.html': canViewAttendance(),
        'reports.html': canViewReports(),
        'settings.html': true,
        'logs.html': canViewActivityLog()
      };
      Object.entries(userLinks).forEach(([href, allowed]) => {
        const link = document.querySelector(`a[href="${href}"]`);
        if (link && !allowed) link.style.display = 'none';
      });
    } catch(e) { console.error('Sidebar visibility error:', e); }

    applySavedDarkMode();
    applyShopBranding();

    const shopForm = $('shopSettingsForm');
    if (shopForm) shopForm.addEventListener('submit', saveShopSettingsForm);

    // Filter listeners
    try {
      const searchInput = $('searchProduct'); if (searchInput) searchInput.addEventListener('input', loadProducts);
      const catFilter = $('filterCategory'); if (catFilter) catFilter.addEventListener('change', loadProducts);
      const stkFilter = $('filterStock'); if (stkFilter) stkFilter.addEventListener('change', loadProducts);
      const sellProd = $('sellProduct'); if (sellProd) sellProd.addEventListener('change', updateProductInfo);
    } catch(e) { console.error('Filter listeners error:', e); }

    // Page routing
    switch (page) {
      case 'dashboard.html': loadDashboard(); break;
      case 'stock.html': loadProducts(); break;
      case 'attendance.html': loadAttendancePage(); try { if ($('historyDate')) $('historyDate').value = new Date().toISOString().split('T')[0]; } catch(e) {} break;
      case 'users.html': loadUsers(); break;
      case 'reports.html': loadReports(); break;
      case 'settings.html': loadSettings(); break;
      case 'logs.html': loadLogs(); break;
    }

    // Add Employee form listener
    const addEmpForm = $('addEmployeeForm');
    if (addEmpForm) {
      addEmpForm.addEventListener('submit', e => {
        e.preventDefault();
        if (!canManageEmployees()) return toast('Permission denied', 'error');
        const fn = ($('empFirstName')?.value || '').trim(),
              ln = ($('empLastName')?.value || '').trim(),
              email = ($('empEmail')?.value || '').trim(),
              role = ($('empRole')?.value || ''),
              pw = ($('empPassword')?.value || '');
        if (!fn || !ln || !email || !role || !pw) return toast('Fill all fields', 'error');
        if (['admin', 'superadmin'].includes(role)) return toast('Cannot add admin accounts here', 'error');
        const users = JSON.parse(localStorage.getItem('users') || '[]');
        if (users.find(u => u.email === email)) return toast('Email already exists', 'error');
        users.push({ id: Date.now(), firstName: fn, lastName: ln, email, password: pw, role, status: 'active', permissions: [], deniedPermissions: [] });
        localStorage.setItem('users', JSON.stringify(users));
        logActivity('Employee added: ' + fn + ' ' + ln, currentUser().firstName);
        toast('Employee added', 'success');
        addEmpForm.reset();
        closeAddEmpModal();
        loadAttTable();
        updateAttSummary();
        populateEmpDrops();
      });
    }

    // Add User form listener
    const addUserForm = $('addUserForm');
    if (addUserForm) {
      addUserForm.addEventListener('submit', e => {
        e.preventDefault();
        if (!canManageUsers()) return;
        const role = $('newUserRole').value;
        if (role === 'admin' && !canAddAdmin()) return toast(`Max ${MAX_ADMINS} admins`, 'error');
        const fn = $('newUserFirstName').value.trim(),
              ln = $('newUserLastName').value.trim(),
              email = $('newUserEmail').value.trim(),
              pw = $('newUserPassword').value;
        if (!fn || !ln || !email || !role || !pw) return toast('Fill fields', 'error');
        const users = JSON.parse(localStorage.getItem('users') || '[]');
        if (users.find(u => u.email === email)) return toast('Email exists', 'error');
        users.push({ id: Date.now(), firstName: fn, lastName: ln, email, password: pw, role, status: 'active', permissions: [], deniedPermissions: [] });
        localStorage.setItem('users', JSON.stringify(users));
        logActivity('User added: ' + fn + ' ' + ln, currentUser().firstName);
        toast('User added', 'success');
        addUserForm.reset();
        closeAddUserModal();
        loadUsers();
      });
    }

  } catch(e) {
    console.error('Initialization error:', e);
    toast('System error - please refresh', 'error');
  }
});

// Expose handlers for inline onclick attributes
const globalFns = {
  toggleDarkMode, toggleSidebar, logout, openProductModal, closeProductModal,
  editProduct, deleteProduct, adjustStock, openSellModal, closeSellModal, openSellProduct,
  openCategoryModal, closeCategoryModal, addCategoryFromInput, editCategory, deleteCategory,
  clearSalesHistory, openCSVImport, handleCSVImport, checkIn, checkOut, loadEmployeeHistory,
  clearEmployeeHistory, openAddEmpModal, closeAddEmpModal, closeAddEmployeeModal, removeEmployee,
  openAddUserModal, closeAddUserModal, toggleUserStatus, changeUserRole, deleteUser,
  promoteToSA, demoteSA, toggleSalesOnly, resetToDemo, clearAllData, exportProductsCSV,
  exportSalesCSV, lowStockEmailAlert, reinitializeSystem, clearActivityLog, updatePermission,
  saveShopSettingsForm, closeAllModals
};
Object.entries(globalFns).forEach(([name, fn]) => { window[name] = fn; });

console.log(`✅ ShopPro v${APP_VERSION} — permissions ready`);

