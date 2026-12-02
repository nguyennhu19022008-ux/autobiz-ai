const { readJsonSafe, writeJsonSafe } = require('../utils/runtime');

const PRODUCTS_FILENAME = 'products.json';

const PROHIBITED_KEYWORDS = [
  'thuoc la dien tu', 'vape', 'pod chill', 'iqos', 'shisha',
  'co bac', 'ca do', 'tai xiu', 'lo de', 'nha cai',
  'ruou manh', 'ruou ngoai', 'bia lon', 'do uong co con',
  'ma tuy', 'chat kich thich', 'bong cuoi', 'khi cuoi'
];

function stripVietnamese(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function assertProductContentAllowed(...parts) {
  const combined = stripVietnamese(parts.filter(Boolean).join(' '));
  if (!combined) return;
  for (const kw of PROHIBITED_KEYWORDS) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (re.test(combined)) {
      throw new Error('Nội dung sản phẩm vi phạm Quy chế kiểm duyệt (mặt hàng cấm đối với học sinh/sinh viên theo Phụ lục 6).');
    }
  }
}

function readProducts() {
  return readJsonSafe(PRODUCTS_FILENAME, []);
}

function writeProducts(products) {
  writeJsonSafe(PRODUCTS_FILENAME, products);
}

/**
 * List products with optional category, search query, and multi-tenant owner filters
 */
function listProducts({ category = 'all', search = '', owner = null, role = 'superadmin', persona = null, shopOwner = null } = {}) {
  let items = readProducts();

  if (role && role !== 'superadmin' && owner) {
    const cleanOwner = String(owner).trim().toLowerCase();
    const cleanShopOwner = String(shopOwner || '').trim().toLowerCase();
    if (role === 'ctv' && persona === 'independent_affiliate') {
      items = items.filter((p) => String(p.owner || '').toLowerCase() === cleanOwner);
    } else if (role === 'ctv') {
      // CTV thuộc shop xem kho hàng của đúng Chủ shop đã mời (shopOwner)
      items = items.filter((p) => {
        const pOwner = String(p.owner || '').toLowerCase();
        if (cleanShopOwner && cleanShopOwner !== 'admin' && cleanShopOwner !== 'superadmin') {
          return pOwner === cleanShopOwner || pOwner === cleanOwner;
        }
        return !pOwner || pOwner === 'admin' || pOwner === 'superadmin' || pOwner === cleanOwner;
      });
    } else if (role === 'shop_owner') {
      if (cleanOwner === 'admin') {
        items = items.filter((p) => {
          const pOwner = String(p.owner || '').toLowerCase();
          return !pOwner || pOwner === 'admin' || pOwner === 'superadmin';
        });
      } else {
        items = items.filter((p) => String(p.owner || '').toLowerCase() === cleanOwner);
      }
    }
  }

  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (search && search.trim() !== '') {
    const q = search.trim().toLowerCase();
    items = items.filter((p) =>
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.sku || '').toLowerCase().includes(q) ||
      (Array.isArray(p.specs) && p.specs.some((s) => String(s).toLowerCase().includes(q)))
    );
  }
  return items;
}

function getProductById(id) {
  return readProducts().find((p) => p.id === id || p.sku === id) || null;
}

function createProduct(payload) {
  const products = readProducts();
  const sku = String(payload.sku || `SP${String(products.length + 1).padStart(2, '0')}`).toUpperCase().trim();
  const id = `prod_${sku.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString().slice(-4)}`;
  const cleanName = String(payload.name || 'Sản phẩm mới').trim();
  const cleanSpecs = Array.isArray(payload.specs)
    ? payload.specs.filter(Boolean)
    : String(payload.specs || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
  const cleanBaseUrl = String(payload.affiliate_base_url || '').trim();
  if (cleanBaseUrl && !/^https?:\/\//i.test(cleanBaseUrl)) {
    throw new Error('Link sản phẩm gốc phải bắt đầu bằng http:// hoặc https://.');
  }
  assertProductContentAllowed(cleanName, cleanSpecs.join(' '), cleanBaseUrl);

  const newProduct = {
    id,
    sku,
    name: cleanName,
    category: payload.category || 'accessories',
    price_retail: Number(payload.price_retail) || 0,
    commission_rate: (payload.commission_rate !== undefined && payload.commission_rate !== '') ? Number(payload.commission_rate) : 10,
    affiliate_base_url: cleanBaseUrl,
    images: Array.isArray(payload.images)
      ? payload.images.map((img) => (typeof img === 'string' ? img.trim() : (img?.url || ''))).filter((u) => /^https?:\/\//i.test(u)).slice(0, 8)
      : [],
    specs: cleanSpecs,
    status: payload.status || 'active',
    owner: payload.owner || 'admin',
    created_at: new Date().toISOString()
  };

  products.unshift(newProduct);
  writeProducts(products);
  return newProduct;
}

function updateProduct(id, payload = {}) {
  const products = readProducts();
  const idx = products.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const existing = products[idx];
  const nextName = payload.name !== undefined ? String(payload.name || '').trim() || existing.name : existing.name;
  const nextBaseUrl = payload.affiliate_base_url !== undefined ? String(payload.affiliate_base_url || '').trim() : existing.affiliate_base_url;
  if (nextBaseUrl && !/^https?:\/\//i.test(nextBaseUrl)) {
    throw new Error('Link sản phẩm gốc phải bắt đầu bằng http:// hoặc https://.');
  }
  const nextSpecs = payload.specs !== undefined
    ? (Array.isArray(payload.specs)
      ? payload.specs.filter(Boolean)
      : String(payload.specs || '').split('\n').map((s) => s.trim()).filter(Boolean))
    : existing.specs;
  assertProductContentAllowed(nextName, Array.isArray(nextSpecs) ? nextSpecs.join(' ') : '', nextBaseUrl);

  const nextImages = payload.images !== undefined
    ? (Array.isArray(payload.images)
      ? payload.images.map((img) => (typeof img === 'string' ? img.trim() : (img?.url || ''))).filter((u) => /^https?:\/\//i.test(u)).slice(0, 8)
      : existing.images)
    : existing.images;

  const updated = {
    ...existing,
    sku: payload.sku !== undefined ? String(payload.sku).toUpperCase().trim() || existing.sku : existing.sku,
    name: nextName,
    category: payload.category !== undefined ? String(payload.category || existing.category) : existing.category,
    price_retail: payload.price_retail !== undefined ? Number(payload.price_retail) : existing.price_retail,
    commission_rate: payload.commission_rate !== undefined ? Number(payload.commission_rate) : existing.commission_rate,
    affiliate_base_url: nextBaseUrl,
    images: nextImages,
    specs: nextSpecs,
    status: payload.status !== undefined ? String(payload.status) : existing.status,
    id: existing.id,
    owner: existing.owner,
    updated_at: new Date().toISOString()
  };
  products[idx] = updated;
  writeProducts(products);
  return updated;
}

function deleteProduct(id) {
  const products = readProducts();
  const next = products.filter((p) => p.id !== id);
  if (next.length === products.length) return false;
  writeProducts(next);
  return true;
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  assertProductContentAllowed
};
