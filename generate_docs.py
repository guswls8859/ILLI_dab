#!/usr/bin/env python3
"""일리답 서비스 소개서 - PPT & PDF 생성 스크립트"""

import subprocess, os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

# ── 색상 상수 ──────────────────────────────────────────────
C_PRIMARY   = RGBColor(0x4F, 0x46, 0xE5)   # #4f46e5
C_DARK      = RGBColor(0x43, 0x38, 0xCA)   # #4338ca
C_LIGHT_BG  = RGBColor(0xED, 0xE9, 0xFE)   # #ede9fe
C_BLACK     = RGBColor(0x11, 0x11, 0x11)   # #111111
C_GRAY      = RGBColor(0x88, 0x88, 0x88)   # #888888
C_LIGHT_GR  = RGBColor(0xF9, 0xFA, 0xFB)   # #f9fafb
C_WHITE     = RGBColor(0xFF, 0xFF, 0xFF)
C_GREEN     = RGBColor(0x10, 0xB9, 0x81)   # #10b981
C_RED       = RGBColor(0xEF, 0x44, 0x44)   # #ef4444

OUT_DIR = os.path.dirname(os.path.abspath(__file__))


# ── 헬퍼 함수 ─────────────────────────────────────────────
def add_rect(slide, l, t, w, h, fill=None, line=None):
    shape = slide.shapes.add_shape(1, Inches(l), Inches(t), Inches(w), Inches(h))
    shape.line.fill.background()
    if fill:
        shape.fill.solid()
        shape.fill.fore_color.rgb = fill
    else:
        shape.fill.background()
    if line:
        shape.line.color.rgb = line
        shape.line.width = Pt(1)
    else:
        shape.line.fill.background()
    return shape


def add_text(slide, text, l, t, w, h,
             size=14, bold=False, color=None, align=PP_ALIGN.LEFT,
             wrap=True):
    txb = slide.shapes.add_textbox(Inches(l), Inches(t), Inches(w), Inches(h))
    txb.word_wrap = wrap
    tf = txb.text_frame
    tf.word_wrap = wrap
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color if color else C_BLACK
    return txb


def add_badge(slide, text, l, t, w=1.6, h=0.3,
              bg=C_LIGHT_BG, fg=C_PRIMARY):
    add_rect(slide, l, t, w, h, fill=bg)
    add_text(slide, text, l+0.08, t+0.03, w-0.16, h-0.06,
             size=9, bold=True, color=fg, align=PP_ALIGN.CENTER)


def slide_header(slide, label, prs):
    """각 섹션 슬라이드 공통 상단 레이블"""
    add_rect(slide, 0, 0, prs.slide_width.inches, 0.55, fill=C_PRIMARY)
    add_text(slide, label, 0.3, 0.08, 12, 0.4,
             size=11, bold=True, color=C_WHITE)


