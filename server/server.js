require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { pool, initDB } = require('./db')
const { analyzeUrl } = require('./analyzer')
const authRouter = require('./auth')
const paymentRouter = require('./payment')

const app = express()
const PORT = parseInt(process.env.PORT || '4000', 10)

// CORS — 쉼표로 구분된 ALLOWED_ORIGINS 환경변수로 운영 도메인 허용
// 미설정 시 로컬 개발 기본값(5173)만 허용
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

app.use(cors({
  origin(origin, cb) {
    // 같은 출처 요청(예: SSR, curl) 또는 화이트리스트에 포함되면 허용
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true)
    return cb(new Error(`CORS: ${origin} 차단됨`))
  },
  credentials: true,
}))
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/payment', paymentRouter)
app.use('/api/admin', require('./admin'))
app.use('/api/contact', require('./contact'))
app.use('/api/faqs', require('./faq'))
app.use('/api/seo', require('./seo'))

const { sendMail, renderReportHtml } = require('./mailer')

// POST /api/report — 분석 결과를 이메일로 발송
app.post('/api/report', async (req, res) => {
  try {
    const { email, analysis, recommendedPlan, illidabCost, awsCost, gcpCost, azureCost } = req.body
    if (!email || !analysis) return res.status(400).json({ error: '필수 정보가 누락됐어요.' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: '이메일 형식이 올바르지 않아요.' })

    const html = renderReportHtml({ analysis, recommendedPlan, illidabCost, awsCost, gcpCost, azureCost })
    const result = await sendMail({
      to: email,
      subject: `[일리답] ${analysis.domain} 상세 분석 리포트`,
      html,
    })
    res.json({ ok: true, previewUrl: result.previewUrl || null })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '메일 발송 중 오류가 발생했어요.' })
  }
})

// POST /api/analyze
app.post('/api/analyze', async (req, res) => {
  const { url, monthlyPageViews } = req.body
  if (!url) return res.status(400).json({ error: 'URL을 입력해주세요.' })
  if (!monthlyPageViews) return res.status(400).json({ error: '예상 방문자 수를 선택해주세요.' })

  let normalized = url.trim()
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = 'https://' + normalized
  }

  try {
    new URL(normalized)
  } catch {
    return res.status(400).json({ error: '올바른 URL 형식이 아니에요.' })
  }

  try {
    // 최근 1시간 내 동일 URL + 동일 트래픽 캐시 확인
    const cached = await pool.query(
      `SELECT * FROM url_analyses
       WHERE url = $1 AND monthly_page_views = $2 AND created_at > NOW() - INTERVAL '1 hour'
       ORDER BY created_at DESC LIMIT 1`,
      [normalized, monthlyPageViews]
    )

    if (cached.rows.length > 0) {
      const row = cached.rows[0]
      return res.json({
        cached: true,
        analysisId: row.id,
        domain: row.domain,
        pages: row.pages,
        totalImagesMB: parseFloat(row.total_images_mb),
        jsKB: parseFloat(row.js_kb),
        cssKB: parseFloat(row.css_kb),
        monthlyPageViews: row.monthly_page_views,
        monthlyBandwidthGB: parseFloat(row.monthly_bandwidth_gb),
        avgPageSizeKB: parseFloat(row.avg_page_size_kb),
        raw: row.raw_data,
      })
    }

    // 실제 크롤링 후 사용자가 입력한 monthlyPageViews로 대역폭 재계산
    const result = await analyzeUrl(normalized, monthlyPageViews)

    const inserted = await pool.query(
      `INSERT INTO url_analyses
        (url, domain, pages, total_images_mb, js_kb, css_kb, monthly_page_views, monthly_bandwidth_gb, avg_page_size_kb, raw_data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id`,
      [
        normalized,
        result.domain,
        result.pages,
        result.totalImagesMB,
        result.jsKB,
        result.cssKB,
        result.monthlyPageViews,
        result.monthlyBandwidthGB,
        result.avgPageSizeKB,
        JSON.stringify(result.raw),
      ]
    )

    res.json({ cached: false, analysisId: inserted.rows[0].id, ...result })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message || '분석 중 오류가 발생했어요.' })
  }
})

app.get('/health', (_, res) => res.json({ ok: true }))

initDB().then(() => {
  // CloudType 등 PaaS는 0.0.0.0 바인딩 필요
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`일리답 API 서버 실행 중 (PORT=${PORT}, env=${process.env.NODE_ENV || 'development'})`)
    console.log(`허용된 CORS Origin: ${allowedOrigins.join(', ')}`)
  })
}).catch(err => {
  console.error('DB 연결 실패:', err.message)
  process.exit(1)
})
