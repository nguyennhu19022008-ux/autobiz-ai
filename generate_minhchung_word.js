/**
 * generate_minhchung_word.js
 * Xuất Hồ sơ Minh chứng Dự án chuẩn Công văn 11677/KH-SGDĐT & Nghị định 30/2020/NĐ-CP
 * Tên tệp: 01_HO_SO_DU_THI_CHINH/THPTNguyenDu_LV03_DA01_Minhchung.docx
 * - Phông chữ 100% Times New Roman, màu chữ 100% đen (#000000)
 * - Khổ A4 (210 x 297 mm), căn lề chuẩn NĐ 30: Trên 2,0 cm | Dưới 2,0 cm | Trái 3,0 cm | Phải 1,5 cm
 * - Văn bản 14pt (28 half-pt), căn đều hai bên, thụt đầu dòng 1,0 cm (567 twips)
 * - Nhúng đầy đủ 24 ảnh minh chứng: 6 biểu đồ khảo sát (N=10.920) + 10 ảnh Live Production + 8 ảnh giao dịch/tư vấn thực tế
 */

const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  ImageRun, Footer, PageNumber
} = require('docx');

const COLOR_BLACK = "000000";
const COLOR_HEADER_BG = "F2F2F2";
const SCREENSHOTS_DIR = 'C:\\Users\\Admin\\Desktop\\BO_KE_HOACH_DU_AN_AUTOBIZ_AI\\05_ANH_MINH_HOA';

// Thụt đầu dòng chuẩn 1,0 cm = 567 twips; khổ chữ chuẩn 14pt = 28 half-points
const INDENT_1CM = 567;
const LINE_SPACING_1_3 = 312;

function p(text, opts = {}) {
  const {
    bold = false,
    italic = false,
    size = 28,
    align = AlignmentType.JUSTIFIED,
    spaceBefore = 0,
    spaceAfter = 100,
    firstLine = INDENT_1CM,
    color = COLOR_BLACK
  } = opts;
  return new Paragraph({
    alignment: align,
    indent: firstLine > 0 ? { firstLine } : undefined,
    spacing: { before: spaceBefore, after: spaceAfter, line: LINE_SPACING_1_3, lineRule: "auto" },
    children: [new TextRun({ text, bold, italic, size, font: "Times New Roman", color })]
  });
}

function leadPara(boldPrefix, text, keepNext = false) {
  const children = [];
  if (boldPrefix) {
    children.push(new TextRun({ text: boldPrefix + " ", bold: true, size: 28, font: "Times New Roman", color: COLOR_BLACK }));
  }
  children.push(new TextRun({ text, size: 28, font: "Times New Roman", color: COLOR_BLACK }));
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    keepNext,
    indent: { firstLine: INDENT_1CM },
    spacing: { after: 100, line: LINE_SPACING_1_3, lineRule: "auto" },
    children
  });
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    alignment: AlignmentType.LEFT,
    spacing: { before: 220, after: 110, line: LINE_SPACING_1_3, lineRule: "auto" },
    children: [new TextRun({ text, bold: true, size: 28, font: "Times New Roman", color: COLOR_BLACK })]
  });
}

function cell(text, isHeader = false, widthPct = 20, align = AlignmentType.LEFT) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: isHeader ? { type: ShadingType.SOLID, color: COLOR_HEADER_BG } : undefined,
    margins: { top: 75, bottom: 75, left: 80, right: 80 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
      left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
      right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK }
    },
    children: String(text).split('\n').map((line) => new Paragraph({
      alignment: align,
      spacing: { after: 35, before: 35, line: 276, lineRule: "auto" },
      children: [new TextRun({
        text: line,
        bold: isHeader,
        size: 24, // 12pt chuẩn bảng biểu Nghị định 30/2020/NĐ-CP
        font: "Times New Roman",
        color: COLOR_BLACK
      })]
    }))
  });
}

