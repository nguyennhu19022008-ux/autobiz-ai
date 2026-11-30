# -*- coding: utf-8 -*-
"""
scripts/build_and_audit_thuyetminh_docx.py
Sinh & Tự kiểm định (Audit Gate) Bản Thuyết minh Dự án AutoBiz AI chuẩn Công văn 11677/KH-SGDĐT
- Bố cục: 01 Trang bìa + 10 Trang nội dung A4 (tổng 11 trang)
- Hình thức: 100% nội dung Times New Roman, 14pt, #000000; 0 ký tự chấm tròn (•);
             gạch đầu dòng (-) cấp 1, dấu cộng thụt lề 0.55cm (+) cấp 2;
             nền tiêu đề bảng #F2F2F2, cantSplit, tblHeader; 6 biểu đồ 300 DPI rộng 15.4cm.
"""
import os
import re
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CHARTS_DIR = os.path.join(ROOT_DIR, 'charts_doc')
OUT_PROJECT = os.path.join(ROOT_DIR, 'THPTNguyenDu_LV03_DA01_Thuyetminh.docx')
OUT_DESKTOP = os.path.join(r'C:\Users\Admin\Desktop\BO_KE_HOACH_DU_AN_AUTOBIZ_AI\01_HO_SO_DU_THI_CHINH', 'THPTNguyenDu_LV03_DA01_Thuyetminh.docx')

BLACK = RGBColor(0x00, 0x00, 0x00)
BURGUNDY_COVER = RGBColor(0x00, 0x00, 0x00)

def set_run_font(run, size_pt=14, bold=False, italic=False, color=BLACK):
    run.font.name = 'Times New Roman'
    run.font.size = Pt(size_pt)
    run.font.color.rgb = color
    run.bold = bold
    run.italic = italic
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.insert(0, rFonts)
    for attr in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'):
        rFonts.set(qn(attr), 'Times New Roman')

def add_p(doc, text='', bold=False, italic=False, align=WD_ALIGN_PARAGRAPH.LEFT,
          space_before=0, space_after=2.0, line_spacing=1.08, left_indent=0.0,
          first_line_indent=0.0, size_pt=14, color=BLACK, keep_with_next=False):
    p = doc.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line_spacing
    if left_indent > 0:
        pf.left_indent = Cm(left_indent)
    if first_line_indent != 0:
        pf.first_line_indent = Cm(first_line_indent)
    pf.keep_with_next = keep_with_next
    if text:
        r = p.add_run(text)
        set_run_font(r, size_pt=size_pt, bold=bold, italic=italic, color=color)
    return p

def add_dash(doc, prefix, text, space_after=2.0):
    p = add_p(doc, '', space_after=space_after, line_spacing=1.08, first_line_indent=1.0, keep_with_next=(not text))
    if prefix:
        r2 = p.add_run(prefix + (' ' if text else ''))
        set_run_font(r2, bold=True)
    if text:
        r3 = p.add_run(text)
        set_run_font(r3, bold=False)
    return p

def add_plus(doc, prefix, text, space_after=2.0):
    p = add_p(doc, '', left_indent=0.55, first_line_indent=1.0, space_after=space_after, line_spacing=1.10)
    r1 = p.add_run('+ ')
    set_run_font(r1, bold=True)
    if prefix:
        r2 = p.add_run(prefix + ' ')
        set_run_font(r2, bold=True)
    r3 = p.add_run(text)
    set_run_font(r3, bold=False)
    return p

def add_h1(doc, text):
    return add_p(doc, text, bold=True, first_line_indent=1.0, space_before=6, space_after=3, line_spacing=1.10, keep_with_next=True)

def add_h2(doc, text):
    return add_p(doc, text, bold=True, first_line_indent=1.0, space_before=5, space_after=2.5, line_spacing=1.10, keep_with_next=True)

def set_cell_borders(cell):
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        '<w:top w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>'
        '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>'
        '<w:left w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>'
        '<w:right w:val="single" w:sz="4" w:space="0" w:color="4B5563"/>'
        '</w:tcBorders>'
    )
    tcPr.append(borders)

def set_cell_margins(cell, top=55, bottom=55, left=80, right=80):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        '</w:tcMar>'
    )
    tcPr.append(tcMar)

def set_cell_shading(cell, fill_hex='F2F2F2'):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)

def set_row_cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement('w:cantSplit'))

def set_row_header(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement('w:tblHeader'))

def fill_cell(cell, text, bold_header=False, align=WD_ALIGN_PARAGRAPH.LEFT, top_mar=34, line_sp=1.03):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
    set_cell_borders(cell)
    set_cell_margins(cell, top=top_mar, bottom=top_mar, left=80, right=80)
    lines = str(text).split('\n')
    for idx, line in enumerate(lines):
        p = cell.paragraphs[0] if idx == 0 else cell.add_paragraph()
        p.alignment = align
        pf = p.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(1.5)
        pf.line_spacing = line_sp
        is_b = bold_header or (idx == 0 and len(lines) > 1 and line.isupper())
        r = p.add_run(line)
        set_run_font(r, size_pt=14, bold=is_b, color=BLACK)

def add_styled_table(doc, headers, rows, widths_cm, col_aligns=None):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    hdr_row = tbl.rows[0]
    set_row_cant_split(hdr_row)
    set_row_header(hdr_row)
    for j, h in enumerate(headers):
        c = hdr_row.cells[j]
        c.width = Cm(widths_cm[j])
        set_cell_shading(c, 'F2F2F2')
        fill_cell(c, h, bold_header=True, align=WD_ALIGN_PARAGRAPH.CENTER)

    for i, row_data in enumerate(rows):
        r = tbl.rows[i + 1]
        set_row_cant_split(r)
        for j, val in enumerate(row_data):
            c = r.cells[j]
            c.width = Cm(widths_cm[j])
            al = col_aligns[j] if col_aligns else (WD_ALIGN_PARAGRAPH.CENTER if j == 0 else WD_ALIGN_PARAGRAPH.LEFT)
            fill_cell(c, val, bold_header=False, align=al)
    return tbl

