const express = require('express')
const { pool } = require('./db')

const router = express.Router()

// GET /api/faqs — 공개 FAQ 목록 (게시 상태만)
router.get('/', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, question, answer, sort_order
       FROM faqs
       WHERE is_published = TRUE
       ORDER BY sort_order ASC, id ASC`
    )
    res.json({ faqs: result.rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'FAQ 조회 중 오류가 발생했어요.' })
  }
})

module.exports = router
