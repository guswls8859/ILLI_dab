const nodemailer = require('nodemailer')

let transporterPromise = null

async function getTransporter() {
  if (transporterPromise) return transporterPromise

  // SMTP 환경변수가 설정된 경우 → 그대로 사용
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporterPromise = Promise.resolve(
      nodemailer.createTransport({
        host:   process.env.SMTP_HOST,
        port:   parseInt(process.env.SMTP_PORT || '587', 10),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })
    )
    return transporterPromise
  }

  // 미설정 시 Ethereal (테스트용 SMTP) 자동 생성
  transporterPromise = (async () => {
    const test = await nodemailer.createTestAccount()
    console.log('📧 Ethereal 테스트 SMTP 생성:', test.user)
    return nodemailer.createTransport({
      host: test.smtp.host,
      port: test.smtp.port,
      secure: test.smtp.secure,
      auth: { user: test.user, pass: test.pass },
    })
  })()
  return transporterPromise
}

async function sendMail({ to, subject, html, text }) {
  const transporter = await getTransporter()
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM || '"일리답" <noreply@illi-dab.kr>',
    to, subject, html, text,
  })
  // Ethereal 환경이면 미리보기 URL 출력
  const previewUrl = nodemailer.getTestMessageUrl(info)
  if (previewUrl) console.log('📧 메일 미리보기:', previewUrl)
  return { messageId: info.messageId, previewUrl }
}