def make_pptx():
    prs = Presentation()
    prs.slide_width  = Inches(13.33)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]   # 빈 레이아웃

    # ── SLIDE 1 : HERO ─────────────────────────────────────
    sl = prs.slides.add_slide(blank)

    # 배경 좌측 (짙은 남색)
    add_rect(sl, 0, 0, 6.5, 7.5, fill=C_PRIMARY)
    # 배경 우측 (연한 회색)
    add_rect(sl, 6.5, 0, 6.83, 7.5, fill=C_LIGHT_GR)

    add_badge(sl, "클라우드 서버 비용 최적화 플랫폼",
              0.4, 1.1, 5.7, 0.35, bg=RGBColor(0x6D, 0x66, 0xFF), fg=C_WHITE)

    add_text(sl, "서버 비용,\n더 이상 막막하지 않아요",
             0.4, 1.6, 5.6, 2.4, size=32, bold=True, color=C_WHITE)

    add_text(sl,
             "URL 하나만 입력하면 트래픽·이미지·리소스를 분석해\n최적의 서버 운영 비용을 바로 예측해드려요.",
             0.4, 4.2, 5.6, 1.2, size=13, color=RGBColor(0xC7, 0xC4, 0xFF))

    # 통계 3개
    for i, (num, label) in enumerate([
        ("2,400+", "분석 완료 사이트"),
        ("평균 34%", "비용 절감 효과"),
        ("30초", "견적 분석 시간"),
    ]):
        x = 0.4 + i * 1.9
        add_rect(sl, x, 5.6, 1.7, 1.3, fill=RGBColor(0x6D, 0x66, 0xFF))
        add_text(sl, num,   x+0.1, 5.75, 1.5, 0.45, size=16, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)
        add_text(sl, label, x+0.1, 6.25, 1.5, 0.45, size=9,  color=RGBColor(0xC7, 0xC4, 0xFF), align=PP_ALIGN.CENTER)

    # 우측 패널
    add_text(sl, "ILLIDAB", 7.0, 1.0, 5.8, 0.8, size=36, bold=True, color=C_PRIMARY, align=PP_ALIGN.CENTER)
    add_text(sl, "일리답", 7.0, 1.8, 5.8, 0.6, size=20, bold=True, color=C_BLACK, align=PP_ALIGN.CENTER)

    for i, item in enumerate([
        "✓  무료 사이트 자동 분석 진단",
        "✓  맞춤 요금제 자동 추천",
        "✓  AWS · GCP · Azure 비용 즉시 비교",
        "✓  전담 운영 담당자 배정",
    ]):
        add_text(sl, item, 7.2, 3.0 + i*0.7, 5.5, 0.55, size=13, color=C_BLACK)

    # ── SLIDE 2 : WHY ──────────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "WHY — 왜 일리답이 필요한가요?", prs)

    add_text(sl, "서버 비용과 운영, 이런 고민 있으신가요?",
             0.4, 0.7, 12, 0.6, size=22, bold=True, color=C_BLACK)

    pain_points = [
        ("💸", "비용 예측이 안 돼요",
         "AWS·GCP는 복잡한 과금 체계로\n실제 비용을 사전에 알 수 없어요.\n청구서가 나온 후에야 확인하게 됩니다."),
        ("⚙️", "스펙 선택이 어려워요",
         "사이트 규모에 맞는 CPU·RAM을\n고르지 못해 과잉 투자하거나\n부족해서 장애가 발생합니다."),
        ("🔧", "설정이 너무 복잡해요",
         "AWS·Azure는 기본 인프라만 제공,\n운영·보안은 모두 사용자 몫입니다.\n전담 인력 없이 운영이 어렵습니다."),
        ("🏗️", "호스팅만으론 부족해요",
         "서버 공간은 있지만 운영·관리는 없는\n상태. 호스팅은 인프라일 뿐,\n운영 체계가 아닙니다."),
    ]

    for i, (icon, title, desc) in enumerate(pain_points):
        col = i % 2
        row = i // 2
        x = 0.4 + col * 6.5
        y = 1.5 + row * 2.8

        add_rect(sl, x, y, 6.1, 2.5, fill=C_LIGHT_GR, line=RGBColor(0xE5, 0xE7, 0xEB))
        add_text(sl, icon,  x+0.2, y+0.15, 0.8, 0.6, size=22)
        add_text(sl, title, x+1.0, y+0.15, 4.9, 0.5, size=15, bold=True, color=C_PRIMARY)
        add_text(sl, desc,  x+0.2, y+0.7,  5.7, 1.6, size=11, color=C_GRAY)

    # ── SLIDE 3 : SERVICE ──────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "SERVICE — 일리답이 해주는 일", prs)
    add_text(sl, "서버 구매가 아니라 운영 체계를 제공합니다.",
             0.4, 0.7, 12, 0.55, size=20, bold=True)

    services = [
        ("🔍 사이트 자동 분석",
         "URL만 입력하면 이미지·JS·CSS\n리소스를 크롤링해 페이지 평균\n크기와 월 대역폭을 자동 계산"),
        ("📊 비용 예측 리포트",
         "서버·대역폭·스토리지 비용을\n항목별로 분리해 월 예상 비용을\n명확하게 제공"),
        ("🖥 서버 운영 관리",
         "모니터링·보안 패치·SSL·백업·\n성능 최적화를 요금제에 맞게\n정기적으로 수행"),
        ("📈 운영 리포트",
         "트래픽·방문자·성능 지표를\n월간/주간/실시간으로 리포트\n제공 (요금제별)"),
        ("🛡 보안 점검·패치",
         "보안 취약점을 정기 점검하고\n필요한 패치를 즉시 적용.\nSSL 인증서 자동 관리"),
        ("🚨 장애 대응·복구",
         "사이트 장애·오류 발생 시\n즉시 대응하고 빠르게 복구.\n원인 분석 리포트 제공"),
    ]

    for i, (title, desc) in enumerate(services):
        col = i % 3
        row = i // 3
        x = 0.35 + col * 4.35
        y = 1.55 + row * 2.7

        add_rect(sl, x, y, 4.05, 2.45, fill=C_WHITE, line=RGBColor(0xE5, 0xE7, 0xEB))
        add_rect(sl, x, y, 4.05, 0.55, fill=C_LIGHT_BG)
        add_text(sl, title, x+0.15, y+0.1, 3.75, 0.4, size=13, bold=True, color=C_PRIMARY)
        add_text(sl, desc,  x+0.15, y+0.65, 3.75, 1.65, size=11, color=C_GRAY)

    # ── SLIDE 4 : COMPARE ──────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "COMPARE — 호스팅을 비교하지 말고, 운영 방식을 비교하세요", prs)
    add_text(sl, "가비아·AWS는 인프라 선택이고, 일리답은 운영까지 포함한 선택입니다.",
             0.4, 0.7, 12.5, 0.5, size=14, color=C_GRAY)

    headers = ["구분", "일리답", "가비아", "AWS"]
    rows = [
        ["비용 예측",    "URL 자동 분석",       "미제공",              "복잡한 과금 (사후)"],
        ["서버 추천",    "자동 (트래픽 기반)",   "상품 고정",           "직접 설계 필요"],
        ["서버 관리",    "포함",                "호스팅 범위 내",       "인프라만 제공"],
        ["모니터링",    "요금제별 포함",         "기본 제한",           "CloudWatch (설정 필요)"],
        ["보안 점검",   "정기 점검 포함",        "상품 의존",           "WAF 직접 구성"],
        ["장애 대응",   "24시간 (상위 요금제)",  "고객센터 중심",        "서비스 플랜 유료"],
        ["백업",        "정기 자동 포함",        "직접 관리",           "스냅샷 직접 설정"],
        ["월 비용",     "고정 패키지\n(서버+운영 포함)",
                        "호스팅비\n(운영 별도)", "사용량 과금\n(운영 별도)"],
    ]

    col_w = [3.0, 3.2, 3.0, 3.0]
    col_x = [0.3, 3.35, 6.6, 9.65]
    row_h = 0.65
    start_y = 1.35

    # 헤더
    for ci, (hdr, cx, cw) in enumerate(zip(headers, col_x, col_w)):
        bg = C_PRIMARY if ci == 1 else RGBColor(0x37, 0x41, 0x51)
        add_rect(sl, cx, start_y, cw-0.05, 0.5, fill=bg)
        add_text(sl, hdr, cx+0.1, start_y+0.08, cw-0.2, 0.35,
                 size=12, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)

    for ri, row in enumerate(rows):
        y = start_y + 0.5 + ri * row_h
        for ci, (cell, cx, cw) in enumerate(zip(row, col_x, col_w)):
            bg = C_LIGHT_BG if ci == 1 else (C_LIGHT_GR if ri % 2 == 0 else C_WHITE)
            add_rect(sl, cx, y, cw-0.05, row_h-0.05, fill=bg,
                     line=RGBColor(0xE5, 0xE7, 0xEB))
            fc = C_PRIMARY if ci == 1 else (C_BLACK if ci == 0 else C_GRAY)
            add_text(sl, cell, cx+0.1, y+0.05, cw-0.2, row_h-0.1,
                     size=10, bold=(ci == 0), color=fc, align=PP_ALIGN.CENTER)

    # ── SLIDE 5 : PRICING ──────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "PRICING — 요금제 비교", prs)
    add_text(sl, "모든 요금제에 서버 비용이 포함되어 있습니다.",
             0.4, 0.7, 12, 0.5, size=14, color=C_GRAY)

    plans = [
        ("스탠다드",     "43,560원", "2vCPU · 2GB",
         ["콘텐츠 월 2회", "보안 점검 월 1회", "정기 백업", "영업일 기준 장애 대응"], False),
        ("프로",         "74,250원", "2vCPU · 4GB",
         ["콘텐츠 주 1회", "보안 점검 월 2회", "정기 백업", "운영 리포트 월간", "24시간 장애 대응"], True),
        ("엔터프라이즈", "128,700원", "4vCPU · 4GB",
         ["콘텐츠 무제한", "보안 점검 주간", "정기 백업", "운영 리포트 주간", "실시간 장애 대응"], False),
    ]

    for i, (name, price, spec, features, recommended) in enumerate(plans):
        x = 0.5 + i * 4.25
        y = 1.35
        bg = C_PRIMARY if recommended else C_WHITE
        lc = C_PRIMARY
        add_rect(sl, x, y, 4.0, 5.9,
                 fill=bg if recommended else C_WHITE,
                 line=lc)

        if recommended:
            add_badge(sl, "★ 추천", x+1.3, y+0.1, 1.4, 0.3,
                      bg=C_WHITE, fg=C_PRIMARY)

        tc = C_WHITE if recommended else C_BLACK
        gc = RGBColor(0xC7,0xC4,0xFF) if recommended else C_GRAY
        pc = C_WHITE if recommended else C_PRIMARY

        add_text(sl, name,  x+0.2, y+0.55, 3.6, 0.5, size=18, bold=True, color=tc, align=PP_ALIGN.CENTER)
        add_text(sl, spec,  x+0.2, y+1.05, 3.6, 0.4, size=11, color=gc, align=PP_ALIGN.CENTER)
        add_text(sl, price, x+0.2, y+1.55, 3.6, 0.65, size=26, bold=True, color=pc, align=PP_ALIGN.CENTER)
        add_text(sl, "월 / 서버 포함", x+0.2, y+2.2, 3.6, 0.35, size=10, color=gc, align=PP_ALIGN.CENTER)

        for fi, feat in enumerate(features):
            add_text(sl, f"✓  {feat}", x+0.35, y+2.7+fi*0.55, 3.3, 0.45, size=11, color=tc)

    # ── SLIDE 6 : PROCESS ──────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "PROCESS — 운영 프로세스", prs)
    add_text(sl, "체계적인 5단계 프로세스로 안정적인 서버 운영을 시작합니다.",
             0.4, 0.7, 12, 0.5, size=14, color=C_GRAY)

    steps = [
        ("01", "사이트\n자동 분석",   "URL + 예상 방문자 수\n입력 → 자동 크롤링\n리소스 측정"),
        ("02", "비용 예측\n리포트 확인", "이미지·JS·CSS·대역폭\n항목별 비용 확인\n타사와 즉시 비교"),
        ("03", "요금제\n선택",        "분석 결과 기반\n최적 요금제 선택\n및 가입·결제"),
        ("04", "서버\n세팅",          "서버 이전·모니터링\n백업 체계 구축\n다운타임 없이 진행"),
        ("05", "정기\n운영",          "콘텐츠 업데이트\n보안 점검·리포트\n장애 즉시 대응"),
    ]

    arrow_y = 3.2
    for i, (num, title, desc) in enumerate(steps):
        x = 0.5 + i * 2.55
        y = 1.6

        # 원형 번호
        add_rect(sl, x+0.6, y, 1.2, 1.2, fill=C_PRIMARY)
        add_text(sl, num, x+0.6, y+0.2, 1.2, 0.8, size=22, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)

        add_text(sl, title, x+0.1, y+1.35, 2.3, 0.8, size=13, bold=True, color=C_BLACK, align=PP_ALIGN.CENTER)
        add_text(sl, desc,  x+0.1, y+2.2,  2.3, 1.8, size=10, color=C_GRAY, align=PP_ALIGN.CENTER)

        # 화살표 (마지막 제외)
        if i < 4:
            add_text(sl, "→", x+2.35, arrow_y, 0.4, 0.5, size=18, color=C_PRIMARY, align=PP_ALIGN.CENTER)

    # ── SLIDE 7 : SCOPE ────────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "SCOPE — 포함 / 별도 견적 범위", prs)
    add_text(sl, "명확한 서비스 범위로 예상치 못한 비용 발생을 방지합니다.",
             0.4, 0.7, 12, 0.5, size=14, color=C_GRAY)

    # 포함 영역
    add_rect(sl, 0.4, 1.35, 6.0, 5.8, fill=C_LIGHT_GR, line=RGBColor(0xE5,0xE7,0xEB))
    add_rect(sl, 0.4, 1.35, 6.0, 0.55, fill=C_GREEN)
    add_text(sl, "✓  포함되는 작업", 0.6, 1.42, 5.7, 0.42, size=14, bold=True, color=C_WHITE)

    included = [
        "사이트 리소스 자동 분석 및 비용 예측",
        "서버 운영 및 모니터링",
        "SSL 인증서 관리",
        "보안 패치 (요금제별 주기)",
        "정기 자동 백업 및 복원",
        "콘텐츠 수정·업데이트 (요금제별 횟수)",
        "장애 발생 시 긴급 대응",
        "도메인 연장 대행",
        "운영 리포트 제공 (요금제별)",
    ]
    for i, item in enumerate(included):
        add_text(sl, f"• {item}", 0.6, 2.05+i*0.55, 5.6, 0.5, size=11, color=C_BLACK)

    # 별도 견적 영역
    add_rect(sl, 6.9, 1.35, 6.0, 5.8, fill=C_LIGHT_GR, line=RGBColor(0xE5,0xE7,0xEB))
    add_rect(sl, 6.9, 1.35, 6.0, 0.55, fill=C_RED)
    add_text(sl, "✕  별도 견적 작업", 7.1, 1.42, 5.7, 0.42, size=14, bold=True, color=C_WHITE)

    extra = [
        "신규 페이지 기획 및 제작",
        "전체 디자인 리뉴얼",
        "기능 추가 개발 (회원가입, 결제 등)",
        "외부 시스템 연동 (API, ERP 등)",
        "대규모 콘텐츠 마이그레이션",
        "마케팅 콘텐츠 기획 및 제작",
        "브랜딩·CI 디자인",
    ]
    for i, item in enumerate(extra):
        add_text(sl, f"• {item}", 7.1, 2.05+i*0.55, 5.6, 0.5, size=11, color=C_BLACK)

    # ── SLIDE 8 : FAQ ──────────────────────────────────────
    sl = prs.slides.add_slide(blank)
    slide_header(sl, "FAQ — 자주 묻는 질문", prs)

    faqs = [
        ("일리답은 단순 호스팅인가요?",
         "아닙니다. URL 분석 → 비용 예측 → 서버 운영·관리를 하나의 패키지로 제공하는 통합 관리 서비스입니다."),
        ("비용 예측은 얼마나 정확한가요?",
         "실제 사이트를 크롤링해 이미지·JS·CSS·HTML 용량을 직접 측정합니다. 분석 소요 시간은 약 30초입니다."),
        ("기존 AWS·가비아 사용 중인데 이전 가능한가요?",
         "가능합니다. 기존 서버에서 일리답 서버로 무료 이전을 지원하며, 다운타임 없이 안전하게 진행합니다."),
        ("요금제 변경이 가능한가요?",
         "네, 다음 결제일 기준으로 상위·하위 요금제 변경이 가능합니다. 상위 변경 시 차액만 추가 결제됩니다."),
        ("계약 기간은 어떻게 되나요?",
         "기본 6개월 계약이며 이후 월 단위 연장 가능합니다. 장기 계약 시 추가 할인이 적용됩니다."),
        ("장애 대응은 얼마나 빠른가요?",
         "프로 요금제: 24시간 이내 대응 보장 / 엔터프라이즈: 실시간 대응 / 스탠다드: 영업일 기준 대응."),
    ]

    for i, (q, a) in enumerate(faqs):
        col = i % 2
        row = i // 2
        x = 0.4 + col * 6.5
        y = 1.0 + row * 2.15

        add_rect(sl, x, y, 6.1, 2.0, fill=C_LIGHT_GR, line=RGBColor(0xE5,0xE7,0xEB))
        add_rect(sl, x, y, 0.18, 2.0, fill=C_PRIMARY)
        add_text(sl, f"Q. {q}", x+0.3, y+0.15, 5.6, 0.5, size=12, bold=True, color=C_PRIMARY)
        add_text(sl, f"A. {a}", x+0.3, y+0.75, 5.6, 1.1, size=11, color=C_GRAY)

    # ── SLIDE 9 : CTA ──────────────────────────────────────
    sl = prs.slides.add_slide(blank)
    add_rect(sl, 0, 0, 13.33, 7.5, fill=C_PRIMARY)

    add_text(sl, "지금 바로 무료로 분석해보세요",
             1.0, 1.5, 11.33, 1.0, size=30, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)
    add_text(sl,
             "URL 하나만 입력하면 서버 비용을 30초 안에 예측해드립니다.\n회원가입 없이 무료로 이용할 수 있습니다.",
             1.5, 2.8, 10.33, 1.2, size=15, color=RGBColor(0xC7,0xC4,0xFF), align=PP_ALIGN.CENTER)

    for i, (label, bg) in enumerate([
        ("무료 견적 받기", C_WHITE),
        ("플랜 추천 받기", RGBColor(0x6D,0x66,0xFF)),
    ]):
        x = 3.8 + i * 3.0
        add_rect(sl, x, 4.3, 2.5, 0.65, fill=bg)
        fc = C_PRIMARY if bg == C_WHITE else C_WHITE
        add_text(sl, label, x, 4.35, 2.5, 0.55, size=13, bold=True, color=fc, align=PP_ALIGN.CENTER)

    add_text(sl, "상담은 무료이며, 강제 계약이 없습니다.",
             1.0, 5.3, 11.33, 0.5, size=12, color=RGBColor(0xC7,0xC4,0xFF), align=PP_ALIGN.CENTER)

    stats = [("2,400+", "분석 완료 사이트"), ("평균 34%", "비용 절감"), ("30초", "분석 시간")]
    for i, (num, label) in enumerate(stats):
        x = 2.5 + i * 3.0
        add_text(sl, num,   x, 6.0, 2.5, 0.6, size=22, bold=True, color=C_WHITE, align=PP_ALIGN.CENTER)
        add_text(sl, label, x, 6.55, 2.5, 0.4, size=10, color=RGBColor(0xC7,0xC4,0xFF), align=PP_ALIGN.CENTER)

    add_text(sl, "© 2026 일리답 (ILLIDAB)  |  contact@illidab.kr",
             1.0, 7.1, 11.33, 0.35, size=10, color=RGBColor(0xC7,0xC4,0xFF), align=PP_ALIGN.CENTER)

    out = os.path.join(OUT_DIR, "일리답_서비스소개서.pptx")
    prs.save(out)
    print(f"✓ PPT 생성 완료: {out}")


