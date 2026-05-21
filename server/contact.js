const express = require('express')
const jwt = require('jsonwebtoken')
const { pool } = require('./db')
const { sendMail, renderContactHtml } = require('./mailer')

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'illidab-secret-key'
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'developer@illi.kr'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// POST /api/contact — 문의 등록 (로그인 불필요)
router.post('/', async (req, res) => {
  const name = String(req.body.name || '').trim()
  const email = String(req.body.email || '').trim()
  const message = String(req.body.message || '').trim()

  if (!name || !email || !message) {
    return res.status(400).json({ error: '이름, 이메일, 내용을 모두 입력해주세요.' })
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: '올바른 이메일 형식이 아니에요.' })
  }
  if (name.length > 100 || email.length > 200 || message.length > 5000) {
    return res.status(400).json({ error: '입력 길이를 확인해주세요.' })
  }

  // 로그인 사용자면 user_id 연결
  let userId = null
  let userInfo = null
  const authHeader = req.headers.authorization
  if (authHeader) {
    try {
      const token = authHeader.replace('Bearer ', '')
      const decoded = jwt.verify(token, JWT_SECRET)
      userId = decoded.id
      userInfo = decoded.email
    } catch { /* 비로그인 처리 */ }
  }

  try {
    const result = await pool.query(
      `INSERT INTO contact_inquiries (name, email, message, user_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [name, email, message, userId]
    )

    // 관리자 메일 발송 (실패해도 DB는 저장된 상태로 응답)
    try {
      await sendMail({
        to: ADMIN_EMAIL,
        subject: `[일리답 문의] ${name} (${email})`,
        html: renderContactHtml({ name, email, message, userInfo }),
        text: `이름: ${name}\n이메일: ${email}\n\n${message}`,
      })
    } catch (e) {
      console.error('문의 메일 발송 실패:', e.message)
    }

    res.json({ ok: true, id: result.rows[0].id })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: '문의 접수 중 오류가 발생했어요.' })
  }
})

module.exports = router