def add_figure(doc, filename, caption, width_cm=15.0):
    path = os.path.join(CHARTS_DIR, filename)
    p_img = add_p(doc, '', align=WD_ALIGN_PARAGRAPH.CENTER, space_before=3, space_after=1.5, keep_with_next=True)
    run_img = p_img.add_run()
    run_img.add_picture(path, width=Cm(width_cm))
    add_p(doc, caption, italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=4, line_spacing=1.08)

def add_page_number_footer(section):
    section.different_first_page_header_footer = True
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)

    r_begin = p.add_run()
    set_run_font(r_begin, size_pt=14, color=BLACK)
    fld_begin = OxmlElement('w:fldChar')
    fld_begin.set(qn('w:fldCharType'), 'begin')
    r_begin._r.append(fld_begin)

    r_instr = p.add_run()
    set_run_font(r_instr, size_pt=14, color=BLACK)
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = ' PAGE '
    r_instr._r.append(instr)

    r_sep = p.add_run()
    set_run_font(r_sep, size_pt=14, color=BLACK)
    fld_sep = OxmlElement('w:fldChar')
    fld_sep.set(qn('w:fldCharType'), 'separate')
    r_sep._r.append(fld_sep)

    r_end = p.add_run()
    set_run_font(r_end, size_pt=14, color=BLACK)
    fld_end = OxmlElement('w:fldChar')
    fld_end.set(qn('w:fldCharType'), 'end')
    r_end._r.append(fld_end)


def add_cover_frame_behind_text(doc, frame_path):
    """Chèn khung viền hình học 4 góc đan chéo (300 DPI) làm nền riêng cho Trang Bìa (Page 1)."""
    p = add_p(doc, '', space_before=0, space_after=0)
    run = p.add_run()
    inline_shape = run.add_picture(frame_path, width=Cm(21.0), height=Cm(29.7))
    inline = inline_shape._inline
    extent = inline.find(qn('wp:extent'))
    cx, cy = extent.get('cx'), extent.get('cy')
    graphic = inline.find(qn('a:graphic'))
    docPr = inline.find(qn('wp:docPr'))
    anchor_xml = (
        f'<wp:anchor {nsdecls("wp")} distT="0" distB="0" distL="0" distR="0" '
        f'simplePos="0" relativeHeight="0" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1">'
        f'<wp:simplePos x="0" y="0"/>'
        f'<wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH>'
        f'<wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV>'
        f'<wp:extent cx="{cx}" cy="{cy}"/>'
        f'<wp:effectExtent l="0" t="0" r="0" b="0"/>'
        f'<wp:wrapNone/>'
        f'{docPr.xml}'
        f'<wp:cNvGraphicFramePr><a:graphicFrameLocks {nsdecls("a")} noChangeAspect="1"/></wp:cNvGraphicFramePr>'
        f'{graphic.xml}'
        f'</wp:anchor>'
    )
    drawing = run._r.find(qn('w:drawing'))
    drawing.remove(inline)
    drawing.append(parse_xml(anchor_xml))


