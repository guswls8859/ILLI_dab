const express = require('express')
const jwt = require('jsonwebtoken')
const { pool } = require('./db')
const hecto = require('./hecto')
const { calcFromAnalysisRow, ILLIDAB_PLANS, recalcEnterprise } = require('./pricing')

const router = express.Router()
const JWT_SECRET = process.env.JWT_SECRET || 'illidab-secret-key'
const SERVER_BASE = process.env.SERVER_BASE_URL || 'http://localhost:4000'
const CLIENT_BASE = process.env.CLIENT_BASE_URL || 'http://localhost:5173'

const PLAN_PRICES = {
  '스타터':       20700,
  '베이직':       31100,
  '스탠다드':     43500,
  '프로':         74300,
  '엔터프라이즈': 128700,
}

function authRequired(req, res, next) {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })
  try {
    const token = authHeader.replace('Bearer ', '')
    req.user = jwt.verify(token, JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요. 다시 로그인해주세요.' })
  }
}

// POST /api/payment/prepare
// 결제창 호출 파라미터 발급
// body: {
//   method?: 'card' | 'bank',         // 결제수단 (기본 'card')
//   plan?: string, analysisId?: number, custom?: bool, amount?: number, config?: object
// }
//   - analysisId 가 있으면 분석 결과 기반 실제 비용으로 결제
//   - 둘 다 있으면 analysisId 우선
router.post(['/prepare', '/prepare-card'], authRequired, async (req, res) => {
  try {
    const { plan, analysisId, custom, amount: customAmount, config } = req.body
    const method = req.body.method === 'bank' ? 'bank' : 'card'
    const methodKey = method === 'bank' ? 'bank' : 'card'
    const userResult = await pool.query('SELECT email, email_verified FROM users WHERE id = $1', [req.user.id])
    if (userResult.rows.length === 0) return res.status(404).json({ error: '유저를 찾을 수 없어요.' })
    if (!userResult.rows[0].email_verified) {
      return res.status(403).json({ error: '이메일 인증 후 결제할 수 있어요.', needsVerification: true })
    }

    let amount, productName, finalPlan

    if (custom) {
      // 엔터프라이즈 커스텀: 백엔드에서 서버 측 가격표로 재계산하여 검증
      const recalc = recalcEnterprise(config)
      if (!recalc) return res.status(400).json({ error: '엔터프라이즈 옵션이 올바르지 않아요.' })
      if (recalc.total !== customAmount) {
        console.warn(`엔터프라이즈 금액 불일치 (client=${customAmount}, server=${recalc.total})`)
      }
      amount = recalc.total
      finalPlan = plan || '엔터프라이즈 (커스텀)'
      productName = `일리답 ${finalPlan}`
    } else if (analysisId) {
      const a = await pool.query('SELECT * FROM url_analyses WHERE id = $1', [analysisId])
      if (a.rows.length === 0) return res.status(404).json({ error: '분석 결과를 찾을 수 없어요.' })

      const cost = calcFromAnalysisRow(a.rows[0])
      amount = cost.total
      finalPlan = cost.plan
      productName = `일리답 ${cost.plan} 플랜 (${a.rows[0].domain})`
      console.log('[payment] 분석 기반 비용:', { analysisId, ...cost })
    } else {
      if (!plan || !PLAN_PRICES[plan]) {
        return res.status(400).json({ error: '플랜을 선택해주세요.' })
      }
      amount = PLAN_PRICES[plan]
      finalPlan = plan
      productName = `일리답 ${plan} 플랜`
    }

    const ip = (req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || '').replace('::ffff:', '')

    const { paymentWindowUrl, params, orderNo } = hecto.buildPaymentRequest({
      methodKey,
      payMethod:   method,
      productName,
      amount,
      customerId:  req.user.id,
      email:       userResult.rows[0].email,
      notiUrl:     `${SERVER_BASE}/api/payment/notify`,
      nextUrl:     `${SERVER_BASE}/api/payment/return`,
      cancUrl:     `${CLIENT_BASE}/mypage?payment=cancel`,
      customerIp:  ip,
      mchtParam:   `userId=${req.user.id}&plan=${encodeURIComponent(finalPlan)}&amount=${amount}`,
    })

    res.json({
      paymentWindowUrl,
      envUrl: hecto.endpoints.paymentWindow,
      method,
      params, orderNo, plan: finalPlan, amount,
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message || '결제 준비 중 오류가 발생했어요.' })
  }
})

