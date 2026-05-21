const express = require('express')
const jwt = require('jsonwebtoken')
const { pool } = require('./db')

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'illidab-secret-key'

// 어드민 권한 검증
async function adminRequired(req, res, next) {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })
  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const result = await pool.query('SELECT is_admin FROM users WHERE id = $1', [decoded.id])
    if (result.rows.length === 0 || !result.rows[0].is_admin) {
      return res.status(403).json({ error: '관리자 권한이 필요해요.' })
    }
    req.user = decoded
    next()
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
}

// GET /api/admin/stats — 대시보드 통계
router.get('/stats', adminRequired, async (_, res) => {
  try {
    const now = new Date()
    const thisMonthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
    const thisYearStart  = `${now.getFullYear()}-01-01`

    const [users, paid, monthly, annual, plansBy] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM users'),
      // 유료 회원 = 실제 결제 완료(status='paid') 내역이 1건 이상 있는 유저
      pool.query(`
        SELECT COUNT(DISTINCT user_id)::int AS total
        FROM payment_histories WHERE status = 'paid'
      `),
      pool.query(
        `SELECT COALESCE(SUM(amount),0)::bigint AS sum, COUNT(*)::int AS cnt
         FROM payment_histories
         WHERE status='paid' AND paid_at >= $1`, [thisMonthStart]
      ),
      pool.query(
        `SELECT COALESCE(SUM(amount),0)::bigint AS sum, COUNT(*)::int AS cnt
         FROM payment_histories
         WHERE status='paid' AND paid_at >= $1`, [thisYearStart]
      ),
      // 플랜별 가입자 = 결제 완료 내역이 있는 유저의 현재 plan 집계
      pool.query(`
        SELECT u.plan, COUNT(*)::int AS cnt
        FROM users u
        WHERE u.plan IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM payment_histories p
            WHERE p.user_id = u.id AND p.status = 'paid'
          )
        GROUP BY u.plan ORDER BY cnt DESC
      `),
    ])

    res.json({
      totalUsers:    users.rows[0].total,
      paidUsers:     paid.rows[0].total,
      monthlyRevenue: Number(monthly.rows[0].sum),
      monthlyCount:   monthly.rows[0].cnt,
      annualRevenue:  Number(annual.rows[0].sum),
      annualCount:    annual.rows[0].cnt,
      plansBreakdown: plansBy.rows,
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// GET /api/admin/revenue/monthly — 최근 12개월 매출
router.get('/revenue/monthly', adminRequired, async (_, res) => {
  try {
    const result = await pool.query(`
      SELECT
        TO_CHAR(date_trunc('month', paid_at), 'YYYY-MM') AS month,
        COALESCE(SUM(amount),0)::bigint AS revenue,
        COUNT(*)::int AS count
      FROM payment_histories
      WHERE status='paid' AND paid_at >= NOW() - INTERVAL '12 months'
      GROUP BY date_trunc('month', paid_at)
      ORDER BY date_trunc('month', paid_at)
    `)
    res.json({ months: result.rows.map((r) => ({ ...r, revenue: Number(r.revenue) })) })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// GET /api/admin/users — 회원 목록
router.get('/users', adminRequired, async (req, res) => {
  try {
    const q = (req.query.q || '').trim()
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 200)
    const offset = parseInt(req.query.offset || '0', 10)

    const params = []
    let where = ''
    if (q) {
      params.push(`%${q}%`)
      where = `WHERE email ILIKE $${params.length}`
    }

    const list = await pool.query(`
      SELECT id, email, plan, is_admin, created_at,
        (SELECT COALESCE(SUM(amount),0)::bigint
         FROM payment_histories WHERE user_id = users.id AND status='paid') AS total_paid
      FROM users
      ${where}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `, params)

    const total = await pool.query(`SELECT COUNT(*)::int AS total FROM users ${where}`, params)

    res.json({
      users: list.rows.map((r) => ({ ...r, total_paid: Number(r.total_paid) })),
      total: total.rows[0].total,
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/admin/users/:id — 회원 정보 수정 (플랜, 관리자 권한)
router.patch('/users/:id', adminRequired, async (req, res) => {
  try {
    const { plan, is_admin } = req.body
    const sets = []
    const params = []
    if (plan !== undefined) {
      params.push(plan)
      sets.push(`plan = $${params.length}`)
    }
    if (is_admin !== undefined) {
      params.push(!!is_admin)
      sets.push(`is_admin = $${params.length}`)
    }
    if (sets.length === 0) return res.status(400).json({ error: '변경할 항목이 없어요.' })
    params.push(req.params.id)
    await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`, params)
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// DELETE /api/admin/users/:id — 회원 삭제
router.delete('/users/:id', adminRequired, async (req, res) => {
  try {
    await pool.query('DELETE FROM users WHERE id = $1', [req.params.id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/admin/payments — 결제 내역
router.get('/payments', adminRequired, async (req, res) => {
  try {
    const status = req.query.status // 'paid' | 'failed' | 'refunded'
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 200)
    const offset = parseInt(req.query.offset || '0', 10)

    const params = []
    let where = ''
    if (status) {
      params.push(status)
      where = `WHERE p.status = $${params.length}`
    }

    const list = await pool.query(`
      SELECT p.*, u.email AS user_email
      FROM payment_histories p
      LEFT JOIN users u ON u.id = p.user_id
      ${where}
      ORDER BY p.paid_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `, params)

    const total = await pool.query(`SELECT COUNT(*)::int AS total FROM payment_histories p ${where}`, params)

    res.json({ payments: list.rows, total: total.rows[0].total })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// GET /api/admin/contacts — 문의 목록
router.get('/contacts', adminRequired, async (req, res) => {
  try {
    const status = req.query.status // 'new' | 'replied' | 'closed'
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 200)
    const offset = parseInt(req.query.offset || '0', 10)

    const params = []
    let where = ''
    if (status) {
      params.push(status)
      where = `WHERE status = $${params.length}`
    }

    const list = await pool.query(`
      SELECT id, name, email, message, user_id, status, created_at
      FROM contact_inquiries
      ${where}
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `, params)

    const total = await pool.query(`SELECT COUNT(*)::int AS total FROM contact_inquiries ${where}`, params)

    res.json({ contacts: list.rows, total: total.rows[0].total })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// GET /api/admin/seo — SEO 설정 조회
router.get('/seo', adminRequired, async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM seo_settings WHERE id = 1')
    res.json({ seo: result.rows[0] || null })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// PUT /api/admin/seo — SEO 설정 일괄 업데이트
router.put('/seo', adminRequired, async (req, res) => {
  try {
    const fields = [
      'site_title', 'description', 'keywords',
      'og_title', 'og_description', 'og_image_url',
      'canonical_url', 'robots',
      'google_verification', 'naver_verification',
    ]
    const sets = []
    const params = []
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        params.push(req.body[f] === '' ? null : req.body[f])
        sets.push(`${f} = $${params.length}`)
      }
    }
    if (sets.length === 0) return res.status(400).json({ error: '변경할 항목이 없어요.' })
    sets.push('updated_at = NOW()')

    // 단일행 보장 — 없으면 INSERT, 있으면 UPDATE
    const exists = await pool.query('SELECT 1 FROM seo_settings WHERE id = 1')
    if (exists.rows.length === 0) {
      await pool.query('INSERT INTO seo_settings (id) VALUES (1)')
    }
    await pool.query(`UPDATE seo_settings SET ${sets.join(', ')} WHERE id = 1`, params)
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// GET /api/admin/faqs — 비공개 포함 전체 목록
router.get('/faqs', adminRequired, async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, question, answer, sort_order, is_published, created_at, updated_at
       FROM faqs
       ORDER BY sort_order ASC, id ASC`
    )
    res.json({ faqs: result.rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// POST /api/admin/faqs — 새 FAQ 등록
router.post('/faqs', adminRequired, async (req, res) => {
  try {
    const question = String(req.body.question || '').trim()
    const answer = String(req.body.answer || '').trim()
    const sortOrder = Number.isFinite(+req.body.sort_order) ? +req.body.sort_order : null
    const isPublished = req.body.is_published !== false

    if (!question || !answer) {
      return res.status(400).json({ error: '질문과 답변을 입력해주세요.' })
    }

    // sort_order 미지정 시 맨 뒤로
    let finalOrder = sortOrder
    if (finalOrder == null) {
      const max = await pool.query('SELECT COALESCE(MAX(sort_order), -1) AS m FROM faqs')
      finalOrder = max.rows[0].m + 1
    }

    const result = await pool.query(
      `INSERT INTO faqs (question, answer, sort_order, is_published)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [question, answer, finalOrder, isPublished]
    )
    res.json({ ok: true, id: result.rows[0].id })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/admin/faqs/:id — FAQ 수정
router.patch('/faqs/:id', adminRequired, async (req, res) => {
  try {
    const sets = []
    const params = []
    const { question, answer, sort_order, is_published } = req.body
    if (question !== undefined) {
      params.push(String(question).trim()); sets.push(`question = $${params.length}`)
    }
    if (answer !== undefined) {
      params.push(String(answer).trim()); sets.push(`answer = $${params.length}`)
    }
    if (sort_order !== undefined && Number.isFinite(+sort_order)) {
      params.push(+sort_order); sets.push(`sort_order = $${params.length}`)
    }
    if (is_published !== undefined) {
      params.push(!!is_published); sets.push(`is_published = $${params.length}`)
    }
    if (sets.length === 0) return res.status(400).json({ error: '변경할 항목이 없어요.' })

    sets.push(`updated_at = NOW()`)
    params.push(req.params.id)
    await pool.query(`UPDATE faqs SET ${sets.join(', ')} WHERE id = $${params.length}`, params)
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// DELETE /api/admin/faqs/:id — FAQ 삭제
router.delete('/faqs/:id', adminRequired, async (req, res) => {
  try {
    await pool.query('DELETE FROM faqs WHERE id = $1', [req.params.id])
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/admin/contacts/:id — 문의 상태 변경
router.patch('/contacts/:id', adminRequired, async (req, res) => {
  try {
    const { status } = req.body
    if (!['new', 'replied', 'closed'].includes(status)) {
      return res.status(400).json({ error: '잘못된 상태값이에요.' })
    }
    await pool.query('UPDATE contact_inquiries SET status = $1 WHERE id = $2', [status, req.params.id])
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