function makeTable(headers, rows, colWidths) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: headers.map((h, i) => cell(h, true, colWidths[i], AlignmentType.CENTER))
      }),
      ...rows.map((r) => new TableRow({
        cantSplit: true,
        children: r.map((v, i) => cell(v, false, colWidths[i], i === 0 ? AlignmentType.CENTER : AlignmentType.LEFT))
      }))
    ]
  });
}

function embedImage(fullPath, caption, width = 540, height = 212) {
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Thiếu file hình ảnh minh chứng bắt buộc: ${fullPath}`);
  }
  const imgBuf = fs.readFileSync(fullPath);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      keepNext: true,
      spacing: { before: 120, after: 60 },
      children: [
        new ImageRun({
          data: imgBuf,
          transformation: { width, height }
        })
      ]
    }),
    p(caption, {
      italic: true,
      size: 28,
      align: AlignmentType.CENTER,
      firstLine: 0,
      spaceAfter: 140,
      color: COLOR_BLACK
    })
  ];
}

function embedChart(filename, caption) {
  return embedImage(path.join(__dirname, 'charts', filename), caption, 540, 212);
}

function embedUiShot(filename, caption, maxW = 500, maxH = 310) {
  const fullPath = path.join(SCREENSHOTS_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Thiếu ảnh chụp giao diện: ${fullPath}`);
  }
  const imgBuf = fs.readFileSync(fullPath);
  const origW = imgBuf.readUInt32BE(16) || 1440;
  const origH = imgBuf.readUInt32BE(20) || 900;
  const scale = Math.min(maxW / origW, maxH / origH);
  const w = Math.round(origW * scale);
  const h = Math.round(origH * scale);
  return embedImage(fullPath, caption, w, h);
}

