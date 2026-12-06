const { readJsonSafe, writeJsonSafe } = require('../utils/runtime');
const catalogService = require('./catalog');

const PLAN_USAGE_FILE = 'plan_usage.json';
const PLAN_REQUESTS_FILE = 'plan_requests.json';

const DEFAULT_SAAS_BANK = {
  bankCode: 'MB',
  accountNumber: '0876637806',
  accountName: 'VUONG GIA'
};

const SAAS_PLANS = {
  starter: {
    id: 'starter',
    name: 'Starter',
    badge: 'Phễu Học đường',
    priceMonthly: 0,
    priceLabel: '0 đ',
    periodLabel: 'Miễn phí vĩnh viễn',
    platformFeePct: 1.5,
    aiDailyLimit: 5,
    productLimit: 20,
    ctvLimit: 0,
    recommended: false,
    description: 'Dành cho Học sinh – Sinh viên bắt đầu làm CTV Affiliate 0 đồng vốn.',
    features: [
      'Ngưỡng tham khảo 5 bài viết AI / ngày',
      'Quản lý tối đa 20 sản phẩm trong Kho hàng',
      'Trang Link Bio /u/:username & Shortlink /r/:code',
      'Chia sẻ 1,5% phí nền tảng trên hoa hồng phát sinh'
    ]
  },
  pro: {
    id: 'pro',
    name: 'Pro Seller',
    badge: 'Trọng tâm · 54% khảo sát',
    priceMonthly: 199000,
    priceLabel: '199.000 đ',
    periodLabel: '/ tháng',
    platformFeePct: 0,
    aiDailyLimit: null,
    productLimit: 300,
    ctvLimit: 5,
    recommended: true,
    description: 'Khớp với 54% người bán hàng đa kênh trong khảo sát thực tế N = 10.920.',
    features: [
      'Không giới hạn AI Copywriter 5 kênh (FB, IG, TikTok, Zalo, Shopee)',
      'Quản lý tối đa 300 sản phẩm & bóc tách URL tự động',
      'Shortlink /r/:code & Trang Bio cá nhân chuyên nghiệp',
      'Đối soát đơn thật CSV/XLSX, Webhook POS & VietQR Napas'
    ]
  },
  team: {
    id: 'team',
    name: 'Team / SMEs',
    badge: 'Quy mô vừa · 16% khảo sát',
    priceMonthly: 499000,
    priceLabel: '499.000 đ',
    periodLabel: '/ tháng',
    platformFeePct: 0,
    aiDailyLimit: null,
    productLimit: null,
    ctvLimit: null,
    recommended: false,
    description: 'Giải pháp cho Chủ shop vừa & nhỏ vận hành mạng lưới nhiều Cộng tác viên.',
    features: [
      'Không giới hạn bài viết AI & kho sản phẩm đa ngành',
      'Phân quyền đa tài khoản CTV (/join/:shopCode)',
      'Kết nối API đẩy hàng tự động & Webhook POS thời gian thực',
      'Bảng xếp hạng & chi trả hoa hồng hàng loạt cho đội ngũ CTV'
    ]
  }
};

const VALID_PLAN_IDS = new Set(Object.keys(SAAS_PLANS));

function normalizePlanTier(tier, role = '') {
  const clean = String(tier || '').trim().toLowerCase();
  if (VALID_PLAN_IDS.has(clean)) return clean;
  if (role === 'superadmin') return 'team';
  return 'starter';
}

function listPlans() {
  return Object.values(SAAS_PLANS);
}

