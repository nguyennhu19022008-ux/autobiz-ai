/**
 * AutoBiz AI - Phase 3 Minimalist SaaS Frontend Controller
 * High-performance, anti-AI-slop, utilitarian architecture
 */

(function () {
  'use strict';

  // ======================== STATE STORE ========================
  const state = {
    currentView: 'analytics',
    activeStudioTab: 'facebook',
    studioContents: {
      facebook: '',
      instagram: '',
      tiktok: '',
      zalo: '',
      shopee: ''
    },
    catalogProducts: [],
    catalogFilter: 'all',
    catalogSearch: '',
    queuePosts: [],
    settings: {},
    planQuota: null,
    plansList: [],
    planRequests: [],
    planBankConfig: null,
    selectedPlanId: 'pro',
    canDemoActivate: false,
    pendingLandingPlan: null
  };

  // Category labels and pastel classes
  const CATEGORY_MAP = {
    tech: { label: 'Công nghệ', class: 'tag-tech' },
    accessories: { label: 'Phụ kiện', class: 'tag-accessories' },
    home: { label: 'Gia dụng', class: 'tag-home' },
    fashion: { label: 'Thời trang', class: 'tag-fashion' },
    fmcg: { label: 'Tiêu dùng', class: 'tag-fmcg' },
    auto: { label: 'Tự động', class: 'tag-accessories' }
  };

  // ======================== DOM UTILITIES ========================
  function $(selector) {
    return document.querySelector(selector);
  }

  function $$(selector) {
    return Array.from(document.querySelectorAll(selector));
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatCurrency(num) {
    const val = Number(num) || 0;
    return val.toLocaleString('vi-VN') + ' đ';
  }

  function formatDateTime(isoStr) {
    if (!isoStr) return '--';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  // ======================== DUAL THEME & MOTION ENGINE ========================
  function isReducedOrMobileMotion() {
    return (
      window.matchMedia &&
      (window.matchMedia('(max-width: 1024px)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  function applyTheme(theme, persist = false) {
    const nextTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);

    const metaTheme = $('#metaThemeColor');
    if (metaTheme) {
      metaTheme.setAttribute('content', nextTheme === 'dark' ? '#09090B' : '#F9FAFB');
    }

    const heroPreviewImg = $('#landingHeroPreviewImg');
    if (heroPreviewImg) {
      heroPreviewImg.src = nextTheme === 'dark'
        ? '/images/landing/dashboard-dark.png'
        : '/images/landing/dashboard-light.png';
    }

    if (persist) {
      try {
        localStorage.setItem('autobiz_theme', nextTheme);
      } catch (_) {}
    }

    $$('.js-theme-toggle').forEach((btn) => {
      const label = nextTheme === 'dark' ? 'Chuyển sang Chế độ Sáng' : 'Chuyển sang Chế độ Tối';
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
      btn.setAttribute('aria-pressed', String(nextTheme === 'light'));
    });
  }

  function initThemeSystem() {
    let saved = null;
    try {
      saved = localStorage.getItem('autobiz_theme');
    } catch (_) {}

    if (saved === 'light' || saved === 'dark') {
      applyTheme(saved, false);
    } else {
      // Light Editorial is the default theme; still listen for live OS theme preference changes
      applyTheme('light', false);
      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onSystemChange = (ev) => {
          try {
            if (!localStorage.getItem('autobiz_theme')) {
              applyTheme(ev.matches ? 'dark' : 'light', false);
            }
          } catch (_) {}
        };
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', onSystemChange);
        }
      }
    }

    $$('.js-theme-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        applyTheme(next, true);
      });
    });
  }

  // Animated Number Counter (0.6s easeOutExpo with tabular-nums)
  function animateNumberCounter(el, targetVal, type = 'int', duration = 600) {
    if (!el) return;
    const end = Number(targetVal) || 0;
    if (el._counterRaf) {
      cancelAnimationFrame(el._counterRaf);
      el._counterRaf = null;
    }

    const formatValue = (val) => {
      if (type === 'currency') return formatCurrency(Math.round(val));
      if (type === 'percent') return `${Number(val).toFixed(1)}%`;
      return Math.round(val).toLocaleString('vi-VN');
    };

    if (isReducedOrMobileMotion() || duration <= 0) {
      el.textContent = formatValue(end);
      el.dataset.numVal = String(end);
      return;
    }

    const start = 0;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = start + (end - start) * eased;
      el.textContent = formatValue(current);

      if (progress < 1) {
        el._counterRaf = requestAnimationFrame(step);
      } else {
        el.textContent = formatValue(end);
        el.dataset.numVal = String(end);
        el._counterRaf = null;
      }
    };

    el._counterRaf = requestAnimationFrame(step);
  }

  // Sliding Background Pill for Sidebar Navigation (layoutId effect)
  function updateSidebarPill() {
    const nav = $('#sidebarNav');
    const pill = $('#sidebarNavPill');
    if (!nav || !pill) return;
    const activeItem = nav.querySelector('.nav-item.active');
    if (!activeItem || activeItem.offsetParent === null) {
      pill.classList.remove('ready');
      return;
    }
    pill.style.transform = `translateY(${activeItem.offsetTop}px)`;
    pill.style.height = `${activeItem.offsetHeight}px`;
    pill.classList.add('ready');
  }

  // Sliding Background Pill for Studio & Settings Sub-Tabs
  function updateTabPill(container) {
    if (!container) return;
    const pill = container.querySelector('.tab-sliding-pill');
    const activeBtn = container.querySelector('.channel-tab-btn.active');
    if (!pill || !activeBtn || activeBtn.offsetParent === null) {
      if (pill) pill.classList.remove('ready');
      return;
    }
    const left = activeBtn.offsetLeft - 4;
    const top = activeBtn.offsetTop - 4;
    pill.style.width = `${activeBtn.offsetWidth}px`;
    pill.style.height = `${activeBtn.offsetHeight}px`;
    pill.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    pill.classList.add('ready');
  }

  function updateAllTabPills() {
    $$('.channel-tabs').forEach((c) => updateTabPill(c));
  }

  // Staggered Entrance helper (50ms stagger, opacity 0->1, y 8px->0)
  function triggerStaggerEntrance(sectionEl) {
    if (!sectionEl) return;
    const items = Array.from(sectionEl.querySelectorAll('.stagger-animate'));
    if (!items.length) return;
    if (isReducedOrMobileMotion()) {
      items.forEach((el) => el.classList.add('stagger-visible'));
      return;
    }
    items.forEach((el) => el.classList.remove('stagger-visible'));
    void sectionEl.offsetWidth;
    items.forEach((el) => el.classList.add('stagger-visible'));
  }

  // Skeleton Shimmer Builders (Synced Dual Theme)
  function renderTableSkeleton(tbodySelector, colCount, rowCount = 4) {
    const tbody = $(tbodySelector);
    if (!tbody) return;
    const widths = ['68%', '86%', '58%', '74%', '62%', '78%', '54%'];
    let rowsHtml = '';
    for (let r = 0; r < rowCount; r++) {
      rowsHtml += '<tr class="skeleton-row">';
      for (let c = 0; c < colCount; c++) {
        const w = widths[(r + c) % widths.length];
        rowsHtml += `<td><span class="skeleton-block skeleton-line-sm" style="width: ${w};"></span></td>`;
      }
      rowsHtml += '</tr>';
    }
    tbody.innerHTML = rowsHtml;
  }

  function showAnalyticsSkeleton() {
    $$('#view-analytics .stat-card').forEach((card) => card.classList.add('is-loading'));

    const chart = $('#channelChartContainer');
    if (chart) {
      let html = '';
      for (let i = 0; i < 5; i++) {
        html += `
          <div class="chart-row">
            <span class="skeleton-block skeleton-line-sm" style="width: 72px;"></span>
            <span class="skeleton-block skeleton-bar" style="height: 10px;"></span>
            <span class="skeleton-block skeleton-line-sm" style="width: 110px; margin-left: auto;"></span>
          </div>
        `;
      }
      chart.innerHTML = html;
    }

    renderTableSkeleton('#topLinksTableBody', 7, 4);
    renderTableSkeleton('#ctvRevenueTableBody', 7, 3);
  }

  function finishAnalyticsSkeleton() {
    $$('#view-analytics .stat-card').forEach((card) => {
      card.classList.remove('is-loading');
    });
    const chart = $('#channelChartContainer');
    if (chart) {
      chart.classList.remove('content-fade-in');
      void chart.offsetWidth;
      chart.classList.add('content-fade-in');
    }
  }

  // ======================== TOAST SYSTEM ========================
  function showToast(message, isError = false) {
    let container = $('#toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast-error' : ''}`;
    
    const iconSvg = isError
      ? `<svg class="toast-icon-error" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`
      : `<svg class="toast-icon-success" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;

    toast.innerHTML = `${iconSvg}<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(12px)';
      toast.style.transition = 'all 200ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 3200);
  }

  // ======================== NAVIGATION CONTROLLER ========================
  function switchView(viewName) {
    state.currentView = viewName;

    // Update Nav Buttons
    $$('.nav-item').forEach((btn) => {
      if (btn.getAttribute('data-view') === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Slide Sidebar Active Pill smoothly
    requestAnimationFrame(updateSidebarPill);

    // Update Sections
    $$('.view-section').forEach((sec) => {
      sec.classList.remove('active');
    });

    const targetSec = $(`#view-${viewName}`);
    if (targetSec) {
      targetSec.classList.add('active');
      triggerStaggerEntrance(targetSec);
    }

    // Update sliding pills for Studio / Settings tabs after section becomes visible
    requestAnimationFrame(updateAllTabPills);

    // Close mobile sidebar if open
    closeMobileSidebar();

    // Load data specific to view only when authenticated (0 console 401s on Landing/Guest)
    if (!state.authUser) return;

    if (viewName === 'analytics') {
      loadAnalyticsSummary(true);
    } else if (viewName === 'catalog') {
      loadCatalogProducts(true);
    } else if (viewName === 'queue') {
      loadQueuePosts(true);
    } else if (viewName === 'settings') {
      loadSettings();
    } else if (viewName === 'users') {
      loadUsersTable(true);
      loadPlanStatus();
    }
  }

  function toggleMobileSidebar() {
    const sidebar = $('#appSidebar');
    const overlay = $('#sidebarOverlay');
    if (sidebar && overlay) {
      sidebar.classList.toggle('mobile-open');
      overlay.classList.toggle('active');
    }
  }

  function closeMobileSidebar() {
    const sidebar = $('#appSidebar');
    const overlay = $('#sidebarOverlay');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (overlay) overlay.classList.remove('active');
  }

  // ======================== PHÂN HỆ 1: TỔNG QUAN & FINTECH ========================
  async function loadAnalyticsSummary(showSkeleton = false) {
    if (!state.authUser) return;
    const startTs = performance.now();
    if (showSkeleton) {
      showAnalyticsSkeleton();
    }

    try {
      const res = await fetch('/api/analytics/summary');
      if (!res.ok) throw new Error('Không thể nạp số liệu thống kê.');
      const data = await res.json();
      const summary = data.summary || {};

      // Ensure smooth 180ms minimum Skeleton Shimmer display before fading in real data
      if (showSkeleton && !isReducedOrMobileMotion()) {
        const elapsed = performance.now() - startTs;
        if (elapsed < 180) {
          await new Promise((r) => setTimeout(r, 180 - elapsed));
        }
      }

      finishAnalyticsSkeleton();

      // Big Stats with 0.6s Animated Number Counter (tabular-nums)
      animateNumberCounter($('#statClicks'), summary.totalClicks || 0, 'int', 600);
      animateNumberCounter($('#statLinks'), summary.totalLinks || 0, 'int', 600);
      animateNumberCounter($('#statConversion'), Number(summary.conversionRate || 0), 'percent', 600);
      animateNumberCounter($('#statCommission'), summary.totalCommission || 0, 'currency', 600);

      // Finance & Revenue Stats with 0.6s Animated Number Counter
      animateNumberCounter($('#statTotalRevenue'), summary.totalRevenue || 0, 'currency', 600);
      animateNumberCounter($('#statConfirmedRevenue'), summary.confirmedRevenue || 0, 'currency', 600);
      animateNumberCounter($('#statNetRevenue'), summary.netShopRevenue || 0, 'currency', 600);
      animateNumberCounter($('#statTotalOrders'), summary.totalOrders || 0, 'int', 600);

      // Financial Margin & Efficiency Trends (Strict Confirmed vs Estimated reference)
      const strictMode = summary.strictConfirmedOnly !== false;
      const statCommissionLabel = $('#statCommissionLabel');
      if (statCommissionLabel) {
        statCommissionLabel.textContent = strictMode ? 'Hoa Hồng Đã Chốt' : 'Hoa Hồng (Gồm Ước Tính)';
      }
      const statCommissionTrend = $('#statCommissionTrend');
      const statNetRevenueTrend = $('#statNetRevenueTrend');
      const statTotalOrdersTrend = $('#statTotalOrdersTrend');
      if (statCommissionTrend) {
        statCommissionTrend.textContent = strictMode
          ? `100% đơn thật (${summary.confirmedOrders || 0} đơn) | EPC: ${formatCurrency(summary.earningPerClick || 0)}/click`
          : `EPC: ${formatCurrency(summary.earningPerClick || 0)}/click | Tỷ lệ HH: ${Number(summary.commissionMarginPct || 0).toFixed(1)}%`;
      }
      if (statNetRevenueTrend) {
        statNetRevenueTrend.textContent = `Biên thực thu Shop: ${Number(summary.netMarginPct || 0).toFixed(1)}% sau trừ HH`;
      }
      if (statTotalOrdersTrend) {
        statTotalOrdersTrend.textContent = strictMode
          ? `Chỉ tính đơn xác nhận | AOV: ${formatCurrency(summary.avgOrderValue || 0)}`
          : `Giá trị đơn TB (AOV): ${formatCurrency(summary.avgOrderValue || 0)}`;
      }

      // Bind 1-Click Demo Seed & Clear buttons once
      const btnSeedDemo = $('#btnSeedDemo');
      if (btnSeedDemo && !btnSeedDemo.dataset.bound) {
        btnSeedDemo.dataset.bound = '1';
        btnSeedDemo.addEventListener('click', async () => {
          const origHtml = btnSeedDemo.innerHTML;
          btnSeedDemo.disabled = true;
          btnSeedDemo.innerHTML = '<span>Đang nạp dữ liệu mẫu...</span>';
          try {
            const res = await fetch('/api/demo/seed', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ includeLinks: true })
            });
            const data = await res.json();
            if (data.success) {
              if (typeof showToast === 'function') showToast(data.message || 'Đã khởi tạo dữ liệu thử nghiệm!');
              await loadAnalyticsSummary();
              if (typeof loadCatalogProducts === 'function') await loadCatalogProducts();
              if (typeof loadAffiliateLinks === 'function') await loadAffiliateLinks();
            }
          } catch (err) {
            console.error('[Demo Seed Error]', err);
          } finally {
            btnSeedDemo.disabled = false;
            btnSeedDemo.innerHTML = origHtml;
          }
        });
      }

      const btnClearDemo = $('#btnClearDemo');
      if (btnClearDemo && !btnClearDemo.dataset.bound) {
        btnClearDemo.dataset.bound = '1';
        btnClearDemo.addEventListener('click', async () => {
          const origHtml = btnClearDemo.innerHTML;
          btnClearDemo.disabled = true;
          btnClearDemo.innerHTML = '<span>Đang làm sạch...</span>';
          try {
            const res = await fetch('/api/demo/clear', { method: 'POST' });
            const data = await res.json();
            if (data.success) {
              if (typeof showToast === 'function') showToast(data.message || 'Đã làm sạch dữ liệu mẫu!');
              await loadAnalyticsSummary();
              if (typeof loadCatalogProducts === 'function') await loadCatalogProducts();
            }
          } catch (err) {
            console.error('[Demo Clear Error]', err);
          } finally {
            btnClearDemo.disabled = false;
            btnClearDemo.innerHTML = origHtml;
          }
        });
      }

      // Horizontal Bar Chart
      renderChannelChart(summary.byChannel || {});

      // Top Links Table
      renderTopLinksTable(summary.topLinks || [], summary.strictConfirmedOnly !== false);

      // CTV Revenue Leaderboard
      renderCtvRevenueTable(summary.bySubId || []);

      // Payouts & VietQR Reconciliation
      loadPayouts();
      loadPlanStatus();
    } catch (err) {
      finishAnalyticsSkeleton();
      console.error('[Analytics Error]', err);
      showToast(err.message, true);
    }
  }

  function renderChannelChart(byChannel) {
    const container = $('#channelChartContainer');
    if (!container) return;

    const channels = [
      { key: 'facebook', label: 'Facebook' },
      { key: 'instagram', label: 'Instagram' },
      { key: 'tiktok', label: 'TikTok' },
      { key: 'zalo', label: 'Zalo' },
      { key: 'shopee', label: 'Shopee' }
    ];

    let maxClicks = 1;
    channels.forEach(ch => {
      const c = (byChannel[ch.key] && byChannel[ch.key].clicks) || 0;
      if (c > maxClicks) maxClicks = c;
    });

    const animateBar = !isReducedOrMobileMotion();
    let html = '';
    channels.forEach(ch => {
      const data = byChannel[ch.key] || { clicks: 0, commission: 0 };
      const clicks = Number(data.clicks) || 0;
      const commission = Number(data.commission) || 0;
      const pct = clicks > 0 ? Math.max(5, Math.round((clicks / maxClicks) * 100)) : 2;

      html += `
        <div class="chart-row">
          <div class="chart-channel">
            <span>${escapeHtml(ch.label)}</span>
          </div>
          <div class="chart-bar-bg">
            <div class="chart-bar-fill" data-target-width="${pct}%" style="width: ${animateBar ? '0%' : pct + '%'};"></div>
          </div>
          <div class="chart-values">
            <strong>${clicks.toLocaleString('vi-VN')}</strong> clicks • ${formatCurrency(commission)}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;

    if (animateBar) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          container.querySelectorAll('.chart-bar-fill').forEach((bar) => {
            bar.style.width = bar.getAttribute('data-target-width') || '0%';
          });
        });
      });
    }
  }

  function renderTopLinksTable(links, strictConfirmedOnly = true) {
    const tbody = $('#topLinksTableBody');
    if (!tbody) return;

    if (!Array.isArray(links) || links.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 24px;">Chưa có link affiliate nào được tạo.</td></tr>`;
      return;
    }

    let html = '';
    links.forEach(l => {
      const chName = (l.channel || 'facebook').toUpperCase();
      const code = escapeHtml(l.shortCode || '');
      const clicks = Number(l.clicks) || 0;
      const blocked = Number(l.blockedSpamClicks) || 0;
      const price = Number(l.priceRetail) || 250000;
      const confRev = Number(l.confirmedRevenue) || 0;
      const confComm = Number(l.confirmedCommission) || 0;
      const rev = strictConfirmedOnly ? confRev : (confRev > 0 ? confRev : Math.round(clicks * 0.05 * price));
      const comm = strictConfirmedOnly ? confComm : (confComm > 0 ? confComm : (Number(l.estimatedCommission) || 0));

      html += `
        <tr class="content-fade-in">
          <td><span class="shortcode-badge">/r/${code}</span></td>
          <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(l.productName || '')}">
            <strong>${escapeHtml(l.productName || 'Sản phẩm')}</strong>
          </td>
          <td><span class="tag tag-tech">${chName}</span></td>
          <td>
            <strong class="tabular-nums">${clicks.toLocaleString('vi-VN')}</strong>
            ${blocked > 0 ? `<div style="margin-top: 3px;"><span class="tag tag-spam" style="font-size: 10px; padding: 1px 6px;" title="Lượt click trùng thiết bị trong 60s hoặc bot preview đã bị lọc">${blocked.toLocaleString('vi-VN')} lọc spam</span></div>` : ''}
          </td>
          <td class="tabular-nums" style="font-weight: 600;">${formatCurrency(rev)}</td>
          <td class="tabular-nums text-emerald" style="font-weight: 600;">${formatCurrency(comm)}</td>
          <td>
            <div style="display: flex; gap: 6px;">
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-shortlink" data-code="${escapeHtml(code)}" title="Mở đường link để kiểm tra click thực tế">
                Mở /r/${escapeHtml(code)}
              </button>
              ${state.authUser?.role === 'ctv' ? '' : `<button type="button" class="btn btn-primary btn-sm admin-only" data-action="record-order" data-code="${escapeHtml(code)}" data-price="${price}" title="Ghi nhận 1 đơn hàng chốt thành công">
                + Chốt đơn
              </button>`}
              <button type="button" class="btn btn-secondary btn-sm" data-action="copy-link" data-code="${escapeHtml(code)}" title="Sao chép link rút gọn">
                Sao chép
              </button>
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  function renderCtvRevenueTable(rows) {
    const tbody = $('#ctvRevenueTableBody');
    if (!tbody) return;

    if (!Array.isArray(rows) || rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 24px;">Chưa có dữ liệu doanh thu theo CTV.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((r) => `
      <tr class="content-fade-in">
        <td><strong>${escapeHtml(r.subId || 'mac_dinh')}</strong></td>
        <td class="tabular-nums">${Number(r.links || 0).toLocaleString('vi-VN')}</td>
        <td class="tabular-nums">${Number(r.clicks || 0).toLocaleString('vi-VN')}</td>
        <td class="tabular-nums"><strong>${Number(r.orders || 0).toLocaleString('vi-VN')}</strong></td>
        <td class="tabular-nums" style="font-weight: 600;">${formatCurrency(r.revenue || 0)}</td>
        <td class="tabular-nums">${formatCurrency(r.commission || 0)}</td>
        <td class="tabular-nums text-emerald" style="font-weight: 600;">${formatCurrency(r.netRevenue || 0)}</td>
      </tr>
    `).join('');
  }

  async function recordOrder(shortCode, defaultPrice = 250000) {
    const input = window.prompt(`Nhập giá trị đơn hàng cho link /r/${shortCode} (VNĐ):`, String(defaultPrice || 250000));
    if (input === null) return;
    const orderAmount = Number(String(input).replace(/[^\d]/g, '')) || Number(defaultPrice) || 250000;
    try {
      const res = await fetch('/api/affiliate/record-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shortCode, orderAmount, quantity: 1 })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể ghi nhận đơn hàng.');
      showToast(`Đã ghi nhận đơn ${formatCurrency(orderAmount)} cho /r/${shortCode}!`);
      await loadAnalyticsSummary();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function openShortlink(code) {
    const fullUrl = `${window.location.origin}/r/${encodeURIComponent(code)}`;
    window.open(fullUrl, '_blank');
    showToast(`Đã mở /r/${code} trong tab mới! Đang ghi nhận lượt click...`);
    // Refresh stats automatically after 1 second to show updated click count
    setTimeout(() => {
      loadAnalyticsSummary();
    }, 1200);
  }

  function copyLink(path) {
    const fullUrl = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(fullUrl).then(() => {
      showToast(`Đã sao chép: ${fullUrl}`);
    }).catch(() => {
      showToast(`Không thể tự động sao chép. URL: ${fullUrl}`);
    });
  }

  // ======================== PHÂN HỆ 2: STUDIO ĐA KÊNH ========================
  function initStudio() {
    // Channel Tab Switcher (scoped to Studio tab bar)
    $$('#studioChannelTabs .channel-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetChannel = btn.getAttribute('data-channel');
        if (targetChannel) switchStudioTab(targetChannel);
      });
    });

    // Editor Textarea input sync
    const editor = $('#studioEditor');
    if (editor) {
      editor.addEventListener('input', () => {
        state.studioContents[state.activeStudioTab] = editor.value;
        updateCharCounter();
      });
    }

    // Copy Content Button
    const btnCopy = $('#btnCopyStudioContent');
    if (btnCopy) {
      btnCopy.addEventListener('click', () => {
        const content = ($('#studioEditor') && $('#studioEditor').value) || '';
        if (!content.trim()) {
          showToast('Nội dung đang trống.', true);
          return;
        }
        navigator.clipboard.writeText(content).then(() => {
          showToast('Đã sao chép nội dung bài viết!');
        });
      });
    }

    // Create Shortlink Button
    const btnShorten = $('#btnCreateShortlink');
    if (btnShorten) {
      btnShorten.addEventListener('click', handleCreateStudioShortlink);
    }

    // AI Generate Button
    const btnGenerate = $('#btnGenerateContent');
    if (btnGenerate) {
      btnGenerate.addEventListener('click', handleAIGenerate);
    }

    // Dispatch Button
    const btnDispatch = $('#btnDispatchNow');
    if (btnDispatch) {
      btnDispatch.addEventListener('click', handleDispatchChannels);
    }

    // Add to Queue Button
    const btnQueue = $('#btnAddToQueue');
    if (btnQueue) {
      btnQueue.addEventListener('click', handleAddToQueue);
    }
  }

  function switchStudioTab(channelKey) {
    const editor = $('#studioEditor');
    if (editor) {
      // Save current tab's text first
      state.studioContents[state.activeStudioTab] = editor.value;
      // Set new active tab
      state.activeStudioTab = channelKey;
      // Populate editor with saved text
      editor.value = state.studioContents[channelKey] || '';
      updateCharCounter();
    }

    // Update tab button styles
    $$('#studioChannelTabs .channel-tab-btn').forEach((btn) => {
      if (btn.getAttribute('data-channel') === channelKey) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    updateTabPill($('#studioChannelTabs'));
  }

  function updateCharCounter() {
    const editor = $('#studioEditor');
    const counter = $('#studioCharCount');
    if (!editor || !counter) return;

    const len = editor.value.length;
    const lines = editor.value ? editor.value.split('\n').length : 0;
    counter.textContent = `${len} ký tự • ${lines} dòng`;
  }

  async function handleCreateStudioShortlink() {
    const baseUrlInput = $('#studioBaseUrl');
    const campaignInput = $('#studioCampaign');
    const subIdInput = $('#studioSubId');
    const priceInput = $('#studioPrice');
    const rawTextInput = $('#studioRawText');

    const baseUrl = baseUrlInput ? baseUrlInput.value.trim() : '';
    if (!baseUrl) {
      showToast('Vui lòng nhập Link gốc sản phẩm (Shopee, Web...).', true);
      if (baseUrlInput) baseUrlInput.focus();
      return;
    }

    const payload = {
      baseUrl,
      productName: (rawTextInput && rawTextInput.value.trim().slice(0, 60)) || 'Sản phẩm Studio',
      priceRetail: (priceInput && Number(priceInput.value)) || 0,
      channel: state.activeStudioTab || 'facebook',
      campaign: (campaignInput && campaignInput.value.trim()) || 'autobiz_2026',
      subId: (subIdInput && subIdInput.value.trim()) || 'vuonggia'
    };

    try {
      const res = await fetch('/api/affiliate/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo shortlink.');
      }

      const container = $('#studioGeneratedLinkContainer');
      const textSpan = $('#studioGeneratedLinkText');
      if (container && textSpan) {
        textSpan.textContent = data.shortUrl;
        container.style.display = 'flex';
      }

      showToast(`Đã tạo link rút gọn thành công: ${data.shortUrl}`);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function handleAIGenerate() {
    const rawTextInput = $('#studioRawText');
    const categorySelect = $('#studioCategory');
    const priceInput = $('#studioPrice');
    const baseUrlInput = $('#studioBaseUrl');
    const campaignInput = $('#studioCampaign');
    const btnGenerate = $('#btnGenerateContent');

    const rawText = rawTextInput ? rawTextInput.value.trim() : '';
    if (!rawText) {
      showToast('Vui lòng nhập mô tả hoặc dán thông số sản phẩm.', true);
      if (rawTextInput) rawTextInput.focus();
      return;
    }

    const originalBtnText = btnGenerate ? btnGenerate.innerHTML : '';
    if (btnGenerate) {
      btnGenerate.disabled = true;
      btnGenerate.innerHTML = `<svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="10"></circle></svg> Đang phân tích AI & tạo 5 kênh...`;
    }

    try {
      const payload = {
        rawText,
        category: categorySelect ? categorySelect.value : 'auto',
        customPrice: priceInput ? priceInput.value.trim() : '',
        affiliateUrl: baseUrlInput ? baseUrlInput.value.trim() : '',
        campaign: campaignInput ? campaignInput.value.trim() : 'autobiz_2026',
        channel: state.activeStudioTab
      };

      const res = await fetch('/api/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || 'Lỗi xử lý từ AI Service.');
      }

      // Populate multi-channel state
      if (data.multiChannel) {
        state.studioContents.facebook = data.multiChannel.facebook || '';
        state.studioContents.instagram = data.multiChannel.instagram || '';
        state.studioContents.tiktok = data.multiChannel.tiktok || '';
        state.studioContents.zalo = data.multiChannel.zalo || '';
        state.studioContents.shopee = data.multiChannel.shopee || '';
      } else if (data.content) {
        state.studioContents[state.activeStudioTab] = data.content;
      }

      // Populate parsed SKU if provided and not yet filled
      const skuInput = $('#studioSku');
      if (skuInput && !skuInput.value.trim() && data.machineCode) {
        skuInput.value = data.machineCode;
      }

      // Reflect current tab in editor
      const editor = $('#studioEditor');
      if (editor) {
        editor.value = state.studioContents[state.activeStudioTab] || '';
        updateCharCounter();
      }

      if (data.quota) {
        state.planQuota = data.quota;
        updateQuotaBarUI(data.quota);
      }

      showToast('Đã phân tích AI và khởi tạo bài viết đa kênh!');
    } catch (err) {
      console.error('[AI Generate Error]', err);
      showToast(err.message, true);
    } finally {
      if (btnGenerate) {
        btnGenerate.disabled = false;
        btnGenerate.innerHTML = originalBtnText;
      }
    }
  }

  function getStudioMediaFiles() {
    const input = $('#studioImageUrls');
    if (!input) return [];
    return input.value
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u))
      .slice(0, 8)
      .map((url) => ({ url, mimetype: 'image/jpeg' }));
  }

  function renderStudioImagePreview() {
    const preview = $('#studioImagePreview');
    if (!preview) return;
    const files = getStudioMediaFiles();
    preview.innerHTML = files
      .map((f) => `<img src="${escapeHtml(f.url)}" alt="Ảnh sản phẩm" style="width:48px;height:48px;object-fit:cover;border:1px solid var(--border-subtle);border-radius:4px;" />`)
      .join('');
  }

  async function handleDispatchChannels() {
    const editor = $('#studioEditor');
    const finalContent = editor ? editor.value.trim() : '';

    if (!finalContent) {
      showToast('Nội dung bài viết đang trống. Vui lòng tạo nội dung trước.', true);
      return;
    }

    // Save editor value to current tab
    state.studioContents[state.activeStudioTab] = finalContent;

    const checkedBoxes = $$('.dispatch-channel-cb:checked');
    if (checkedBoxes.length === 0) {
      showToast('Vui lòng tích chọn ít nhất 1 kênh phân phối.', true);
      return;
    }

    const target_channels = checkedBoxes.map((cb) => cb.value);
    const mediaFiles = getStudioMediaFiles();
    const btnDispatch = $('#btnDispatchNow');
    const originalText = btnDispatch ? btnDispatch.innerHTML : '';
    if (btnDispatch) {
      btnDispatch.disabled = true;
      btnDispatch.innerHTML = 'Đang phân phối...';
    }

    try {
      const payload = {
        target_channels,
        channel_contents: state.studioContents,
        finalContent,
        mediaFiles
      };

      const res = await fetch('/api/autobiz/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi phân phối kênh.');
      }

      renderDispatchResults(data.results || []);
      showToast('Đã thực thi phân phối đa kênh thành công!');
    } catch (err) {
      console.error('[Dispatch Error]', err);
      showToast(err.message, true);
    } finally {
      if (btnDispatch) {
        btnDispatch.disabled = false;
        btnDispatch.innerHTML = originalText;
      }
    }
  }

  function renderDispatchResults(results) {
    const container = $('#dispatchResultsContainer');
    if (!container) return;

    if (!Array.isArray(results) || results.length === 0) {
      container.innerHTML = '';
      return;
    }

    let html = '';
    results.forEach((r) => {
      const isSuccess = r.status === 'success' || r.status === 'published';
      const isStaged = r.status === 'simulated' || r.status === 'staged' || r.status === 'packaged';
      const tagClass = isSuccess ? 'tag-posted' : (isStaged ? 'tag-pending' : 'tag-failed');
      const statusLabel = isSuccess ? 'Thành công' : (isStaged ? 'Đóng gói sẵn' : 'Lỗi');

      html += `
        <div class="dispatch-result-item">
          <div>
            <strong>${escapeHtml(r.channel ? r.channel.toUpperCase() : 'KÊNH')}</strong>:
            <span style="color: var(--text-muted); margin-left: 6px;">${escapeHtml(r.message || '')}</span>
          </div>
          <span class="tag ${tagClass}">${statusLabel}</span>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  async function handleAddToQueue() {
    const editor = $('#studioEditor');
    const skuInput = $('#studioSku');
    const priceInput = $('#studioPrice');
    const rawInput = $('#studioRawText');
    const btnAdd = $('#btnAddToQueue');

    const content = editor ? editor.value.trim() : '';
    if (!content) {
      showToast('Nội dung bài viết đang trống.', true);
      return;
    }

    const firstRawLine = rawInput ? (rawInput.value.split('\n').map((l) => l.trim()).find(Boolean) || '') : '';
    const payload = {
      machineCode: (skuInput && skuInput.value.trim()) || 'AUTOBIZ',
      machineName: (firstRawLine || 'Sản phẩm Studio').slice(0, 60),
      content,
      price: (priceInput && priceInput.value.trim()) || '',
      publishImmediately: false
    };

    const origText = btnAdd ? btnAdd.innerHTML : '';
    if (btnAdd) {
      btnAdd.disabled = true;
      btnAdd.innerHTML = '<span>Đang lưu...</span>';
    }

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể đưa vào hàng đợi.');

      showToast('Đã đưa bài viết vào Hàng đợi lên lịch thành công!');
      await loadQueuePosts();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btnAdd) {
        btnAdd.disabled = false;
        btnAdd.innerHTML = origText;
      }
    }
  }

  // ======================== PHÂN HỆ 3: KHO HÀNG ĐA NGÀNH ========================
  async function loadCatalogProducts(showSkeleton = false) {
    const startTs = performance.now();
    if (showSkeleton) {
      renderTableSkeleton('#catalogTableBody', 7, 5);
    }
    try {
      const params = new URLSearchParams();
      if (state.catalogFilter && state.catalogFilter !== 'all') {
        params.set('category', state.catalogFilter);
      }
      if (state.catalogSearch && state.catalogSearch.trim()) {
        params.set('search', state.catalogSearch.trim());
      }

      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error('Không thể nạp danh mục sản phẩm.');
      const data = await res.json();

      if (showSkeleton && !isReducedOrMobileMotion()) {
        const elapsed = performance.now() - startTs;
        if (elapsed < 160) await new Promise((r) => setTimeout(r, 160 - elapsed));
      }

      state.catalogProducts = data.products || [];
      renderCatalogTable(state.catalogProducts);
    } catch (err) {
      console.error('[Catalog Error]', err);
      showToast(err.message, true);
    }
  }

  function renderCatalogTable(products) {
    const tbody = $('#catalogTableBody');
    if (!tbody) return;

    if (!Array.isArray(products) || products.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 28px;">Không tìm thấy sản phẩm nào phù hợp.</td></tr>`;
      return;
    }

    let html = '';
    products.forEach((p) => {
      const catInfo = CATEGORY_MAP[p.category] || { label: p.category || 'Khác', class: 'tag-tech' };
      const specsSummary = Array.isArray(p.specs) ? p.specs.join(' • ') : (p.specs || '');

      html += `
        <tr>
          <td><span class="shortcode-badge">${escapeHtml(p.sku || '')}</span></td>
          <td style="max-width: 280px;">
            <div style="font-weight: 600; color: var(--text-main); margin-bottom: 2px;">${escapeHtml(p.name || '')}</div>
            <div style="font-size: 11px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(specsSummary)}">
              ${escapeHtml(specsSummary)}
            </div>
          </td>
          <td><span class="tag ${catInfo.class}">${catInfo.label}</span></td>
          <td><strong>${formatCurrency(p.price_retail || 0)}</strong></td>
          <td>${Number(p.commission_rate || 0)}%</td>
          <td style="max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            <a href="${escapeHtml(p.affiliate_base_url || '#')}" target="_blank" rel="noopener noreferrer" style="font-size: 11px; color: var(--text-muted); text-decoration: underline;">
              ${escapeHtml(p.affiliate_base_url ? 'Link Shopee/Web' : '--')}
            </a>
          </td>
          <td>
            <div style="display: flex; gap: 6px;">
              <button type="button" class="btn btn-primary btn-sm" data-action="load-to-studio" data-id="${escapeHtml(p.id)}">
                Nạp vào Studio
              </button>
              ${(state.authUser?.role !== 'ctv' || state.authUser?.persona === 'independent_affiliate') ? `<button type="button" class="btn btn-secondary btn-sm" data-action="delete-product" data-id="${escapeHtml(p.id)}" title="Xóa">
                ✕
              </button>` : ''}
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  function loadProductToStudio(productId) {
    const product = state.catalogProducts.find((p) => p.id === productId);
    if (!product) {
      showToast('Không tìm thấy thông tin sản phẩm.', true);
      return;
    }

    // Populate Studio Inputs
    const skuInput = $('#studioSku');
    const priceInput = $('#studioPrice');
    const categorySelect = $('#studioCategory');
    const baseUrlInput = $('#studioBaseUrl');
    const rawTextInput = $('#studioRawText');

    if (skuInput) skuInput.value = product.sku || '';
    if (priceInput) priceInput.value = product.price_retail || '';
    if (categorySelect) categorySelect.value = product.category || 'auto';
    if (baseUrlInput) baseUrlInput.value = product.affiliate_base_url || '';

    const imageInput = $('#studioImageUrls');
    if (imageInput) {
      const imgs = Array.isArray(product.images) ? product.images : [];
      imageInput.value = imgs.join('\n');
      renderStudioImagePreview();
    }

    // Compose formatted text for raw text box
    const specsList = Array.isArray(product.specs) ? product.specs.join('\n- ') : product.specs;
    const rawText = `${product.name}\n- ${specsList}\nGiá bán: ${formatCurrency(product.price_retail || 0)}`;
    if (rawTextInput) rawTextInput.value = rawText;

    // Switch view to Studio
    switchView('studio');
    showToast(`Đã nạp sản phẩm [${product.sku}] ${product.name} sang Studio Đa Kênh!`);
  }

  async function deleteProduct(productId) {
    if (!confirm('Bạn có chắc chắn muốn xóa sản phẩm này khỏi Kho hàng?')) return;

    try {
      const res = await fetch(`/api/products/${productId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Không thể xóa sản phẩm.');
      showToast('Đã xóa sản phẩm thành công.');
      loadCatalogProducts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function openAddProductModal() {
    const modal = $('#modalAddProduct');
    if (modal) modal.classList.add('open');
  }

  function closeAddProductModal() {
    const modal = $('#modalAddProduct');
    if (modal) modal.classList.remove('open');
  }

  async function handleSaveNewProduct(e) {
    e.preventDefault();

    const form = $('#formAddProduct');
    if (!form) return;

    const imagesList = form.images
      ? form.images.value.split('\n').map((s) => s.trim()).filter((u) => /^https?:\/\//i.test(u))
      : [];

    const payload = {
      sku: form.sku.value.trim(),
      name: form.name.value.trim(),
      category: form.category.value,
      price_retail: Number(form.price_retail.value) || 0,
      commission_rate: Number(form.commission_rate.value) || 10,
      affiliate_base_url: form.affiliate_base_url.value.trim(),
      specs: form.specs.value.trim(),
      images: imagesList
    };

    if (!payload.name) {
      showToast('Vui lòng nhập tên sản phẩm.', true);
      return;
    }

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi thêm sản phẩm.');
      }

      form.reset();
      closeAddProductModal();
      showToast('Đã thêm sản phẩm mới vào Kho hàng!');
      loadCatalogProducts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ======================== PHÂN HỆ 4: HÀNG ĐỢI & LỊCH PHÁT ========================
  async function loadQueuePosts(showSkeleton = false) {
    const startTs = performance.now();
    if (showSkeleton) {
      renderTableSkeleton('#queueTableBody', 5, 4);
    }
    try {
      const res = await fetch('/api/posts');
      if (!res.ok) throw new Error('Không thể nạp danh sách bài viết.');
      const posts = await res.json();
      if (showSkeleton && !isReducedOrMobileMotion()) {
        const elapsed = performance.now() - startTs;
        if (elapsed < 160) await new Promise((r) => setTimeout(r, 160 - elapsed));
      }
      state.queuePosts = Array.isArray(posts) ? posts : [];
      renderQueueTable(state.queuePosts);
    } catch (err) {
      console.error('[Queue Error]', err);
      showToast(err.message, true);
    }
  }

  function renderQueueTable(posts) {
    const tbody = $('#queueTableBody');
    const queueCountBadge = $('#queueCountBadge');
    if (!tbody) return;

    const queuedOnly = posts.filter((p) => p.status === 'queued' || p.status === 'pending_media');
    if (queueCountBadge) {
      queueCountBadge.textContent = `${queuedOnly.length} bài chờ`;
    }

    if (posts.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 28px;">Hàng đợi đang trống. Bạn có thể tạo bài mới từ Studio Đa Kênh.</td></tr>`;
      return;
    }

    let html = '';
    posts.forEach((p) => {
      let statusTag = '<span class="tag tag-queued">Đang chờ</span>';
      if (p.status === 'posted') {
        statusTag = '<span class="tag tag-posted">Đã phát</span>';
      } else if (p.status === 'failed') {
        statusTag = '<span class="tag tag-failed">Thất bại</span>';
      } else if (p.status === 'pending_media') {
        statusTag = '<span class="tag tag-pending">Chờ bổ sung ảnh</span>';
      }

      const scheduledTimeStr = formatDateTime(p.scheduled_time || p.scheduledTime);
      const excerpt = (p.content || '').slice(0, 90).replace(/\n/g, ' ');
      const shortId = p.id ? String(p.id).slice(-6) : '';

      html += `
        <tr>
          <td><span class="shortcode-badge">${escapeHtml(p.machineCode || shortId)}</span></td>
          <td style="max-width: 320px;">
            <div style="font-size: 13px; color: var(--text-main); font-weight: 500;">${escapeHtml(p.machineName || 'Bài viết đa kênh')}</div>
            <div style="font-size: 11px; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(p.content || '')}">
              ${escapeHtml(excerpt)}...
            </div>
          </td>
          <td>${statusTag}</td>
          <td><span style="font-size: 12px; color: var(--text-muted);">${scheduledTimeStr}</span></td>
          <td>
            <div style="display: flex; gap: 6px;">
              ${p.status !== 'posted' ? `
                <button type="button" class="btn btn-primary btn-sm" data-action="publish-post" data-id="${escapeHtml(p.id)}">
                  Đăng ngay
                </button>
              ` : `
                <button type="button" class="btn btn-secondary btn-sm" disabled style="opacity: 0.5;">
                  Hoàn thành
                </button>
              `}
              <button type="button" class="btn btn-secondary btn-sm" data-action="delete-post" data-id="${escapeHtml(p.id)}" title="Xóa">
                ✕
              </button>
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
  }

  async function publishPostNow(postId) {
    if (!confirm('Bạn có chắc chắn muốn phát bài này ngay lập tức lên các kênh đã cấu hình?')) return;

    try {
      showToast('Đang phát bài viết...');
      const res = await fetch(`/api/posts/${postId}/publish-now`, { method: 'POST' });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi phát bài viết.');
      }

      showToast(data.message || 'Đã thực thi phát bài thành công!');
      loadQueuePosts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function deletePost(postId) {
    if (!confirm('Bạn có chắc chắn muốn xóa bài viết này khỏi danh sách?')) return;

    try {
      const res = await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Không thể xóa bài viết.');
      showToast('Đã xóa bài viết.');
      loadQueuePosts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ======================== PHÂN HỆ 5: KẾT NỐI KÊNH & CÀI ĐẶT ========================
  function readChannelTogglesFromUI() {
    const map = { facebook: true, tiktok: true, zalo: true, shopee: true };
    $$('.setting-channel-toggle').forEach((cb) => {
      const ch = cb.dataset.channel;
      if (ch) map[ch] = Boolean(cb.checked);
    });
    return map;
  }

  function applyEnabledChannels(rawMap) {
    let savedLocal = null;
    try {
      savedLocal = JSON.parse(localStorage.getItem('autobiz_enabled_channels') || 'null');
    } catch (_) {}
    const map = Object.assign({ facebook: true, instagram: true, tiktok: true, zalo: true, shopee: true }, savedLocal || {}, rawMap || {});
    try {
      localStorage.setItem('autobiz_enabled_channels', JSON.stringify(map));
    } catch (_) {}

    // 1. Sync Settings checkboxes
    $$('.setting-channel-toggle').forEach((cb) => {
      const ch = cb.dataset.channel;
      if (ch && typeof map[ch] === 'boolean') cb.checked = map[ch];
    });

    // 2. Show/hide Studio channel tabs & switch active tab if disabled
    let firstEnabled = null;
    $$('#studioChannelTabs .channel-tab-btn').forEach((btn) => {
      const ch = btn.dataset.channel;
      const isOn = map[ch] !== false;
      btn.style.display = isOn ? '' : 'none';
      if (isOn && !firstEnabled) firstEnabled = btn;
    });
    if (map[state.activeStudioTab] === false && firstEnabled) {
      firstEnabled.click();
    }
    requestAnimationFrame(() => updateTabPill($('#studioChannelTabs')));

    // 3. Show/hide & uncheck Dispatch checkboxes
    $$('.dispatch-channel-cb').forEach((cb) => {
      const ch = cb.value;
      const isOn = map[ch] !== false;
      const wrapper = cb.closest('.dispatch-checkbox-label');
      if (wrapper) wrapper.style.display = isOn ? '' : 'none';
      cb.disabled = !isOn;
      if (!isOn) cb.checked = false;
    });
  }

  async function loadSettings() {
    applyEnabledChannels(null);
    try {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error('Không thể tải cài đặt.');
      const data = await res.json();
      state.settings = data || {};

      const form = $('#formSettings');
      if (!form) return;

      if (form.geminiApiKey) form.geminiApiKey.value = data.geminiApiKey || '';
      if (form.fanpageName) form.fanpageName.value = data.fanpageName || '';
      if (form.hotline) form.hotline.value = data.hotline || '';
      if (form.email) form.email.value = data.email || '';
      if (form.aiTone) form.aiTone.value = data.aiTone || 'balanced';
      if (form.autoSignature) form.autoSignature.value = data.autoSignature || '';
      if (form.scheduleGapMinutes) form.scheduleGapMinutes.value = data.scheduleGapMinutes || 45;
      if (form.autoShortenLinks) form.autoShortenLinks.checked = data.autoShortenLinks !== false;
      if (form.strictConfirmedOnly) form.strictConfirmedOnly.checked = data.strictConfirmedOnly !== false;
      if (form.orderAttributionSource) form.orderAttributionSource.value = data.orderAttributionSource || 'pos_webhook';
      if (form.cookieWindowDays) form.cookieWindowDays.value = String(data.cookieWindowDays || 14);
      const trackScriptInput = $('#shopTrackingScriptInput');
      if (trackScriptInput) {
        const daysVal = Number(data.cookieWindowDays) || 14;
        trackScriptInput.value = `<script src="${window.location.origin}/ab-track.js?days=${daysVal}"></script>`;
      }
      if (form.fanpageId) form.fanpageId.value = data.fanpageId || '';
      if (form.facebookPageToken) form.facebookPageToken.value = data.facebookPageToken || '';
      if (form.instagramAccountId) form.instagramAccountId.value = data.instagramAccountId || '';
      if (form.instagramAccessToken) form.instagramAccessToken.value = data.instagramAccessToken || '';
      if (form.tiktokOpenId) form.tiktokOpenId.value = data.tiktokOpenId || '';
      if (form.tiktokToken) form.tiktokToken.value = data.tiktokToken || '';
      if (form.zaloOaId) form.zaloOaId.value = data.zaloOaId || '';
      if (form.zaloToken) form.zaloToken.value = data.zaloToken || '';
      if (form.shopeePartnerId) form.shopeePartnerId.value = data.shopeePartnerId || '';
      if (form.shopeePartnerKey) form.shopeePartnerKey.value = data.shopeePartnerKey || '';
      if (form.telegramBotToken) form.telegramBotToken.value = data.telegramBotToken || '';
      if (form.telegramChatId) form.telegramChatId.value = data.telegramChatId || '';
      if (form.webhookSecret) form.webhookSecret.value = data.webhookSecret || '';
      if (form.saasBankCode) form.saasBankCode.value = data.saasBankCode || 'MB';
      if (form.saasBankAccount) form.saasBankAccount.value = data.saasBankAccount || '0876637806';
      if (form.saasBankName) form.saasBankName.value = data.saasBankName || 'VUONG GIA';
      const webhookUrlInput = $('#settingWebhookUrl');
      if (webhookUrlInput) webhookUrlInput.value = `${window.location.origin}/api/webhooks/order`;
      if (data.enabledChannels) {
        applyEnabledChannels(data.enabledChannels);
      }
      if (state.authUser?.role !== 'ctv') {
        loadWebhookLogs();
      }
    } catch (err) {
      console.error('[Settings Error]', err);
      showToast(err.message, true);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();

    const form = $('#formSettings');
    if (!form) return;

    const enabledChannels = readChannelTogglesFromUI();
    applyEnabledChannels(enabledChannels);

    const payload = {
      geminiApiKey: form.geminiApiKey ? form.geminiApiKey.value.trim() : '',
      fanpageName: form.fanpageName ? form.fanpageName.value.trim() : '',
      hotline: form.hotline ? form.hotline.value.trim() : '',
      email: form.email ? form.email.value.trim() : '',
      aiTone: form.aiTone ? form.aiTone.value : 'balanced',
      autoSignature: form.autoSignature ? form.autoSignature.value.trim() : '',
      scheduleGapMinutes: form.scheduleGapMinutes ? (Number(form.scheduleGapMinutes.value) || 45) : 45,
      autoShortenLinks: form.autoShortenLinks ? form.autoShortenLinks.checked : true,
      strictConfirmedOnly: form.strictConfirmedOnly ? form.strictConfirmedOnly.checked : true,
      orderAttributionSource: form.orderAttributionSource ? form.orderAttributionSource.value : 'pos_webhook',
      cookieWindowDays: form.cookieWindowDays ? (Number(form.cookieWindowDays.value) || 14) : 14,
      fanpageId: form.fanpageId ? form.fanpageId.value.trim() : '',
      facebookPageToken: form.facebookPageToken ? form.facebookPageToken.value.trim() : '',
      instagramAccountId: form.instagramAccountId ? form.instagramAccountId.value.trim() : '',
      instagramAccessToken: form.instagramAccessToken ? form.instagramAccessToken.value.trim() : '',
      tiktokOpenId: form.tiktokOpenId ? form.tiktokOpenId.value.trim() : '',
      tiktokToken: form.tiktokToken ? form.tiktokToken.value.trim() : '',
      zaloOaId: form.zaloOaId ? form.zaloOaId.value.trim() : '',
      zaloToken: form.zaloToken ? form.zaloToken.value.trim() : '',
      shopeePartnerId: form.shopeePartnerId ? form.shopeePartnerId.value.trim() : '',
      shopeePartnerKey: form.shopeePartnerKey ? form.shopeePartnerKey.value.trim() : '',
      telegramBotToken: form.telegramBotToken ? form.telegramBotToken.value.trim() : '',
      telegramChatId: form.telegramChatId ? form.telegramChatId.value.trim() : '',
      webhookSecret: form.webhookSecret ? form.webhookSecret.value.trim() : '',
      saasBankCode: form.saasBankCode ? form.saasBankCode.value.trim().toUpperCase() : '',
      saasBankAccount: form.saasBankAccount ? form.saasBankAccount.value.trim() : '',
      saasBankName: form.saasBankName ? form.saasBankName.value.trim().toUpperCase() : '',
      enabledChannels
    };

    const btn = $('#btnSaveSettings');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = 'Đang lưu...';
    }

    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể lưu cài đặt.');
      }

      showToast(data.message || 'Đã lưu cấu hình thành công!');
      await loadAnalyticsSummary();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalText;
      }
    }
  }

  // ======================== RBAC AUTH (CHỦ SHOP vs CTV) & ORDER WEBHOOK ========================
  async function loadAuthState() {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.user) {
        state.authUser = data.user;
        sessionStorage.setItem('autobiz_logged_in', '1');
        applyRolePermissions(data.user);
        if (['/app', '/dashboard', '/cockpit'].includes(window.location.pathname)) {
          hideLandingPage();
          const modal = $('#modalAuthRole');
          if (modal) modal.classList.remove('open');
        }
        switchView(state.currentView || 'analytics');
      } else {
        state.authUser = null;
        sessionStorage.removeItem('autobiz_logged_in');
        const isJoinOrAdmin = /^\/join\/[a-zA-Z0-9_.-]+/.test(window.location.pathname) || ['/admin', '/admin/'].includes(window.location.pathname);
        if (!isJoinOrAdmin) {
          showLandingPage();
          if (['/app', '/dashboard', '/cockpit'].includes(window.location.pathname)) {
            const modal = $('#modalAuthRole');
            if (modal) modal.classList.add('open');
          }
        }
      }
    } catch (err) {
      console.error('[Auth State Error]', err);
    }
  }

  function applyRolePermissions(user) {
    const role = user?.role || 'ctv';
    const isCtv = role === 'ctv';
    const isSuperAdmin = role === 'superadmin';
    const isIndependentAffiliate = user?.persona === 'independent_affiliate' || (isCtv && user?.hasAffiliates === false);
    const isShopSolo = !isCtv && !isSuperAdmin && (user?.persona === 'shop_solo' || user?.hasAffiliates === false);
    const hasCtvNetwork = isSuperAdmin || (!isCtv && !isShopSolo);
    const canWriteCatalog = isSuperAdmin || !isCtv || isIndependentAffiliate;

    const userNameEl = $('#currentUserName');
    if (userNameEl) {
      userNameEl.textContent = user?.displayName || user?.username || 'AutoBiz User';
    }

    // Update Bio Page Link & CTV Invite Link dynamically for current user
    const cleanU = user?.username || 'admin';
    const bioBtn = $('#btnOpenBioPage');
    if (bioBtn) bioBtn.href = `/u/${encodeURIComponent(cleanU)}`;
    const inviteInput = $('#shopInviteLinkInput');
    if (inviteInput) inviteInput.value = `${window.location.origin}/join/${encodeURIComponent(cleanU)}`;

    // Toggle CTV Payout Request Card
    const ctvPayoutCard = $('#cardCtvPayoutRequest');
    if (ctvPayoutCard) ctvPayoutCard.style.display = isCtv ? '' : 'none';

    const badge = $('#currentRoleBadge');
    if (badge) {
      if (isIndependentAffiliate) {
        badge.textContent = 'KOC / Affiliate Sàn';
        badge.className = 'tag tag-tech';
      } else if (isCtv) {
        badge.textContent = `CTV: ${user.subId}`;
        badge.className = 'tag tag-tech';
      } else if (isSuperAdmin) {
        badge.textContent = 'Admin Tổng';
        badge.className = 'tag tag-fashion';
      } else if (isShopSolo) {
        badge.textContent = 'Chủ shop (Tự bán)';
        badge.className = 'tag tag-accessories';
      } else {
        badge.textContent = 'Chủ shop (Có CTV)';
        badge.className = 'tag tag-accessories';
      }
    }

    // 1. Admin-only controls (Settings, Demo Seed/Clear)
    $$('.admin-only').forEach((el) => {
      el.style.display = isCtv ? 'none' : '';
    });

    // 2. CTV Network controls (User/CTV management tab, CTV revenue split table)
    $$('.ctv-network-only').forEach((el) => {
      el.style.display = hasCtvNetwork ? '' : 'none';
    });

    // 3. Catalog write button (Allowed for Admin, Shop Owner, AND Independent Affiliate KOC)
    $$('.catalog-write-allowed').forEach((el) => {
      el.style.display = canWriteCatalog ? '' : 'none';
    });

    // 4. Tailor labels & copy by persona
    const btnAddProductLabel = $('#btnAddProductLabel');
    if (btnAddProductLabel) {
      btnAddProductLabel.textContent = isIndependentAffiliate ? '+ Thêm Link Affiliate Sàn' : '+ Thêm sản phẩm';
    }
    const catalogTitle = $('#catalogPageTitle');
    const catalogSubtitle = $('#catalogPageSubtitle');
    if (catalogTitle && catalogSubtitle) {
      if (isIndependentAffiliate) {
        catalogTitle.textContent = 'Danh Sách Link Affiliate Cá Nhân';
        catalogSubtitle.textContent = 'Lưu sản phẩm kèm link affiliate Shopee / TikTok Shop cá nhân của bạn để AI viết bài và rút gọn link đo click.';
      } else {
        catalogTitle.textContent = 'Kho Hàng Đa Ngành';
        catalogSubtitle.textContent = 'Quản lý cơ sở dữ liệu sản phẩm đa lĩnh vực: Công nghệ, Phụ kiện, Gia dụng, Thời trang & FMCG.';
      }
    }

    const studioSmartLinkTitle = $('#studioSmartLinkTitle');
    if (studioSmartLinkTitle) {
      studioSmartLinkTitle.textContent = isIndependentAffiliate
        ? 'Link Affiliate Sàn Của Bạn (Shopee / TikTok)'
        : 'Smart Affiliate Link (UTM Tracking)';
    }

    const statNetLabel = $('#statNetRevenueLabel');
    const statNetTrend = $('#statNetRevenueTrend');
    if (statNetLabel && statNetTrend) {
      if (isIndependentAffiliate) {
        statNetLabel.textContent = 'Hoa Hồng Cá Nhân';
        statNetTrend.textContent = 'Ước tính từ các link Affiliate sàn của bạn';
      } else if (isShopSolo) {
        statNetLabel.textContent = 'Doanh Thu Tự Bán';
        statNetTrend.textContent = '100% doanh thu tự bán (không chia CTV)';
      } else {
        statNetLabel.textContent = 'Tiền Thực Thu Chủ Shop';
        statNetTrend.textContent = 'Doanh thu sau khi trừ hoa hồng CTV';
      }
    }

    // Restrict role dropdown in Create User form if current user is shop_owner
    const newUserRoleSelect = $('#newUserRole');
    if (newUserRoleSelect) {
      Array.from(newUserRoleSelect.options).forEach((opt) => {
        if (opt.value !== 'ctv') {
          opt.disabled = !isSuperAdmin;
        }
      });
      if (!isSuperAdmin) {
        newUserRoleSelect.value = 'ctv';
      }
    }

    const analyticsSubtitle = $('#analyticsSubtitle') || $('#view-analytics .page-subtitle');
    if (analyticsSubtitle) {
      if (isIndependentAffiliate) {
        analyticsSubtitle.textContent = 'Không gian Affiliate / KOC độc lập — Dán link Shopee/TikTok, AI viết bài 5 kênh và theo dõi click chuyển đổi cá nhân.';
      } else if (isCtv) {
        analyticsSubtitle.textContent = `Cổng Cộng Tác Viên (${user.subId}) — Giám sát lượt click & hoa hồng cá nhân theo thời gian thực.`;
      } else if (isShopSolo) {
        analyticsSubtitle.textContent = 'Không gian Chủ shop tự bán — Tự động hóa nội dung 5 kênh và theo dõi đơn hàng trực tiếp.';
      } else {
        analyticsSubtitle.textContent = 'Giám sát số liệu tiếp thị liên kết, lượt click UTM và hoa hồng CTV theo thời gian thực.';
      }
    }

    const studioSubInput = $('#studioSubId');
    if (studioSubInput) {
      if (isCtv) {
        studioSubInput.value = user.subId || user.username || 'ctv01_minh';
        studioSubInput.readOnly = true;
      } else {
        studioSubInput.readOnly = false;
        if (!studioSubInput.value) studioSubInput.value = user?.username || 'vuonggia';
      }
    }

    if (!hasCtvNetwork && state.currentView === 'users') {
      switchView('analytics');
    } else if (hasCtvNetwork && state.currentView === 'users') {
      loadUsersTable();
    }
    requestAnimationFrame(updateSidebarPill);
  }

  async function logoutUser() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (_) {
      // Ignore network errors on logout
    }
    sessionStorage.removeItem('autobiz_logged_in');
    state.authUser = null;
    state.planQuota = null;
    const quotaBar = $('#workspaceQuotaBar');
    if (quotaBar) quotaBar.style.display = 'none';
    try {
      window.postMessage({ action: 'AUTOBIZ_CLEAR_TOKEN' }, window.location.origin);
    } catch (_) {}
    const uInput = $('#authUsername');
    const pInput = $('#authPassword');
    if (uInput) uInput.value = '';
    if (pInput) pInput.value = '';
    showLandingPage();
    showToast('Đã đăng xuất tài khoản.');
  }

  async function loginWithPayload(payload) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Đăng nhập thất bại.');
      }
      state.authUser = data.user;
      sessionStorage.setItem('autobiz_logged_in', '1');
      if (data.token) {
        try {
          window.postMessage({ action: 'AUTOBIZ_SYNC_TOKEN', token: data.token, user: data.user }, window.location.origin);
        } catch (_) {}
      }
      applyRolePermissions(data.user);
      hideLandingPage();
      const modal = $('#modalAuthRole');
      if (modal) modal.classList.remove('open');
      showToast(`Đã chuyển sang tài khoản: ${data.user.displayName}`);
      await loadAnalyticsSummary();
      await loadCatalogProducts();
      if (state.pendingLandingPlan) {
        const wanted = state.pendingLandingPlan;
        state.pendingLandingPlan = null;
        openSubscriptionPlanModal(wanted);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function registerNewUser(payload) {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Đăng ký tài khoản thất bại.');
      }
      state.authUser = data.user;
      if (data.token) {
        try {
          window.postMessage({ action: 'AUTOBIZ_SYNC_TOKEN', token: data.token, user: data.user }, window.location.origin);
        } catch (_) {}
      }
      const modalAuth = $('#modalAuthRole');
      if (modalAuth) modalAuth.classList.remove('open');

      showToast(data.message || 'Đăng ký thành công!');
      applyRolePermissions(data.user);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function chooseOnboardingPersona(persona, hasAffiliates) {
    try {
      const res = await fetch('/api/auth/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona, hasAffiliates })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể thiết lập hồ sơ.');
      }
      state.authUser = data.user;

      showToast(data.message || 'Đã thiết lập không gian làm việc thành công!');
      applyRolePermissions(data.user);
      await loadAnalyticsSummary();
      await loadCatalogProducts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ======================== PAYOUTS & VIETQR RECONCILIATION ========================
  let activeVietQrPayoutId = null;

  async function loadPayouts() {
    try {
      const res = await fetch('/api/payouts');
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success) return;

      const list = Array.isArray(data.requests) ? data.requests : [];
      const balance = data.balance;

      // Render CTV personal balance & history
      if (balance) {
        const balBadge = $('#ctvPayoutBalanceBadge');
        if (balBadge) balBadge.textContent = `Khả dụng: ${formatCurrency(balance.availableBalance)}`;
        if ($('#ctvEarnedComm')) $('#ctvEarnedComm').textContent = formatCurrency(balance.earnedCommission);
        if ($('#ctvPendingComm')) $('#ctvPendingComm').textContent = formatCurrency(balance.pendingAmount);
        if ($('#ctvPaidComm')) $('#ctvPaidComm').textContent = formatCurrency(balance.paidAmount);

        const ctvBody = $('#ctvPayoutHistoryBody');
        if (ctvBody) {
          if (list.length === 0) {
            ctvBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: var(--text-muted); padding: 16px;">Chưa có yêu cầu rút tiền nào.</td></tr>';
          } else {
            ctvBody.innerHTML = list.map((p) => {
              const statusLabel = p.status === 'paid' ? 'Đã thanh toán' : (p.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt');
              const statusClass = p.status === 'paid' ? 'tag-approved' : (p.status === 'rejected' ? 'tag-failed' : 'tag-pending');
              return `<tr class="content-fade-in">
                <td style="font-size: 12px;">${formatDateTime(p.createdAt)}</td>
                <td><strong>${escapeHtml(p.bankCode)}</strong> • ${escapeHtml(p.accountNumber)}<div style="font-size:11px;color:var(--text-muted);">${escapeHtml(p.accountName)}</div></td>
                <td class="tabular-nums"><strong>${formatCurrency(p.amount)}</strong></td>
                <td><span class="tag ${statusClass}">${statusLabel}</span></td>
              </tr>`;
            }).join('');
          }
        }
      }

      // Render Shop Owner / Admin approval table
      const shopBody = $('#shopPayoutTableBody');
      if (shopBody) {
        if (list.length === 0) {
          shopBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">Chưa có yêu cầu rút hoa hồng nào từ CTV.</td></tr>';
        } else {
          shopBody.innerHTML = list.map((p) => {
            const statusLabel = p.status === 'paid' ? 'Đã thanh toán' : (p.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt');
            const statusClass = p.status === 'paid' ? 'tag-approved' : (p.status === 'rejected' ? 'tag-failed' : 'tag-pending');
            const safeQr = encodeURIComponent(p.vietQrUrl || '');
            const safeInfo = encodeURIComponent(`${p.ctvDisplayName} (${p.bankCode} - ${p.accountNumber}) • ${formatCurrency(p.amount)}`);
            return `<tr class="content-fade-in">
              <td><strong>${escapeHtml(p.ctvDisplayName)}</strong><div style="font-size:11px;color:var(--text-muted);">${escapeHtml(p.subId)}</div></td>
              <td><strong>${escapeHtml(p.bankCode)}</strong> • ${escapeHtml(p.accountNumber)}<div style="font-size:11px;color:var(--text-muted);">${escapeHtml(p.accountName)}</div></td>
              <td class="tabular-nums"><strong>${formatCurrency(p.amount)}</strong></td>
              <td><span class="tag ${statusClass}">${statusLabel}</span></td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${p.status === 'pending' ? `
                    <button type="button" class="btn btn-primary btn-sm" data-action="open-vietqr" data-id="${escapeHtml(p.id)}" data-qr="${escapeHtml(safeQr)}" data-info="${escapeHtml(safeInfo)}">Xem VietQR</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="approve-payout" data-id="${escapeHtml(p.id)}">Duyệt</button>
                    <button type="button" class="btn btn-danger-ghost btn-sm" data-action="reject-payout" data-id="${escapeHtml(p.id)}">Từ chối</button>
                  ` : `<span style="font-size:12px;color:var(--text-muted);">${p.processedAt ? formatDateTime(p.processedAt) : '--'}</span>`}
                </div>
              </td>
            </tr>`;
          }).join('');
        }
      }
    } catch (err) {
      console.error('[Payouts Error]', err);
    }
  }

  function openVietQrModal(payoutId, encodedQrUrl, encodedInfo) {
    activeVietQrPayoutId = payoutId;
    const modal = $('#modalVietQr');
    const img = $('#vietQrImage');
    const info = $('#vietQrInfoText');
    if (img) img.src = decodeURIComponent(encodedQrUrl || '');
    if (info) info.textContent = decodeURIComponent(encodedInfo || '');
    if (modal) modal.classList.add('open');
  }

  async function processPayoutStatus(payoutId, status) {
    try {
      const res = await fetch(`/api/payouts/${encodeURIComponent(payoutId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể cập nhật trạng thái.');
      showToast(data.message || 'Đã cập nhật yêu cầu rút tiền!');
      const modal = $('#modalVietQr');
      if (modal) modal.classList.remove('open');
      loadPayouts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function extractUrlData(urlStr) {
    const clean = String(urlStr || '').trim();
    if (!clean) throw new Error('Vui lòng dán đường dẫn URL sản phẩm trước.');
    const res = await fetch('/api/catalog/extract-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: clean })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Không thể bóc tách thông tin từ link.');
    return data.extracted;
  }

  // ======================== LANDING PAGE & ONBOARDING QUESTIONNAIRE ========================
  let pendingSurveyUser = null;
  let activeInviteShopCode = null;

  function showLandingPage() {
    const landing = $('#landingPage');
    const appLayout = $('.app-layout');
    if (landing) landing.style.display = 'flex';
    if (appLayout) appLayout.style.display = 'none';
  }

  function hideLandingPage() {
    const landing = $('#landingPage');
    const appLayout = $('.app-layout');
    if (landing) landing.style.display = 'none';
    if (appLayout) appLayout.style.display = 'flex';
    requestAnimationFrame(() => {
      updateSidebarPill();
      updateAllTabPills();
      const activeSec = $('.view-section.active');
      if (activeSec) triggerStaggerEntrance(activeSec);
    });
  }

  function openRegisterSurvey() {
    pendingSurveyUser = null;
    const modal = $('#modalRegisterSurvey');
    const step1 = $('#surveyStep1');
    const step2 = $('#surveyStep2');
    const step3 = $('#surveyStep3Shop');
    const title = $('#surveyModalTitle');

    if (step1) step1.style.display = 'block';
    if (step2) step2.style.display = 'none';
    if (step3) step3.style.display = 'none';
    if (title) title.textContent = 'Đăng Ký Tài Khoản Mới';
    if (modal) modal.classList.add('open');
  }

  function closeRegisterSurvey() {
    const modal = $('#modalRegisterSurvey');
    if (modal) modal.classList.remove('open');
  }

  async function registerAndCompleteSurvey(regData, surveyData) {
    try {
      showToast('Đang khởi tạo tài khoản & không gian làm việc...');
      const regRes = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regData)
      });
      const regJson = await regRes.json();
      if (!regRes.ok || !regJson.success) {
        throw new Error(regJson.error || 'Đăng ký tài khoản thất bại.');
      }

      state.authUser = regJson.user;

      const onbRes = await fetch('/api/auth/onboarding', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + regJson.token
        },
        body: JSON.stringify(surveyData)
      });
      const onbJson = await onbRes.json();
      if (onbRes.ok && onbJson.success && onbJson.user) {
        state.authUser = onbJson.user;
      }

      sessionStorage.setItem('autobiz_logged_in', '1');
      if (regJson.token) {
        try {
          window.postMessage({ action: 'AUTOBIZ_SYNC_TOKEN', token: regJson.token, user: state.authUser }, window.location.origin);
        } catch (_) {}
      }
      closeRegisterSurvey();
      hideLandingPage();
      applyRolePermissions(state.authUser);
      showToast(onbJson.message || `Chào mừng ${state.authUser.displayName} đến với AutoBiz AI!`);
      await loadAnalyticsSummary();
      await loadCatalogProducts();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadWebhookLogs() {
    const listEl = $('#webhookLogsList');
    if (!listEl) return;
    try {
      const res = await fetch('/api/webhooks/logs');
      if (!res.ok) return;
      const data = await res.json();
      const logs = data.logs || [];
      if (logs.length === 0) {
        listEl.innerHTML = 'Chưa có đơn hàng tự động nào được ghi nhận qua Webhook.';
        return;
      }
      listEl.innerHTML = logs.slice(0, 8).map((log) => {
        const badgeClass = log.result === 'confirmed' ? 'tag-posted' : 'tag-queued';
        const timeStr = log.receivedAt ? new Date(log.receivedAt).toLocaleTimeString('vi-VN') : '';
        return `<div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px dashed var(--border-color); gap:8px;">
          <div>
            <strong>${escapeHtml(log.orderId)}</strong> · <code>${escapeHtml(log.shortCode || log.subId || 'N/A')}</code>
            <span style="color:var(--text-muted);">(${escapeHtml(log.source || 'pos')})</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="tag ${badgeClass}">${escapeHtml(log.result)}</span>
            <span>${timeStr}</span>
          </div>
        </div>`;
      }).join('');
    } catch (err) {
      console.error('[Webhook Logs Error]', err);
    }
  }

  async function handleTestWebhookOrder() {
    const btn = $('#btnTestWebhookOrder');
    if (!btn) return;
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span>Đang gửi Webhook...</span>';
    try {
      const secretInput = $('#settingWebhookSecret');
      const secret = secretInput ? secretInput.value.trim() : '';
      const orderId = `WH-${Date.now().toString().slice(-6)}`;
      const res = await fetch('/api/webhooks/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': secret
        },
        body: JSON.stringify({
          orderId,
          shortCode: 'FA101A',
          subId: 'ctv01_minh',
          orderAmount: 14500000,
          quantity: 1,
          status: 'completed',
          source: 'pancake_pos_demo'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Webhook test thất bại (Hãy tạo ít nhất 1 link tiếp thị trước).');
      }
      showToast(data.message || `Webhook tự động chốt đơn ${orderId} thành công!`);
      await loadWebhookLogs();
      await loadAnalyticsSummary();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.innerHTML = orig;
    }
  }

  // ======================== 3-TIER ACCOUNT & ROLE MANAGEMENT (SUPERADMIN / SHOP / CTV) ========================
  async function loadUsersTable(showSkeleton = false) {
    const tbody = $('#usersTableBody');
    const scopeNote = $('#usersScopeNote');
    if (!tbody) return;
    const startTs = performance.now();
    if (showSkeleton) {
      renderTableSkeleton('#usersTableBody', 6, 4);
    }
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      if (showSkeleton && !isReducedOrMobileMotion()) {
        const elapsed = performance.now() - startTs;
        if (elapsed < 160) await new Promise((r) => setTimeout(r, 160 - elapsed));
      }
      if (!res.ok || !data.success) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${escapeHtml(data.error || 'Không có quyền xem danh sách.')}</td></tr>`;
        return;
      }
      const isSuperAdmin = data.actorRole === 'superadmin';
      if (scopeNote) {
        scopeNote.textContent = isSuperAdmin
          ? 'Chế độ Admin Tổng: Quản lý tất cả Chủ shop & CTV'
          : 'Chế độ Chủ shop: Quản lý danh sách CTV của cửa hàng';
      }
      const users = data.users || [];
      if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Chưa có tài khoản nào.</td></tr>';
        return;
      }

      tbody.innerHTML = users.map((u) => {
        const isActive = u.active !== false;
        const roleSelect = isSuperAdmin
          ? `<select class="form-select" style="padding:4px 8px; font-size:12px;" data-action="change-user-role" data-username="${escapeHtml(u.username)}">
              <option value="ctv" ${u.role === 'ctv' ? 'selected' : ''}>Cộng tác viên (CTV)</option>
              <option value="shop_owner" ${u.role === 'shop_owner' ? 'selected' : ''}>Chủ shop</option>
              <option value="superadmin" ${u.role === 'superadmin' ? 'selected' : ''}>Admin Tổng</option>
            </select>`
          : `<span class="tag tag-tech">CTV</span>`;

        const statusBadge = isActive
          ? '<span class="tag tag-posted">Hoạt động</span>'
          : '<span class="tag tag-failed">Đã khóa</span>';

        return `<tr>
          <td><strong>${escapeHtml(u.username)}</strong></td>
          <td>${escapeHtml(u.displayName || u.username)}</td>
          <td>${roleSelect}</td>
          <td><code>${escapeHtml(u.subId || '—')}</code></td>
          <td>${statusBadge}</td>
          <td>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-user-active" data-username="${escapeHtml(u.username)}" data-next-active="${!isActive}">
                ${isActive ? 'Khóa' : 'Mở'}
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-action="delete-user" data-username="${escapeHtml(u.username)}">
                Xóa
              </button>
            </div>
          </td>
        </tr>`;
      }).join('');
    } catch (err) {
      console.error('[Load Users Error]', err);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    const form = $('#formCreateUser');
    if (!form) return;
    const payload = {
      username: form.username.value.trim(),
      displayName: form.displayName.value.trim(),
      password: form.password.value.trim(),
      role: form.role.value,
      subId: form.subId.value.trim()
    };
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể tạo tài khoản.');
      showToast(data.message || 'Đã tạo & cấp quyền thành công!');
      form.reset();
      await loadUsersTable();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function changeUserRole(username, newRole) {
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể đổi vai trò.');
      showToast(data.message || `Đã đổi vai trò ${username} thành ${newRole}.`);
      await loadUsersTable();
    } catch (err) {
      showToast(err.message, true);
      await loadUsersTable();
    }
  }

  async function toggleUserActive(username, nextActive) {
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể cập nhật trạng thái.');
      showToast(nextActive ? `Đã mở khóa ${username}.` : `Đã tạm khóa ${username}.`);
      await loadUsersTable();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function deleteUserAccount(username) {
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(username)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể xóa tài khoản.');
      showToast(data.message || `Đã xóa tài khoản ${username}.`);
      await loadUsersTable();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ======================== SAAS SUBSCRIPTION PLANS, SOFT-LIMIT QUOTA & VIETQR ========================
  function getPlanLabelText(planId, priceLabel) {
    const cleanId = String(planId || 'starter').toLowerCase();
    if (cleanId === 'team') return 'Team / SMEs (499k)';
    if (cleanId === 'pro') return 'Pro Seller (199k)';
    return priceLabel ? `Starter (${priceLabel})` : 'Starter (0đ)';
  }

  function updateQuotaBarUI(quota) {
    if (!quota) return;
    const planLabel = getPlanLabelText(quota.planId);
    const sidebarPlanBadge = $('#currentPlanBadge');
    if (sidebarPlanBadge) {
      sidebarPlanBadge.textContent = planLabel;
      sidebarPlanBadge.className = quota.planId === 'starter' ? 'tag tag-tech' : 'tag tag-approved';
    }

    const bar = $('#workspaceQuotaBar');
    if (bar) bar.style.display = state.authUser ? 'flex' : 'none';

    const tag = $('#quotaPlanTag');
    if (tag) {
      tag.textContent = planLabel;
      tag.className = quota.planId === 'starter' ? 'tag tag-tech' : 'tag tag-approved';
    }

    const softTag = $('#quotaSoftStatusTag');
    if (softTag) {
      if (quota.softLimitExceeded) {
        softTag.textContent = 'Vượt ngưỡng tham khảo (Soft-limit mở)';
        softTag.className = 'tag tag-pending';
      } else {
        softTag.textContent = 'Trong hạn mức';
        softTag.className = 'tag tag-approved';
      }
    }

    const aiText = $('#quotaAiText');
    const aiFill = $('#quotaAiFill');
    if (aiText && aiFill) {
      if (quota.aiDailyLimit === null) {
        aiText.textContent = `${quota.aiToday || 0} / Không giới hạn`;
        aiFill.style.width = '25%';
        aiFill.classList.remove('is-warn');
      } else {
        const used = quota.aiToday || 0;
        const limit = quota.aiDailyLimit || 5;
        const pct = Math.min(100, Math.round((used / limit) * 100));
        aiText.textContent = `${used} / ${limit}`;
        aiFill.style.width = `${pct}%`;
        aiFill.classList.toggle('is-warn', used > limit);
      }
    }

    const prodText = $('#quotaProdText');
    const prodFill = $('#quotaProdFill');
    if (prodText && prodFill) {
      if (quota.productLimit === null) {
        prodText.textContent = `${quota.productCount || 0} / Không giới hạn`;
        prodFill.style.width = '20%';
        prodFill.classList.remove('is-warn');
      } else {
        const count = quota.productCount || 0;
        const limit = quota.productLimit || 20;
        const pct = Math.min(100, Math.round((count / limit) * 100));
        prodText.textContent = `${count} / ${limit}`;
        prodFill.style.width = `${pct}%`;
        prodFill.classList.toggle('is-warn', count > limit);
      }
    }
  }

  function buildClientSaaSVietQrUrl(planObj) {
    if (!planObj || !planObj.priceMonthly) return '';
    const bank = state.planBankConfig || { bankCode: 'MB', accountNumber: '0876637806', accountName: 'VUONG GIA' };
    const cleanBank = encodeURIComponent(bank.bankCode || 'MB');
    const cleanAcc = encodeURIComponent(bank.accountNumber || '0876637806');
    const cleanName = encodeURIComponent(bank.accountName || 'VUONG GIA');
    const uname = String(state.authUser?.username || 'USER').toUpperCase().replace(/[^A-Z0-9_.-]/g, '');
    const addInfo = encodeURIComponent(`AUTOBIZ ${String(planObj.id || 'PRO').toUpperCase()} ${uname}`);
    return `https://img.vietqr.io/image/${cleanBank}-${cleanAcc}-compact2.png?amount=${planObj.priceMonthly}&addInfo=${addInfo}&accountName=${cleanName}`;
  }

  function renderPlanUpgradeRequestsAdmin(requests) {
    const card = $('#cardPlanUpgradeRequests');
    const tbody = $('#planUpgradeRequestsBody');
    if (!card || !tbody) return;

    const isSuper = state.authUser?.role === 'superadmin';
    card.style.display = isSuper ? 'block' : 'none';
    if (!isSuper) return;

    if (!Array.isArray(requests) || requests.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state">Chưa có yêu cầu nâng cấp gói SaaS nào.</td></tr>';
      return;
    }

    tbody.innerHTML = requests.map((r) => {
      const badgeClass = r.status === 'approved' ? 'tag-approved' : (r.status === 'rejected' ? 'tag-failed' : 'tag-pending');
      const statusText = r.status === 'approved' ? 'Đã duyệt' : (r.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt');
      return `<tr>
        <td><strong>${escapeHtml(r.displayName || r.username)}</strong><div style="font-size:11px;color:var(--text-muted);">@${escapeHtml(r.username)}</div></td>
        <td><strong>${escapeHtml(r.targetPlanName || r.targetPlan)}</strong></td>
        <td class="tabular-nums">${formatCurrency(r.amount)}</td>
        <td><span class="tag ${badgeClass}">${statusText}</span></td>
        <td>
          ${r.status === 'pending' ? `
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-primary btn-sm" data-action="approve-plan" data-id="${escapeHtml(r.id)}">Duyệt</button>
              <button type="button" class="btn btn-danger-ghost btn-sm" data-action="reject-plan" data-id="${escapeHtml(r.id)}">Từ chối</button>
            </div>
          ` : `<span style="font-size:12px;color:var(--text-muted);">${r.processedAt ? formatDateTime(r.processedAt) : '--'}</span>`}
        </td>
      </tr>`;
    }).join('');
  }

  function renderSubscriptionPlanModal() {
    const summaryEl = $('#modalPlanQuotaSummary');
    const gridEl = $('#modalPlanCardsGrid');
    const checkoutBox = $('#planUpgradeCheckoutBox');
    const reqListEl = $('#myPlanRequestsList');
    if (!gridEl) return;

    const q = state.planQuota || { planId: 'starter', planName: 'Starter', aiToday: 0, aiDailyLimit: 5, productCount: 0, productLimit: 20 };
    if (summaryEl) {
      const aiLim = q.aiDailyLimit === null ? 'Không giới hạn' : q.aiDailyLimit;
      const prodLim = q.productLimit === null ? 'Không giới hạn' : q.productLimit;
      summaryEl.innerHTML = `Gói hiện tại: <strong>${escapeHtml(q.planName)}</strong> • AI hôm nay: <strong>${q.aiToday || 0} / ${aiLim}</strong> • Kho hàng: <strong>${q.productCount || 0} / ${prodLim}</strong>`;
    }

    const plans = state.plansList && state.plansList.length ? state.plansList : [];
    gridEl.innerHTML = plans.map((pl) => {
      const isActive = state.selectedPlanId === pl.id;
      const isCurrent = q.planId === pl.id;
      const feats = (pl.features || []).slice(0, 3).map((f) => `<div style="font-size:11.5px;color:var(--text-secondary);">• ${escapeHtml(f)}</div>`).join('');
      return `<button type="button" class="plan-option-card ${isActive ? 'active' : ''}" data-plan-option="${escapeHtml(pl.id)}">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
            <strong style="font-size:14px;color:var(--text-main);">${escapeHtml(pl.name)}</strong>
            ${isCurrent ? '<span class="tag tag-approved" style="font-size:10px;">Đang dùng</span>' : `<span class="tag tag-tech" style="font-size:10px;">${escapeHtml(pl.badge)}</span>`}
          </div>
          <div style="font-size:20px;font-weight:800;color:var(--text-main);margin-bottom:6px;" class="tabular-nums">${escapeHtml(pl.priceLabel)} <span style="font-size:11px;font-weight:500;color:var(--text-muted);">${escapeHtml(pl.periodLabel)}</span></div>
          ${feats}
        </div>
      </button>`;
    }).join('');

    const selectedObj = plans.find((p) => p.id === state.selectedPlanId);
    if (checkoutBox) {
      if (!selectedObj || selectedObj.id === 'starter') {
        checkoutBox.style.display = 'none';
      } else {
        checkoutBox.style.display = 'block';
        const qrImg = $('#planUpgradeQrImg');
        const titleEl = $('#planUpgradeTargetTitle');
        const bankTextEl = $('#planUpgradeBankText');
        const demoBtn = $('#btnDemoActivatePlan');
        const bank = state.planBankConfig || { bankCode: 'MB', accountNumber: '0876637806', accountName: 'VUONG GIA' };
        if (qrImg) qrImg.src = buildClientSaaSVietQrUrl(selectedObj);
        if (titleEl) titleEl.textContent = `Thanh toán VietQR nâng cấp lên ${selectedObj.name} (${selectedObj.priceLabel}${selectedObj.periodLabel})`;
        if (bankTextEl) {
          bankTextEl.innerHTML = `Ngân hàng: <strong>${escapeHtml(bank.bankCode)}</strong> • STK: <strong>${escapeHtml(bank.accountNumber)}</strong> • Chủ TK: <strong>${escapeHtml(bank.accountName)}</strong><br/>Sau khi chuyển khoản (hoặc thử nghiệm), bấm <em>Gửi yêu cầu nâng cấp</em> để lưu lịch sử chờ Admin duyệt.`;
        }
        if (demoBtn) {
          demoBtn.style.display = state.canDemoActivate ? 'inline-flex' : 'none';
          demoBtn.textContent = `Kích hoạt dùng thử ${selectedObj.name} 1 chạm (BGK Demo)`;
        }
      }
    }

    if (reqListEl) {
      const uname = String(state.authUser?.username || '').toLowerCase();
      const mine = (state.planRequests || []).filter((r) => String(r.username || '').toLowerCase() === uname);
      if (mine.length === 0) {
        reqListEl.textContent = 'Chưa có yêu cầu nâng cấp gói nào.';
      } else {
        reqListEl.innerHTML = mine.slice(0, 5).map((r) => {
          const st = r.status === 'approved' ? 'Đã duyệt' : (r.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt');
          return `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--border-color);">
            <span><strong>${escapeHtml(r.targetPlanName || r.targetPlan)}</strong> • ${formatCurrency(r.amount)} (${formatDateTime(r.createdAt)})</span>
            <strong>${st}</strong>
          </div>`;
        }).join('');
      }
    }
  }

  async function loadPlanStatus() {
    if (!state.authUser) return;
    try {
      const res = await fetch('/api/plans/me');
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success) return;
      state.plansList = Array.isArray(data.plans) ? data.plans : [];
      state.planQuota = data.quota || null;
      state.planBankConfig = data.bankConfig || null;
      state.planRequests = Array.isArray(data.requests) ? data.requests : [];
      state.canDemoActivate = Boolean(data.canDemoActivate);

      if (state.planQuota) {
        updateQuotaBarUI(state.planQuota);
      }
      renderPlanUpgradeRequestsAdmin(state.planRequests);
      const modal = $('#modalSubscriptionPlans');
      if (modal && modal.classList.contains('open')) {
        renderSubscriptionPlanModal();
      }
    } catch (err) {
      console.error('[Load Plans Error]', err);
    }
  }

  async function openSubscriptionPlanModal(preselectPlan = null) {
    if (preselectPlan && ['starter', 'pro', 'team'].includes(preselectPlan)) {
      state.selectedPlanId = preselectPlan;
    }
    const modal = $('#modalSubscriptionPlans');
    if (modal) modal.classList.add('open');
    await loadPlanStatus();
    renderSubscriptionPlanModal();
  }

  async function submitPlanUpgradeRequest() {
    const btn = $('#btnSubmitPlanUpgrade');
    if (!btn) return;
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang gửi yêu cầu...';
    try {
      const res = await fetch('/api/plans/upgrade-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPlan: state.selectedPlanId })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể gửi yêu cầu nâng cấp.');
      showToast(data.message || 'Đã gửi yêu cầu nâng cấp gói thành công!');
      await loadPlanStatus();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  }

  async function activateDemoPlan() {
    const btn = $('#btnDemoActivatePlan');
    if (!btn) return;
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang kích hoạt...';
    try {
      const res = await fetch('/api/plans/demo-activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPlan: state.selectedPlanId })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể kích hoạt gói dùng thử.');
      if (data.user) state.authUser = data.user;
      if (data.quota) {
        state.planQuota = data.quota;
        updateQuotaBarUI(data.quota);
      }
      showToast(data.message || 'Đã kích hoạt gói dùng thử cho tài khoản Demo!');
      await loadPlanStatus();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  }

  async function processPlanRequestStatus(id, status) {
    try {
      const res = await fetch(`/api/plans/requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể xử lý yêu cầu nâng cấp.');
      showToast(data.message || 'Đã cập nhật yêu cầu nâng cấp.');
      await loadPlanStatus();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ======================== GLOBAL ATTACHMENTS & INITIALIZATION ========================
  window.AutoBiz = {
    switchView,
    openShortlink,
    copyLink,
    recordOrder,
    loadProductToStudio,
    deleteProduct,
    publishPostNow,
    deletePost,
    changeUserRole,
    toggleUserActive,
    deleteUserAccount,
    chooseOnboardingPersona,
    showLandingPage,
    hideLandingPage,
    openVietQrModal,
    processPayoutStatus,
    openRegisterSurvey,
    applyTheme
  };

  document.addEventListener('DOMContentLoaded', () => {
    // Initialize Dual Theme (Dark Mode default + localStorage + System preference)
    initThemeSystem();

    // Keep sliding pills synced on viewport resize
    let resizeRaf = null;
    window.addEventListener('resize', () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        updateSidebarPill();
        updateAllTabPills();
      });
    });

    // Nav Items click bindings
    $$('.nav-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const view = item.getAttribute('data-view');
        if (view) switchView(view);
      });
    });

    // Mobile Hamburger & Overlay
    const btnMobileMenu = $('#btnMobileMenu');
    const sidebarOverlay = $('#sidebarOverlay');
    if (btnMobileMenu) btnMobileMenu.addEventListener('click', toggleMobileSidebar);
    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeMobileSidebar);

    // Refresh Analytics Button (triggers Skeleton Shimmer + Animated Counter)
    const btnRefreshAnalytics = $('#btnRefreshAnalytics');
    if (btnRefreshAnalytics) {
      btnRefreshAnalytics.addEventListener('click', () => {
        showToast('Đang làm mới số liệu FinTech...');
        loadAnalyticsSummary(true);
      });
    }

    // Catalog Filter Pills
    $$('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        $$('.filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        state.catalogFilter = pill.getAttribute('data-category') || 'all';
        loadCatalogProducts();
      });
    });

    // Catalog Search Input
    const catalogSearchInput = $('#catalogSearch');
    if (catalogSearchInput) {
      let debounceTimer = null;
      catalogSearchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          state.catalogSearch = catalogSearchInput.value;
          loadCatalogProducts();
        }, 300);
      });
    }

    // Modal Add Product
    const btnOpenAddModal = $('#btnOpenAddProductModal');
    const btnCloseAddModal = $('#btnCloseAddProductModal');
    const btnCancelAddModal = $('#btnCancelAddProductModal');
    const formAddProduct = $('#formAddProduct');

    if (btnOpenAddModal) btnOpenAddModal.addEventListener('click', openAddProductModal);
    if (btnCloseAddModal) btnCloseAddModal.addEventListener('click', closeAddProductModal);
    if (btnCancelAddModal) btnCancelAddModal.addEventListener('click', closeAddProductModal);
    if (formAddProduct) formAddProduct.addEventListener('submit', handleSaveNewProduct);

    // Settings Form
    const formSettings = $('#formSettings');
    if (formSettings) formSettings.addEventListener('submit', handleSaveSettings);
    $$('.setting-channel-toggle').forEach((cb) => {
      cb.addEventListener('change', () => applyEnabledChannels(readChannelTogglesFromUI()));
    });
    const studioImageUrlsInput = $('#studioImageUrls');
    if (studioImageUrlsInput) {
      studioImageUrlsInput.addEventListener('input', renderStudioImagePreview);
    }

    // Refresh Queue
    const btnRefreshQueue = $('#btnRefreshQueue');
    if (btnRefreshQueue) btnRefreshQueue.addEventListener('click', () => loadQueuePosts(true));

    // Delegated table action listeners (eliminating inline onclick/onchange)
    const topLinksBody = $('#topLinksTableBody');
    if (topLinksBody) {
      topLinksBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const code = btn.dataset.code || '';
        if (action === 'open-shortlink') openShortlink(code);
        else if (action === 'record-order') recordOrder(code, Number(btn.dataset.price) || 0);
        else if (action === 'copy-link') copyLink(`/r/${code}`);
      });
    }

    const catalogBody = $('#catalogTableBody');
    if (catalogBody) {
      catalogBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = btn.dataset.id || '';
        if (btn.dataset.action === 'load-to-studio') loadProductToStudio(id);
        else if (btn.dataset.action === 'delete-product') deleteProduct(id);
      });
    }

    const queueBody = $('#queueTableBody');
    if (queueBody) {
      queueBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = btn.dataset.id || '';
        if (btn.dataset.action === 'publish-post') publishPostNow(id);
        else if (btn.dataset.action === 'delete-post') deletePost(id);
      });
    }

    const shopPayoutBody = $('#shopPayoutTableBody');
    if (shopPayoutBody) {
      shopPayoutBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const id = btn.dataset.id || '';
        if (action === 'open-vietqr') openVietQrModal(id, btn.dataset.qr || '', btn.dataset.info || '');
        else if (action === 'approve-payout') processPayoutStatus(id, 'paid');
        else if (action === 'reject-payout') processPayoutStatus(id, 'rejected');
      });
    }

    const usersBody = $('#usersTableBody');
    if (usersBody) {
      usersBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const username = btn.dataset.username || '';
        if (btn.dataset.action === 'toggle-user-active') {
          toggleUserActive(username, btn.dataset.nextActive === 'true');
        } else if (btn.dataset.action === 'delete-user') {
          deleteUserAccount(username);
        }
      });
      usersBody.addEventListener('change', (e) => {
        const sel = e.target.closest('select[data-action="change-user-role"]');
        if (sel) {
          changeUserRole(sel.dataset.username || '', sel.value);
        }
      });
    }

    // Listen for live sync events from AutoBiz AI Collector Chrome Extension (v2.0)
    window.addEventListener('message', (event) => {
      if (event.source !== window || !event.data) return;
      if (event.data.action === 'AUTOBIZ_EXTENSION_SYNC') {
        loadCatalogProducts();
        loadAnalyticsSummary();
        showToast('Đã đồng bộ sản phẩm & link mới từ AutoBiz Collector Extension!');
      }
    });

    // Auth Modal bindings (Demo & Registered Username/Password Login Only)
    const modalAuthRole = $('#modalAuthRole');
    const btnOpenAuthModal = $('#btnOpenAuthModal');
    const btnCloseAuthModal = $('#btnCloseAuthModal');
    const btnCancelAuthModal = $('#btnCancelAuthModal');
    const formAuthLogin = $('#formAuthLogin');

    if (btnOpenAuthModal && modalAuthRole) {
      btnOpenAuthModal.addEventListener('click', () => modalAuthRole.classList.add('open'));
    }
    if (btnCloseAuthModal && modalAuthRole) {
      btnCloseAuthModal.addEventListener('click', () => modalAuthRole.classList.remove('open'));
    }
    if (btnCancelAuthModal && modalAuthRole) {
      btnCancelAuthModal.addEventListener('click', () => modalAuthRole.classList.remove('open'));
    }

    // 3-Tier User Management UI bindings
    const formCreateUser = $('#formCreateUser');
    if (formCreateUser) formCreateUser.addEventListener('submit', handleCreateUser);
    const btnRefreshUsers = $('#btnRefreshUsers');
    if (btnRefreshUsers) btnRefreshUsers.addEventListener('click', () => loadUsersTable(true));
    if (formAuthLogin) {
      formAuthLogin.addEventListener('submit', (e) => {
        e.preventDefault();
        loginWithPayload({
          username: $('#authUsername')?.value || '',
          password: $('#authPassword')?.value || ''
        });
      });
    }

    const formAuthRegister = $('#formAuthRegister');
    if (formAuthRegister) {
      formAuthRegister.addEventListener('submit', (e) => {
        e.preventDefault();
        registerNewUser({
          email: $('#regEmail')?.value || '',
          displayName: $('#regDisplayName')?.value || '',
          password: $('#regPassword')?.value || ''
        });
      });
    }
    const btnCancelRegister = $('#btnCancelRegister');
    if (btnCancelRegister && modalAuthRole) {
      btnCancelRegister.addEventListener('click', () => modalAuthRole.classList.remove('open'));
    }

    // Logout & Profile Modal bindings
    const btnLogout = $('#btnLogout');
    if (btnLogout) {
      btnLogout.addEventListener('click', logoutUser);
    }

    const modalProfile = $('#modalProfile');
    const btnOpenProfileModal = $('#btnOpenProfileModal');
    const btnCloseProfileModal = $('#btnCloseProfileModal');
    const btnCancelProfileModal = $('#btnCancelProfileModal');
    const formUpdateProfile = $('#formUpdateProfile');
    const formChangePassword = $('#formChangePassword');

    const openProfileModal = () => {
      if (!modalProfile) return;
      const u = state.authUser || {};
      if ($('#profileDisplayName')) $('#profileDisplayName').value = u.displayName || u.username || '';
      if ($('#profileHotline')) $('#profileHotline').value = u.hotline || '';
      if ($('#profileDefaultShopUrl')) $('#profileDefaultShopUrl').value = u.defaultShopUrl || '';
      if ($('#profileCurrentPassword')) $('#profileCurrentPassword').value = '';
      if ($('#profileNewPassword')) $('#profileNewPassword').value = '';
      if ($('#profileConfirmPassword')) $('#profileConfirmPassword').value = '';
      modalProfile.classList.add('open');
    };

    if (btnOpenProfileModal) btnOpenProfileModal.addEventListener('click', openProfileModal);
    if (btnCloseProfileModal && modalProfile) btnCloseProfileModal.addEventListener('click', () => modalProfile.classList.remove('open'));
    if (btnCancelProfileModal && modalProfile) btnCancelProfileModal.addEventListener('click', () => modalProfile.classList.remove('open'));

    if (formUpdateProfile) {
      formUpdateProfile.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await fetch('/api/auth/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              displayName: $('#profileDisplayName')?.value?.trim() || '',
              hotline: $('#profileHotline')?.value?.trim() || '',
              defaultShopUrl: $('#profileDefaultShopUrl')?.value?.trim() || ''
            })
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Không thể cập nhật hồ sơ.');
          state.authUser = data.user;
          applyRolePermissions(data.user);
          showToast(data.message || 'Đã cập nhật hồ sơ!');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    if (formChangePassword) {
      formChangePassword.addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = $('#profileCurrentPassword')?.value || '';
        const newPassword = $('#profileNewPassword')?.value || '';
        const confirmPassword = $('#profileConfirmPassword')?.value || '';
        if (newPassword !== confirmPassword) {
          showToast('Mật khẩu nhập lại không khớp.', true);
          return;
        }
        try {
          const res = await fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentPassword, newPassword })
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Đổi mật khẩu thất bại.');
          if ($('#profileCurrentPassword')) $('#profileCurrentPassword').value = '';
          if ($('#profileNewPassword')) $('#profileNewPassword').value = '';
          if ($('#profileConfirmPassword')) $('#profileConfirmPassword').value = '';
          showToast(data.message || 'Đổi mật khẩu thành công!');
          if (modalProfile) modalProfile.classList.remove('open');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    // Quyền được lãng quên (Nghị định 13/2023/NĐ-CP) — Xóa vĩnh viễn tài khoản
    const formDeleteAccount = $('#formDeleteAccount');
    if (formDeleteAccount) {
      formDeleteAccount.addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = $('#deleteAccountPassword')?.value || '';
        if (!password) {
          showToast('Vui lòng nhập mật khẩu để xác nhận xóa tài khoản.', true);
          return;
        }
        if (!confirm('Xác nhận xóa vĩnh viễn tài khoản và toàn bộ dữ liệu cá nhân khỏi AutoBiz AI?')) return;
        try {
          const res = await fetch('/api/auth/me', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Không thể xóa tài khoản.');
          if ($('#deleteAccountPassword')) $('#deleteAccountPassword').value = '';
          if (modalProfile) modalProfile.classList.remove('open');
          sessionStorage.removeItem('autobiz_logged_in');
          state.authUser = null;
          try {
            window.postMessage({ action: 'AUTOBIZ_CLEAR_TOKEN' }, window.location.origin);
          } catch (_) {}
          showLandingPage();
          showToast(data.message || 'Đã xóa vĩnh viễn tài khoản theo Nghị định 13.');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    // Quyền truy cập & Xuất dữ liệu cá nhân (.JSON) theo Nghị định 13/2023/NĐ-CP
    const btnExportPersonalData = $('#btnExportPersonalData');
    if (btnExportPersonalData) {
      btnExportPersonalData.addEventListener('click', async () => {
        const orig = btnExportPersonalData.textContent;
        btnExportPersonalData.disabled = true;
        btnExportPersonalData.textContent = 'Đang chuẩn bị bản sao...';
        try {
          const res = await fetch('/api/auth/me/export');
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Không thể xuất dữ liệu cá nhân.');
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
          const dlUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = `autobiz-personal-data-${state.authUser?.username || 'user'}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(dlUrl);
          showToast('Đã tải xuống bản sao dữ liệu cá nhân (.JSON)!');
        } catch (err) {
          showToast(err.message, true);
        } finally {
          btnExportPersonalData.disabled = false;
          btnExportPersonalData.textContent = orig;
        }
      });
    }

    // Bio Link Copy, Shop Invite Link Copy, URL Extractor & VietQR Payout bindings
    const btnCopyBioLink = $('#btnCopyBioLink');
    if (btnCopyBioLink) {
      btnCopyBioLink.addEventListener('click', () => {
        const u = state.authUser?.username || 'admin';
        const url = `${window.location.origin}/u/${encodeURIComponent(u)}`;
        navigator.clipboard?.writeText(url);
        showToast(`Đã sao chép Link Bio: ${url}`);
      });
    }

    const btnCopyShopInviteLink = $('#btnCopyShopInviteLink');
    if (btnCopyShopInviteLink) {
      btnCopyShopInviteLink.addEventListener('click', () => {
        const val = $('#shopInviteLinkInput')?.value || `${window.location.origin}/join/${state.authUser?.username || 'admin'}`;
        navigator.clipboard?.writeText(val);
        showToast('Đã sao chép Link Mời CTV!');
      });
    }

    const btnCopyStudioShortlink = $('#btnCopyStudioShortlink');
    if (btnCopyStudioShortlink) {
      btnCopyStudioShortlink.addEventListener('click', () => {
        const raw = $('#studioGeneratedLinkText')?.textContent || '';
        const parts = raw.split('/r/');
        if (parts.length > 1 && parts[1].trim()) {
          copyLink(`/r/${parts[1].trim()}`);
        } else if (raw.trim()) {
          copyLink(raw.trim());
        }
      });
    }

    const btnExtractUrlToModal = $('#btnExtractUrlToModal');
    if (btnExtractUrlToModal) {
      btnExtractUrlToModal.addEventListener('click', async () => {
        const urlVal = $('#extractProductUrlInput')?.value?.trim() || '';
        const orig = btnExtractUrlToModal.textContent;
        btnExtractUrlToModal.disabled = true;
        btnExtractUrlToModal.textContent = 'Đang lấy...';
        try {
          const ex = await extractUrlData(urlVal);
          const form = $('#formAddProduct');
          if (form) {
            if (form.sku) form.sku.value = ex.sku || '';
            if (form.category) form.category.value = ex.category || 'accessories';
            if (form.name) form.name.value = ex.name || '';
            if (form.price_retail) form.price_retail.value = ex.price_retail || '';
            if (form.affiliate_base_url) form.affiliate_base_url.value = ex.affiliate_base_url || urlVal;
            if (form.specs) form.specs.value = Array.isArray(ex.specs) ? ex.specs.join('\n') : '';
            if (form.images) form.images.value = Array.isArray(ex.images) ? ex.images.join('\n') : '';
          }
          showToast(`Đã tự điền thông tin: ${ex.name}`);
        } catch (err) {
          showToast(err.message, true);
        } finally {
          btnExtractUrlToModal.disabled = false;
          btnExtractUrlToModal.textContent = orig;
        }
      });
    }

    const btnStudioExtractUrl = $('#btnStudioExtractUrl');
    if (btnStudioExtractUrl) {
      btnStudioExtractUrl.addEventListener('click', async () => {
        const urlVal = $('#studioBaseUrl')?.value?.trim() || '';
        const orig = btnStudioExtractUrl.textContent;
        btnStudioExtractUrl.disabled = true;
        btnStudioExtractUrl.textContent = 'Đang lấy...';
        try {
          const ex = await extractUrlData(urlVal);
          if ($('#studioSku')) $('#studioSku').value = ex.sku || '';
          if ($('#studioPrice')) $('#studioPrice').value = ex.price_retail || '';
          if ($('#studioCategory')) $('#studioCategory').value = ex.category || 'auto';
          if ($('#studioRawText')) {
            $('#studioRawText').value = `${ex.name}\n${(ex.specs || []).map((s) => '- ' + s).join('\n')}`.trim();
          }
          if ($('#studioImageUrls') && Array.isArray(ex.images) && ex.images.length) {
            $('#studioImageUrls').value = ex.images.join('\n');
            renderStudioImagePreview();
          }
          showToast(`Đã bóc tách từ link: ${ex.name}`);
        } catch (err) {
          showToast(err.message, true);
        } finally {
          btnStudioExtractUrl.disabled = false;
          btnStudioExtractUrl.textContent = orig;
        }
      });
    }

    const formCreatePayout = $('#formCreatePayout');
    if (formCreatePayout) {
      formCreatePayout.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await fetch('/api/payouts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bankCode: $('#payoutBankCode')?.value || 'MB',
              accountNumber: $('#payoutAccountNumber')?.value?.trim() || '',
              accountName: $('#payoutAccountName')?.value?.trim() || '',
              amount: Number($('#payoutAmount')?.value) || 0
            })
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Gửi yêu cầu rút tiền thất bại.');
          showToast(data.message || 'Đã gửi yêu cầu rút hoa hồng!');
          if ($('#payoutAmount')) $('#payoutAmount').value = '';
          loadPayouts();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    const btnRefreshPayouts = $('#btnRefreshPayouts');
    if (btnRefreshPayouts) btnRefreshPayouts.addEventListener('click', loadPayouts);
    const btnCloseVietQrModal = $('#btnCloseVietQrModal');
    const btnCancelVietQr = $('#btnCancelVietQr');
    const btnConfirmVietQrPaid = $('#btnConfirmVietQrPaid');
    const modalVietQr = $('#modalVietQr');
    if (btnCloseVietQrModal && modalVietQr) btnCloseVietQrModal.addEventListener('click', () => modalVietQr.classList.remove('open'));
    if (btnCancelVietQr && modalVietQr) btnCancelVietQr.addEventListener('click', () => modalVietQr.classList.remove('open'));
    if (btnConfirmVietQrPaid) {
      btnConfirmVietQrPaid.addEventListener('click', () => {
        if (activeVietQrPayoutId) processPayoutStatus(activeVietQrPayoutId, 'paid');
      });
    }

    // Settings Hub Sub-Tab Switching & Channel Connection Tests
    $$('.settings-tab-btn').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const targetTab = tabBtn.getAttribute('data-settings-tab');
        $$('.settings-tab-btn').forEach((b) => b.classList.remove('active'));
        tabBtn.classList.add('active');
        $$('.settings-tab-panel').forEach((panel) => {
          panel.style.display = panel.getAttribute('data-settings-panel') === targetTab ? 'block' : 'none';
        });
        updateTabPill($('#settingsSubTabs'));
      });
    });

    const btnTestFb = $('#btnTestFb');
    if (btnTestFb) {
      btnTestFb.addEventListener('click', async () => {
        const orig = btnTestFb.textContent;
        btnTestFb.disabled = true;
        btnTestFb.textContent = 'Đang kiểm tra...';
        try {
          const res = await fetch('/api/test-fb', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fanpageId: $('#settingFanpageId')?.value?.trim() || '',
              facebookPageToken: $('#settingFacebookPageToken')?.value?.trim() || ''
            })
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Kết nối Facebook thất bại.');
          showToast(data.message || 'Kết nối Facebook Fanpage thành công!');
        } catch (err) {
          showToast(err.message, true);
        } finally {
          btnTestFb.disabled = false;
          btnTestFb.textContent = orig;
        }
      });
    }

    const btnTestInstagram = $('#btnTestInstagram');
    if (btnTestInstagram) {
      btnTestInstagram.addEventListener('click', async () => {
        const orig = btnTestInstagram.textContent;
        btnTestInstagram.disabled = true;
        btnTestInstagram.textContent = 'Đang kiểm tra...';
        try {
          const res = await fetch('/api/test-instagram', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instagramAccountId: $('#settingInstagramAccountId')?.value?.trim() || '',
              instagramAccessToken: $('#settingInstagramAccessToken')?.value?.trim() || ''
            })
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Kết nối Instagram thất bại.');
          showToast(data.message || 'Kết nối Instagram Business thành công!');
        } catch (err) {
          showToast(err.message, true);
        } finally {
          btnTestInstagram.disabled = false;
          btnTestInstagram.textContent = orig;
        }
      });
    }

    const btnCopyTrackScript = $('#btnCopyTrackScript');
    if (btnCopyTrackScript) {
      btnCopyTrackScript.addEventListener('click', () => {
        const val = $('#shopTrackingScriptInput')?.value || '';
        navigator.clipboard?.writeText(val);
        showToast('Đã sao chép mã Tracking Cookie cho Website Shop!');
      });
    }

    const cookieDaysSelect = $('#settingCookieWindowDays');
    if (cookieDaysSelect) {
      cookieDaysSelect.addEventListener('change', () => {
        const trackInput = $('#shopTrackingScriptInput');
        if (trackInput) {
          trackInput.value = `<script src="${window.location.origin}/ab-track.js?days=${cookieDaysSelect.value}"></script>`;
        }
      });
    }

    const btnImportOrdersFile = $('#btnImportOrdersFile');
    if (btnImportOrdersFile) {
      btnImportOrdersFile.addEventListener('click', async () => {
        const fileInput = $('#orderImportFile');
        const resultBox = $('#orderImportResult');
        const file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) {
          showToast('Vui lòng chọn file .CSV hoặc .XLSX trước khi nhập.', true);
          return;
        }
        const origText = btnImportOrdersFile.textContent;
        btnImportOrdersFile.disabled = true;
        btnImportOrdersFile.textContent = 'Đang đối soát...';
        try {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('source', $('#settingOrderAttributionSource')?.value || 'csv_import');
          const res = await fetch('/api/orders/import', { method: 'POST', body: fd });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || 'Đối soát file thất bại.');
          showToast(data.message);
          if (resultBox && data.report) {
            const r = data.report;
            resultBox.innerHTML = `<div class="callout-emerald">
              <strong>Đối soát hoàn tất (${r.totalRows} dòng):</strong>
              +${r.importedCount} đơn chốt mới (<strong>${formatCurrency(r.totalRevenueAdded)}</strong>, HH: <strong>${formatCurrency(r.totalCommissionAdded)}</strong>) • ${r.duplicateCount} trùng mã • ${r.ignoredCount} bỏ qua • ${r.failedCount} không khớp.
            </div>`;
          }
          fileInput.value = '';
          await loadAnalyticsSummary(true);
        } catch (err) {
          showToast(err.message, true);
          if (resultBox) resultBox.innerHTML = `<span class="text-coral">${escapeHtml(err.message)}</span>`;
        } finally {
          btnImportOrdersFile.disabled = false;
          btnImportOrdersFile.textContent = origText;
        }
      });
    }

    // Webhook UI bindings
    const btnTestWebhookOrder = $('#btnTestWebhookOrder');
    if (btnTestWebhookOrder) btnTestWebhookOrder.addEventListener('click', handleTestWebhookOrder);
    const btnCopyWebhookUrl = $('#btnCopyWebhookUrl');
    if (btnCopyWebhookUrl) {
      btnCopyWebhookUrl.addEventListener('click', () => {
        const val = $('#settingWebhookUrl')?.value || `${window.location.origin}/api/webhooks/order`;
        navigator.clipboard?.writeText(val);
        showToast('Đã sao chép Webhook URL!');
      });
    }

    // Landing Page Entry & Bypass bindings
    const btnLandingLogin = $('#btnLandingLogin');
    const btnLandingHeroLogin = $('#btnLandingHeroLogin');
    const btnLandingRegister = $('#btnLandingRegister');
    const btnLandingHeroRegister = $('#btnLandingHeroRegister');
    const btnLandingBottomRegister = $('#btnLandingBottomRegister');
    const btnBypassToWorkspace = $('#btnBypassToWorkspace');
    const btnBackToLanding = $('#btnBackToLanding');

    const openLoginFromLanding = () => {
      const modal = $('#modalAuthRole');
      if (modal) {
        modal.classList.add('open');
        const modalTitle = modal.querySelector('.modal-title');
        if (modalTitle) modalTitle.textContent = 'Đăng Nhập';
      }
    };

    const linkSwitchToRegister = $('#linkSwitchToRegister');
    if (linkSwitchToRegister) {
      linkSwitchToRegister.addEventListener('click', (e) => {
        e.preventDefault();
        const modal = $('#modalAuthRole');
        if (modal) modal.classList.remove('open');
        openRegisterSurvey();
      });
    }

    const linkSwitchToLogin = $('#linkSwitchToLogin');
    if (linkSwitchToLogin) {
      linkSwitchToLogin.addEventListener('click', (e) => {
        e.preventDefault();
        closeRegisterSurvey();
        openLoginFromLanding();
      });
    }

    if (btnLandingLogin) btnLandingLogin.addEventListener('click', openLoginFromLanding);
    if (btnLandingHeroLogin) btnLandingHeroLogin.addEventListener('click', openLoginFromLanding);
    if (btnLandingRegister) btnLandingRegister.addEventListener('click', openRegisterSurvey);
    if (btnLandingHeroRegister) btnLandingHeroRegister.addEventListener('click', openRegisterSurvey);

    // Landing 3-Tier SaaS Plan buttons
    $$('.js-landing-select-plan').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-plan') || 'starter';
        if (state.authUser) {
          hideLandingPage();
          openSubscriptionPlanModal(chosen);
        } else if (chosen === 'starter') {
          openRegisterSurvey();
        } else {
          state.pendingLandingPlan = chosen;
          openLoginFromLanding();
          showToast(`Đăng nhập tài khoản Demo (admin / autobiz2026) hoặc tạo tài khoản để xem VietQR nâng cấp gói ${chosen.toUpperCase()}.`);
        }
      });
    });

    // Subscription Plan Modal & Soft-Limit Quota bindings
    const btnOpenPlanModal = $('#btnOpenPlanModal');
    const btnQuotaOpenPlanModal = $('#btnQuotaOpenPlanModal');
    const btnClosePlanModal = $('#btnClosePlanModal');
    const modalSubscriptionPlans = $('#modalSubscriptionPlans');
    const modalPlanCardsGrid = $('#modalPlanCardsGrid');
    const btnSubmitPlanUpgrade = $('#btnSubmitPlanUpgrade');
    const btnDemoActivatePlan = $('#btnDemoActivatePlan');
    const btnRefreshPlanRequests = $('#btnRefreshPlanRequests');
    const planUpgradeRequestsBody = $('#planUpgradeRequestsBody');

    if (btnOpenPlanModal) btnOpenPlanModal.addEventListener('click', () => openSubscriptionPlanModal());
    if (btnQuotaOpenPlanModal) btnQuotaOpenPlanModal.addEventListener('click', () => openSubscriptionPlanModal('pro'));
    if (btnClosePlanModal && modalSubscriptionPlans) {
      btnClosePlanModal.addEventListener('click', () => modalSubscriptionPlans.classList.remove('open'));
    }
    if (modalPlanCardsGrid) {
      modalPlanCardsGrid.addEventListener('click', (e) => {
        const card = e.target.closest('button[data-plan-option]');
        if (!card) return;
        state.selectedPlanId = card.getAttribute('data-plan-option') || 'pro';
        renderSubscriptionPlanModal();
      });
    }
    if (btnSubmitPlanUpgrade) btnSubmitPlanUpgrade.addEventListener('click', submitPlanUpgradeRequest);
    if (btnDemoActivatePlan) btnDemoActivatePlan.addEventListener('click', activateDemoPlan);
    if (btnRefreshPlanRequests) btnRefreshPlanRequests.addEventListener('click', loadPlanStatus);
    if (planUpgradeRequestsBody) {
      planUpgradeRequestsBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = btn.dataset.id || '';
        if (btn.dataset.action === 'approve-plan') processPlanRequestStatus(id, 'approved');
        else if (btn.dataset.action === 'reject-plan') processPlanRequestStatus(id, 'rejected');
      });
    }
    if (btnLandingBottomRegister) btnLandingBottomRegister.addEventListener('click', openRegisterSurvey);

    // Landing Category Filter Tabs & FAQ Accordion (AI Studio pattern)
    const landingCategoryTabs = $('#landingCategoryTabs');
    const landingGalleryGrid = $('#landingGalleryGrid');
    if (landingCategoryTabs && landingGalleryGrid) {
      landingCategoryTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.landing-filter-tab');
        if (!tab) return;
        const filter = tab.getAttribute('data-filter') || 'all';
        $$('.landing-filter-tab', landingCategoryTabs).forEach((btn) => {
          const active = btn === tab;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });
        $$('.landing-media-card', landingGalleryGrid).forEach((card) => {
          const cat = card.getAttribute('data-category');
          card.classList.toggle('is-hidden', filter !== 'all' && cat !== filter);
        });
      });
    }

    const landingFaqList = $('#landingFaqList');
    if (landingFaqList) {
      landingFaqList.addEventListener('click', (e) => {
        const trigger = e.target.closest('.landing-faq-trigger');
        if (!trigger) return;
        const item = trigger.closest('.landing-faq-item');
        if (!item) return;
        const willOpen = !item.classList.contains('is-open');
        $$('.landing-faq-item', landingFaqList).forEach((el) => {
          el.classList.remove('is-open');
          const btn = el.querySelector('.landing-faq-trigger');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
        if (willOpen) {
          item.classList.add('is-open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    }
    if (btnBypassToWorkspace) {
      btnBypassToWorkspace.addEventListener('click', () => {
        openLoginFromLanding();
        showToast('Vui lòng đăng nhập bằng tài khoản Demo (admin / autobiz2026 hoặc ctv01_minh / ctv2026).');
      });
    }
    if (btnBackToLanding) {
      btnBackToLanding.addEventListener('click', () => {
        sessionStorage.removeItem('autobiz_logged_in');
        showLandingPage();
      });
    }

    // Dismiss modal when clicking on backdrop
    $$('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.remove('open');
        }
      });
    });

    // Step-by-Step Questionnaire Form bindings
    const formSurveyStep1 = $('#formSurveyStep1');
    const btnCloseRegisterSurvey = $('#btnCloseRegisterSurvey');
    const btnCancelSurvey = $('#btnCancelSurvey');
    const optRoleShop = $('#optRoleShop');
    const optRoleAffiliate = $('#optRoleAffiliate');
    const optCtvYes = $('#optCtvYes');
    const optCtvNo = $('#optCtvNo');
    const btnBackToStep1 = $('#btnBackToStep1');
    const btnBackToStep2 = $('#btnBackToStep2');

    if (btnCloseRegisterSurvey) btnCloseRegisterSurvey.addEventListener('click', closeRegisterSurvey);
    if (btnCancelSurvey) btnCancelSurvey.addEventListener('click', closeRegisterSurvey);

    if (formSurveyStep1) {
      formSurveyStep1.addEventListener('submit', async (e) => {
        e.preventDefault();
        const consentEl = $('#surveyConsentNd13');
        if (consentEl && !consentEl.checked) {
          showToast('Vui lòng xác nhận đủ 16 tuổi và đồng ý Chính sách bảo mật (NĐ 13/2023/NĐ-CP).', true);
          return;
        }
        pendingSurveyUser = {
          email: $('#surveyEmail')?.value?.trim() || '',
          displayName: $('#surveyDisplayName')?.value?.trim() || '',
          password: $('#surveyPassword')?.value || ''
        };

        // If user arrived via /join/:shopCode, register directly as CTV of that Shop
        if (activeInviteShopCode) {
          try {
            showToast(`Đang đăng ký làm CTV cho Shop @${activeInviteShopCode}...`);
            const res = await fetch('/api/auth/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...pendingSurveyUser, inviteShopOwner: activeInviteShopCode })
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.error || 'Đăng ký CTV thất bại.');
            state.authUser = data.user;
            sessionStorage.setItem('autobiz_logged_in', '1');
            if (data.token) {
              try {
                window.postMessage({ action: 'AUTOBIZ_SYNC_TOKEN', token: data.token, user: data.user }, window.location.origin);
              } catch (_) {}
            }
            activeInviteShopCode = null;
            closeRegisterSurvey();
            hideLandingPage();
            applyRolePermissions(state.authUser);
            showToast(`Chào mừng CTV ${state.authUser.displayName} gia nhập hệ thống!`);
            await loadAnalyticsSummary();
            await loadCatalogProducts();
          } catch (err) {
            showToast(err.message, true);
          }
          return;
        }

        const step1 = $('#surveyStep1');
        const step2 = $('#surveyStep2');
        const title = $('#surveyModalTitle');
        if (step1) step1.style.display = 'none';
        if (step2) step2.style.display = 'block';
        if (title) title.textContent = 'Định Hướng Tài Khoản';
      });
    }

    if (btnBackToStep1) {
      btnBackToStep1.addEventListener('click', () => {
        const step1 = $('#surveyStep1');
        const step2 = $('#surveyStep2');
        const title = $('#surveyModalTitle');
        if (step1) step1.style.display = 'block';
        if (step2) step2.style.display = 'none';
        if (title) title.textContent = 'Đăng Ký Tài Khoản Mới';
      });
    }

    if (optRoleShop) {
      optRoleShop.addEventListener('click', () => {
        if (!pendingSurveyUser) return;
        pendingSurveyUser.role = 'shop_owner';
        const step2 = $('#surveyStep2');
        const step3 = $('#surveyStep3Shop');
        const title = $('#surveyModalTitle');
        if (step2) step2.style.display = 'none';
        if (step3) step3.style.display = 'block';
        if (title) title.textContent = 'Xác Nhận Mô Hình';
      });
    }

    if (btnBackToStep2) {
      btnBackToStep2.addEventListener('click', () => {
        const step2 = $('#surveyStep2');
        const step3 = $('#surveyStep3Shop');
        const title = $('#surveyModalTitle');
        if (step2) step2.style.display = 'block';
        if (step3) step3.style.display = 'none';
        if (title) title.textContent = 'Định Hướng Tài Khoản';
      });
    }

    if (optRoleAffiliate) {
      optRoleAffiliate.addEventListener('click', () => {
        if (!pendingSurveyUser) return;
        registerAndCompleteSurvey(pendingSurveyUser, {
          persona: 'independent_affiliate',
          hasAffiliates: false
        });
      });
    }

    if (optCtvYes) {
      optCtvYes.addEventListener('click', () => {
        if (!pendingSurveyUser) return;
        registerAndCompleteSurvey(pendingSurveyUser, {
          persona: 'shop_with_affiliates',
          hasAffiliates: true
        });
      });
    }

    if (optCtvNo) {
      optCtvNo.addEventListener('click', () => {
        if (!pendingSurveyUser) return;
        registerAndCompleteSurvey(pendingSurveyUser, {
          persona: 'shop_solo',
          hasAffiliates: false
        });
      });
    }

    // Default Landing Display, CTV Invite (/join/:shopCode) & Hidden Admin Portal (/admin)
    const joinMatch = window.location.pathname.match(/^\/join\/([a-zA-Z0-9_.-]+)/);
    const isAdminPath = ['/admin', '/admin/'].includes(window.location.pathname) || window.location.search.includes('role=admin');
    const isExplicitAppPath = ['/app', '/dashboard', '/cockpit'].includes(window.location.pathname);
    const hasActiveLoginSession = sessionStorage.getItem('autobiz_logged_in') === '1';

    if (joinMatch && joinMatch[1]) {
      activeInviteShopCode = joinMatch[1];
      showLandingPage();
      openRegisterSurvey();
      const banner = $('#inviteShopBanner');
      const nameSpan = $('#inviteShopNameText');
      if (banner) banner.style.display = 'block';
      if (nameSpan) nameSpan.textContent = `@${activeInviteShopCode}`;
      const title = $('#surveyModalTitle');
      if (title) title.textContent = `Đăng Ký CTV Cho Shop @${activeInviteShopCode}`;
    } else if (isAdminPath) {
      hideLandingPage();
      const modal = $('#modalAuthRole');
      if (modal) {
        modal.classList.add('open');
        const modalTitle = modal.querySelector('.modal-title');
        if (modalTitle) modalTitle.textContent = 'Cổng Đăng Nhập Quản Trị Viên (Admin Portal)';
        const uInput = $('#authUsername');
        const pInput = $('#authPassword');
        if (uInput) {
          uInput.value = '';
          uInput.focus();
        }
        if (pInput) {
          pInput.value = '';
        }
        showToast('Truy cập Cổng Quản Trị Viên qua /admin. Vui lòng đăng nhập bằng tài khoản Quản trị hoặc Demo.');
      }
    } else if (hasActiveLoginSession) {
      hideLandingPage();
    } else if (isExplicitAppPath) {
      showLandingPage();
      openLoginFromLanding();
      showToast('Vui lòng đăng nhập bằng tài khoản Demo (admin / autobiz2026 hoặc ctv01_minh / ctv2026).');
    } else {
      showLandingPage();
    }

    // Init Studio, Auth & Default view
    initStudio();
    loadAuthState();
    switchView('analytics');

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  });

})();
