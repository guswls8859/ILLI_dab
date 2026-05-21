const express = require('express')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const crypto = require('crypto')
const { pool } = require('./db')
const { sendMail, renderVerifyHtml, renderPasswordResetHtml } = require('./mailer')

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'illidab-secret-key'
const SERVER_BASE = process.env.SERVER_BASE_URL || 'http://localhost:4000'
const CLIENT_BASE = process.env.CLIENT_BASE_URL || 'http://localhost:5173'
const ADMIN_EMAIL = process.env.ADMIN_EMAIL

// 인증 토큰 + 만료(24h) 생성
function newVerificationToken() {
  return {
    token: crypto.randomBytes(32).toString('hex'),
    expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  }
}

async function sendVerificationMail(email, token) {
  const verifyUrl = `${SERVER_BASE}/api/auth/verify-email?token=${token}`
  return sendMail({
    to: email,
    subject: '[일리답] 이메일 인증을 완료해주세요',
    html: renderVerifyHtml({ email, verifyUrl }),
  })
}

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  const { email, password } = req.body
  const name = String(req.body.name || '').trim()
  if (!email || !password) return res.status(400).json({ error: '이메일과 비밀번호를 입력해주세요.' })
  if (!name) return res.status(400).json({ error: '이름을 입력해주세요.' })
  if (name.length > 100) return res.status(400).json({ error: '이름이 너무 길어요.' })
  if (password.length < 8) return res.status(400).json({ error: '비밀번호는 8자 이상이어야 해요.' })

  try {
    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email])
    if (exists.rows.length > 0) return res.status(409).json({ error: '이미 사용 중인 이메일이에요.' })

    const passwordHash = await bcrypt.hash(password, 10)
    const isAdmin = email === ADMIN_EMAIL
    const { token: verifyToken, expires } = newVerificationToken()

    const result = await pool.query(
      `INSERT INTO users
       (email, password_hash, name, is_admin, email_verified, verification_token, verification_expires)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, email, name, plan, is_admin, email_verified`,
      [email, passwordHash, name, isAdmin, isAdmin, isAdmin ? null : verifyToken, isAdmin ? null : expires]
    )
    const user = result.rows[0]

    // 관리자 이메일은 인증 메일 생략
    if (!isAdmin) {
      try { await sendVerificationMail(email, verifyToken) }
      catch (e) { console.error('인증 메일 발송 실패:', e.message) }
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' })
    res.json({ token, user, needsVerification: !user.email_verified })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '회원가입 중 오류가 발생했어요.' })
  }
})

// GET /api/auth/verify-email?token=...
router.get('/verify-email', async (req, res) => {
  const { token } = req.query
  if (!token) return res.redirect(`${CLIENT_BASE}/verify-email?status=invalid`)

  try {
    const result = await pool.query(
      `SELECT id, email, verification_expires FROM users WHERE verification_token = $1`,
      [token]
    )
    if (result.rows.length === 0) {
      return res.redirect(`${CLIENT_BASE}/verify-email?status=invalid`)
    }
    const user = result.rows[0]
    if (new Date(user.verification_expires) < new Date()) {
      return res.redirect(`${CLIENT_BASE}/verify-email?status=expired&email=${encodeURIComponent(user.email)}`)
    }
    await pool.query(
      `UPDATE users SET email_verified = TRUE, verification_token = NULL, verification_expires = NULL WHERE id = $1`,
      [user.id]
    )
    res.redirect(`${CLIENT_BASE}/verify-email?status=success`)
  } catch (err) {
    console.error(err)
    res.redirect(`${CLIENT_BASE}/verify-email?status=error`)
  }
})

// POST /api/auth/resend-verification — 인증 메일 재전송
router.post('/resend-verification', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const u = await pool.query('SELECT email, email_verified FROM users WHERE id = $1', [decoded.id])
    if (u.rows.length === 0) return res.status(404).json({ error: '유저를 찾을 수 없어요.' })
    if (u.rows[0].email_verified) return res.json({ ok: true, alreadyVerified: true })

    const { token: verifyToken, expires } = newVerificationToken()
    await pool.query(
      'UPDATE users SET verification_token = $1, verification_expires = $2 WHERE id = $3',
      [verifyToken, expires, decoded.id]
    )
    const result = await sendVerificationMail(u.rows[0].email, verifyToken)
    res.json({ ok: true, previewUrl: result.previewUrl || null })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '메일 발송 중 오류가 발생했어요.' })
  }
})

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body
  if (!email || !password) return res.status(400).json({ error: '이메일과 비밀번호를 입력해주세요.' })

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email])
    if (result.rows.length === 0) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않아요.' })

    const user = result.rows[0]
    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) return res.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않아요.' })

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' })
    res.json({
      token,
      user: {
        id: user.id, email: user.email, plan: user.plan,
        is_admin: user.is_admin, email_verified: user.email_verified,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '로그인 중 오류가 발생했어요.' })
  }
})

// PATCH /api/auth/plan — 결제 없이는 플랜 변경 불가 (관리자만 허용)
router.patch('/plan', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const me = await pool.query('SELECT is_admin FROM users WHERE id = $1', [decoded.id])
    if (!me.rows[0]?.is_admin) {
      return res.status(403).json({
        error: '플랜은 결제를 통해서만 변경할 수 있어요. 결제 정보 탭에서 결제를 진행해주세요.',
      })
    }
    const { plan } = req.body
    await pool.query('UPDATE users SET plan = $1 WHERE id = $2', [plan || null, decoded.id])
    res.json({ ok: true, plan })
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
})