// ── 분석 리포트 메일 템플릿 ────────────────────────────────
function renderReportHtml({ analysis, recommendedPlan, illidabCost, awsCost, gcpCost, azureCost }) {
  const formatNum = (n) => Number(n).toLocaleString('ko-KR')
  const formatWon = (n) => `${formatNum(n)}원`

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif; color: #111; max-width: 640px; margin: 0 auto; background: #f9fafb; padding: 20px; }
  .container { background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.05); }
  .header { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; padding: 36px 32px; }
  .header h1 { margin: 0 0 8px; font-size: 22px; }
  .header p  { margin: 0; opacity: 0.85; font-size: 14px; }
  .body { padding: 32px; }
  .section-title { font-size: 16px; font-weight: 700; color: #4f46e5; margin: 0 0 16px; padding-bottom: 8px; border-bottom: 2px solid #ede9fe; }
  .stats { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }
  .stat { flex: 1; min-width: 130px; background: #f9fafb; padding: 16px; border-radius: 10px; }
  .stat .num { font-size: 18px; font-weight: 700; color: #111; }
  .stat .lbl { font-size: 12px; color: #888; margin-top: 4px; }
  .recommend { background: #ede9fe; border: 2px solid #4f46e5; border-radius: 12px; padding: 20px; margin-bottom: 24px; }
  .recommend .label { font-size: 12px; color: #4f46e5; font-weight: 700; }
  .recommend .plan { font-size: 22px; font-weight: 800; color: #111; margin: 4px 0; }
  .recommend .price { font-size: 18px; font-weight: 700; color: #4f46e5; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  th, td { padding: 12px 8px; text-align: center; font-size: 13px; border-bottom: 1px solid #f0f0f0; }
  th { background: #f9fafb; color: #555; font-weight: 600; }
  .illidab { background: #ede9fe; font-weight: 700; color: #4f46e5; }
  .footer { padding: 24px 32px; background: #f9fafb; border-top: 1px solid #f0f0f0; font-size: 12px; color: #888; text-align: center; }
  .footer a { color: #4f46e5; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>📊 ${analysis.domain} 상세 분석 리포트</h1>
    <p>일리답 분석 결과를 안내해드려요</p>
  </div>

  <div class="body">
    <h2 class="section-title">사이트 분석 결과</h2>
    <div class="stats">
      <div class="stat"><div class="num">${analysis.pages}개</div><div class="lbl">분석 페이지 수</div></div>
      <div class="stat"><div class="num">${analysis.avgPageSizeKB}KB</div><div class="lbl">평균 페이지 크기</div></div>
      <div class="stat"><div class="num">${analysis.totalImagesMB}MB</div><div class="lbl">이미지 총 용량</div></div>
      <div class="stat"><div class="num">${analysis.jsKB}KB</div><div class="lbl">JavaScript 용량</div></div>
      <div class="stat"><div class="num">${analysis.cssKB}KB</div><div class="lbl">CSS 용량</div></div>
      <div class="stat"><div class="num">${formatNum(analysis.monthlyPageViews)}</div><div class="lbl">월 예상 PV</div></div>
      <div class="stat"><div class="num">${analysis.monthlyBandwidthGB}GB</div><div class="lbl">월 예상 트래픽</div></div>
    </div>

    <h2 class="section-title">추천 플랜</h2>
    <div class="recommend">
      <div class="label">사이트 분석 결과 추천</div>
      <div class="plan">${recommendedPlan.label} (${recommendedPlan.spec})</div>
      <div class="price">${formatWon(recommendedPlan.price)} / 월</div>
    </div>

    <h2 class="section-title">클라우드 비용 비교 (월 예상)</h2>
    <table>
      <tr>
        <th>항목</th>
        <th class="illidab">일리답</th>
        <th>AWS</th>
        <th>GCP</th>
        <th>Azure</th>
      </tr>
      <tr>
        <td>서버</td>
        <td class="illidab">${formatWon(illidabCost.server)}</td>
        <td>${formatWon(awsCost.server)}</td>
        <td>${formatWon(gcpCost.server)}</td>
        <td>${formatWon(azureCost.server)}</td>
      </tr>
      <tr>
        <td>대역폭 (${analysis.monthlyBandwidthGB}GB)</td>
        <td class="illidab">${formatWon(illidabCost.bandwidth)}</td>
        <td>${formatWon(awsCost.bandwidth)}</td>
        <td>${formatWon(gcpCost.bandwidth)}</td>
        <td>${formatWon(azureCost.bandwidth)}</td>
      </tr>
      <tr>
        <td>스토리지</td>
        <td class="illidab">${formatWon(illidabCost.storage)}</td>
        <td>${formatWon(awsCost.storage)}</td>
        <td>${formatWon(gcpCost.storage)}</td>
        <td>${formatWon(azureCost.storage)}</td>
      </tr>
      <tr style="background: #fafafa;">
        <td><strong>합계</strong></td>
        <td class="illidab">${formatWon(illidabCost.total)}</td>
        <td><strong>${formatWon(awsCost.total)}</strong></td>
        <td><strong>${formatWon(gcpCost.total)}</strong></td>
        <td><strong>${formatWon(azureCost.total)}</strong></td>
      </tr>
    </table>

    <h2 class="section-title">최적화 제안</h2>
    <ul style="font-size: 13px; color: #555; line-height: 1.8;">
      ${analysis.totalImagesMB > 5 ? '<li>이미지 용량이 큰 편이에요. WebP 변환 + 리사이징으로 30~50% 절감 가능</li>' : ''}
      ${analysis.jsKB > 800 ? '<li>JS 번들이 큽니다. 코드 스플리팅 + 트리 셰이킹 권장</li>' : ''}
      ${analysis.avgPageSizeKB > 500 ? '<li>페이지 크기가 무거워요. CDN + 캐싱 설정으로 트래픽 비용 절감 가능</li>' : ''}
      <li>일리답 ${recommendedPlan.label} 플랜 가입 시 자동 최적화·모니터링·보안 패치까지 포함됩니다</li>
    </ul>
  </div>

  <div class="footer">
    이 메일은 일리답 무료 분석 요청에 따라 발송됐어요.<br>
    문의: <a href="mailto:contact@illi-dab.kr">contact@illi-dab.kr</a><br>
    © 2026 일리답 (ILLIDAB)
  </div>
</div>
</body>
</html>`
}

function renderVerifyHtml({ email, verifyUrl }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif; background: #f9fafb; padding: 20px; }
  .container { max-width: 540px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.05); }
  .header { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; padding: 36px 32px; text-align: center; }
  .header h1 { margin: 0; font-size: 22px; }
  .body { padding: 36px 32px; color: #333; }
  .body p { margin: 0 0 16px; font-size: 14px; line-height: 1.7; }
  .btn { display: inline-block; background: #4f46e5; color: #fff !important; padding: 14px 32px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 15px; }
  .footer { background: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #888; }
  .link { word-break: break-all; color: #4f46e5; font-size: 12px; }
</style></head>
<body>
<div class="container">
  <div class="header"><h1>📧 이메일 인증</h1></div>
  <div class="body">
    <p>안녕하세요, <strong>${email}</strong> 님!</p>
    <p>일리답 가입을 완료하려면 아래 버튼을 눌러 이메일 인증을 진행해주세요.</p>
    <p style="text-align:center; margin: 28px 0;">
      <a class="btn" href="${verifyUrl}">이메일 인증하기</a>
    </p>
    <p style="font-size:12px; color:#888;">버튼이 작동하지 않으면 아래 링크를 복사해서 브라우저에 붙여넣어 주세요.</p>
    <p class="link">${verifyUrl}</p>
    <p style="font-size:12px; color:#888;">링크는 24시간 동안 유효합니다.</p>
  </div>
  <div class="footer">
    본인이 가입한 게 아니라면 이 메일은 무시해주세요.<br>
    © 2026 일리답
  </div>
</div>
</body></html>`
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))
}

function renderContactHtml({ name, email, message, userInfo }) {
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br>')
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif; background: #f9fafb; padding: 20px; color: #111; }
  .container { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.05); }
  .header { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; padding: 28px 32px; }
  .header h1 { margin: 0; font-size: 20px; }
  .body { padding: 28px 32px; }
  .field { margin-bottom: 18px; }
  .label { font-size: 12px; color: #888; font-weight: 600; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
  .value { font-size: 14px; color: #111; line-height: 1.6; }
  .message-box { background: #f9fafb; padding: 16px; border-radius: 10px; border-left: 3px solid #4f46e5; font-size: 14px; line-height: 1.7; }
  .meta { background: #f9fafb; padding: 12px 16px; border-radius: 8px; font-size: 12px; color: #555; }
  .footer { background: #f9fafb; padding: 16px; text-align: center; font-size: 12px; color: #888; }
</style></head>
<body>
<div class="container">
  <div class="header"><h1>📨 새 문의가 도착했어요</h1></div>
  <div class="body">
    <div class="field">
      <div class="label">이름</div>
      <div class="value">${escapeHtml(name)}</div>
    </div>
    <div class="field">
      <div class="label">이메일</div>
      <div class="value"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></div>
    </div>
    <div class="field">
      <div class="label">문의 내용</div>
      <div class="message-box">${safeMessage}</div>
    </div>
    ${userInfo ? `<div class="meta">로그인 사용자: ${escapeHtml(userInfo)}</div>` : ''}
  </div>
  <div class="footer">© 2026 일리답 · 관리자 알림</div>
</div>
</body></html>`
}

function renderPasswordResetHtml({ email, resetUrl }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif; background: #f9fafb; padding: 20px; }
  .container { max-width: 540px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.05); }
  .header { background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; padding: 36px 32px; text-align: center; }
  .header h1 { margin: 0; font-size: 22px; }
  .body { padding: 36px 32px; color: #333; }
  .body p { margin: 0 0 16px; font-size: 14px; line-height: 1.7; }
  .btn { display: inline-block; background: #4f46e5; color: #fff !important; padding: 14px 32px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 15px; }
  .footer { background: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #888; }
  .link { word-break: break-all; color: #4f46e5; font-size: 12px; }
  .warn { background: #fff7ed; border-left: 3px solid #f59e0b; padding: 12px 14px; border-radius: 6px; font-size: 13px; color: #92400e; }
</style></head>
<body>
<div class="container">
  <div class="header"><h1>🔐 비밀번호 재설정</h1></div>
  <div class="body">
    <p>안녕하세요, <strong>${escapeHtml(email)}</strong> 님!</p>
    <p>비밀번호 재설정 요청이 들어왔어요. 아래 버튼을 눌러 새 비밀번호를 설정해주세요.</p>
    <p style="text-align:center; margin: 28px 0;">
      <a class="btn" href="${resetUrl}">비밀번호 재설정하기</a>
    </p>
    <p style="font-size:12px; color:#888;">버튼이 작동하지 않으면 아래 링크를 복사해서 브라우저에 붙여넣어 주세요.</p>
    <p class="link">${resetUrl}</p>
    <p class="warn">⏰ 이 링크는 1시간 동안만 유효해요.</p>
  </div>
  <div class="footer">
    본인이 요청한 게 아니라면 이 메일은 무시해주세요. 비밀번호는 변경되지 않아요.<br>
    © 2026 일리답
  </div>
</div>
</body></html>`
}

module.exports = { sendMail, renderReportHtml, renderVerifyHtml, renderContactHtml, renderPasswordResetHtml }