function getTodayKey() {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function readUsageMap() {
  const raw = readJsonSafe(PLAN_USAGE_FILE, {});
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function writeUsageMap(map) {
  writeJsonSafe(PLAN_USAGE_FILE, map && typeof map === 'object' ? map : {});
}

function getAiUsedToday(username) {
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser) return 0;
  const usageMap = readUsageMap();
  const entry = usageMap[cleanUser];
  const today = getTodayKey();
  if (!entry || entry.date !== today) return 0;
  return Math.max(0, Number(entry.aiCount) || 0);
}

function recordAiUsage(username, count = 1) {
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser) return 0;
  const usageMap = readUsageMap();
  const today = getTodayKey();
  const prev = usageMap[cleanUser];
  const prevCount = prev && prev.date === today ? Math.max(0, Number(prev.aiCount) || 0) : 0;
  const nextCount = prevCount + Math.max(1, Number(count) || 1);
  usageMap[cleanUser] = {
    date: today,
    aiCount: nextCount,
    updatedAt: new Date().toISOString()
  };
  writeUsageMap(usageMap);
  return nextCount;
}

function resolveSaasBankConfig(globalSettings = {}) {
  const bankCode = String(globalSettings.saasBankCode || DEFAULT_SAAS_BANK.bankCode).trim().toUpperCase() || 'MB';
  const accountNumber = String(globalSettings.saasBankAccount || DEFAULT_SAAS_BANK.accountNumber).replace(/\s+/g, '') || DEFAULT_SAAS_BANK.accountNumber;
  const accountName = String(globalSettings.saasBankName || DEFAULT_SAAS_BANK.accountName).trim().toUpperCase() || 'VUONG GIA';
  return { bankCode, accountNumber, accountName };
}

function buildSaaSVietQrUrl({ bankCode, accountNumber, accountName, amount, username, targetPlan }) {
  const cleanBank = encodeURIComponent(String(bankCode || 'MB').trim().toUpperCase());
  const cleanAcc = encodeURIComponent(String(accountNumber || DEFAULT_SAAS_BANK.accountNumber).replace(/\s+/g, ''));
  const cleanName = encodeURIComponent(String(accountName || DEFAULT_SAAS_BANK.accountName).trim().toUpperCase());
  const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleanUser = String(username || 'USER').trim().toUpperCase().replace(/[^A-Z0-9_.-]/g, '');
  const cleanPlan = String(targetPlan || 'PRO').trim().toUpperCase();
  const addInfo = encodeURIComponent(`AUTOBIZ ${cleanPlan} ${cleanUser}`);
  return `https://img.vietqr.io/image/${cleanBank}-${cleanAcc}-compact2.png?amount=${cleanAmount}&addInfo=${addInfo}&accountName=${cleanName}`;
}

function getQuotaSummary(user, { ctvCount = 0 } = {}) {
  const planId = normalizePlanTier(user?.planTier, user?.role);
  const plan = SAAS_PLANS[planId];
  const username = String(user?.username || '').trim().toLowerCase();
  const aiToday = getAiUsedToday(username);

  const products = catalogService.listProducts({
    owner: user?.username || null,
    role: user?.role || 'ctv',
    persona: user?.persona || null,
    shopOwner: user?.shopOwner || null
  });
  const productCount = Array.isArray(products) ? products.length : 0;

  const softWarnings = [];
  if (plan.aiDailyLimit !== null && aiToday > plan.aiDailyLimit) {
    softWarnings.push(`Đã dùng ${aiToday}/${plan.aiDailyLimit} bài AI hôm nay (chế độ thi vẫn mở, không chặn thao tác).`);
  }
  if (plan.productLimit !== null && productCount > plan.productLimit) {
    softWarnings.push(`Kho hàng đang có ${productCount}/${plan.productLimit} sản phẩm theo ngưỡng gói ${plan.name}.`);
  }

  return {
    planId: plan.id,
    planName: plan.name,
    priceMonthly: plan.priceMonthly,
    priceLabel: plan.priceLabel,
    platformFeePct: plan.platformFeePct,
    aiToday,
    aiDailyLimit: plan.aiDailyLimit,
    productCount,
    productLimit: plan.productLimit,
    ctvCount: Math.max(0, Number(ctvCount) || 0),
    ctvLimit: plan.ctvLimit,
    softLimitExceeded: softWarnings.length > 0,
    softWarnings,
    mode: 'soft_limit'
  };
}

function readPlanRequests() {
  const list = readJsonSafe(PLAN_REQUESTS_FILE, []);
  return Array.isArray(list) ? list : [];
}

