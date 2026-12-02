/**
 * AUTOBIZ AI COLLECTOR v2.0 — BACKGROUND SERVICE WORKER (MV3)
 * Xử lý đồng bộ sản phẩm đa ngành hàng và tạo link Affiliate từ Content Script về Server
 */

chrome.runtime.onInstalled.addListener(() => {
  console.log('[AutoBiz AI Collector] Background Service Worker v2.0 đã sẵn sàng.');
});

const DEFAULT_SERVER_URL = 'https://autobiz-ai-seven.vercel.app';
const ALLOWED_SERVER_HOSTS = new Set([
  'autobiz-ai-seven.vercel.app',
  'localhost',
  '127.0.0.1'
]);

function resolveAllowedServerUrl(rawUrl) {
  const candidate = String(rawUrl || DEFAULT_SERVER_URL).trim().replace(/\/$/, '');
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && ALLOWED_SERVER_HOSTS.has(parsed.hostname)) {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch (_) {
    // Fall back to default production server
  }
  return DEFAULT_SERVER_URL;
}

function getAuthToken(requestToken) {
  if (typeof requestToken === 'string' && requestToken.trim()) {
    return Promise.resolve(requestToken.trim());
  }
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.get(['authToken'], (res) => {
        resolve(typeof res?.authToken === 'string' ? res.authToken.trim() : '');
      });
    } else {
      resolve('');
    }
  });
}

async function postAuthedJson(endpointPath, request) {
  const serverUrl = resolveAllowedServerUrl(request.serverUrl);
  const token = await getAuthToken(request.authToken);
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${serverUrl}${endpointPath}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(request.payload || {})
  });
  const json = await res.json().catch(() => ({
    success: false,
    error: `Máy chủ trả về HTTP ${res.status} (không phải JSON hợp lệ)`
  }));
  return {
    success: Boolean(res.ok && json && json.success),
    status: res.status,
    data: json,
    error: (!res.ok || !json?.success) ? (json?.error || `HTTP ${res.status}`) : undefined
  };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 1. Lưu nhanh sản phẩm đa ngành từ trang web / Zalo về Kho hàng (/api/products)
  if (request.action === 'pushProductToCatalog') {
    postAuthedJson('/api/products', request)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // 2. Đẩy bài Zalo lên Fanpage qua backend AutoBiz (/api/extension/push-post)
  if (request.action === 'pushPost') {
    postAuthedJson('/api/extension/push-post', request)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});