// 헥토 method → 내부 payment_type 매핑
//   card     : 신용카드/계좌이체/가상계좌 (APICancel method=CA)
//   simple   : 간편결제 (카카오/네이버/페이코/corp 등, APICancel method=PZ)
//   vbank    : 가상계좌
//   bank     : 계좌이체
function classifyPaymentType(hectoMethod) {
  if (!hectoMethod) return 'card'
  const m = hectoMethod.toLowerCase()
  if (['kakao', 'naver', 'payco', 'corp', 'samsung'].includes(m)) return 'simple'
  if (m === 'vbank') return 'vbank'
  if (m === 'bank')  return 'bank'
  return 'card'
}

// 결제 결과 저장 (notify/return 공통)
// 중복 호출 방지: order_no 가 이미 paid 로 저장되어 있으면 스킵
async function recordPayment(body, source = 'unknown') {
  const methodKey = body.method === 'bank' ? 'bank' : 'card'
  const valid = hecto.verifyCallback({
    methodKey,
    mchtId:    body.mchtId,
    method:    body.method,
    mchtTrdNo: body.mchtTrdNo,
    trdDt:     body.trdDt,
    trdTm:     body.trdTm,
    trdAmt:    body.trdAmt,
    pktHash:   body.pktHash,
  })

  if (!valid) {
    console.error(`[${source}] 서명 검증 실패`, body)
    return { ok: false, reason: 'invalid_hash' }
  }

  const params = new URLSearchParams(body.mchtParam || '')
  const userId = parseInt(params.get('userId'), 10)
  const plan = decodeURIComponent(params.get('plan') || '')
  const paidAmount = parseInt(params.get('amount'), 10) || PLAN_PRICES[plan] || 0
  const orderNo = body.mchtTrdNo
  const success = body.outStatCd === '0021' || body.resultCode === '0000'

  if (!userId) {
    console.warn(`[${source}] userId 없음`, body.mchtParam)
    return { ok: false, reason: 'no_userid' }
  }

  // 중복 방지
  const existing = await pool.query(
    'SELECT id FROM payment_histories WHERE order_no = $1 LIMIT 1',
    [orderNo]
  )
  if (existing.rows.length > 0) {
    console.log(`[${source}] 이미 기록됨 (order_no=${orderNo}) — skip`)
    return { ok: true, duplicate: true }
  }

  if (success) {
    if (body.billKey) {
      await pool.query(
        `INSERT INTO payment_methods (user_id, card_company, card_last4, billing_key, is_default)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [userId, body.cardName || '카드', (body.cardNo || '').slice(-4), body.billKey]
      )
    }
    await pool.query(
      `INSERT INTO payment_histories
        (user_id, plan, amount, status, order_no, hecto_trd_no, hecto_method, hecto_mcht_id, auth_dt, raw_response, payment_type, paid_at)
       VALUES ($1, $2, $3, 'paid', $4, $5, $6, $7, $8, $9, $10, NOW())`,
      [userId, plan, paidAmount, orderNo, body.trdNo || null, body.method || null,
       body.mchtId || null, body.authDt || null, JSON.stringify(body),
       classifyPaymentType(body.method)]
    )
    if (plan) {
      await pool.query('UPDATE users SET plan = $1 WHERE id = $2', [plan, userId])
    }
    console.log(`[${source}] 결제 저장 완료 (user=${userId}, plan=${plan}, amount=${paidAmount}, trdNo=${body.trdNo})`)
  } else {
    await pool.query(
      `INSERT INTO payment_histories
        (user_id, plan, amount, status, order_no, hecto_trd_no, hecto_method, hecto_mcht_id, auth_dt, raw_response, payment_type, paid_at)
       VALUES ($1, $2, $3, 'failed', $4, $5, $6, $7, $8, $9, $10, NOW())`,
      [userId, plan, paidAmount, orderNo, body.trdNo || null, body.method || null,
       body.mchtId || null, body.authDt || null, JSON.stringify(body),
       classifyPaymentType(body.method)]
    )
    console.log(`[${source}] 결제 실패 기록 (user=${userId})`)
  }

  return { ok: true, success }
}

// POST /api/payment/notify — Server-to-Server 콜백 (헥토 → 우리 서버)
router.post('/notify', express.urlencoded({ extended: true }), async (req, res) => {
  try {
    console.log('[payment/notify] received:', req.body)
    const result = await recordPayment(req.body, 'notify')
    res.send(result.ok ? 'OK' : 'FAIL')
  } catch (err) {
    console.error(err)
    res.status(500).send('ERROR')
  }
})

// POST /api/payment/return
// 결제창에서 사용자가 보게 되는 결과화면 (브라우저 리디렉트)
// 팝업으로 호출한 경우엔 자동으로 부모창 갱신 후 닫음
// notify가 로컬에서 안 닿는 경우를 대비해 여기서도 저장 (recordPayment가 중복 방지)
router.post('/return', express.urlencoded({ extended: true }), async (req, res) => {
  console.log('[payment/return]:', req.body)
  try {
    await recordPayment(req.body, 'return')
  } catch (e) {
    console.error('[payment/return] 저장 오류:', e.message)
  }
  const success = req.body.outStatCd === '0021' || req.body.resultCode === '0000'
  const status = success ? 'success' : 'fail'

  // 팝업을 닫고 부모창을 이동시키는 미니 HTML 반환
  res.send(`<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>결제 결과</title></head>
<body style="font-family: -apple-system, sans-serif; text-align: center; padding: 40px;">
  <p>${success ? '결제가 완료됐어요.' : '결제에 실패했어요.'}</p>
  <p>잠시 후 자동으로 닫혀요...</p>
  <script>
    try {
      if (window.opener) {
        window.opener.location.href = '${CLIENT_BASE}/mypage?payment=${status}';
        setTimeout(() => window.close(), 1500);
      } else {
        location.href = '${CLIENT_BASE}/mypage?payment=${status}';
      }
    } catch (e) {
      location.href = '${CLIENT_BASE}/mypage?payment=${status}';
    }
  </script>
</body></html>`)
})

// 공통 취소 로직 (사용자/관리자 공용)
async function cancelPaymentInternal(historyId, reason) {
  const h = await pool.query('SELECT * FROM payment_histories WHERE id = $1', [historyId])
  if (h.rows.length === 0) return { status: 404, error: '결제 내역을 찾을 수 없어요.' }

  const history = h.rows[0]
  if (history.status !== 'paid' && history.status !== 'cancel_requested') {
    return { status: 400, error: '이미 취소되었거나 취소할 수 없는 상태예요.' }
  }
  if (!history.hecto_trd_no) {
    return { status: 400, error: '헥토 거래번호가 없어 취소할 수 없어요.' }
  }

  const data = await hecto.cancelPayment({
    originalTrdNo:     history.hecto_trd_no,
    originalMchtTrdNo: history.order_no,
    originalMethod:    history.hecto_method,
    paymentType:       history.payment_type || 'card',
    paidAt:            history.paid_at,
    amount:            history.amount,
    reason:            reason || '사용자 요청',
  })

  // 헥토 응답 다양한 포맷 대응
  const d = data?.data || data?.params || data || {}
  const ok =
    d.outStatCd === '0021' ||
    d.outRsltCd === '0000' ||
    data?.outStatCd === '0021' ||
    data?.outRsltCd === '0000' ||
    data?.resultCode === '0000'
  if (ok) {
    await pool.query(
      `UPDATE payment_histories
       SET status = 'refunded', canceled_at = NOW(), cancel_reason = $1
       WHERE id = $2`,
      [reason || '사용자 요청', historyId]
    )
    // 유저 플랜 해제 (해당 결제건의 유저인 경우)
    await pool.query(
      `UPDATE users SET plan = NULL
       WHERE id = $1 AND plan IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM payment_histories
           WHERE user_id = $1 AND status = 'paid' AND id != $2
         )`,
      [history.user_id, historyId]
    )
  }
  return { status: 200, ok, result: data }
}

// POST /api/payment/cancel — 사용자가 본인 결제 취소
// 1시간 이내: 즉시 취소
// 1시간 초과: 관리자 승인 대기 (status='cancel_requested')
const IMMEDIATE_CANCEL_WINDOW_MS = 60 * 60 * 1000 // 1시간

router.post('/cancel', authRequired, async (req, res) => {
  try {
    const { historyId, reason } = req.body
    // 본인 결제건인지 + 상태 확인
    const own = await pool.query(
      'SELECT id, paid_at, status FROM payment_histories WHERE id = $1 AND user_id = $2',
      [historyId, req.user.id]
    )
    if (own.rows.length === 0) return res.status(404).json({ error: '결제 내역을 찾을 수 없어요.' })

    const row = own.rows[0]
    if (row.status !== 'paid') {
      return res.status(400).json({ error: '이미 취소되었거나 취소할 수 없는 상태예요.' })
    }

    const elapsed = Date.now() - new Date(row.paid_at).getTime()
    if (elapsed <= IMMEDIATE_CANCEL_WINDOW_MS) {
      // 즉시 취소 (헥토 호출)
      const r = await cancelPaymentInternal(historyId, reason)
      return res.status(r.status).json({ ...r, immediate: true })
    } else {
      // 관리자 승인 대기로 전환
      await pool.query(
        `UPDATE payment_histories
         SET status = 'cancel_requested',
             cancel_requested_at = NOW(),
             cancel_reason = $1
         WHERE id = $2`,
        [reason || '사용자 요청', historyId]
      )
      return res.json({
        ok: true,
        pending: true,
        message: '결제 후 1시간이 지나서 관리자 승인이 필요해요. 영업일 기준 빠르게 처리해드릴게요.',
      })
    }
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message || '결제 취소 중 오류가 발생했어요.' })
  }
})

// 관리자 권한 미들웨어
async function adminRequired(req, res, next) {
  const authHeader = req.headers.authorization
  if (!authHeader) return res.status(401).json({ error: '로그인이 필요해요.' })
  try {
    const token = authHeader.replace('Bearer ', '')
    const decoded = jwt.verify(token, JWT_SECRET)
    const check = await pool.query('SELECT is_admin FROM users WHERE id = $1', [decoded.id])
    if (!check.rows[0]?.is_admin) return res.status(403).json({ error: '관리자 권한이 필요해요.' })
    req.user = decoded
    next()
  } catch {
    res.status(401).json({ error: '인증이 만료됐어요.' })
  }
}

// POST /api/payment/admin/cancel/:id — 관리자 강제 취소 (paid 건도 포함)
router.post('/admin/cancel/:id', adminRequired, async (req, res) => {
  try {
    const r = await cancelPaymentInternal(req.params.id, req.body.reason || '관리자 취소')
    res.status(r.status).json(r)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// POST /api/payment/admin/approve-cancel/:id — 취소 요청 승인 → 헥토 호출
router.post('/admin/approve-cancel/:id', adminRequired, async (req, res) => {
  try {
    const h = await pool.query(
      `SELECT cancel_reason FROM payment_histories
       WHERE id = $1 AND status = 'cancel_requested'`,
      [req.params.id]
    )
    if (h.rows.length === 0) {
      return res.status(404).json({ error: '취소 요청 상태의 결제건이 아니에요.' })
    }
    const r = await cancelPaymentInternal(req.params.id, h.rows[0].cancel_reason || '관리자 승인')
    res.status(r.status).json(r)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// POST /api/payment/admin/reject-cancel/:id — 취소 요청 거절 → paid 로 복귀
router.post('/admin/reject-cancel/:id', adminRequired, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE payment_histories
       SET status = 'paid', cancel_requested_at = NULL, cancel_reason = NULL
       WHERE id = $1 AND status = 'cancel_requested'
       RETURNING id`,
      [req.params.id]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ error: '취소 요청 상태의 결제건이 아니에요.' })
    }
    res.json({ ok: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message })
  }
})