def build_document():
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(1.25)
    sec.bottom_margin = Cm(1.25)
    sec.left_margin = Cm(1.9)
    sec.right_margin = Cm(1.7)
    add_page_number_footer(sec)

    # Set default Normal style cleanly
    normal = doc.styles['Normal']
    normal.font.name = 'Times New Roman'
    normal.font.size = Pt(14)
    normal.font.color.rgb = BLACK

    # ==================== TRANG BÌA (PAGE 1 — KHUNG VIỀN ĐAN CHÉO + LOGO APP) ====================
    add_cover_frame_behind_text(doc, os.path.join(CHARTS_DIR, 'cover_frame_bw.png'))

    add_p(doc, 'ỦY BAN NHÂN DÂN THÀNH PHỐ HỒ CHÍ MINH', bold=False, align=WD_ALIGN_PARAGRAPH.CENTER, space_before=14, space_after=2, size_pt=14)
    add_p(doc, 'SỞ GIÁO DỤC VÀ ĐÀO TẠO', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=4, size_pt=14)
    add_p(doc, '----o0o----', bold=False, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=18, size_pt=14)

    add_p(doc, 'CUỘC THI', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=3, size_pt=14)
    add_p(doc, '“HỌC SINH VỚI Ý TƯỞNG KHỞI NGHIỆP CẤP THÀNH PHỐ”', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=3, size_pt=14)
    add_p(doc, 'NĂM HỌC 2026 – 2027', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=22, size_pt=14)

    add_p(doc, 'TÊN DỰ ÁN (MÃ DỰ ÁN: DA01)', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=6, size_pt=14)
    add_p(doc, 'AUTOBIZ AI — HỆ SINH THÁI TIẾP THỊ ĐA KÊNH VÀ AFFILIATE FINTECH TÍCH HỢP AI', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=6, line_spacing=1.18, size_pt=14)
    add_p(doc, '(Phát triển nền tảng tự động hóa nội dung đa kênh bằng AI và đối soát dòng tiền cộng tác viên minh bạch cho hộ kinh doanh nhỏ & học sinh, sinh viên)', italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=14, line_spacing=1.15, size_pt=14)

    # Logo ứng dụng AutoBiz AI ở trung tâm Trang Bìa
    p_logo = add_p(doc, '', align=WD_ALIGN_PARAGRAPH.CENTER, space_before=4, space_after=14)
    p_logo.add_run().add_picture(os.path.join(CHARTS_DIR, 'autobiz_logo_cover.png'), width=Cm(2.5))

    p_lv = add_p(doc, '', align=WD_ALIGN_PARAGRAPH.CENTER, space_after=22, size_pt=14)
    r_lv1 = p_lv.add_run('Lĩnh vực: ')
    set_run_font(r_lv1, size_pt=14, bold=True, color=BLACK)
    r_lv2 = p_lv.add_run('LV03 – Dịch vụ, tài chính, ngân hàng')
    set_run_font(r_lv2, size_pt=14, bold=False, color=BLACK)

    add_p(doc, 'NHÓM THỰC HIỆN (02 THÀNH VIÊN)', bold=True, align=WD_ALIGN_PARAGRAPH.LEFT, left_indent=1.1, space_after=8, size_pt=14)
    add_p(doc, '1. Vương Gia (Trưởng nhóm) ................................. Lớp: 12A4', align=WD_ALIGN_PARAGRAPH.LEFT, left_indent=1.1, space_after=6, size_pt=14)
    add_p(doc, '2. Khang Thịnh (Thành viên) ............................... Lớp: 12A4', align=WD_ALIGN_PARAGRAPH.LEFT, left_indent=1.1, space_after=14, size_pt=14)

    p_gvhd = add_p(doc, '', align=WD_ALIGN_PARAGRAPH.LEFT, left_indent=1.1, space_after=8, size_pt=14)
    r_gv1 = p_gvhd.add_run('GIÁO VIÊN HƯỚNG DẪN: ')
    set_run_font(r_gv1, size_pt=14, bold=True, color=BLACK)
    r_gv2 = p_gvhd.add_run('Thầy Đỗ Xuân Hưng')
    set_run_font(r_gv2, size_pt=14, bold=False, color=BLACK)

    p_dv = add_p(doc, '', align=WD_ALIGN_PARAGRAPH.LEFT, left_indent=1.1, space_after=36, size_pt=14)
    r_dv1 = p_dv.add_run('ĐƠN VỊ: ')
    set_run_font(r_dv1, size_pt=14, bold=True, color=BLACK)
    r_dv2 = p_dv.add_run('Trường THPT Nguyễn Du (xã Ngãi Giao)')
    set_run_font(r_dv2, size_pt=14, bold=False, color=BLACK)

    add_p(doc, 'Thành phố Hồ Chí Minh, tháng 11 năm 2026', bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_after=0, size_pt=14)

    doc.add_page_break()

    # ==================== PAGE 2: I. THÔNG TIN CHUNG (THEO MẪU PHỤ LỤC III) ====================
    add_p(doc, 'I. THÔNG TIN CHUNG', bold=True, first_line_indent=1.0, space_before=4, space_after=4, keep_with_next=True)
    add_p(doc, 'Thông tin vắn tắt về các thành viên tham gia dự án (bắt buộc):', first_line_indent=1.0, space_after=4)
    add_p(doc, '1. Họ và tên trưởng nhóm: Vương Gia', first_line_indent=1.0, space_after=3)
    add_p(doc, '2. Trường/lớp: Trường THPT Nguyễn Du / Lớp: 12A4', first_line_indent=1.0, space_after=3)
    add_p(doc, '3. Số điện thoại liên hệ: 0876637806', first_line_indent=1.0, space_after=3)
    add_p(doc, '4. Email: nguyennhu19022008@gmail.com', first_line_indent=1.0, space_after=3)
    add_p(doc, '5. Danh sách thành viên trong nhóm (tên, trường, không quá 05 người bao gồm cả trưởng nhóm).', first_line_indent=1.0, space_after=3)
    add_p(doc, 'Vương Gia (Trường THPT Nguyễn Du) — SĐT: 0876637806 — Email: nguyennhu19022008@gmail.com', first_line_indent=1.0, space_after=2)
    add_p(doc, 'Khang Thịnh (Trường THPT Nguyễn Du) — SĐT: 0941429019 — Email: nguyenthanhbinh78255@gmail.com', first_line_indent=1.0, space_after=4)
    add_p(doc, '6. Giáo viên hướng dẫn: Đỗ Xuân Hưng — ĐT: 0964656679 — Email: chunxingmylove@gmail.com', first_line_indent=1.0, space_after=8)

    add_styled_table(
        doc,
        ['Thành viên', 'Vai trò Làm chủ Dự án', 'Hạng mục Trực tiếp Thực thi'],
        [
            ['Vương Gia\n(Trưởng nhóm)', 'Kiến trúc Phần mềm, AI & Vận hành Thực tế', '- Lập trình Node.js/Express, Extension Chrome MV3, Shortlink /r/:code.\n- Triển khai Vercel + Supabase & vận hành trên Fanpage Laptop Vương Gia.'],
            ['Khang Thịnh\n(Thành viên)', 'Khảo sát Thị trường, Tài chính & Truyền thông', '- Chủ trì khảo sát N = 10.920, phân tích tài chính 3 năm & điểm hòa vốn.\n- Xây dựng Pitch Deck 12 trang, Video 1080p và bộ câu hỏi phản biện.'],
            ['Thầy Đỗ Xuân Hưng\n(GV Hướng dẫn)', 'Định hướng Chuyên môn & Pháp lý', '- Cố vấn phương pháp nghiên cứu, kiểm duyệt hồ sơ theo Công văn 11677/KH-SGDĐT và hỗ trợ thủ tục nộp cấp Thành phố.']
        ],
        [4.2, 5.4, 7.6],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )

    doc.add_page_break()

    # ==================== PAGE 3: II. TÓM TẮT DỰ ÁN + HÌNH 1 ====================
    add_h1(doc, 'II. TÓM TẮT DỰ ÁN')
    add_dash(doc, 'Ý tưởng chính:', 'Xây dựng nền tảng AutoBiz AI kết nối hai phía giữa hộ kinh doanh nhỏ (B2B) và cộng tác viên học sinh, sinh viên không cần vốn (B2C) qua tự động hóa nội dung 5 kênh và đối soát dòng tiền Affiliate thực tế.')
    add_dash(doc, '04 lớp giá trị khác biệt:', '')
    add_plus(doc, 'Thu thập 1 chạm & Bio:', 'Tự bóc tách thông số từ URL Điện Máy Xanh/Shopee trong vài giây, Extension AB lấy tối đa 6 ảnh và tự sinh trang Link Bio /u/:username.')
    add_plus(doc, 'Gemini AI 5 kênh:', 'Sinh song song bài Facebook, Instagram Business, TikTok Script, Zalo OA, Shopee SEO kèm công tắc Bật/Tắt từng kênh.')
    add_plus(doc, 'Đăng thật & Tracking:', 'Đăng qua Facebook/Instagram Graph API, bọc link /r/:code gắn UTM + SubID chuyển hướng HTTP 302, lọc bot preview & chống spam click 60 giây (vẫn đếm chuẩn qua Zalo và mạng Wi-Fi chung).')
    add_plus(doc, 'FinTech đối soát thực:', 'Chế độ Tài chính thực (click không mua = 0đ), đối soát đơn thật qua Webhook POS, Import CSV/XLSX, Cookie /ab-track.js và chi trả hoa hồng qua mã VietQR chuẩn Napas trong 5 mili-giây.')
    add_dash(doc, 'Kết quả bước đầu (29/11/2026):', 'Hệ thống chạy live ổn định trên Vercel (0% Error Rate) + Supabase Postgres Singapore (Healthy, RLS) tại https://autobiz-ai-seven.vercel.app; ghi nhận đối soát thực tế GMV 11.650.000đ (Hoa hồng 1.202.000đ, Thực thu 10.448.000đ, thanh toán VietQR 500.000đ), vượt qua 71/71 bài QA và khảo sát N = 10.920 người (94% đồng thuận).')

    add_figure(doc, 'fig1_ecosystem_qr.png', 'Hình 1: Sơ đồ hệ sinh thái hai phía, luồng dòng tiền AutoBiz AI và mã QR truy cập WebApp Live.')

    # ==================== PAGE 4: A. BUSINESS MODEL CANVAS (TRỌN 1 TRANG A4) ====================
    doc.add_page_break()
    add_h1(doc, 'III. NỘI DUNG CHÍNH CỦA DỰ ÁN')
    add_h2(doc, 'A. TỔNG QUAN DỰ ÁN (BẢNG BUSINESS MODEL CANVAS 9 Ô)')

    bmc = doc.add_table(rows=3, cols=5)
    bmc.alignment = WD_TABLE_ALIGNMENT.CENTER
    bmc.autofit = False
    bmc_widths = [3.4, 3.5, 3.6, 3.4, 3.5]

    for row in bmc.rows:
        set_row_cant_split(row)
        for j, w in enumerate(bmc_widths):
            row.cells[j].width = Cm(w)

    # Merge vertical cells cleanly like standard 9-block BMC
    bmc.cell(0, 0).merge(bmc.cell(1, 0))
    bmc.cell(0, 2).merge(bmc.cell(1, 2))
    bmc.cell(0, 4).merge(bmc.cell(1, 4))
    bmc.cell(2, 0).merge(bmc.cell(2, 1))
    bmc.cell(2, 2).merge(bmc.cell(2, 4))

    fill_cell(bmc.cell(0, 0), 'ĐỐI TÁC CHÍNH\n- Hộ kinh doanh, shop lẻ 5 ngành hàng.\n- Google Gemini, Vercel, Supabase, Meta API.\n- Trường THPT Nguyễn Du.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(0, 1), 'HOẠT ĐỘNG CHÍNH\n- Phát triển WebApp, Extension AB.\n- AI 5 kênh, Bio /u/, đối soát CSV & VietQR.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(1, 1), 'TÀI NGUYÊN CHÍNH\n- Node.js, Supabase Postgres & Chrome MV3.\n- Khảo sát N = 10.920 & 71/71 QA Test.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(0, 2), 'GIẢI PHÁP GIÁ TRỊ\n- Tự động hóa quy trình lấy ảnh → viết bài 5 kênh → đăng bài → đối soát đơn thật & VietQR.\n- Tiết kiệm 80% chi phí so với mua rời 3 công cụ.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(0, 3), 'QUAN HỆ KHÁCH HÀNG\n- Tự phục vụ trên Web (Sáng/Tối).\n- Dùng thử 30 ngày / 50 bài miễn phí.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(1, 3), 'CÁC KÊNH THÔNG TIN VÀ KÊNH PHÂN PHỐI\n- WebApp Vercel Live & Trang Bio /u/.\n- FB, Instagram, TikTok, Zalo, Shopee.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(0, 4), 'PHÂN KHÚC KHÁCH HÀNG\n- B2B: Chủ shop nhỏ thiếu nhân sự.\n- B2C: Học sinh, sinh viên làm CTV không vốn.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(2, 0), 'CẤU TRÚC CHI PHÍ (NĂM 1: 220 TRIỆU)\n- Cloud Serverless: 36 triệu | Gemini API: 44 triệu.\n- R&D, vận hành & hỗ trợ cộng đồng: 140 triệu.', top_mar=35, line_sp=1.0)
    fill_cell(bmc.cell(2, 2), 'DÒNG DOANH THU (NĂM 1: 320 TRIỆU → NĂM 3: 2,80 TỶ)\n- Doanh thu kép: SaaS (Pro 199k, Team 499k/tháng) + 2% phí Affiliate/API.\n- Điểm hòa vốn tháng 5 (~110 shop); Biên lãi ròng đạt 31,3% → 35,7%.', top_mar=35, line_sp=1.0)

    doc.add_page_break()

    # ==================== PAGE 5+: B. MÔ TẢ CHI TIẾT SẢN PHẨM, DỊCH VỤ ====================
    add_h2(doc, 'B. MÔ TẢ CHI TIẾT SẢN PHẨM, DỊCH VỤ')
    add_p(doc, '1. Tính cần thiết và kiểm chứng thực tế', bold=True, first_line_indent=1.0, space_before=4, space_after=2, keep_with_next=True)
    add_dash(doc, 'Hiện trạng sản phẩm thật:', 'Hệ thống đã hoàn chỉnh Trang giới thiệu Light Editorial tách biệt với Workspace 06 phân hệ (Tổng quan FinTech, Studio Đa Kênh, Kho Hàng, Hàng Đợi, Cài Đặt 4 tab & Quản Lý Tài Khoản RBAC 3 cấp), hỗ trợ Sáng/Tối, Chrome Extension v2.0, Video 1080p & 16 minh chứng thực tế.')
    add_dash(doc, 'Rào cản hành vi từ khảo sát (N = 10.920):', '82% người bán không đo được lãi thực và hoa hồng theo từng kênh; 79% người mua/CTV ngại link dài sợ mất hoa hồng; 94% thị trường đồng thuận sử dụng nền tảng tích hợp.')
    add_dash(doc, 'Chu trình cải tiến thực chiến (v1.1 → Production 29/11):', 'Nâng cấp hoàn chỉnh cơ sở dữ liệu đám mây Supabase Postgres Singapore (Healthy, bật RLS cô lập đa Shop), tự bóc tách URL thực tế, Link Bio /u/:username, Link Mời CTV /join/:shopCode, Tài chính thực 0đ khi chỉ click, đối soát CSV/Webhook POS và chi trả VietQR MB Bank (đã test thực tế GMV 11.650.000đ, Thực thu 10.448.000đ).')

    add_figure(doc, 'fig2_survey_donut_bar.png', 'Hình 2: Tỷ lệ đồng thuận (94%) và các điểm nghẽn hành vi từ khảo sát N = 10.920.')

    add_p(doc, '2. Tính khả thi, tuân thủ pháp lý và kiểm soát rủi ro', bold=True, first_line_indent=1.0, space_before=4, space_after=2, keep_with_next=True)
    add_dash(doc, 'Khả thi kỹ thuật & kiểm thử 71/71 PASS:', 'Kiến trúc Node.js Serverless trên Vercel kết nối Supabase Postgres, Google Gemini API và Meta Graph API; vượt qua 71/71 bài kiểm thử tự động (38 case QA toàn diện + 17 E2E + 16 nghiệp vụ v1.1); thử nghiệm tải 452 CTV (21.486 clicks, GMV hơn 3,01 tỷ đồng) chỉ mất 5 mili-giây tổng hợp báo cáo.')
    add_dash(doc, 'Tuân thủ Nghị định 13/2023/NĐ-CP & bảo mật:', '')
    add_plus(doc, 'Điều 3 (Tối thiểu hóa dữ liệu):', 'Chỉ lưu mã SubID định danh chiến dịch và thông số sản phẩm công khai; mật khẩu mã hóa chuẩn scrypt, cô lập dữ liệu Multi-Tenant tuyệt đối giữa các Shop.')
    add_plus(doc, 'Điều 9 & Điều 11 (Đồng thuận & bảo vệ API):', 'Người dùng tự cấu hình API/Token riêng từng tài khoản, áp dụng Rate Limiter chống dò mật khẩu (HTTP 429) và bắt buộc JWT xác thực (HTTP 401/403) trên mọi API quản trị.')
    add_plus(doc, 'Điều 20 (Bảo vệ trẻ em dưới 16 tuổi):', 'Nền tảng chỉ định hướng cho đối tượng đủ tuổi lao động/THPT trở lên dưới sự giám sát an toàn, không tiếp thị mặt hàng cấm.')
    add_dash(doc, 'Lộ trình mở rộng API sàn:', 'Đã vận hành chính thức Supabase Postgres và đối soát CSV/Webhook; giai đoạn thương mại hóa tiếp tục đăng ký phê duyệt đối tác chính thức Shopee Open API & TikTok Shop Partner API.')
    add_dash(doc, 'Thuận lợi trong sản xuất và kinh doanh:', 'Hạ tầng Serverless (Vercel, Supabase, Gemini Flash) giúp định phí năm đầu chỉ ~18,3 triệu/tháng; khảo sát N = 10.920 ghi nhận 94% đồng thuận (53,9% chủ shop chọn gói 150k–250k khớp giá Pro 199k), kết hợp phễu dùng thử và mạng lưới CTV /join/:shopCode giúp CAC < 120.000đ/shop.')
    add_dash(doc, 'Khó khăn và biện pháp khắc phục:', 'Học sinh dưới 18 tuổi chưa tự đứng tên hộ kinh doanh thu phí, cần thời gian xin phê duyệt Shopee/TikTok Open API chính thức và dễ gặp tâm lý ngại rủi ro click ảo của tiểu thương. Dự án khắc phục bằng mô hình miễn phí giai đoạn thi, đối soát đa kênh qua Webhook POS + CSV/XLSX và bật Chế độ Tài chính thực (0đ khi chỉ click).')
    add_dash(doc, 'Cơ chế chống gian lận 3 lớp & phân quyền RBAC:', 'Hệ thống bảo toàn minh bạch tài chính và cô lập dữ liệu đa cửa hàng xuyên suốt từ lúc khách bấm link đến khi chi trả hoa hồng.')

    add_styled_table(
        doc,
        ['Tầng Kiểm soát', 'Cơ chế Kỹ thuật Đã triển khai', 'Kết quả Kiểm chứng (71/71 PASS)'],
        [
            ['Tầng Điều hướng\n(/r/:code)', '- Lọc User-Agent của bot xem trước mạng xã hội.\n- Chống click đúp 60 giây theo thiết bị, vẫn đếm chuẩn lượt bấm qua Zalo hoặc Wi-Fi chung.', '- Loại bỏ spam click lặp lại từ 1 máy.\n- Bảo toàn 100% lượt click thật của khách hàng.'],
            ['Tầng Đối soát\n(FinTech Thực)', '- Tài chính thực: click không mua = 0đ.\n- Đối soát Webhook POS & CSV/XLSX chống trùng mã đơn (orderId), tạo mã VietQR MB Bank.', '- Khớp thực tế GMV 11.650.000đ, Hoa hồng 1.202.000đ, Thực thu 10.448.000đ.'],
            ['Tầng Dữ liệu\n(RBAC & RLS)', '- Phân quyền RBAC 3 cấp (Admin / Chủ shop / CTV).\n- Mật khẩu scrypt, JWT (401/403), Rate Limiter (429) & bật RLS cô lập đa Shop trên Supabase.', '- Tải đồng thời 452 CTV (21.486 clicks) tổng hợp báo cáo trong 5 mili-giây.']
        ],
        [3.8, 7.6, 6.0],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )
    add_p(doc, 'Bảng 1: Kiến trúc kiểm soát gian lận 3 lớp và kết quả kiểm chứng kỹ thuật thực tế.', italic=True, align=WD_ALIGN_PARAGRAPH.CENTER, space_before=2, space_after=4, line_spacing=1.08)

    add_styled_table(
        doc,
        ['Nhóm Rủi ro', 'Mức độ', 'Biện pháp Kiểm soát Đã áp dụng & Dự phòng'],
        [
            ['Pháp nhân doanh thu B2B (học sinh < 18 tuổi)', 'Cao', '- Giai đoạn thi & thử nghiệm: miễn phí hoàn toàn.\n- Khi thương mại hóa: đăng ký Hộ kinh doanh đứng tên người giám hộ hợp pháp theo quy định.'],
            ['Biến động API (Gemini quá tải, Facebook đổi token)', 'Trung bình', '- Đã lập trình cơ chế fallback đa model Gemini & chế độ đóng gói bài sẵn để copy đăng tay.'],
            ['Gian lận click ảo & mất đồng bộ dữ liệu', 'Trung bình', '- Lọc bot preview + chống click đúp 60 giây theo thiết bị; bật Chế độ Tài chính thực (chỉ tính tiền đơn đã xác nhận qua Webhook/CSV chống trùng orderId) và lưu trữ bền vững trên Supabase Postgres.']
        ],
        [4.8, 2.2, 10.4],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT]
    )

    add_p(doc, '3. Tính độc đáo, sáng tạo và lợi thế cạnh tranh', bold=True, first_line_indent=1.0, space_before=6, space_after=3, keep_with_next=True)
    add_dash(doc, 'Hợp nhất quy trình 3 trong 1:', 'Thay thế việc phải mua ghép ChatGPT (~500k), Sapo (~300k–1,5tr) và Tool auto post (~200k) bằng một luồng khép kín từ 199.000đ/tháng (tiết kiệm 80% chi phí).')
    add_dash(doc, 'Độc đáo ở phân hệ FinTech thời gian thực & VietQR:', 'Chủ shop phân biệt rõ Doanh thu GMV, Hoa hồng trả CTV và Tiền thực thu bỏ túi trên đơn thật, đồng thời quét mã VietQR đối soát trả hoa hồng cho CTV ngay trên cùng giao diện.')

    add_styled_table(
        doc,
        ['Tiêu chí So sánh', 'AutoBiz AI', 'ChatGPT / AI rời', 'Sapo / KiotViet'],
        [
            ['Thu thập SP, ảnh & Bio 1 chạm', 'Extension AB + URL Extractor + Bio /u/', 'Không hỗ trợ', 'Nhập tay / đồng bộ phức tạp'],
            ['AI viết 5 kênh + Bật/Tắt', 'Có (FB, IG, TikTok, Zalo, Shopee)', 'Viết từng đoạn rời', 'Không chuyên AI Marketing'],
            ['Đo Click, Đơn thật & VietQR', 'Có (/r/:code, CSV/Webhook, VietQR)', 'Không có', 'Chỉ quản lý kho tại quầy'],
            ['Chi phí hằng tháng', 'Từ 199.000đ (tiết kiệm 80%)', '~500.000đ/tháng', '300.000đ – 1.500.000đ']
        ],
        [4.5, 4.7, 4.1, 4.1],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )

    add_figure(doc, 'fig3_competitive_radar.png', 'Hình 3: Biểu đồ Radar so sánh 5 trụ cột giá trị giữa AutoBiz AI và các giải pháp hiện có.', width_cm=13.2)

    add_p(doc, '4. Kết quả tiềm năng, tài chính và phân bổ thặng dư', bold=True, first_line_indent=1.0, space_before=6, space_after=3, keep_with_next=True)
    add_dash(doc, 'Cơ cấu nguồn thu & căn cứ tính (dự kiến):', 'Thu từ thuê bao SaaS (160 → 420 → 1.050 shop cuối năm; bình quân ~100/290/740 shop/tháng × ARPU 230k–253k × 12T = 276tr → 850tr → 2,25 tỷ) và 2% phí nền tảng/API trên GMV 2,2 tỷ → 10 tỷ → 27,5 tỷ (44tr → 200tr → 550tr); tổng thu 320tr → 1,05 tỷ → 2,80 tỷ, lãi ròng 100tr → 400tr → 1,00 tỷ (tổng 1,50 tỷ/3 năm).')
    add_dash(doc, 'Điểm hòa vốn & dự toán chi phí (OPEX):', 'Chi phí năm đầu 220tr (18,33tr/tháng: Cloud 36tr + AI/Proxy 44tr + Hỗ trợ CSKH 72tr, Cộng đồng 44tr, Dự phòng 24tr); hòa vốn tháng thứ 5 với ~110 shop Pro (21,89tr/tháng > 18,33tr).')
    add_dash(doc, 'Quy chế phân bổ thặng dư & tác động môi trường:', '100% lãi ròng phân bổ theo tỷ lệ: 50% R&D AI (50tr → 500tr), 30% mở rộng thị trường (30tr → 300tr), 15% quỹ dự phòng API (15tr → 150tr) và 5% tài trợ miễn phí CLB Khởi nghiệp học đường (5tr → 50tr, đủ >= 20 CLB); đồng thời giảm giấy tờ in ấn nhờ số hóa Bio, CSV và VietQR.')

    add_styled_table(
        doc,
        ['Chỉ số Tài chính Dự phóng', 'Năm 1 (2027)', 'Năm 2 (2028)', 'Năm 3 (2029)'],
        [
            ['Tổng Doanh thu thuần (SaaS + Affiliate)', '320.000.000 đ', '1.050.000.000 đ', '2.800.000.000 đ'],
            ['Tổng Chi phí OPEX (Cloud + AI + Vận hành)', '220.000.000 đ\n(36 + 44 + 140 tr)', '650.000.000 đ\n(90 + 130 + 430 tr)', '1.800.000.000 đ\n(200 + 300 + 1.300 tr)'],
            ['Lợi nhuận trước thuế (Lãi ròng)', '100.000.000 đ', '400.000.000 đ', '1.000.000.000 đ'],
            ['Biên lợi nhuận ròng (Net Margin)', '31,3%', '38,1%', '35,7%']
        ],
        [6.6, 3.6, 3.6, 3.6],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.CENTER]
    )

    add_figure(doc, 'fig4_quarterly_cashflow.png', 'Hình 4: Dự phóng dòng tiền theo quý năm 2027 và điểm hòa vốn tại tháng thứ 5.', width_cm=13.2)
    add_figure(doc, 'fig5_opex_surplus_donut.png', 'Hình 5: Cơ cấu chi phí vận hành năm 1 (220 triệu) và phân bổ thặng dư năm 1 (100 triệu).', width_cm=13.2)

    add_dash(doc, 'Giải trình kinh tế đơn vị (Unit Economics) & độ nhạy hòa vốn:', 'Các gói dịch vụ thiết kế theo bậc vừa túi tiền hộ kinh doanh nhỏ (Dùng thử 0đ / 30 ngày / 50 bài; Gói Pro 199.000đ/tháng; Gói Team 499.000đ/tháng), đảm bảo chi phí thu hút khách (CAC) thu hồi ngay trong tháng đầu tiên.')
    add_styled_table(
        doc,
        ['Hạng mục Giải trình', 'Thông số & Công thức Tính', 'Ý nghĩa Bền vững Tài chính'],
        [
            ['Cấu trúc OPEX Y1–Y3', 'Y1: 220tr (18,33tr/T = Cloud 36 + AI 44 + CSKH/CĐ/DP 140)\nY2: 650tr | Y3: 1,80 tỷ', 'Dự trù đủ chi phí nhân sự vận hành thực tế khi mở rộng quy mô.'],
            ['Mốc hòa vốn (Tháng 5/2027)', '~110 shop Pro × 199.000đ = 21,89 triệu đ/tháng\n(+ phụ thu gói Team & phí Affiliate)', 'Doanh thu định kỳ hàng tháng (MRR) vượt định phí ngay trong Quý 2/2027.'],
            ['Hoàn vốn khách hàng (CAC Payback)', 'CAC < 120.000đ/shop < 199.000đ/tháng\n(Tỷ suất thu hồi vốn < 1 tháng)', 'Nhờ phễu dùng thử và mạng lưới CTV chia sẻ link thay cho đốt tiền quảng cáo.'],
            ['Kịch bản thận trọng (-25% tốc độ)', 'Đạt 75% tiến độ tuyển shop trả phí', 'Mốc hòa vốn chỉ lùi sang cuối Tháng 6/2027; tài nguyên AI tự co giãn theo lượt dùng thật.']
        ],
        [4.5, 6.9, 6.0],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )

    add_p(doc, '5. Kênh truyền thông, chỉ số đo lường (KPI) và lộ trình 2026–2029', bold=True, first_line_indent=1.0, space_before=6, space_after=3, keep_with_next=True)
    add_dash(doc, 'Giải pháp truyền thông khác biệt (Zero-Risk Demo & CTV Viral):', 'Thay vì chạy quảng cáo tốn kém, dự án triển khai chiến dịch "30 ngày trải nghiệm không rủi ro" cho tiểu thương kèm đòn bẩy lan tỏa tự nhiên khi mỗi học sinh, sinh viên CTV chia sẻ link /r/:code.')
    add_dash(doc, 'Công cụ truyền thông & đo lường hiệu quả kênh:', 'Kết hợp mã QR gian hàng tại Ngày hội Khởi nghiệp, video ngắn hướng dẫn 1 chạm trên TikTok/Facebook và đo hiệu quả từng kênh qua tỷ lệ quét Bio, tỷ lệ chuyển đổi (CVR) cùng chi phí CAC.')
    add_styled_table(
        doc,
        ['Nhịp Triển khai', 'Kênh & Thông điệp Chính', 'Chỉ tiêu Đo lường & Hiệu quả (KPI)'],
        [
            ['Nhịp 1 (Q1/2027)\nKhởi điểm địa phương & Ngày hội', '- Dùng thử miễn phí 30 ngày / 50 bài AI đầu cho hộ kinh doanh tại xã Ngãi Giao & gian hàng demo QR trực tiếp tại Ngày hội Khởi nghiệp.', '- 150 shop dùng thử; tỷ lệ hoàn thành bài đăng >= 85%; đánh giá hiệu quả qua lượt quét Bio & CVR.'],
            ['Nhịp 2 (Q2–Q4/2027)\nTăng trưởng hai phía', '- Chuỗi video ngắn TikTok hướng dẫn chuyển đổi số + mạng lưới CTV sinh viên chia sẻ link /r/:code.', '- 800 CTV; CAC < 120.000đ/shop; đạt 110 shop hòa vốn T5 & 160 shop cuối năm.'],
            ['Nhịp 3 (2028–2029)\nTích hợp API & Nhân rộng', '- Đăng ký đối tác Shopee Open API / TikTok Shop Partner API; kết nối cụm đặc sản địa phương và CLB Khởi nghiệp.', '- Doanh thu đạt 1,05 tỷ (2028) → 2,80 tỷ (2029); tài trợ tối thiểu 20 CLB Khởi nghiệp học đường.']
        ],
        [4.2, 7.2, 6.0],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )

    add_figure(doc, 'fig6_roadmap_gantt.png', 'Hình 6: Biểu đồ lộ trình từ sản phẩm đã chạy thật (11/2026) đến mở rộng liên tỉnh (2027–2029).', width_cm=13.2)

    # ==================== C. SỞ HỮU TRÍ TUỆ, KÊ KHAI AI & CAM KẾT ====================
    add_h2(doc, 'C. SỞ HỮU TRÍ TUỆ, KÊ KHAI AI MINH BẠCH VÀ CAM KẾT')
    add_dash(doc, 'Tình trạng đăng ký, bảo hộ SHTT & quyền tác giả:', 'Hiện dự án chưa đăng ký bảo hộ nhãn hiệu thương mại hay độc quyền sáng chế; toàn bộ mã nguồn (github.com/nguyennhu19022008-ux/autobiz-ai), kiến trúc 6 phân hệ, quy trình đối soát và dữ liệu khảo sát do 02 thành viên trực tiếp xây dựng, dự kiến đăng ký quyền tác giả phần mềm khi thương mại hóa.')
    add_dash(doc, 'Kê khai nguồn dữ liệu, hình ảnh & tài liệu tham khảo:', '')

    add_styled_table(
        doc,
        ['Loại Tư liệu / Nguồn dẫn', 'Nguồn Gốc & Phạm vi Trích dẫn Minh bạch'],
        [
            ['Số liệu thị trường TMĐT', 'Báo cáo TMĐT Việt Nam (Bộ Công Thương / Metric 2024–2025) phục vụ bối cảnh chuyển đổi số hộ kinh doanh.'],
            ['Dữ liệu khảo sát thực địa', 'Bộ dữ liệu N = 10.920 phiếu (5.240 B2B + 5.680 B2C) và nhật ký test tải 452 CTV do nhóm tự thu thập và kiểm chứng.'],
            ['Hình ảnh & Video thuyết trình', '16 ảnh minh chứng trong hồ sơ do nhóm chụp trực tiếp trên WebApp Live/Vercel/Supabase; Video 1080p sử dụng cảnh quay thật của đội thi và nhạc nền miễn phí bản quyền.'],
            ['Cơ sở pháp lý đối chiếu', 'Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân và Thể lệ Cuộc thi theo Kế hoạch 11677/KH-SGDĐT ngày 30/10/2026.']
        ],
        [4.8, 12.6],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )

    add_p(doc, 'Bảng kê khai minh bạch mức độ sử dụng công cụ Trí tuệ nhân tạo (AI):', first_line_indent=1.0, space_before=4, space_after=2, keep_with_next=True)
    add_styled_table(
        doc,
        ['Công cụ AI Sử dụng', 'Phạm vi Hỗ trợ', 'Phần Học sinh Tự làm chủ & Kiểm chứng'],
        [
            ['Google Gemini API\n(Tích hợp trong app)', '- Đóng vai trò công cụ gợi ý bản nháp nội dung 5 kênh & bóc tách thông số từ bảng giá.', '- Thiết kế prompt hệ thống, lập trình Node.js xử lý fallback và kiểm duyệt nội dung trước khi đăng (Human-in-the-loop).'],
            ['Trợ lý AI Lập trình\n& Biên tập', '- Hỗ trợ rà soát lỗi cú pháp, tối ưu CSS Dual Theme tối giản và kiểm tra chính tả văn bản.', '- Tự thiết kế kiến trúc 6 phân hệ trên Supabase Postgres, tự lập vòng kiểm thử 71/71 PASS, thử tải 452 CTV (5ms) và vận hành thật trên Fanpage.']
        ],
        [4.2, 5.8, 7.4],
        [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT]
    )

    p_commit = add_dash(doc, 'Cam kết chính thức:', 'Với khát vọng đưa công nghệ tiếp thị AI bình dân đến từng tiểu thương và mở ra cơ hội tạo thu nhập minh bạch không cần vốn cho học sinh, sinh viên, nhóm tác giả cùng Giáo viên hướng dẫn cam kết dự án hoàn toàn trung thực, không sao chép, tuân thủ đầy đủ thể lệ Cuộc thi theo Kế hoạch 11677/KH-SGDĐT, quy định pháp luật về SHTT, bảo vệ dữ liệu cá nhân và sử dụng AI có trách nhiệm.')
    p_commit.paragraph_format.space_before = Pt(5)

    doc.save(OUT_PROJECT)
    out_capnhat = OUT_DESKTOP.replace('.docx', '_CAPNHAT.docx')
    saved_desktop = OUT_DESKTOP
    try:
        doc.save(OUT_DESKTOP)
        print('Saved:', OUT_DESKTOP)
        if os.path.exists(out_capnhat):
            os.remove(out_capnhat)
    except PermissionError:
        doc.save(out_capnhat)
        saved_desktop = out_capnhat
        print('Note: Main file open in Word, saved cleanly to:', out_capnhat)
    print('Saved:', OUT_PROJECT)
    return saved_desktop