function writePlanRequests(list) {
  writeJsonSafe(PLAN_REQUESTS_FILE, Array.isArray(list) ? list : []);
}

function createPlanUpgradeRequest(user, { targetPlan, note = '' } = {}, globalSettings = {}) {
  const cleanTarget = String(targetPlan || '').trim().toLowerCase();
  if (!VALID_PLAN_IDS.has(cleanTarget) || cleanTarget === 'starter') {
    throw new Error('Vui lòng chọn gói trả phí hợp lệ (Pro Seller 199k hoặc Team SMEs 499k).');
  }
  const plan = SAAS_PLANS[cleanTarget];
  const bankConfig = resolveSaasBankConfig(globalSettings);
  const username = String(user?.username || '').trim().toLowerCase();

  const existing = readPlanRequests();
  const vietQrUrl = buildSaaSVietQrUrl({
    ...bankConfig,
    amount: plan.priceMonthly,
    username,
    targetPlan: plan.id
  });

  const entry = {
    id: `PLAN-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    username,
    displayName: user?.displayName || username,
    currentPlan: normalizePlanTier(user?.planTier, user?.role),
    targetPlan: plan.id,
    targetPlanName: plan.name,
    amount: plan.priceMonthly,
    bankCode: bankConfig.bankCode,
    accountNumber: bankConfig.accountNumber,
    accountName: bankConfig.accountName,
    vietQrUrl,
    note: String(note || '').trim().slice(0, 200),
    status: 'pending',
    createdAt: new Date().toISOString(),
    processedAt: null,
    processedBy: null
  };

  existing.unshift(entry);
  writePlanRequests(existing.slice(0, 200));
  return entry;
}

function listPlanRequestsForActor(actorUser) {
  const all = readPlanRequests();
  if (actorUser?.role === 'superadmin') {
    return all;
  }
  const uname = String(actorUser?.username || '').trim().toLowerCase();
  return all.filter((r) => String(r.username || '').toLowerCase() === uname);
}

function updatePlanRequestStatus(id, { status } = {}, actorUser) {
  if (actorUser?.role !== 'superadmin') {
    const err = new Error('Chỉ Admin Tổng mới có quyền duyệt yêu cầu nâng cấp gói SaaS.');
    err.statusCode = 403;
    throw err;
  }
  const validStatuses = new Set(['approved', 'rejected']);
  if (!validStatuses.has(status)) {
    throw new Error('Trạng thái duyệt không hợp lệ (approved hoặc rejected).');
  }

  const all = readPlanRequests();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;

  const current = all[idx];
  if (current.status === 'approved' && status !== 'approved') {
    const err = new Error('Không thể đảo ngược yêu cầu nâng cấp đã duyệt.');
    err.statusCode = 400;
    throw err;
  }

  const updated = {
    ...current,
    status,
    processedAt: new Date().toISOString(),
    processedBy: actorUser?.username || 'superadmin'
  };
  all[idx] = updated;
  writePlanRequests(all);
  return updated;
}

function purgeUserPlanData(username) {
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser) return;
  const usageMap = readUsageMap();
  if (usageMap[cleanUser] !== undefined) {
    delete usageMap[cleanUser];
    writeUsageMap(usageMap);
  }
  const reqs = readPlanRequests();
  const nextReqs = reqs.filter((r) => !(String(r.username || '').toLowerCase() === cleanUser && r.status === 'pending'));
  if (nextReqs.length !== reqs.length) {
    writePlanRequests(nextReqs);
  }
}

module.exports = {
  DEFAULT_SAAS_BANK,
  SAAS_PLANS,
  VALID_PLAN_IDS,
  normalizePlanTier,
  listPlans,
  getAiUsedToday,
  recordAiUsage,
  resolveSaasBankConfig,
  buildSaaSVietQrUrl,
  getQuotaSummary,
  createPlanUpgradeRequest,
  listPlanRequestsForActor,
  updatePlanRequestStatus,
  purgeUserPlanData
};