def make_pdf():
    """크롬 헤드리스로 HTML → PDF 변환"""
    html_path = os.path.join(OUT_DIR, "_intro_temp.html")
    pdf_path  = os.path.join(OUT_DIR, "일리답_서비스소개서.pdf")

    html = """<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<style>
  @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap');
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family:'Noto Sans KR', sans-serif; color:#111; background:#fff; }

  /* 공통 섹션 */
  .section { padding: 72px 80px; }
  .section-label { display:inline-block; background:#4f46e5; color:#fff; font-size:11px; font-weight:700; padding:4px 14px; border-radius:20px; margin-bottom:16px; }
  .section-title { font-size:32px; font-weight:900; line-height:1.3; margin-bottom:12px; }
  .section-sub { font-size:15px; color:#888; margin-bottom:48px; }

  /* HERO */
  .hero { background:linear-gradient(135deg,#4f46e5 60%,#7c3aed); color:#fff; padding:100px 80px; display:flex; align-items:center; gap:80px; min-height:520px; }
  .hero-left { flex:1; }
  .hero-badge { background:rgba(255,255,255,0.15); color:#fff; font-size:12px; font-weight:700; padding:5px 16px; border-radius:20px; display:inline-block; margin-bottom:28px; }
  .hero-title { font-size:52px; font-weight:900; line-height:1.2; margin-bottom:24px; }
  .hero-desc { font-size:17px; color:rgba(255,255,255,0.8); line-height:1.7; margin-bottom:48px; }
  .hero-stats { display:flex; gap:0; }
  .hero-stat { flex:1; background:rgba(255,255,255,0.12); padding:20px; text-align:center; }
  .hero-stat:not(:last-child) { border-right:1px solid rgba(255,255,255,0.2); }
  .hero-stat .num { font-size:26px; font-weight:900; }
  .hero-stat .lbl { font-size:12px; color:rgba(255,255,255,0.7); margin-top:4px; }
  .hero-right { width:280px; background:rgba(255,255,255,0.1); border-radius:20px; padding:36px; }
  .hero-right .brand { font-size:36px; font-weight:900; color:#fff; text-align:center; margin-bottom:6px; }
  .hero-right .brand-sub { font-size:14px; color:rgba(255,255,255,0.7); text-align:center; margin-bottom:28px; }
  .hero-check { font-size:14px; color:#fff; padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.15); }

  /* WHY */
  .why { background:#f9fafb; }
  .why-grid { display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .why-card { background:#fff; border:1.5px solid #e5e7eb; border-radius:16px; padding:28px; }
  .why-icon { font-size:28px; margin-bottom:12px; }
  .why-card h3 { font-size:17px; font-weight:700; color:#4f46e5; margin-bottom:10px; }
  .why-card p { font-size:14px; color:#666; line-height:1.7; }

  /* SERVICE */
  .service-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
  .svc-card { border:1.5px solid #e5e7eb; border-radius:14px; overflow:hidden; }
  .svc-head { background:#ede9fe; padding:14px 18px; font-size:14px; font-weight:700; color:#4f46e5; }
  .svc-body { padding:16px 18px; font-size:13px; color:#666; line-height:1.7; }

  /* COMPARE */
  .compare { background:#f9fafb; }
  .compare-table { width:100%; border-collapse:collapse; font-size:13px; }
  .compare-table th { padding:14px 16px; text-align:center; font-weight:700; font-size:13px; }
  .compare-table td { padding:12px 16px; text-align:center; border-bottom:1px solid #f0f0f0; }
  .th-illidab { background:#4f46e5; color:#fff; }
  .th-other   { background:#374151; color:#fff; }
  .td-illidab { background:#ede9fe; color:#4f46e5; font-weight:600; }
  .td-label   { text-align:left; font-weight:600; color:#111; background:#f9fafb; }
  .td-other   { color:#888; }
  tr:nth-child(even) .td-other { background:#fff; }

  /* PRICING */
  .pricing { background:#4f46e5; }
  .pricing .section-title, .pricing .section-sub { color:#fff; }
  .pricing .section-sub { color:rgba(255,255,255,0.7); }
  .plans { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
  .plan { background:#fff; border-radius:20px; padding:36px 28px; position:relative; }
  .plan.recommended { background:#fff; box-shadow:0 0 0 3px #fff, 0 0 0 5px rgba(255,255,255,0.4); }
  .plan .badge { background:#4f46e5; color:#fff; font-size:11px; font-weight:700; padding:4px 14px; border-radius:20px; display:inline-block; margin-bottom:16px; }
  .plan-name { font-size:20px; font-weight:800; color:#111; margin-bottom:6px; }
  .plan-spec { font-size:13px; color:#888; margin-bottom:20px; }
  .plan-price { font-size:36px; font-weight:900; color:#4f46e5; margin-bottom:4px; }
  .plan-unit  { font-size:13px; color:#888; margin-bottom:24px; }
  .plan-features li { font-size:13px; color:#555; padding:6px 0; border-bottom:1px solid #f0f0f0; list-style:none; }
  .plan-features li::before { content:"✓  "; color:#4f46e5; font-weight:700; }

  /* PROCESS */
  .process-steps { display:flex; gap:0; align-items:flex-start; }
  .step { flex:1; text-align:center; padding:0 8px; position:relative; }
  .step:not(:last-child)::after { content:"→"; position:absolute; right:-14px; top:22px; font-size:22px; color:#4f46e5; }
  .step-num { width:56px; height:56px; border-radius:50%; background:#4f46e5; color:#fff; font-size:20px; font-weight:900; display:flex; align-items:center; justify-content:center; margin:0 auto 16px; }
  .step-title { font-size:14px; font-weight:700; color:#111; margin-bottom:10px; }
  .step-desc  { font-size:12px; color:#888; line-height:1.6; }

  /* SCOPE */
  .scope { background:#f9fafb; }
  .scope-grid { display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .scope-box { border-radius:16px; overflow:hidden; border:1.5px solid #e5e7eb; }
  .scope-head { padding:16px 24px; font-size:15px; font-weight:700; color:#fff; }
  .scope-head.included { background:#10b981; }
  .scope-head.extra    { background:#ef4444; }
  .scope-body { padding:20px 24px; background:#fff; }
  .scope-body li { font-size:13px; color:#444; padding:6px 0; border-bottom:1px solid #f5f5f5; list-style:none; }
  .scope-body li::before { content:"• "; color:#888; }

  /* FAQ */
  .faq-grid { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
  .faq-item { background:#f9fafb; border-radius:14px; padding:24px; border-left:4px solid #4f46e5; }
  .faq-q { font-size:14px; font-weight:700; color:#4f46e5; margin-bottom:10px; }
  .faq-a { font-size:13px; color:#666; line-height:1.7; }

  /* CTA */
  .cta { background:linear-gradient(135deg,#4f46e5,#7c3aed); color:#fff; text-align:center; padding:100px 80px; }
  .cta-title { font-size:40px; font-weight:900; margin-bottom:16px; }
  .cta-desc  { font-size:16px; color:rgba(255,255,255,0.8); margin-bottom:48px; }
  .cta-btns  { display:flex; gap:16px; justify-content:center; margin-bottom:48px; }
  .cta-btn   { padding:16px 40px; border-radius:10px; font-size:15px; font-weight:700; border:none; cursor:pointer; }
  .cta-btn.primary   { background:#fff; color:#4f46e5; }
  .cta-btn.secondary { background:rgba(255,255,255,0.15); color:#fff; border:2px solid rgba(255,255,255,0.4); }
  .cta-note  { font-size:13px; color:rgba(255,255,255,0.6); margin-bottom:60px; }
  .cta-stats { display:flex; justify-content:center; gap:64px; }
  .cta-stat .num { font-size:28px; font-weight:900; }
  .cta-stat .lbl { font-size:12px; color:rgba(255,255,255,0.7); margin-top:4px; }

  /* FOOTER */
  .footer { background:#111; color:#888; text-align:center; padding:32px; font-size:13px; }
</style>
</head>
<body>

<!-- HERO -->
<section class="hero">
  <div class="hero-left">
    <div class="hero-badge">클라우드 서버 비용 최적화 플랫폼</div>
    <h1 class="hero-title">서버 비용,<br>더 이상 막막하지<br>않아요</h1>
    <p class="hero-desc">URL 하나만 입력하면 트래픽·이미지·리소스를 분석해<br>최적의 서버 운영 비용을 바로 예측해드려요.</p>
    <div class="hero-stats">
      <div class="hero-stat"><div class="num">2,400+</div><div class="lbl">분석 완료 사이트</div></div>
      <div class="hero-stat"><div class="num">평균 34%</div><div class="lbl">비용 절감 효과</div></div>
      <div class="hero-stat"><div class="num">30초</div><div class="lbl">견적 분석 시간</div></div>
    </div>
  </div>
  <div class="hero-right">
    <div class="brand">ILLIDAB</div>
    <div class="brand-sub">일리답</div>
    <div class="hero-check">✓&nbsp; 무료 사이트 자동 분석 진단</div>
    <div class="hero-check">✓&nbsp; 맞춤 요금제 자동 추천</div>
    <div class="hero-check">✓&nbsp; AWS · GCP · Azure 비용 비교</div>
    <div class="hero-check" style="border:none">✓&nbsp; 전담 운영 담당자 배정</div>
  </div>
</section>

<!-- WHY -->
<section class="section why">
  <div class="section-label">WHY</div>
  <h2 class="section-title">왜 일리답이 필요한가요?</h2>
  <p class="section-sub">서버 비용과 운영, 이런 고민 있으신가요?</p>
  <div class="why-grid">
    <div class="why-card"><div class="why-icon">💸</div><h3>비용 예측이 안 돼요</h3><p>AWS·GCP는 복잡한 과금 체계로 실제 비용을 사전에 알 수 없어요. 청구서가 나온 후에야 확인하게 됩니다.</p></div>
    <div class="why-card"><div class="why-icon">⚙️</div><h3>스펙 선택이 어려워요</h3><p>사이트 규모에 맞는 CPU·RAM을 고르지 못해 과잉 투자하거나, 부족해서 장애가 발생합니다.</p></div>
    <div class="why-card"><div class="why-icon">🔧</div><h3>설정이 너무 복잡해요</h3><p>AWS·Azure는 기본 인프라만 제공, 운영·보안은 모두 사용자 몫입니다. 전담 인력 없이 운영이 어렵습니다.</p></div>
    <div class="why-card"><div class="why-icon">🏗️</div><h3>호스팅만으론 부족해요</h3><p>서버 공간은 있지만 운영·관리는 없는 상태. 호스팅은 인프라일 뿐, 운영 체계가 아닙니다.</p></div>
  </div>
</section>

<!-- SERVICE -->
<section class="section">
  <div class="section-label">SERVICE</div>
  <h2 class="section-title">일리답이 해주는 일</h2>
  <p class="section-sub">서버 구매가 아니라 운영 체계를 제공합니다.</p>
  <div class="service-grid">
    <div class="svc-card"><div class="svc-head">🔍 사이트 자동 분석</div><div class="svc-body">URL만 입력하면 이미지·JS·CSS 리소스를 크롤링해 페이지 평균 크기와 월 대역폭을 자동으로 계산합니다.</div></div>
    <div class="svc-card"><div class="svc-head">📊 비용 예측 리포트</div><div class="svc-body">서버·대역폭·스토리지 비용을 항목별로 분리해 월 예상 비용을 명확하게 제공합니다. AWS·GCP·Azure와 즉시 비교.</div></div>
    <div class="svc-card"><div class="svc-head">🖥 서버 운영 관리</div><div class="svc-body">모니터링·보안 패치·SSL 인증서·정기 백업·성능 최적화를 요금제에 맞게 정기적으로 수행합니다.</div></div>
    <div class="svc-card"><div class="svc-head">📈 운영 리포트</div><div class="svc-body">트래픽·방문자·성능 지표를 월간/주간/실시간으로 리포트 제공합니다. (요금제별)</div></div>
    <div class="svc-card"><div class="svc-head">🛡 보안 점검·패치</div><div class="svc-body">보안 취약점을 정기적으로 점검하고 필요한 패치를 즉시 적용합니다. SSL 인증서 자동 관리 포함.</div></div>
    <div class="svc-card"><div class="svc-head">🚨 장애 대응·복구</div><div class="svc-body">사이트 장애·오류 발생 시 즉시 대응하고 빠르게 복구합니다. 원인 분석 리포트 제공.</div></div>
  </div>
</section>

<!-- COMPARE -->
<section class="section compare">
  <div class="section-label">COMPARE</div>
  <h2 class="section-title">호스팅을 비교하지 말고, 운영 방식을 비교하세요</h2>
  <p class="section-sub">가비아·AWS는 인프라 선택이고, 일리답은 운영까지 포함한 선택입니다.</p>
  <table class="compare-table">
    <tr>
      <th style="width:22%;background:#374151;color:#fff">구분</th>
      <th class="th-illidab" style="width:26%">일리답</th>
      <th class="th-other" style="width:26%">가비아</th>
      <th class="th-other" style="width:26%">AWS</th>
    </tr>
    <tr><td class="td-label">비용 예측</td><td class="td-illidab">URL 자동 분석</td><td class="td-other">미제공</td><td class="td-other">복잡한 과금 (사후)</td></tr>
    <tr><td class="td-label">서버 추천</td><td class="td-illidab">자동 (트래픽 기반)</td><td class="td-other">상품 고정</td><td class="td-other">직접 설계 필요</td></tr>
    <tr><td class="td-label">서버 관리</td><td class="td-illidab">포함</td><td class="td-other">호스팅 범위 내</td><td class="td-other">인프라만 제공</td></tr>
    <tr><td class="td-label">모니터링</td><td class="td-illidab">요금제별 포함</td><td class="td-other">기본 제한</td><td class="td-other">CloudWatch (설정 필요)</td></tr>
    <tr><td class="td-label">보안 점검</td><td class="td-illidab">정기 점검 포함</td><td class="td-other">상품 의존</td><td class="td-other">WAF 직접 구성</td></tr>
    <tr><td class="td-label">장애 대응</td><td class="td-illidab">24시간 (상위 요금제)</td><td class="td-other">고객센터 중심</td><td class="td-other">서비스 플랜 유료</td></tr>
    <tr><td class="td-label">백업</td><td class="td-illidab">정기 자동 포함</td><td class="td-other">직접 관리</td><td class="td-other">스냅샷 직접 설정</td></tr>
    <tr><td class="td-label">월 비용</td><td class="td-illidab">고정 패키지<br>(서버+운영 포함)</td><td class="td-other">호스팅비<br>(운영 별도)</td><td class="td-other">사용량 과금<br>(운영 별도)</td></tr>
  </table>
</section>

<!-- PRICING -->
<section class="section pricing">
  <div class="section-label" style="background:rgba(255,255,255,0.2)">PRICING</div>
  <h2 class="section-title">요금제 비교</h2>
  <p class="section-sub">모든 요금제에 서버 비용이 포함되어 있습니다.</p>
  <div class="plans">
    <div class="plan">
      <div class="plan-name">스탠다드</div>
      <div class="plan-spec">2vCPU · 2GB RAM</div>
      <div class="plan-price">43,560원</div>
      <div class="plan-unit">월 / 서버 포함</div>
      <ul class="plan-features">
        <li>콘텐츠 월 2회</li><li>보안 점검 월 1회</li>
        <li>정기 백업</li><li>영업일 기준 장애 대응</li>
      </ul>
    </div>
    <div class="plan recommended">
      <div class="badge">★ 추천</div>
      <div class="plan-name">프로</div>
      <div class="plan-spec">2vCPU · 4GB RAM</div>
      <div class="plan-price">74,250원</div>
      <div class="plan-unit">월 / 서버 포함</div>
      <ul class="plan-features">
        <li>콘텐츠 주 1회</li><li>보안 점검 월 2회</li>
        <li>정기 백업</li><li>운영 리포트 월간</li><li>24시간 장애 대응</li>
      </ul>
    </div>
    <div class="plan">
      <div class="plan-name">엔터프라이즈</div>
      <div class="plan-spec">4vCPU · 4GB RAM</div>
      <div class="plan-price">128,700원</div>
      <div class="plan-unit">월 / 서버 포함</div>
      <ul class="plan-features">
        <li>콘텐츠 무제한</li><li>보안 점검 주간</li>
        <li>정기 백업</li><li>운영 리포트 주간</li><li>실시간 장애 대응</li>
      </ul>
    </div>
  </div>
</section>

<!-- PROCESS -->
<section class="section">
  <div class="section-label">PROCESS</div>
  <h2 class="section-title">운영 프로세스</h2>
  <p class="section-sub">체계적인 5단계 프로세스로 안정적인 서버 운영을 시작합니다.</p>
  <div class="process-steps">
    <div class="step"><div class="step-num">01</div><div class="step-title">사이트 자동 분석</div><div class="step-desc">URL + 예상 방문자 수 입력<br>→ 자동 크롤링<br>리소스 측정</div></div>
    <div class="step"><div class="step-num">02</div><div class="step-title">비용 예측 확인</div><div class="step-desc">이미지·JS·CSS·대역폭<br>항목별 비용 확인<br>타사와 즉시 비교</div></div>
    <div class="step"><div class="step-num">03</div><div class="step-title">요금제 선택</div><div class="step-desc">분석 결과 기반<br>최적 요금제 선택<br>및 가입·결제</div></div>
    <div class="step"><div class="step-num">04</div><div class="step-title">서버 세팅</div><div class="step-desc">서버 이전·모니터링<br>백업 체계 구축<br>다운타임 없이 진행</div></div>
    <div class="step"><div class="step-num">05</div><div class="step-title">정기 운영</div><div class="step-desc">콘텐츠 업데이트<br>보안 점검·리포트<br>장애 즉시 대응</div></div>
  </div>
</section>

<!-- SCOPE -->
<section class="section scope">
  <div class="section-label">SCOPE</div>
  <h2 class="section-title">포함 / 별도 견적 범위</h2>
  <p class="section-sub">명확한 서비스 범위로 예상치 못한 비용 발생을 방지합니다.</p>
  <div class="scope-grid">
    <div class="scope-box">
      <div class="scope-head included">✓  포함되는 작업</div>
      <div class="scope-body"><ul>
        <li>사이트 리소스 자동 분석 및 비용 예측</li>
        <li>서버 운영 및 모니터링</li>
        <li>SSL 인증서 관리</li>
        <li>보안 패치 (요금제별 주기)</li>
        <li>정기 자동 백업 및 복원</li>
        <li>콘텐츠 수정·업데이트 (요금제별 횟수)</li>
        <li>장애 발생 시 긴급 대응</li>
        <li>도메인 연장 대행</li>
        <li>운영 리포트 제공 (요금제별)</li>
      </ul></div>
    </div>
    <div class="scope-box">
      <div class="scope-head extra">✕  별도 견적 작업</div>
      <div class="scope-body"><ul>
        <li>신규 페이지 기획 및 제작</li>
        <li>전체 디자인 리뉴얼</li>
        <li>기능 추가 개발 (회원가입, 결제 등)</li>
        <li>외부 시스템 연동 (API, ERP 등)</li>
        <li>대규모 콘텐츠 마이그레이션</li>
        <li>마케팅 콘텐츠 기획 및 제작</li>
        <li>브랜딩·CI 디자인</li>
      </ul></div>
    </div>
  </div>
</section>

<!-- FAQ -->
<section class="section">
  <div class="section-label">FAQ</div>
  <h2 class="section-title">자주 묻는 질문</h2>
  <p class="section-sub"></p>
  <div class="faq-grid">
    <div class="faq-item"><div class="faq-q">Q. 일리답은 단순 호스팅인가요?</div><div class="faq-a">아닙니다. URL 분석 → 비용 예측 → 서버 운영·관리를 하나의 패키지로 제공하는 통합 관리 서비스입니다.</div></div>
    <div class="faq-item"><div class="faq-q">Q. 비용 예측은 얼마나 정확한가요?</div><div class="faq-a">실제 사이트를 크롤링해 이미지·JS·CSS·HTML 용량을 직접 측정합니다. 분석 소요 시간은 약 30초입니다.</div></div>
    <div class="faq-item"><div class="faq-q">Q. 기존 AWS·가비아 사용 중인데 이전 가능한가요?</div><div class="faq-a">가능합니다. 기존 서버에서 일리답 서버로 무료 이전을 지원하며, 다운타임 없이 안전하게 진행합니다.</div></div>
    <div class="faq-item"><div class="faq-q">Q. 요금제 변경이 가능한가요?</div><div class="faq-a">네, 다음 결제일 기준으로 상위·하위 요금제 변경이 가능합니다. 상위 변경 시 차액만 추가 결제됩니다.</div></div>
    <div class="faq-item"><div class="faq-q">Q. 계약 기간은 어떻게 되나요?</div><div class="faq-a">기본 6개월 계약이며 이후 월 단위 연장 가능합니다. 장기 계약 시 추가 할인이 적용됩니다.</div></div>
    <div class="faq-item"><div class="faq-q">Q. 장애 대응은 얼마나 빠른가요?</div><div class="faq-a">프로: 24시간 이내 보장 / 엔터프라이즈: 실시간 대응 / 스탠다드: 영업일 기준 대응.</div></div>
  </div>
</section>

<!-- CTA -->
<section class="cta">
  <h2 class="cta-title">지금 바로 무료로 분석해보세요</h2>
  <p class="cta-desc">URL 하나만 입력하면 서버 비용을 30초 안에 예측해드립니다.<br>회원가입 없이 무료로 이용할 수 있습니다.</p>
  <div class="cta-btns">
    <button class="cta-btn primary">무료 견적 받기</button>
    <button class="cta-btn secondary">플랜 추천 받기</button>
  </div>
  <p class="cta-note">상담은 무료이며, 강제 계약이 없습니다.</p>
  <div class="cta-stats">
    <div class="cta-stat"><div class="num">2,400+</div><div class="lbl">분석 완료 사이트</div></div>
    <div class="cta-stat"><div class="num">평균 34%</div><div class="lbl">비용 절감 효과</div></div>
    <div class="cta-stat"><div class="num">30초</div><div class="lbl">견적 분석 시간</div></div>
  </div>
</section>

<footer class="footer">
  © 2026 일리답 (ILLIDAB) · contact@illidab.kr · 클라우드 서버 비용 최적화 플랫폼
</footer>
</body>
</html>"""

    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)

    chrome_paths = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ]
    chrome = next((p for p in chrome_paths if os.path.exists(p)), None)
    if not chrome:
        print("✗ Chrome을 찾을 수 없어요.")
        return

    subprocess.run([
        chrome,
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-extensions",
        f"--print-to-pdf={pdf_path}",
        "--print-to-pdf-no-header",
        "--no-pdf-header-footer",
        f"file://{html_path}",
    ], capture_output=True)

    os.remove(html_path)
    print(f"✓ PDF 생성 완료: {pdf_path}")


if __name__ == "__main__":
    print("일리답 서비스 소개서 생성 중...")
    make_pptx()
    make_pdf()
    print("\n완료! 프로젝트 루트 폴더를 확인하세요.")