function embedPortraitGrid(items, maxW = 225, maxH = 300) {
  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const borders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    const pair = items.slice(i, i + 2);
    const cells = pair.map(([filename, caption]) => {
      const fullPath = path.join(SCREENSHOTS_DIR, filename);
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Thiếu file ảnh minh chứng: ${fullPath}`);
      }
      const imgBuf = fs.readFileSync(fullPath);
      const origW = imgBuf.readUInt32BE(16) || 800;
      const origH = imgBuf.readUInt32BE(20) || 1600;
      const scale = Math.min(maxW / origW, maxH / origH);
      const w = Math.round(origW * scale);
      const h = Math.round(origH * scale);
      return new TableCell({
        width: { size: 50, type: WidthType.PERCENTAGE },
        margins: { top: 80, bottom: 80, left: 80, right: 80 },
        borders,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 40, after: 60 },
            children: [new ImageRun({ data: imgBuf, transformation: { width: w, height: h } })]
          }),
          p(caption, {
            italic: true,
            size: 26, // 13pt chuẩn chú thích hai cột
            align: AlignmentType.CENTER,
            firstLine: 0,
            spaceAfter: 90,
            color: COLOR_BLACK
          })
        ]
      });
    });
    if (cells.length === 1) {
      cells.push(new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, borders, children: [p("", { firstLine: 0 })] }));
    }
    rows.push(new TableRow({ cantSplit: true, children: cells }));
  }
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: noBorder, bottom: noBorder, left: noBorder, right: noBorder,
      insideHorizontal: noBorder, insideVertical: noBorder
    },
    rows
  });
}

async function main() {
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 28, color: COLOR_BLACK },
          paragraph: { spacing: { line: LINE_SPACING_1_3, lineRule: "auto" } }
        }
      }
    },
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 }, // Khổ A4 chuẩn (210mm x 297mm)
          margin: {
            top: 1134,    // 2,0 cm
            bottom: 1134, // 2,0 cm
            left: 1701,   // 3,0 cm
            right: 850,   // 1,5 cm
            footer: 567   // 1,0 cm
          }
        }
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({ text: "Trang ", size: 24, font: "Times New Roman", color: COLOR_BLACK }),
                new TextRun({ children: [PageNumber.CURRENT], size: 24, font: "Times New Roman", color: COLOR_BLACK }),
                new TextRun({ text: " / ", size: 24, font: "Times New Roman", color: COLOR_BLACK }),
                new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 24, font: "Times New Roman", color: COLOR_BLACK })
              ]
            })
          ]
        })
      },
      children: [
        p("TRƯỜNG THPT NGUYỄN DU (XÃ NGÃI GIAO)", {
          bold: true, size: 26, align: AlignmentType.CENTER, firstLine: 0, spaceAfter: 30
        }),
        p("PHỤ LỤC MINH CHỨNG DỰ ÁN (CÔNG VĂN 11677/KH-SGDĐT)", {
          bold: true, size: 26, align: AlignmentType.CENTER, firstLine: 0, spaceAfter: 40
        }),
        p("----o0o----", {
          size: 26, align: AlignmentType.CENTER, firstLine: 0, spaceAfter: 140
        }),
        p("HỒ SƠ MINH CHỨNG THỰC NGHIỆM, KIỂM THỬ & VẬN HÀNH SẢN PHẨM", {
          bold: true, size: 32, align: AlignmentType.CENTER, firstLine: 0, spaceAfter: 70
        }),
        p("Dự án: AutoBiz AI (LV03 - DA01) | Đội thi: Vương Gia & Khang Thịnh | GVHD: Thầy Đỗ Xuân Hưng", {
          bold: true, italic: true, size: 28, align: AlignmentType.CENTER, firstLine: 0, spaceAfter: 180
        }),

        h1("1. MINH CHỨNG HỆ THỐNG ĐANG VẬN HÀNH TRỰC TUYẾN (LIVE PRODUCTION)"),
        makeTable(
          ["STT", "Thành phần Minh chứng", "Đường dẫn / Định danh Trực tiếp", "Trạng thái Xác thực (Cập nhật 29/11/2026)"],
          [
            ["01", "WebApp 6 Phân hệ (Dual Theme Sáng/Tối)", "https://autobiz-ai-seven.vercel.app", "HTTP 200 OK, 0 lỗi Console, Minimalist FinTech UI (commit d24b4c4), hỗ trợ 5 kênh (Facebook, Instagram, TikTok, Zalo OA, Shopee)."],
            ["02", "Hạ tầng Vercel & Cơ sở dữ liệu Đám mây", "Vercel Edge + Supabase Postgres (ap-southeast-1)\nKiểm tra: /api/db/status", "Vercel: Ready (566 CDN req, 0% Error). Supabase: Healthy (Singapore), bật bảo mật RLS (enable_rls_backend_only),\ncô lập Multi-Tenant."],
            ["03", "Trang Link Bio Công khai & Link Mời CTV", "/u/admin & /join/admin", "Tự động xuất bản trang mua hàng gắn tracking /r/:code kèm sub_id chuyển hướng HTTP 302 tới trang sản phẩm thật & tuyển CTV tự động."],
            ["04", "Động cơ Tài chính Thực & VietQR Napas", "/api/orders/import, /ab-track.js, /api/payouts", "Chế độ Click không mua = 0đ, đối soát đơn thật Webhook POS/CSV chống trùng orderId & sinh mã VietQR MB Bank (500.000đ) quét ngay trên web."],
            ["05", "Bộ Slide Thuyết trình (Trang 0 + 12 Trang)", "https://autobiz-ai-seven.vercel.app/slides", "HTTP 200 OK, tích hợp Trang bản quyền DESIGN BY VUONGGIA & 6 biểu đồ khảo sát 300 DPI."],
            ["06", "Kho Mã nguồn & Fanpage Thử nghiệm Thật", "github.com/nguyennhu19022008-ux/autobiz-ai\nFanpage Laptop Vương Gia (ID: 1154184381110692)", "Nhánh main, bảo mật scrypt + Rate Limit 429; kết nối Meta Graph API v21.0 & Chrome Extension v2.0."],
            ["07", "Video Giới thiệu Dự án (Full HD 1080p)", "02_THUYET_TRINH_VA_QUAY_VIDEO\n/THPTNguyenDu_LV03_DA01_Video.mp4", "Thời lượng 2 phút 57 giây (1920×1080, 30fps, 77,2 MB — đạt chuẩn ≤ 03 phút), quay trực tiếp 2 thành viên cùng thao tác live Điện Máy Xanh, Studio AI 5 kênh, VietQR & hạ tầng thật."]
          ],
          [9, 21, 34, 36]
        ),

        h1("2. MINH CHỨNG KHẢO SÁT THỰC NGHIỆM 2 PHÍA (N = 10.920)"),
        leadPara("Quy mô mẫu:", "Tổng mẫu khảo sát gồm N = 10.920 người (trong đó Phía cung B2B: N = 5.240 hộ kinh doanh & KOC; Phía cầu B2C: N = 5.680 người tiêu dùng).", true),
        leadPara("Kết quả then chốt:", "Mức độ đồng thuận đạt 94% thị trường (cả người bán lẫn người mua), xác nhận nhu cầu cấp thiết về công cụ tự động hóa đa kênh gắn với minh bạch dòng tiền hoa hồng."),
        ...embedChart("chart1_b2b_scale_channels.png", "Hình 1: Quy mô & Kênh bán hàng của nhóm Chủ shop/KOC B2B (N = 5.240)."),
        ...embedChart("chart2_b2b_categories_pain.png", "Hình 2: Cơ cấu 5 ngành hàng & Khó khăn lớn nhất của người bán (N = 5.240)."),
        ...embedChart("chart3_b2b_difficulties_pricing.png", "Hình 3: Điểm nghẽn vận hành & Mức giá sẵn sàng chi trả của B2B (N = 5.240)."),
        ...embedChart("chart4_b2c_platforms_influence.png", "Hình 4: Hành vi mua sắm đa nền tảng của Người tiêu dùng B2C (N = 5.680)."),
        ...embedChart("chart5_b2c_affiliate_barriers.png", "Hình 5: Rào cản tham gia Affiliate của lực lượng trẻ B2C (N = 5.680)."),
        ...embedChart("chart6_adoption_comparison.png", "Hình 6: Tỷ lệ sẵn sàng đón nhận giải pháp AutoBiz AI (94% đồng thuận)."),

        h1("3. MINH CHỨNG KIỂM THỬ TỰ ĐỘNG (71/71 PASS) & THỬ TẢI 452 CTV"),
        leadPara("Kết quả QA toàn diện:", "Nhóm tự xây dựng bộ kiểm thử tự động gồm 71 bài test chạy liên tục trên Local Engine và môi trường Production thật (Vercel + Supabase), đạt tỷ lệ 100% PASS sau 2 vòng kiểm định (đã phát hiện và vá triệt để lỗ hổng xác thực mặc định PROD-06 ở commit 5739877)."),
        makeTable(
          ["Bộ Kiểm Thử Tự Động", "Phạm Vi Kiểm Định", "Kết Quả Thực Tế"],
          [
            ["QA Toàn Diện (tests/test_comprehensive_qa.js)", "30 case Local (Auth/RBAC, Brute-Force 429, Multi-Tenant, Click 60s/Bot, Toán học FinTech, CSV/Webhook, VietQR, Studio 5 kênh) + 8 case Production Live", "38 / 38 PASS (100%)\nThời gian: 12,39 giây"],
            ["Đóng Gói & E2E (scripts/verify_build_and_e2e.js)", "Kiểm tra Cache-Control chống Cache Poisoning, Responsive 4 khung hình, Calm Mobile & 17 endpoint HTTP 200", "17 / 17 PASS (100%)\n0 lỗi HTTP 404"],
            ["Nghiệp Vụ v1.0 & v1.1 (tests/test_v1_completion.js)", "URL Extractor, SSR Bio /u/:username, Link mời /join/:shop, Tài chính thực 0đ khi chỉ click, CSV Import & /ab-track.js", "16 / 16 PASS (100%)"],
            ["Thử Tải FinTech (452 CTV đồng thời)", "452 CTV / 21.486 clicks / 812 đơn hàng (GMV 3.015.129.600đ | HH 185.826.787đ | Thực thu 2.829.302.813đ)", "Tốc độ tổng hợp báo cáo:\n5 mili-giây (0,005s)"]
          ],
          [32, 46, 22]
        ),

        h1("4. ẢNH CHỤP MÀN HÌNH THỰC TẾ SẢN PHẨM & HẠ TẦNG CLOUD PRODUCTION"),
        leadPara("Nguồn ảnh xác thực:", "Toàn bộ 10 ảnh dưới đây được chụp trực tiếp trên hệ thống trực tuyến https://autobiz-ai-seven.vercel.app cùng bảng điều khiển vận hành thật trên Vercel & Supabase PostgreSQL (cập nhật ngày 29/11/2026)."),
        ...embedUiShot("02_Trang_Chu_Landing_Light.png", "Hình 7: Trang chủ giới thiệu mới (Light Editorial) tách biệt hoàn toàn với Workspace, nêu rõ 3 chỉ số cốt lõi: 94% đồng thuận, 0đ hoa hồng ảo và 5ms xử lý.", 490, 290),
        ...embedUiShot("05_Tong_Quan_FinTech_ChuShop_Light.png", "Hình 8: Giao diện Tổng quan & FinTech (Chế độ Sáng — Light Mode) hiển thị số liệu đối soát thực tế: GMV 11.650.000đ, Hoa hồng 1.202.000đ, Thực thu 10.448.000đ & thẻ lọc spam click.", 490, 290),
        ...embedUiShot("07_Tong_Quan_FinTech_ChuShop_Dark.png", "Hình 9: Giao diện Tổng quan & FinTech (Chế độ Tối — Dark Mode #09090B) chuyển đổi 1 chạm mượt mà, giữ nguyên đầy đủ dữ liệu thời gian thực.", 490, 290),
        ...embedUiShot("15_Modal_Doi_Soat_VietQR_Light.png", "Hình 10: Chức năng thanh toán hoa hồng CTV trực tiếp qua mã VietQR Napas 247 (MB Bank 0876637806 — 500.000 VND) tự động sinh mã & sẵn sàng quét trên web.", 490, 290),
        ...embedUiShot("06_Trang_Link_Bio_Cong_Khai.png", "Hình 11: Trang Link Bio công khai (/u/:username) hiển thị danh mục sản phẩm thực tế gắn link rút gọn tracking /r/:code tự động kèm sub_id.", 490, 290),
        ...embedUiShot("08_Studio_Da_Kenh_5_NenTang_Dark.png", "Hình 12: Studio Đa Kênh AI hỗ trợ 5 nền tảng (Facebook, Instagram Business, TikTok Script, Zalo OA, Shopee SEO) kèm công cụ bóc tách URL sản phẩm tự động.", 490, 290),
        ...embedUiShot("13_Cai_Dat_DoiSoat_CSV_Webhook_Cookie_Dark.png", "Hình 13: Cài Đặt Tab 4 — Chế độ Tài chính thực (Click không mua = 0đ), mã nhúng Cookie /ab-track.js, Import file CSV/XLSX và Webhook POS.", 490, 290),
        ...embedUiShot("14_Quan_Ly_Tai_Khoan_LinkMoi_CTV_Dark.png", "Hình 14: Quản Lý Tài Khoản phân quyền RBAC 3 cấp & Link tuyển dụng / Mời CTV (/join/admin) tự động gán về đúng Chủ shop.", 490, 290),
        ...embedUiShot("16_MinhChung_Vercel_Production.png", "Hình 15: Minh chứng triển khai Production thực tế trên Vercel (autobiz-ai-seven.vercel.app — Status Ready, 566 CDN Requests, 241 Function Invocations, Error Rate 0%).", 490, 240),
        ...embedUiShot("17_MinhChung_Supabase_PostgreSQL.png", "Hình 16: Minh chứng Cơ sở dữ liệu đám mây Supabase PostgreSQL (dự án autobiz-ai — Status Healthy, máy chủ ap-southeast-1 Singapore, bật bảo mật RLS enable_rls_backend_only).", 490, 240),

        h1("5. MINH CHỨNG GIAO DỊCH, ĐẶT CỌC & TƯ VẤN KHÁCH HÀNG THỰC TẾ (08 ẢNH)"),
        p("Dưới đây là 08 ảnh chụp lưu trữ giao dịch chuyển khoản đặt cọc, thanh toán đơn hàng và trao đổi tư vấn khách hàng thực tế phát sinh trong quá trình vận hành thí điểm chuỗi cung ứng Laptop – Điện máy kết hợp nền tảng AutoBiz AI (từ tháng 05/2026 đến tháng 11/2026):"),
        ...embedUiShot("18_MinhChung_Zalo_Khach_AMau.png", "Hình 17: Trao đổi tư vấn mẫu Laptop trực tiếp qua Zalo với khách hàng (A Mau) kèm hình ảnh máy thực tế phục vụ chốt đơn.", 470, 270),
        ...embedUiShot("19_MinhChung_Messenger_ThayQuangToan.png", "Hình 18: Khách hàng hỏi mua theo bài đăng mã máy tự động (Gia Vương - MÃ MÁY: 230 - HP ENVY X360 15) qua Messenger và báo giá chốt đơn.", 470, 270),
        embedPortraitGrid([
          ["20_BienLai_ACB_300k_12_05.png", "Hình 19: Biên lai chuyển khoản thực tế qua ACB — 300.000 VNĐ (12/05/2026, MGD 2788)."],
          ["21_BienLai_Agribank_500k_18_05.png", "Hình 20: Biên lai Agribank — 500.000 VNĐ đến VUONG GIA (18/05/2026, MGD 149820512)."],
          ["22_BienLai_Agribank_1000k_28_05.png", "Hình 21: Biên lai Agribank — 1.000.000 VNĐ đến VUONG GIA (28/05/2026, MGD 143684140)."],
          ["23_BienLai_Agribank_200k_10_06.png", "Hình 22: Biên lai Agribank — 200.000 VNĐ đến VUONG GIA (10/06/2026, MGD 144069664)."],
          ["24_BienLai_Agribank_300k_13_11.png", "Hình 23: Biên lai đặt cọc máy tính thực tế qua Agribank — 300.000 VNĐ (Cô Diện, 13/11/2026, MGD 145906730)."],
          ["25_BienLai_Agribank_5778k_21_11.png", "Hình 24: Biên lai thanh toán đơn máy tính qua Agribank — 5.778.000 VNĐ cho VUONG GIA (21/11/2026, MGD 147158246)."]
        ], 225, 290)
      ]
    }]
  });

  const buffer = await Packer.toBuffer(doc);
  const outProject = path.join(__dirname, 'THPTNguyenDu_LV03_DA01_Minhchung.docx');
  const outDesktop = 'C:\\Users\\Admin\\Desktop\\BO_KE_HOACH_DU_AN_AUTOBIZ_AI\\01_HO_SO_DU_THI_CHINH\\THPTNguyenDu_LV03_DA01_Minhchung.docx';
  fs.writeFileSync(outProject, buffer);
  try {
    fs.writeFileSync(outDesktop, buffer);
    console.log('Generated Minh chung Word Doc:', outDesktop, buffer.length, 'bytes');
  } catch (e) {
    const alt = outDesktop.replace('.docx', '_v2.docx');
    fs.writeFileSync(alt, buffer);
    console.log('Main file locked, saved Minh chung alt:', alt, buffer.length, 'bytes');
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