// POST /api/payment/charge — 빌링키로 정기결제 즉시 실행
router.post('/charge', authRequired, async (req, res) => {
  try {
    const { plan } = req.body
    if (!plan || !PLAN_PRICES[plan]) {
      return res.status(400).json({ error: '플랜을 선택해주세요.' })
    }

    const m = await pool.query(
      'SELECT * FROM payment_methods WHERE user_id = $1 AND is_default = TRUE LIMIT 1',
      [req.user.id]
    )
    if (m.rows.length === 0) return res.status(400).json({ error: '등록된 카드가 없어요.' })

    const amount = PLAN_PRICES[plan]
    const { data, orderNo } = await hecto.chargeBillingKey({
      billingKey:  m.rows[0].billing_key,
      amount,
      productName: `일리답 ${plan} 플랜`,
      customerId:  req.user.id,
    })

    const success = data?.outStatCd === '0021' || data?.resultCode === '0000'
    const status = success ? 'paid' : 'failed'

    await pool.query(
      `INSERT INTO payment_histories (user_id, plan, amount, status, order_no, paid_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [req.user.id, plan, amount, status, orderNo]
    )

    if (success) {
      await pool.query('UPDATE users SET plan = $1 WHERE id = $2', [plan, req.user.id])
    }

    res.json({ ok: success, result: data })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: err.message || '결제 중 오류가 발생했어요.' })
  }
})

// DELETE /api/payment/method
router.delete('/method', authRequired, async (req, res) => {
  try {
    await pool.query('DELETE FROM payment_methods WHERE user_id = $1', [req.user.id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
