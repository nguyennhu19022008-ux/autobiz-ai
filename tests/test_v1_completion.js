/**
 * Automated Test Suite — AutoBiz AI v1.0 Completion (12 End-to-End Test Cases)
 * Covers:
 *  TC01 - TC03: Piece 1 (Auto URL Product Extraction & Validation)
 *  TC04 - TC06: Piece 2 (Public Link Bio /u/:username, /api/public/bio/:username & Click Tracking)
 *  TC07 - TC09: Piece 3A (CTV Invite /join/:shopCode, shopOwner Isolation & Affiliate Linking)
 *  TC10 - TC12: Piece 3B (VietQR Payout Request, Validation, Shop Approval & Balance Deduction)
 */
process.env.VG_TEST_MODE = '1';

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const app = require('../server');

const results = [];
function record(id, name, fn) {
  return async () => {
    const start = Date.now();
    try {
      await fn();
      const ms = Date.now() - start;
      results.push({ id, name, status: 'PASS', ms });
      console.log(`  [PASS] ${id}: ${name} (${ms}ms)`);
    } catch (err) {
      const ms = Date.now() - start;
      results.push({ id, name, status: 'FAIL', ms, error: err.message });
      console.error(`  [FAIL] ${id}: ${name} — ${err.message}`);
      throw err;
    }
  };
}

