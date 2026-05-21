const express = require('express')
const { pool } = require('./db')

const router = express.Router()

// GET /api/seo — 공개 SEO 설정
router.get('/', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM seo_settings WHERE id = 1')
    res.json({ seo: result.rows[0] || null })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'SEO 설정 조회 중 오류가 발생했어요.' })
  }
})

module.exports = router