// GET /api/auth/me
router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const result = await pool.query('SELECT id, email, plan, is_admin, email_verified FROM users WHERE id = $1', [decoded.id])
    if (result.rows.length === 0) return res.status(404).json({ error: '유저를 찾을 수 없어요.' })
    res.json({ user: result.rows[0] })
  } catch (err) {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
})

// PATCH /api/auth/password — 비밀번호 변경
router.patch('/password', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const { currentPassword, newPassword } = req.body

    if (!currentPassword || !newPassword) return res.status(400).json({ error: '모든 항목을 입력해주세요.' })
    if (newPassword.length < 8) return res.status(400).json({ error: '새 비밀번호는 8자 이상이어야 해요.' })

    const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [decoded.id])
    const user = result.rows[0]
    const valid = await bcrypt.compare(currentPassword, user.password_hash)
    if (!valid) return res.status(401).json({ error: '현재 비밀번호가 올바르지 않아요.' })

    const newHash = await bcrypt.hash(newPassword, 10)
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, decoded.id])
    res.json({ ok: true })
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
})

// DELETE /api/auth/me — 회원탈퇴
router.delete('/me', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    await pool.query('DELETE FROM users WHERE id = $1', [decoded.id])
    res.json({ ok: true })
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
})

// GET /api/auth/payment-method — 결제 수단
router.get('/payment-method', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const result = await pool.query(
      'SELECT * FROM payment_methods WHERE user_id = $1 AND is_default = TRUE LIMIT 1',
      [decoded.id]
    )
    res.json({ method: result.rows[0] || null })
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
})

// GET /api/auth/payment-history — 결제 내역
router.get('/payment-history', async (req, res) => {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })

  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const result = await pool.query(
      'SELECT * FROM payment_histories WHERE user_id = $1 ORDER BY paid_at DESC',
      [decoded.id]
    )
    res.json({ histories: result.rows })
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
})

// ── 아이디(이메일) 찾기 ─────────────────────────────────
// 이메일 마스킹: ho***@example.com (앞 2자만 노출)
function maskEmail(email) {
  const [local, domain] = String(email).split('@')
  if (!local || !domain) return email
  const head = local.slice(0, 2)
  return `${head}${'*'.repeat(Math.max(1, local.length - 2))}@${domain}`
}

// POST /api/auth/find-id — 이름으로 가입된 이메일(마스킹) 조회
router.post('/find-id', async (req, res) => {
  const name = String(req.body.name || '').trim()
  if (!name) return res.status(400).json({ error: '이름을 입력해주세요.' })

  try {
    const result = await pool.query(
      'SELECT email, created_at FROM users WHERE name = $1 ORDER BY created_at ASC',
      [name]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: '입력하신 이름으로 가입된 계정이 없어요.' })
    }
    res.json({
      accounts: result.rows.map((r) => ({
        email: maskEmail(r.email),
        createdAt: r.created_at,
      })),
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '아이디 조회 중 오류가 발생했어요.' })
  }
})

// ── 비밀번호 재설정 ────────────────────────────────────
function newResetToken() {
  return {
    token: crypto.randomBytes(32).toString('hex'),
    expires: new Date(Date.now() + 60 * 60 * 1000), // 1시간
  }
}

// POST /api/auth/request-password-reset
router.post('/request-password-reset', async (req, res) => {
  const email = String(req.body.email || '').trim()
  if (!email) return res.status(400).json({ error: '이메일을 입력해주세요.' })

  try {
    const u = await pool.query('SELECT id FROM users WHERE email = $1', [email])
    // 보안: 가입 여부와 관계없이 성공 응답 (계정 존재 여부 노출 방지)
    if (u.rows.length === 0) {
      console.log(`[reset] 미가입 이메일 요청: ${email}`)
      return res.json({ ok: true })
    }

    const { token, expires } = newResetToken()
    await pool.query(
      'UPDATE users SET reset_token = $1, reset_expires = $2 WHERE id = $3',
      [token, expires, u.rows[0].id]
    )

    const resetUrl = `${CLIENT_BASE}/reset-password?token=${token}`
    try {
      await sendMail({
        to: email,
        subject: '[일리답] 비밀번호 재설정 안내',
        html: renderPasswordResetHtml({ email, resetUrl }),
      })
    } catch (e) {
      console.error('비밀번호 재설정 메일 발송 실패:', e.message)
    }
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '재설정 요청 중 오류가 발생했어요.' })
  }
})

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body
  if (!token || !newPassword) return res.status(400).json({ error: '필수 항목이 누락됐어요.' })
  if (newPassword.length < 8) return res.status(400).json({ error: '비밀번호는 8자 이상이어야 해요.' })

  try {
    const result = await pool.query(
      'SELECT id, reset_expires FROM users WHERE reset_token = $1',
      [token]
    )
    if (result.rows.length === 0) {
      return res.status(400).json({ error: '유효하지 않은 링크예요. 재설정을 다시 요청해주세요.' })
    }
    const row = result.rows[0]
    if (!row.reset_expires || new Date(row.reset_expires) < new Date()) {
      return res.status(400).json({ error: '링크가 만료됐어요. 재설정을 다시 요청해주세요.' })
    }

    const newHash = await bcrypt.hash(newPassword, 10)
    await pool.query(
      `UPDATE users
       SET password_hash = $1, reset_token = NULL, reset_expires = NULL
       WHERE id = $2`,
      [newHash, row.id]
    )
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '비밀번호 재설정 중 오류가 발생했어요.' })
  }
})

module.exports = router
