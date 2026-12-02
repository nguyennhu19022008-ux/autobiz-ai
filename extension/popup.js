/**
 * AUTOBIZ AI COLLECTOR v2.0 — POPUP CONTROLLER (popup.js)
 * Hỗ trợ thu thập sản phẩm 5 ngành hàng, đẩy vào Kho hàng (/api/products),
 * sinh nội dung 5 kênh (/api/ai/omni-generate) & tạo Shortlink Affiliate (/r/:code).
 */

document.addEventListener('DOMContentLoaded', () => {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  const prodNameInput = document.getElementById('prodNameInput');
  const prodCategoryInput = document.getElementById('prodCategoryInput');
  const prodPriceInput = document.getElementById('prodPriceInput');
  const prodCommInput = document.getElementById('prodCommInput');
  const prodChannelInput = document.getElementById('prodChannelInput');
  const prodUrlInput = document.getElementById('prodUrlInput');
  const capturedImagesGroup = document.getElementById('capturedImagesGroup');
  const capturedImagesLabel = document.getElementById('capturedImagesLabel');
  const capturedImagesBox = document.getElementById('capturedImagesBox');
  const rawTextInput = document.getElementById('rawTextInput');
  let capturedImages = [];

  function renderCapturedImages() {
    if (!capturedImagesGroup || !capturedImagesBox || !capturedImagesLabel) return;
    capturedImagesBox.innerHTML = '';
    if (!capturedImages.length) {
      capturedImagesGroup.style.display = 'none';
      return;
    }
    capturedImagesGroup.style.display = 'block';
    capturedImagesLabel.textContent = `Ảnh sản phẩm đã lấy (${capturedImages.length}):`;
    capturedImages.forEach((url, idx) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:relative; width:50px; height:50px; border:1px solid #E5E7EB; border-radius:4px; overflow:hidden; background:#FFFFFF;';
      const img = document.createElement('img');
      img.src = url;
      img.style.cssText = 'width:100%; height:100%; object-fit:cover;';
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.title = 'Xóa ảnh này';
      rm.style.cssText = 'position:absolute; top:1px; right:1px; width:16px; height:16px; border:none; border-radius:2px; background:rgba(17,24,39,0.8); color:#FFF; font-size:11px; line-height:14px; cursor:pointer; padding:0;';
      rm.addEventListener('click', () => {
        capturedImages.splice(idx, 1);
        renderCapturedImages();
      });
      wrap.appendChild(img);
      wrap.appendChild(rm);
      capturedImagesBox.appendChild(wrap);
    });
  }

  const btnGrabCurrentTab = document.getElementById('btnGrabCurrentTab');
  const btnSaveCatalog = document.getElementById('btnSaveCatalog');
  const btnGenerateOmni = document.getElementById('btnGenerateOmni');
  const statusMsg = document.getElementById('statusMsg');
  const resultBox = document.getElementById('resultBox');
  const shortlinkText = document.getElementById('shortlinkText');
  const btnCopyShortlink = document.getElementById('btnCopyShortlink');
  const omniSummary = document.getElementById('omniSummary');
  const openFullAppBtn = document.getElementById('openFullAppBtn');
  const quickStatusText = document.getElementById('quickStatusText');

  const backendUrlInput = document.getElementById('backendUrlInput');
  const btnPresetVercel = document.getElementById('btnPresetVercel');
  const btnPresetLocal = document.getElementById('btnPresetLocal');
  const subIdInput = document.getElementById('subIdInput');
  const saveBtn = document.getElementById('saveBtn');
  const connectionStatus = document.getElementById('connectionStatus');
  const extAuthUser = document.getElementById('extAuthUser');
  const extAuthPass = document.getElementById('extAuthPass');
  const btnExtLogin = document.getElementById('btnExtLogin');
  const btnExtLogout = document.getElementById('btnExtLogout');
  const extAuthStatus = document.getElementById('extAuthStatus');

  const DEFAULT_VERCEL_URL = 'https://autobiz-ai-seven.vercel.app';
  let currentBackendUrl = DEFAULT_VERCEL_URL;
  let currentSubId = 'vuonggia';
  let currentAuthToken = '';

  function authHeaders() {
    const h = { 'Content-Type': 'application/json' };
    if (currentAuthToken) {
      h.Authorization = `Bearer ${currentAuthToken}`;
    }
    return h;
  }

  function updateExtAuthStatus(label, isErr = false) {
    if (!extAuthStatus) return;
    extAuthStatus.style.color = isErr ? '#7F1D1D' : '#166534';
    extAuthStatus.textContent = label;
  }

  if (btnPresetVercel) {
    btnPresetVercel.addEventListener('click', () => {
      backendUrlInput.value = DEFAULT_VERCEL_URL;
      saveBtn.click();
    });
  }
  if (btnPresetLocal) {
    btnPresetLocal.addEventListener('click', () => {
      backendUrlInput.value = 'http://localhost:3000';
      saveBtn.click();
    });
  }

  // 1. Chuyển tab
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');
      tabBtns.forEach((b) => b.classList.remove('active'));
      tabPanes.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = document.getElementById(targetId);
      if (pane) pane.classList.add('active');
    });
  });

  // 2. Nạp cấu hình đã lưu
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(['backendUrl', 'subId', 'authToken'], (res) => {
      if (res.backendUrl) {
        currentBackendUrl = res.backendUrl.trim().replace(/\/$/, '');
        backendUrlInput.value = currentBackendUrl;
      }
      if (res.subId) {
        currentSubId = res.subId.trim();
        subIdInput.value = currentSubId;
      }
      if (res.authToken) {
        currentAuthToken = String(res.authToken).trim();
        updateExtAuthStatus('Đã có phiên đăng nhập (Bearer Token).');
      } else {
        updateExtAuthStatus('Chưa đăng nhập — vui lòng đăng nhập hoặc mở WebApp.', true);
      }
      checkServerHealth(currentBackendUrl);
    });
  } else {
    checkServerHealth(currentBackendUrl);
  }

  // 2b. Đăng nhập / Đăng xuất nhanh từ Extension Settings
  if (btnExtLogin) {
    btnExtLogin.addEventListener('click', async () => {
      const username = extAuthUser ? extAuthUser.value.trim() : '';
      const password = extAuthPass ? extAuthPass.value : '';
      if (!username || !password) {
        return updateExtAuthStatus('Nhập đầy đủ tên đăng nhập và mật khẩu.', true);
      }
      const orig = btnExtLogin.textContent;
      btnExtLogin.disabled = true;
      btnExtLogin.textContent = 'Đang xử lý...';
      try {
        const res = await fetch(`${currentBackendUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.token) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        currentAuthToken = data.token;
        if (data.user && data.user.subId) {
          currentSubId = data.user.subId;
          subIdInput.value = currentSubId;
        }
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
          chrome.storage.sync.set({ authToken: currentAuthToken, subId: currentSubId });
        }
        if (extAuthPass) extAuthPass.value = '';
        updateExtAuthStatus(`Đã đăng nhập: ${data.user?.displayName || username}`);
        checkServerHealth(currentBackendUrl);
      } catch (err) {
        updateExtAuthStatus(`Lỗi: ${err.message}`, true);
      } finally {
        btnExtLogin.disabled = false;
        btnExtLogin.textContent = orig;
      }
    });
  }

  if (btnExtLogout) {
    btnExtLogout.addEventListener('click', () => {
      currentAuthToken = '';
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
        chrome.storage.sync.remove(['authToken']);
      }
      updateExtAuthStatus('Đã đăng xuất Extension.', true);
      checkServerHealth(currentBackendUrl);
    });
  }

  // 3. Lưu cấu hình
  saveBtn.addEventListener('click', () => {
    const val = backendUrlInput.value.trim().replace(/\/$/, '') || DEFAULT_VERCEL_URL;
    const sub = subIdInput.value.trim() || 'vuonggia';
    currentBackendUrl = val;
    currentSubId = sub;

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
      chrome.storage.sync.set({ backendUrl: val, subId: sub }, () => {
        saveBtn.textContent = 'Đã lưu cấu hình';
        setTimeout(() => { saveBtn.textContent = 'Lưu Cấu Hình Kết Nối'; }, 1500);
        checkServerHealth(val);
      });
    } else {
      checkServerHealth(val);
    }
  });

  async function checkServerHealth(url) {
    quickStatusText.textContent = `Máy chủ: ${url.replace(/^https?:\/\//, '')}`;
    connectionStatus.textContent = '- Đang kiểm tra kết nối máy chủ AutoBiz AI...';
    try {
      const res = await fetch(`${url}/api/analytics/summary`, {
        method: 'GET',
        headers: authHeaders()
      });
      if (res.status === 401) {
        connectionStatus.style.color = '#92400E';
        connectionStatus.textContent = '- Máy chủ sẵn sàng. Vui lòng đăng nhập tài khoản Demo ở trên để đồng bộ.';
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const totalProd = data?.summary?.totalProducts ?? 0;
        const totalClicks = data?.summary?.totalClicks ?? 0;
        connectionStatus.style.color = '#166534';
        connectionStatus.textContent = `- Đã kết nối thành công (${totalProd} sản phẩm | ${totalClicks} lượt click Affiliate).`;
      } else {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch (e) {
      connectionStatus.style.color = '#7F1D1D';
      connectionStatus.textContent = `- Chưa kết nối được máy chủ tại ${url}. Hãy kiểm tra server đã bật chưa.`;
    }
  }

  function setStatus(msg, type = 'loading') {
    statusMsg.className = `status-msg ${type}`;
    statusMsg.textContent = msg;
  }

  // 4. Lấy thông tin từ Tab đang mở (Shopee / TikTok / Web)
  function detectCategoryFromTitle(title) {
    const t = String(title || '').toLowerCase();
    if (/laptop|macbook|thinkpad|dell|asus|hp|lenovo|iphone|ipad|màn hình|\bpc\b|máy tính|điện thoại/.test(t)) return 'tech';
    if (/sữa rửa mặt|kem chống|kem dưỡng|serum|\bson\b|nước hoa|mỹ phẩm|dầu gội|sữa tắm|cerave|hasaki|skincare|lotion/.test(t)) return 'fmcg';
    if (/áo|quần|váy|đầm|giày|dép|hoodie|túi xách|thời trang/.test(t)) return 'fashion';
    if (/nồi|chảo|quạt|máy hút|đèn|bình giữ nhiệt|gia dụng|\bkệ\b/.test(t)) return 'home';
    return 'accessories';
  }

  btnGrabCurrentTab.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0]) {
          const tab = tabs[0];
          if (tab.title) {
            const cleanTitle = tab.title
              .replace(/\| Shopee Việt Nam/gi, '')
              .replace(/- TikTok Shop/gi, '')
              .trim();
            prodNameInput.value = cleanTitle;
            prodCategoryInput.value = detectCategoryFromTitle(cleanTitle);
          }
          if (tab.url && /^https?:\/\//i.test(tab.url)) {
            prodUrlInput.value = tab.url;
          }
          // Thu thập hình ảnh sản phẩm từ trang đang mở
          if (chrome.scripting && tab.id) {
            chrome.scripting.executeScript(
              {
                target: { tabId: tab.id },
                func: () => {
                  const urls = [];
                  const seen = new Set();
                  const addUrl = (u) => {
                    if (!u || typeof u !== 'string') return;
                    const clean = u.trim().split(' ')[0];
                    if (!/^https?:\/\//i.test(clean)) return;
                    if (/logo|icon|avatar|badge|sprite|1x1|blank\.|pixel/i.test(clean)) return;
                    if (!seen.has(clean)) {
                      seen.add(clean);
                      urls.push(clean);
                    }
                  };
                  document.querySelectorAll('meta[property="og:image"], meta[name="twitter:image"]').forEach((m) => addUrl(m.content));
                  document.querySelectorAll('img').forEach((img) => {
                    const rect = img.getBoundingClientRect();
                    const w = Math.max(img.naturalWidth || 0, rect.width || 0);
                    const h = Math.max(img.naturalHeight || 0, rect.height || 0);
                    if (w >= 180 && h >= 180) {
                      addUrl(img.currentSrc || img.src || img.getAttribute('data-src'));
                    }
                  });
                  return urls.slice(0, 6);
                }
              },
              (results) => {
                if (chrome.runtime.lastError) {
                  setStatus('- Đã lấy tiêu đề & link (trang này hạn chế quét ảnh tự động).', 'success');
                  return;
                }
                capturedImages = (results && results[0] && Array.isArray(results[0].result)) ? results[0].result : [];
                renderCapturedImages();
                setStatus(
                  capturedImages.length
                    ? `- Đã lấy tiêu đề, ${capturedImages.length} ảnh sản phẩm & đường dẫn.`
                    : '- Đã lấy tiêu đề, nhận diện ngành hàng & đường dẫn từ Tab hiện tại.',
                  'success'
                );
              }
            );
          } else {
            setStatus('- Đã lấy tiêu đề, nhận diện ngành hàng & đường dẫn từ Tab hiện tại.', 'success');
          }
        }
      });
    }
  });

  // 5. Lưu sản phẩm vào Kho Hàng Đa Ngành (POST /api/products)
  btnSaveCatalog.addEventListener('click', async () => {
    const name = prodNameInput.value.trim();
    const category = prodCategoryInput.value;
    const priceRetail = Number(prodPriceInput.value) || 0;
    const commissionRate = Number(prodCommInput.value) || 10;
    const affiliateBaseUrl = prodUrlInput.value.trim() || 'https://shopee.vn';
    const rawDesc = rawTextInput.value.trim();

    if (!name && !rawDesc) {
      return setStatus('- Vui lòng nhập Tên mặt hàng hoặc Mô tả thô.', 'error');
    }

    const origSaveLabel = btnSaveCatalog.textContent;
    btnSaveCatalog.disabled = true;
    btnSaveCatalog.textContent = 'Đang lưu...';
    setStatus('- Đang lưu sản phẩm vào Kho Hàng Đa Ngành...', 'loading');
    try {
      const specsList = rawDesc ? rawDesc.split('\n').map((s) => s.trim()).filter(Boolean) : [];
      const res = await fetch(`${currentBackendUrl}/api/products`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name: name || rawDesc.split('\n')[0].slice(0, 80),
          category,
          price_retail: priceRetail,
          commission_rate: commissionRate,
          affiliate_base_url: affiliateBaseUrl,
          images: capturedImages,
          specs: specsList
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể lưu sản phẩm');
      }
      setStatus(`- Đã lưu "${data.product.name}" (Mã: ${data.product.sku}) vào Kho Hàng Đa Ngành.`, 'success');
      notifyWebAppRefresh();
    } catch (err) {
      setStatus(`- Lỗi: ${err.message}`, 'error');
    } finally {
      btnSaveCatalog.disabled = false;
      btnSaveCatalog.textContent = origSaveLabel;
    }
  });

  // 6. Sinh 5 kênh + Tạo Shortlink Affiliate (/r/:code)
  btnGenerateOmni.addEventListener('click', async () => {
    const name = prodNameInput.value.trim();
    const category = prodCategoryInput.value;
    const priceRetail = Number(prodPriceInput.value) || 0;
    const commissionRate = Number(prodCommInput.value) || 10;
    const channel = prodChannelInput.value || 'tiktok';
    const baseUrl = prodUrlInput.value.trim() || 'https://shopee.vn';
    const rawDesc = rawTextInput.value.trim();

    if (!name && !rawDesc) {
      return setStatus('- Vui lòng nhập Tên mặt hàng hoặc Mô tả để AI xử lý.', 'error');
    }

    const origOmniLabel = btnGenerateOmni.textContent;
    btnGenerateOmni.disabled = true;
    btnGenerateOmni.textContent = 'Đang sinh nội dung 5 kênh...';
    setStatus('- Đang tạo Shortlink Affiliate & sinh nội dung 5 kênh...', 'loading');
    resultBox.classList.remove('visible');

    try {
      // Bước 1: Tạo Shortlink /r/:code
      const linkRes = await fetch(`${currentBackendUrl}/api/affiliate/shorten`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          baseUrl,
          productName: name || rawDesc.slice(0, 60),
          priceRetail,
          commissionRate,
          channel,
          campaign: 'ext_collector_2026',
          subId: currentSubId
        })
      });
      const linkData = await linkRes.json();
      if (!linkRes.ok || !linkData.success) {
        throw new Error(linkData.error || 'Lỗi tạo Shortlink');
      }

      const linkObj = linkData.entry || linkData.link || {};
      const fullShortUrl = linkData.shortUrl || `${currentBackendUrl}/r/${linkObj.shortCode}`;

      // Bước 2: Gọi Gemini AI sinh 5 kênh
      const combinedText = `${name}\nGiá: ${priceRetail.toLocaleString('vi-VN')}đ\n${rawDesc}`;
      const aiRes = await fetch(`${currentBackendUrl}/api/ai/omni-generate`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          rawText: combinedText,
          category,
          affiliateUrl: fullShortUrl,
          campaign: 'ext_collector_2026',
          subId: currentSubId
        })
      });
      const aiData = await aiRes.json();
      if (!aiRes.ok || !aiData.success) {
        throw new Error(aiData.error || 'Lỗi sinh nội dung 5 kênh');
      }

      shortlinkText.textContent = fullShortUrl;
      const ch = aiData.channels || {};
      omniSummary.innerHTML = [
        `- Đã sinh đủ 5 bản: Facebook (${(ch.facebook || '').length} ký tự), Instagram, TikTok Script (${(ch.tiktok || '').length} ký tự), Zalo OA, Shopee SEO.`,
        `- Hoa hồng dự kiến/đơn: ${Math.round((priceRetail * commissionRate) / 100).toLocaleString('vi-VN')} VNĐ.`
      ].join('<br>');

      resultBox.classList.add('visible');
      setStatus('- Hoàn tất! Đã tạo Shortlink & nội dung 5 kênh.', 'success');
      notifyWebAppRefresh();
    } catch (err) {
      setStatus(`- Lỗi: ${err.message}`, 'error');
    } finally {
      btnGenerateOmni.disabled = false;
      btnGenerateOmni.textContent = origOmniLabel;
    }
  });

  // 7. Sao chép Shortlink
  btnCopyShortlink.addEventListener('click', () => {
    const text = shortlinkText.textContent;
    if (!text || text === '-') return;
    navigator.clipboard.writeText(text).then(() => {
      btnCopyShortlink.textContent = 'ĐÃ CHÉP';
      setTimeout(() => { btnCopyShortlink.textContent = 'SAO CHÉP'; }, 1500);
    }).catch(() => {
      setStatus('- Không thể tự động sao chép, vui lòng copy thủ công.', 'error');
    });
  });

  // 8. Mở WebApp
  openFullAppBtn.addEventListener('click', () => {
    const targetUrl = `${currentBackendUrl}/`;
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.create({ url: targetUrl });
    } else {
      window.open(targetUrl, '_blank');
    }
  });

  function notifyWebAppRefresh() {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.query({}, (tabs) => {
        if (chrome.runtime.lastError || !Array.isArray(tabs)) return;
        tabs.forEach((t) => {
          if (t.url && t.url.startsWith(currentBackendUrl)) {
            chrome.tabs.sendMessage(t.id, { action: 'AUTOBIZ_REFRESH_DATA' }, () => {
              void chrome.runtime.lastError;
            });
          }
        });
      });
    }
  }
});
