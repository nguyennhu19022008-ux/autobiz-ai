/**
 * tests/bench_452_ctv.js
 * Benchmark thử tải 452 CTV (21.486 clicks, GMV > 3,01 tỷ đồng) trên engine thật
 * Chạy cô lập hoàn toàn trong VG_DATA_DIR tạm, không đụng dữ liệu thật hay Supabase.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const assert = require('assert');
const { performance } = require('perf_hooks');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'autobiz-bench-452-'));
process.env.VG_DATA_DIR = tmpDir;
process.env.VG_TEST_MODE = '1';
process.env.SUPABASE_URL = '';
process.env.AUTOBIZ_SUPABASE_URL = '';

const { writeJsonSafe } = require('../utils/runtime');
const { getAnalyticsSummary } = require('../services/affiliate');
const authService = require('../services/auth');
const app = require('../server');

const CHANNELS = ['facebook', 'instagram', 'tiktok', 'zalo', 'shopee'];
const TARGET_CTV_COUNT = 452;
const TARGET_TOTAL_CLICKS = 21486;

function buildBenchmarkLinks() {
  const baseClicksPerCtv = Math.floor(TARGET_TOTAL_CLICKS / TARGET_CTV_COUNT); // 47
  const remainderClicks = TARGET_TOTAL_CLICKS - baseClicksPerCtv * TARGET_CTV_COUNT; // 242
  const links = [];

  for (let i = 0; i < TARGET_CTV_COUNT; i++) {
    const clicks = baseClicksPerCtv + (i < remainderClicks ? 1 : 0);
    const channel = CHANNELS[i % CHANNELS.length];
    const unitPrice = 500000 + (i % 5) * 100000;
    const confirmedOrders = 8 + (i % 6);
    const confirmedRevenue = confirmedOrders * unitPrice; // avg ~6.7M -> 452 CTV > 3.04B VND
    const rate = 10;
    const confirmedCommission = Math.round(confirmedRevenue * (rate / 100));

    links.push({
      shortCode: `B${String(i + 1).padStart(4, '0')}`,
      productId: `prod_bench_${(i % 20) + 1}`,
      productName: `Sản phẩm Bench #${(i % 20) + 1}`,
      priceRetail: unitPrice,
      commissionRate: rate,
      channel,
      campaign: 'bench_452_ctv',
      subId: `ctv_bench_${String(i + 1).padStart(3, '0')}`,
      owner: `ctv_bench_${String(i + 1).padStart(3, '0')}`,
      shopOwner: 'shop_bench',
      baseUrl: 'https://autobiz-ai-seven.vercel.app',
      targetUrl: `https://autobiz-ai-seven.vercel.app/?utm_source=${channel}&sub_id=ctv_bench_${i + 1}`,
      clicks,
      estimatedOrders: Math.floor(clicks * 0.05),
      estimatedCommission: Math.round(clicks * 0.05 * unitPrice * 0.1),
      confirmedOrders,
      confirmedRevenue,
      confirmedCommission,
      createdAt: new Date().toISOString(),
      lastClickedAt: new Date().toISOString(),
      lastOrderAt: new Date().toISOString()
    });
  }
  return links;
}

async function runBenchmark() {
  let server;
  try {
    const shopUser = authService.createUser({
      username: 'shop_bench',
      email: 'shop_bench@autobiz.vn',
      password: 'BenchPassword@123',
      role: 'shop_owner',
      displayName: 'Shop Benchmark 452 CTV'
    });
    const token = authService.signToken({
      username: shopUser.username,
      role: shopUser.role,
      subId: null,
      displayName: shopUser.displayName,
      planTier: shopUser.planTier
    });

    const seededLinks = buildBenchmarkLinks();
    writeJsonSafe('affiliate_links.json', seededLinks);

    // Warm-up 1 pass
    const warmSummary = getAnalyticsSummary({ owner: 'shop_bench', role: 'shop_owner', strictConfirmedOnly: true });

    // Benchmark 10 runs of getAnalyticsSummary and measure average + min + max
    const iterations = 10;
    const durations = [];
    let latestSummary = warmSummary;
    for (let i = 0; i < iterations; i++) {
      const t0 = performance.now();
      latestSummary = getAnalyticsSummary({ owner: 'shop_bench', role: 'shop_owner', strictConfirmedOnly: true });
      durations.push(performance.now() - t0);
    }
    const avgMs = durations.reduce((a, b) => a + b, 0) / durations.length;
    const minMs = Math.min(...durations);
    const maxMs = Math.max(...durations);

    assert.strictEqual(latestSummary.bySubId.length, TARGET_CTV_COUNT, 'Phải tổng hợp đủ 452 CTV (bySubId)');
    assert.strictEqual(latestSummary.totalLinks, TARGET_CTV_COUNT, 'Phải đọc đủ 452 shortlinks');
    assert.strictEqual(latestSummary.totalClicks, TARGET_TOTAL_CLICKS, 'Tổng clicks phải khớp 21.486');
    assert(latestSummary.totalRevenue > 3010000000, `GMV phải > 3,01 tỷ đ (thực tế: ${latestSummary.totalRevenue})`);
    assert.strictEqual(
      latestSummary.netShopRevenue,
      latestSummary.totalRevenue - latestSummary.totalCommission,
      'Tiền thực thu Chủ shop phải bằng GMV - Hoa hồng'
    );
    assert(avgMs < 50, `Thời gian tổng hợp trung bình phải < 50ms (thực tế: ${avgMs.toFixed(2)}ms)`);

    // End-to-end HTTP /api/analytics/summary benchmark
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    const httpStart = performance.now();
    const resp = await fetch(`http://127.0.0.1:${port}/api/analytics/summary`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const payload = await resp.json();
    const httpMs = performance.now() - httpStart;

    assert.strictEqual(resp.status, 200);
    assert.strictEqual(payload.success, true);
    assert.strictEqual(payload.summary.bySubId.length, TARGET_CTV_COUNT);
    assert.strictEqual(payload.summary.totalClicks, TARGET_TOTAL_CLICKS);
    assert.strictEqual(payload.summary.totalRevenue, latestSummary.totalRevenue);

    console.log('\n======================================================================');
    console.log('  AUTOBIZ AI — BENCHMARK THỬ TẢI 452 CTV (REAL ENGINE)');
    console.log('======================================================================');
    console.log(`  Số CTV (bySubId)        : ${latestSummary.bySubId.length}`);
    console.log(`  Tổng Clicks             : ${latestSummary.totalClicks.toLocaleString('vi-VN')}`);
    console.log(`  Tổng Đơn xác nhận       : ${latestSummary.confirmedOrders.toLocaleString('vi-VN')}`);
    console.log(`  Tổng GMV thực chốt      : ${latestSummary.totalRevenue.toLocaleString('vi-VN')} đ`);
    console.log(`  Hoa hồng CTV            : ${latestSummary.totalCommission.toLocaleString('vi-VN')} đ`);
    console.log(`  Thực thu Chủ shop       : ${latestSummary.netShopRevenue.toLocaleString('vi-VN')} đ`);
    console.log(`  Engine getAnalyticsSummary (avg/min/max over ${iterations} runs): ${avgMs.toFixed(2)}ms / ${minMs.toFixed(2)}ms / ${maxMs.toFixed(2)}ms`);
    console.log(`  HTTP GET /api/analytics/summary (full Express JSON): ${httpMs.toFixed(2)}ms`);
    console.log('  [PASS] BENCH-452-CTV đạt toàn bộ ràng buộc hiệu năng & toán học FinTech!');
    console.log('======================================================================\n');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}

runBenchmark().catch((err) => {
  console.error('BENCHMARK ERROR:', err);
  process.exit(1);
});