def audit_docx(path):
    doc = Document(path)
    bad_fonts = 0
    bad_sizes = 0
    bad_colors = 0
    bullet_dots = 0
    embedded_images = len(doc.inline_shapes)

    full_text = []

    def check_runs(runs, allow_cover=False):
        nonlocal bad_fonts, bad_sizes, bad_colors, bullet_dots
        for r in runs:
            txt = r.text or ''
            full_text.append(txt)
            if '•' in txt:
                bullet_dots += txt.count('•')
            if not txt.strip():
                continue
            if r.font.name != 'Times New Roman':
                bad_fonts += 1
            if not allow_cover:
                if r.font.size != Pt(14):
                    bad_sizes += 1
                if r.font.color.rgb != BLACK:
                    bad_colors += 1

    # Paragraphs before first page break belong to Cover Page (Page 1)
    past_cover = False
    for p in doc.paragraphs:
        if not past_cover:
            # Check if paragraph contains page break
            has_br = any('w:br' in r._element.xml and 'page' in r._element.xml for r in p.runs)
            check_runs(p.runs, allow_cover=True)
            if has_br:
                past_cover = True
        else:
            check_runs(p.runs, allow_cover=False)

    for tbl in doc.tables:
        for row in tbl.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    check_runs(p.runs, allow_cover=False)

    joined = '\n'.join(full_text)
    forbidden_terms = ['KHKT', 'Khoa học Kỹ thuật', 'Quốc Khánh', 'Kim Hoa', 'Hoàng Nam', 'Minh Triết', 'Nguyễn Như', 'Nguyễn Khang']
    forbidden_found = [t for t in forbidden_terms if t in joined]

    required_terms = ['THPT Nguyễn Du', '12A4', 'Đỗ Xuân Hưng', 'Vương Gia', 'Khang Thịnh', '0876637806', '0941429019', '0964656679', 'chunxingmylove@gmail.com', '13/2023/NĐ-CP', '10.920', 'Laptop Vương Gia']
    missing_required = [t for t in required_terms if t not in joined]

    print('=== PYTHON-DOCX AUDIT GATE ===')
    print(f'BadFonts = {bad_fonts}')
    print(f'BadSizes = {bad_sizes}')
    print(f'BadColors = {bad_colors}')
    print(f'BulletDots = {bullet_dots}')
    print(f'EmbeddedImages = {embedded_images}')
    print(f'ForbiddenFound = {forbidden_found}')
    print(f'MissingRequired = {missing_required}')
    empty_p = sum(1 for p in doc.paragraphs if not p.text.strip() and not any(('w:br' in r._element.xml or 'graphic' in r._element.xml) for r in p.runs))
    print(f'EmptyParagraphs = {empty_p}')

if __name__ == '__main__':
    saved_path = build_document()
    audit_docx(saved_path)