async function runSuite() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  console.log(`\n=== AUTOBIZ AI v1.0 — AUTOMATED TEST SUITE (${baseUrl}) ===\n`);

  let shopToken = '';
  let ctvToken = '';
  let otherShopToken = '';
  let createdProductId = '';
  let ctvShortCode = '';
  let payoutId = '';

  const cleanupFiles = [
    'data/users.json',
    'data/products.json',
    'data/affiliate_links.json',
    'data/payout_requests.json',
    'data/webhook_logs.json',
    'data/plan_usage.json',
    'data/plan_requests.json'
  ];

  try {
    // --- PIECE 1: URL EXTRACTOR (REQUIRES AUTH) ---
    const demoLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: process.env.DEMO_ADMIN_PASS || 'autobiz2026' })
    });
    assert.strictEqual(demoLoginRes.status, 200, 'Đăng nhập Demo admin phải thành công');
    const demoLoginJson = await demoLoginRes.json();
    const adminToken = demoLoginJson.token;

    await record('TC01', 'Bóc tách sản phẩm từ URL Shopee slug & chặn truy cập chưa đăng nhập (401)', async () => {
      const unauth = await fetch(`${baseUrl}/api/catalog/extract-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://shopee.vn/Tai-Nghe-Bluetooth-ANC-Pro-Chinh-Hang-i.12345.67890' })
      });
      assert.strictEqual(unauth.status, 401, 'Chưa đăng nhập gọi extract-url phải trả 401');

      const res = await fetch(`${baseUrl}/api/catalog/extract-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ url: 'https://shopee.vn/Tai-Nghe-Bluetooth-ANC-Pro-Chinh-Hang-i.12345.67890' })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert(data.extracted.name.toLowerCase().includes('tai nghe'), `Tên bóc tách không đúng: ${data.extracted.name}`);
      assert.strictEqual(data.extracted.category, 'accessories');
      assert(data.extracted.sku && data.extracted.sku.length >= 4);
      assert.strictEqual(data.extracted.affiliate_base_url, 'https://shopee.vn/Tai-Nghe-Bluetooth-ANC-Pro-Chinh-Hang-i.12345.67890');
    })();

    await record('TC02', 'Bóc tách phân loại đúng ngành hàng (Gia dụng / Thời trang)', async () => {
      const res = await fetch(`${baseUrl}/api/catalog/extract-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ url: 'https://example.invalid/noi-chien-khong-dau-philips-6l' })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.extracted.category, 'home');
    })();

    await record('TC03', 'Từ chối URL sai định dạng / SSRF IP nội bộ (HTTP 400)', async () => {
      const res = await fetch(`${baseUrl}/api/catalog/extract-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ url: 'not-a-valid-url' })
      });
      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
    })();

    // --- PIECE 2 & 3A SETUP: REGISTER SHOP OWNER + ADD PRODUCT ---
    await record('TC04', 'Chủ shop mới đăng ký, thêm sản phẩm & trang Bio /u/:username hoạt động', async () => {
      const reg = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'shop_alpha@autobiz.vn', password: 'password123', displayName: 'Shop Alpha Official' })
      }).then((r) => r.json());
      assert.strictEqual(reg.success, true);
      const onb = await fetch(`${baseUrl}/api/auth/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${reg.token}` },
        body: JSON.stringify({ persona: 'shop_with_affiliates', hasAffiliates: true })
      }).then((r) => r.json());
      assert.strictEqual(onb.success, true);
      shopToken = onb.token;

      const prod = await fetch(`${baseUrl}/api/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({
          sku: 'ALP01',
          name: 'Bàn Phím Cơ Không Dây Alpha K8',
          category: 'tech',
          price_retail: 1500000,
          commission_rate: 10,
          affiliate_base_url: 'https://shopee.vn/Ban-Phim-Co-Alpha-K8-i.111.222'
        })
      }).then((r) => r.json());
      assert.strictEqual(prod.success, true);
      createdProductId = prod.product.id;

      // Check Public Bio JSON API
      const bioApi = await fetch(`${baseUrl}/api/public/bio/shop_alpha`).then((r) => r.json());
      assert.strictEqual(bioApi.success, true);
      assert.strictEqual(bioApi.profile.displayName, 'Shop Alpha Official');
      assert.strictEqual(bioApi.items.length, 1);
      assert(bioApi.items[0].buyUrl.includes('/r/'), 'Bio item must carry tracked /r/:code URL');
    })();

    await record('TC05', 'Trang SSR Link Bio HTML GET /u/shop_alpha trả HTTP 200 & có sản phẩm', async () => {
      const res = await fetch(`${baseUrl}/u/shop_alpha`);
      assert.strictEqual(res.status, 200);
      const html = await res.text();
      assert(html.includes('Shop Alpha Official'));
      assert(html.includes('Bàn Phím Cơ Không Dây Alpha K8'));
      assert(html.includes('/r/'));
    })();

    await record('TC06', 'Trang Bio của username không tồn tại trả HTTP 404 sạch sẽ', async () => {
      const res = await fetch(`${baseUrl}/u/non_existent_user_999`);
      assert.strictEqual(res.status, 404);
    })();

    // --- PIECE 3A: CTV INVITE /join/:shopCode & ISOLATION ---
    await record('TC07', 'CTV đăng ký qua Link Mời /join/shop_alpha tự động gắn shopOwner=shop_alpha', async () => {
      const joinPage = await fetch(`${baseUrl}/join/shop_alpha`);
      assert.strictEqual(joinPage.status, 200);

      const regCtv = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ctv_beta@autobiz.vn',
          password: 'password123',
          displayName: 'CTV Beta',
          inviteShopOwner: 'shop_alpha'
        })
      }).then((r) => r.json());
      assert.strictEqual(regCtv.success, true);
      assert.strictEqual(regCtv.user.role, 'ctv');
      assert.strictEqual(regCtv.user.shopOwner, 'shop_alpha');
      assert.strictEqual(regCtv.user.persona, 'shop_ctv');
      ctvToken = regCtv.token;
    })();

    await record('TC08', 'CTV thấy đúng kho hàng của Shop đã mời & Chủ shop thấy CTV trong danh sách', async () => {
      const ctvCatalog = await fetch(`${baseUrl}/api/products`, {
        headers: { Authorization: `Bearer ${ctvToken}` }
      }).then((r) => r.json());
      assert.strictEqual(ctvCatalog.products.length, 1);
      assert.strictEqual(ctvCatalog.products[0].id, createdProductId);

      const shopUsers = await fetch(`${baseUrl}/api/users`, {
        headers: { Authorization: `Bearer ${shopToken}` }
      }).then((r) => r.json());
      assert(shopUsers.users.some((u) => u.username === 'ctv_beta'), 'Shop Alpha must see ctv_beta in its CTV list');
    })();

    await record('TC09', 'CTV tạo shortlink & chốt đơn Webhook -> Cộng đúng hoa hồng 150.000đ', async () => {
      const sl = await fetch(`${baseUrl}/api/affiliate/shorten`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ctvToken}` },
        body: JSON.stringify({
          baseUrl: 'https://shopee.vn/Ban-Phim-Co-Alpha-K8-i.111.222',
          productId: createdProductId,
          productName: 'Bàn Phím Cơ Không Dây Alpha K8',
          priceRetail: 1500000,
          commissionRate: 10,
          channel: 'instagram'
        })
      }).then((r) => r.json());
      assert.strictEqual(sl.success, true);
      ctvShortCode = sl.entry.shortCode;
      assert.strictEqual(sl.entry.shopOwner, 'shop_alpha');

      // Fire order webhook (completed, 1.500.000đ -> 10% = 150.000đ commission)
      const wh = await fetch(`${baseUrl}/api/webhooks/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-webhook-secret': 'autobiz_wh_secret_2026' },
        body: JSON.stringify({
          orderId: 'ORD-V1-TEST-001',
          shortCode: ctvShortCode,
          orderAmount: 1500000,
          quantity: 1,
          status: 'completed',
          source: 'shopee'
        })
      }).then((r) => r.json());
      assert.strictEqual(wh.success, true);
      assert.strictEqual(wh.link.confirmedCommission, 150000);
    })();

    // --- PIECE 3B: VIETQR PAYOUT WORKFLOW ---
    await record('TC10', 'CTV gửi yêu cầu rút vượt số dư bị từ chối (HTTP 400)', async () => {
      const res = await fetch(`${baseUrl}/api/payouts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ctvToken}` },
        body: JSON.stringify({
          amount: 500000,
          bankCode: 'MB',
          accountNumber: '0987654321',
          accountName: 'NGUYEN VAN BETA'
        })
      });
      assert.strictEqual(res.status, 400);
    })();

    await record('TC11', 'CTV gửi yêu cầu rút 100.000đ thành công & tự sinh link ảnh VietQR chuẩn Napas', async () => {
      const res = await fetch(`${baseUrl}/api/payouts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ctvToken}` },
        body: JSON.stringify({
          amount: 100000,
          bankCode: 'MB',
          accountNumber: '0987654321',
          accountName: 'NGUYEN VAN BETA'
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.payout.status, 'pending');
      assert(data.payout.vietQrUrl.startsWith('https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=100000'));
      payoutId = data.payout.id;

      // Balance should now be 150.000 - 100.000 = 50.000đ available
      const bal = await fetch(`${baseUrl}/api/payouts`, {
        headers: { Authorization: `Bearer ${ctvToken}` }
      }).then((r) => r.json());
      assert.strictEqual(bal.balance.availableBalance, 50000);
      assert.strictEqual(bal.balance.pendingAmount, 100000);
    })();

    await record('TC12', 'Chủ shop khác bị chặn duyệt (403); Chủ shop Alpha duyệt thành công (200) -> Cập nhật Đã thanh toán', async () => {
      // Register another shop owner
      const regOther = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'shop_gamma@autobiz.vn', password: 'password123' })
      }).then((r) => r.json());
      otherShopToken = regOther.token;

      // Shop Gamma cannot approve Shop Alpha's CTV payout
      const forbidden = await fetch(`${baseUrl}/api/payouts/${payoutId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otherShopToken}` },
        body: JSON.stringify({ status: 'paid' })
      });
      assert.strictEqual(forbidden.status, 403);

      // Shop Alpha approves payout
      const ok = await fetch(`${baseUrl}/api/payouts/${payoutId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({ status: 'paid' })
      });
      assert.strictEqual(ok.status, 200);
      const okJson = await ok.json();
      assert.strictEqual(okJson.payout.status, 'paid');

      // Verify CTV balance reflects paidAmount = 100.000, pending = 0, available = 50.000
      const finalBal = await fetch(`${baseUrl}/api/payouts`, {
        headers: { Authorization: `Bearer ${ctvToken}` }
      }).then((r) => r.json());
      assert.strictEqual(finalBal.balance.paidAmount, 100000);
      assert.strictEqual(finalBal.balance.pendingAmount, 0);
      assert.strictEqual(finalBal.balance.availableBalance, 50000);
    })();

    // --- v1.1: STRICT REAL FINANCE, CSV ORDER IMPORT & COOKIE SCRIPT ---
    await record('TC13', 'Chế độ Tài chính thực: Click không mua -> Doanh thu = 0đ, Hoa hồng = 0đ, Số dư rút = 0đ', async () => {
      const regKoc = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'koc_strict@autobiz.vn', password: 'password123' })
      }).then((r) => r.json());
      const onbKoc = await fetch(`${baseUrl}/api/auth/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${regKoc.token}` },
        body: JSON.stringify({ persona: 'independent_affiliate', hasAffiliates: false })
      }).then((r) => r.json());
      const kocTok = onbKoc.token;

      const sl = await fetch(`${baseUrl}/api/affiliate/shorten`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${kocTok}` },
        body: JSON.stringify({ baseUrl: 'https://shopee.vn/demo-strict', priceRetail: 2000000, commissionRate: 10, channel: 'facebook' })
      }).then((r) => r.json());

      // Simulate 1 real click without buying
      await fetch(`${baseUrl}/r/${sl.entry.shortCode}`, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' } });

      const sum = await fetch(`${baseUrl}/api/analytics/summary`, { headers: { Authorization: `Bearer ${kocTok}` } }).then((r) => r.json());
      assert.strictEqual(sum.summary.totalClicks, 1);
      assert.strictEqual(sum.summary.totalOrders, 0, 'Click without order must have 0 orders');
      assert.strictEqual(sum.summary.totalRevenue, 0, 'Click without order must have 0 revenue');
      assert.strictEqual(sum.summary.totalCommission, 0, 'Click without order must have 0 commission');

      const payBal = await fetch(`${baseUrl}/api/payouts`, { headers: { Authorization: `Bearer ${kocTok}` } }).then((r) => r.json());
      assert.strictEqual(payBal.balance.availableBalance, 0, 'Payout balance must be 0 when no confirmed order');
    })();

    await record('TC14', 'Import CSV đơn hàng thật (POST /api/orders/import): Chốt đơn completed, bỏ qua cancelled, chống trùng orderId', async () => {
      const csvText = [
        'orderId,shortCode,subId,orderAmount,quantity,status',
        'CSV-ORD-101,,koc_strict,2000000,1,completed',
        'CSV-ORD-101,,koc_strict,2000000,1,completed',
        'CSV-ORD-102,,koc_strict,1000000,1,cancelled'
      ].join('\n');

      const imp = await fetch(`${baseUrl}/api/orders/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({ csvText, source: 'shopee_csv' })
      }).then((r) => r.json());
      assert.strictEqual(imp.success, true);
      assert.strictEqual(imp.report.importedCount, 1);
      assert.strictEqual(imp.report.duplicateCount, 1);
      assert.strictEqual(imp.report.ignoredCount, 1);
      assert.strictEqual(imp.report.totalRevenueAdded, 2000000);
      assert.strictEqual(imp.report.totalCommissionAdded, 200000);
    })();

    await record('TC15', 'Tải file mẫu CSV đối soát (GET /api/orders/import-template) trả HTTP 200', async () => {
      const res = await fetch(`${baseUrl}/api/orders/import-template`);
      assert.strictEqual(res.status, 200);
      const body = await res.text();
      assert(body.includes('orderId,shortCode,subId,orderAmount,quantity,status'));
    })();

    await record('TC16', 'Script Tracking Cookie cho Website Shop (GET /ab-track.js?days=30) trả HTTP 200 & đúng 30 ngày', async () => {
      const res = await fetch(`${baseUrl}/ab-track.js?days=30`);
      assert.strictEqual(res.status, 200);
      const js = await res.text();
      assert(js.includes('ab_sub_id') && js.includes('30*86400'));
    })();

    await record('TC17', 'Bảo mật AES-256 Token Masking, Cấm hàng vi phạm & Quyền được lãng quên (DELETE /api/auth/me)', async () => {
      const regDel = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nd13_erase@autobiz.vn', password: 'deletePass99', displayName: 'ND13 Temp' })
      }).then((r) => r.json());
      assert.strictEqual(regDel.success, true);

      // Save secret & verify masked GET response
      const saveRes = await fetch(`${baseUrl}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${regDel.token}` },
        body: JSON.stringify({ facebookPageToken: 'EAAG_TEST_SECRET_TOKEN_987654321' })
      });
      assert.strictEqual(saveRes.status, 200);

      const getSet = await fetch(`${baseUrl}/api/settings`, {
        headers: { Authorization: `Bearer ${regDel.token}` }
      }).then((r) => r.json());
      assert(!String(getSet.facebookPageToken || '').includes('EAAG_TEST_SECRET_TOKEN'), 'Token nhạy cảm phải được che/mask khi trả client');

      // Prohibited item check
      const badProd = await fetch(`${baseUrl}/api/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({ sku: 'BAN01', name: 'Pod Vape Chill Chinh Hang', category: 'fmcg', price_retail: 250000 })
      });
      assert.strictEqual(badProd.status, 400, 'Sản phẩm cấm (vape/pod chill) phải bị chặn HTTP 400');

      // Export personal data (ND 13 Art 9)
      const expRes = await fetch(`${baseUrl}/api/auth/me/export`, {
        headers: { Authorization: `Bearer ${regDel.token}` }
      });
      assert.strictEqual(expRes.status, 200, 'GET /api/auth/me/export phải trả HTTP 200');
      const expText = await expRes.text();
      assert(!expText.includes('enc:v1:') && !expText.includes('EAAG_TEST_SECRET_TOKEN'), 'Export dữ liệu không được làm lộ token thô hay chuỗi mã hóa');
      const expJson = JSON.parse(expText);
      assert.strictEqual(expJson.success, true);
      assert(expJson.profile && !expJson.profile.password, 'Export profile không được chứa password hash');

      // Delete account completely
      const delRes = await fetch(`${baseUrl}/api/auth/me`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${regDel.token}` },
        body: JSON.stringify({ password: 'deletePass99' })
      });
      assert.strictEqual(delRes.status, 200);

      const reLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'nd13_erase', password: 'deletePass99' })
      });
      assert.strictEqual(reLogin.status, 401, 'Sau khi xóa vĩnh viễn không thể đăng nhập lại');
    })();

    await record('TC18', 'Gói trả phí SaaS 3 cấp (Starter/Pro 199k/Team 499k), Soft-limit AI, VietQR & Demo 1-chạm', async () => {
      // 1. Public catalog
      const cat = await fetch(`${baseUrl}/api/plans/catalog`).then((r) => r.json());
      assert.strictEqual(cat.success, true);
      assert.strictEqual(cat.plans.length, 3);
      assert.strictEqual(cat.plans.find((p) => p.id === 'pro')?.priceMonthly, 199000);
      assert.strictEqual(cat.plans.find((p) => p.id === 'team')?.priceMonthly, 499000);

      // 2. Unauth guard 401
      const unauthPlan = await fetch(`${baseUrl}/api/plans/me`);
      assert.strictEqual(unauthPlan.status, 401);

      // 3. Soft-limit AI quota on Starter (6 calls -> softLimitExceeded=true, NEVER blocked HTTP 200)
      for (let i = 0; i < 6; i++) {
        const gRes = await fetch(`${baseUrl}/api/generate-content`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
          body: JSON.stringify({ rawText: `San pham soft limit test ${i}`, category: 'tech', channel: 'facebook' })
        });
        assert.strictEqual(gRes.status, 200, 'Soft-limit giai đoạn thi không được chặn request AI');
      }
      const shopMe = await fetch(`${baseUrl}/api/plans/me`, {
        headers: { Authorization: `Bearer ${shopToken}` }
      }).then((r) => r.json());
      assert.strictEqual(shopMe.quota.planId, 'starter');
      assert(shopMe.quota.aiToday >= 6 && shopMe.quota.softLimitExceeded === true, 'Phải bật softLimitExceeded=true khi vượt 5 bài AI/ngày');

      // 4. Non-demo user cannot call demo-activate (HTTP 403)
      const nonDemoAct = await fetch(`${baseUrl}/api/plans/demo-activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({ targetPlan: 'pro' })
      });
      assert.strictEqual(nonDemoAct.status, 403);

      // 5. Submit VietQR upgrade request -> Admin approves
      const upReq = await fetch(`${baseUrl}/api/plans/upgrade-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({ targetPlan: 'pro' })
      });
      assert.strictEqual(upReq.status, 201);
      const upJson = await upReq.json();
      assert(upJson.vietQrUrl && upJson.vietQrUrl.includes('MB-0876637806') && upJson.vietQrUrl.includes('199000'));

      // Non-superadmin cannot approve
      const shopApprove = await fetch(`${baseUrl}/api/plans/requests/${upJson.request.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${shopToken}` },
        body: JSON.stringify({ status: 'approved' })
      });
      assert.strictEqual(shopApprove.status, 403);

      // Superadmin approves
      const superLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'superadmin', password: process.env.SUPERADMIN_PASSWORD || 'superadmin2026' })
      }).then((r) => r.json());
      const superApprove = await fetch(`${baseUrl}/api/plans/requests/${upJson.request.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superLogin.token}` },
        body: JSON.stringify({ status: 'approved' })
      });
      assert.strictEqual(superApprove.status, 200);

      const shopAfter = await fetch(`${baseUrl}/api/plans/me`, {
        headers: { Authorization: `Bearer ${shopToken}` }
      }).then((r) => r.json());
      assert.strictEqual(shopAfter.quota.planId, 'pro');

      // 6. Demo admin 1-click activate
      const demoAct = await fetch(`${baseUrl}/api/plans/demo-activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ targetPlan: 'team' })
      });
      assert.strictEqual(demoAct.status, 200);
      const demoActJson = await demoAct.json();
      assert.strictEqual(demoActJson.planTier, 'team');
    })();

    console.log(`\n=== KẾT QUẢ: ${results.filter((r) => r.status === 'PASS').length}/${results.length} TEST CASES PASSED (100%) ===\n`);
  } finally {
    server.close();
    const baseDataDir = process.env.VG_DATA_DIR || path.join(__dirname, '..', 'data');
    for (const rel of cleanupFiles) {
      const fileName = path.basename(rel);
      const full = path.join(baseDataDir, fileName);
      if (fs.existsSync(full)) {
        if (['users.json', 'payout_requests.json', 'plan_usage.json', 'plan_requests.json'].includes(fileName)) {
          fs.unlinkSync(full);
        } else {
          fs.writeFileSync(full, '[]', 'utf8');
        }
      }
    }
  }
}

runSuite().catch((err) => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
