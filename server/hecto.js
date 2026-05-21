const crypto = require('crypto')
const axios = require('axios')

// 환경별 엔드포인트
const ENDPOINTS = {
  test: {
    paymentWindow: 'https://tbnpg.settlebank.co.kr',
    api:           'https://tbgw.settlebank.co.kr',
  },
  production: {
    paymentWindow: 'https://npg.settlebank.co.kr',
    api:           'https://gw.settlebank.co.kr',
  },
}

const env = process.env.HECTO_ENV === 'production' ? 'production' : 'test'
const endpoints = ENDPOINTS[env]

// 매뉴얼 기준 경로 (필요시 .env 로 오버라이드)
const paths = {
  pay:     process.env.HECTO_PAY_PATH      || '/card/main.do',
  payBank: process.env.HECTO_BANK_PAY_PATH || '/bank/main.do',
  billing: process.env.HECTO_BILLING_PATH  || '/spay/APIRecurPayBilling.do',
  cancel:  process.env.HECTO_CANCEL_PATH   || '/spay/APIReqCancel.do',
}

function payWindowUrl(payMethod = 'card') {
  const p = payMethod === 'bank' ? paths.payBank : paths.pay
  return `${endpoints.paymentWindow}${p}`
}
function billingUrl() { return `${endpoints.api}${paths.billing}` }
function cancelUrl()  { return `${endpoints.api}${paths.cancel}` }

// 결제수단별 자격증명
const credentials = {
  card: {
    mchtId:        process.env.HECTO_CARD_MID,
    licenseKey:    process.env.HECTO_CARD_LICENSE_KEY,
    encryptionKey: process.env.HECTO_CARD_ENCRYPTION_KEY,
  },
  pay: {
    mchtId:        process.env.HECTO_PAY_MID,
    licenseKey:    process.env.HECTO_PAY_LICENSE_KEY,
    encryptionKey: process.env.HECTO_PAY_ENCRYPTION_KEY,
  },
  bank: {
    mchtId:        process.env.HECTO_BANK_MID,
    licenseKey:    process.env.HECTO_BANK_LICENSE_KEY,
    encryptionKey: process.env.HECTO_BANK_ENCRYPTION_KEY,
  },
  samsung: {
    mchtId:        process.env.HECTO_SAMSUNG_MID,
    licenseKey:    process.env.HECTO_SAMSUNG_LICENSE_KEY,
    encryptionKey: process.env.HECTO_SAMSUNG_ENCRYPTION_KEY,
  },
}

// ── 유틸 ──────────────────────────────────────────────────

const pad = (n, len = 2) => String(n).padStart(len, '0')

// 요청일자 (yyyyMMdd)
function reqDate(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}

// 요청시간 (HHmmss)
function reqTime(d = new Date()) {
  return `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

// 상점주문번호 (한글 제외, AN 100자 이내)
function makeOrderNo(prefix = 'ILLI') {
  const ts = `${reqDate()}${reqTime()}`
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `${prefix}_${ts}_${rand}`
}

// SHA256 → hex
function sha256Hex(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex')
}

// AES-256-ECB 암호화 (헥토 표준, base64)
function aesEncrypt(plain, key) {
  const cipher = crypto.createCipheriv('aes-256-ecb', Buffer.from(key, 'utf8'), null)
  cipher.setAutoPadding(true)
  return Buffer.concat([
    cipher.update(String(plain), 'utf8'),
    cipher.final(),
  ]).toString('base64')
}

function aesDecrypt(encrypted, key) {
  const decipher = crypto.createDecipheriv('aes-256-ecb', Buffer.from(key, 'utf8'), null)
  decipher.setAutoPadding(true)
  return Buffer.concat([
    decipher.update(encrypted, 'base64'),
    decipher.final(),
  ]).toString('utf8')
}

// 요청 전문 해시: SHA256(mchtId + method + mchtTrdNo + trdDt + trdTm + trdAmt + licenseKey)
function requestHash({ mchtId, method, mchtTrdNo, trdDt, trdTm, trdAmt, licenseKey }) {
  return sha256Hex(`${mchtId}${method}${mchtTrdNo}${trdDt}${trdTm}${trdAmt}${licenseKey}`)
}

// ── 결제창 요청 파라미터 생성 ─────────────────────────────
//
// payMethod 선택지 (헥토 결제 구분 코드)
//   "card"    : 신용카드
//   "bank"    : 계좌이체
//   "vbank"   : 가상계좌
//   "kakao"   : 카카오페이
//   "naver"   : 네이버페이
//   "payco"   : 페이코
//   "samsung" : 삼성페이
function buildPaymentRequest({
  methodKey = 'card',         // credentials key
  payMethod = 'card',         // 헥토 method 코드
  mchtTrdNo,                  // 상점주문번호 (없으면 자동)
  productName,                // 상품명 (한글 가능)
  amount,                     // 거래금액 (KRW 정수)
  customerName,               // 고객명 (선택)
  customerId,                 // 상점고객아이디 (선택)
  email,                      // 이메일 (선택)
  notiUrl,                    // 서버→서버 결과처리 URL (필수)
  nextUrl,                    // 결과화면 URL (필수)
  cancUrl,                    // 취소시 이동 URL (필수)
  prdtTerm,                   // 상품제공기간 yyyyMMddHHmmss (정기결제 시)
  customerIp,                 // 고객 IP
  mchtParam,                  // 상점 예약 필드
  storeNameKr = '일리답',
  storeNameEn = 'ILLIDAB',
}) {
  const cred = credentials[methodKey]
  if (!cred?.mchtId) throw new Error(`헥토 ${methodKey} 자격증명이 설정되지 않았어요.`)

  const now = new Date()
  const trdDt = reqDate(now)
  const trdTm = reqTime(now)
  const orderNo = mchtTrdNo || makeOrderNo()
  const trdAmtPlain = String(amount)

  // pktHash는 평문 금액 기준
  const hashInput = `${cred.mchtId}${payMethod}${orderNo}${trdDt}${trdTm}${trdAmtPlain}${cred.licenseKey}`
  const pktHash = sha256Hex(hashInput)

  console.log('[hecto] ─── 결제 요청 디버그 ─────────────────────────')
  console.log('[hecto] mchtId:', cred.mchtId)
  console.log('[hecto] method:', payMethod)
  console.log('[hecto] mchtTrdNo:', orderNo)
  console.log('[hecto] trdDt/trdTm:', trdDt, trdTm)
  console.log('[hecto] trdAmt(평문):', trdAmtPlain, '원')
  console.log('[hecto] trdAmt(암호화):', aesEncrypt(trdAmtPlain, cred.encryptionKey))
  console.log('[hecto] licenseKey:', cred.licenseKey)
  console.log('[hecto] encryptionKey len:', cred.encryptionKey?.length)
  console.log('[hecto] hash input:', hashInput)
  console.log('[hecto] pktHash:', pktHash)
  console.log('[hecto] ──────────────────────────────────────────')

  // AES 암호화 필드
  const enc = (v) => v == null ? '' : aesEncrypt(v, cred.encryptionKey)

  const params = {
    mchtId:     cred.mchtId,
    method:     payMethod,
    trdDt,
    trdTm,
    mchtTrdNo:  orderNo,
    mchtName:   storeNameKr,
    mchtEName:  storeNameEn,
    pmtPrdtNm:  productName,
    trdAmt:     enc(trdAmtPlain),
    notiUrl,
    nextUrl,
    cancUrl,
    pktHash,
  }

  if (customerName) params.mchtCustNm = enc(customerName)
  if (email)        params.email      = enc(email)
  if (customerId)   params.mchtCustId = enc(customerId)
  if (prdtTerm)     params.prdtTerm   = prdtTerm
  if (customerIp)   params.custIp     = customerIp
  if (mchtParam)    params.mchtParam  = mchtParam

  // 계좌이체는 과세구분 코드(N=과세) 필수
  if (payMethod === 'bank') params.taxTypeCd = 'N'

  return {
    paymentWindowUrl: payWindowUrl(payMethod),
    params,
    orderNo,
  }
}

// ── 빌링키 결제 (서버→서버) ──────────────────────────────
async function chargeBillingKey({
  billingKey,
  amount,
  productName,
  customerId,
}) {
  const cred = credentials.card
  const now = new Date()
  const trdDt = reqDate(now)
  const trdTm = reqTime(now)
  const orderNo = makeOrderNo()
  const trdAmtPlain = String(amount)

  const pktHash = requestHash({
    mchtId:    cred.mchtId,
    method:    'card',
    mchtTrdNo: orderNo,
    trdDt,
    trdTm,
    trdAmt:    trdAmtPlain,
    licenseKey: cred.licenseKey,
  })

  const enc = (v) => v == null ? '' : aesEncrypt(v, cred.encryptionKey)

  const body = {
    mchtId:     cred.mchtId,
    method:     'card',
    trdDt,
    trdTm,
    mchtTrdNo:  orderNo,
    pmtPrdtNm:  productName,
    trdAmt:     enc(trdAmtPlain),
    billKey:    billingKey,
    mchtCustId: customerId ? enc(String(customerId)) : '',
    pktHash,
  }

  console.log('[hecto] charge →', billingUrl(), { ...body, billKey: '***', trdAmt: '***' })
  const { data } = await axios.post(billingUrl(), body, { timeout: 15000 })
  console.log('[hecto] charge ←', data)
  return { data, orderNo }
}

// ── 결제 취소 (헥토 APICancel) ───────────────────────────
// paymentType:
//   'card'   → 신용카드 (method='CA', data에 orgTrdNo 포함, 새 mchtTrdNo)
//   'simple' → 간편결제 (method='PZ', mchtTrdNo=원주문번호, orgTrdNo 없음)
//   'bank'   → 계좌이체 (method='RA', mchtTrdNo=원주문번호, orgTrdNo 없음)
async function cancelPayment({
  originalTrdNo,
  originalMchtTrdNo,
  originalMethod,
  paymentType = 'card',
  paidAt,
  amount,
  reason = '사용자 요청',
}) {
  // 계좌이체는 별도 MID(nx_mid_il)에서 발생한 거래라 BANK 자격증명 사용
  const cred = paymentType === 'bank' ? credentials.bank : credentials.card
  const cnclAmtPlain = String(amount)
  const cnclAmtEnc = aesEncrypt(cnclAmtPlain, cred.encryptionKey)

  let mchtTrdNo, trdDt, trdTm, method, dataExtra

  if (paymentType === 'simple' || paymentType === 'bank') {
    // 간편결제/계좌이체 환불: 원거래 정보로 호출
    // mchtTrdNo = 원 주문번호, trdDt/trdTm = 원결제 시각
    mchtTrdNo = originalMchtTrdNo
    const orig = new Date(paidAt || Date.now())
    trdDt = reqDate(orig)
    trdTm = reqTime(orig)
    method = paymentType === 'bank' ? 'RA' : 'PZ'
    dataExtra = {}  // orgTrdNo, cnclRsn 미사용
  } else {
    // 신용카드 취소 (method=CA)
    // mchtTrdNo = 새 취소 주문번호, orgTrdNo = 원 PG거래번호
    const now = new Date()
    mchtTrdNo = makeOrderNo('CANCEL')
    trdDt = reqDate(now)
    trdTm = reqTime(now)
    method = 'CA'
    dataExtra = {
      orgTrdNo: originalTrdNo,
      cnclRsn:  reason,
    }
  }

  // pktHash: SHA256(trdDt + trdTm + mchtId + mchtTrdNo + cnclAmt(평문) + licenseKey)
  const pktHash = sha256Hex(
    `${trdDt}${trdTm}${cred.mchtId}${mchtTrdNo}${cnclAmtPlain}${cred.licenseKey}`
  )

  const body = {
    params: {
      mchtId:    cred.mchtId,
      ver:       '0A19',
      method,
      bizType:   'C0',
      encCd:     '23',
      mchtTrdNo,
      trdDt,
      trdTm,
      mobileYn:  'N',
      osType:    'W',
    },
    data: {
      pktHash,
      crcCd:     'KRW',
      cnclOrd:   '001',
      taxTypeCd: 'N',
      cnclAmt:   cnclAmtEnc,
      ...dataExtra,
    },
  }

  console.log(`[hecto] cancel (${paymentType}) →`, cancelUrl())
  console.log('[hecto] cancel body:', JSON.stringify(body, null, 2))
  const { data } = await axios.post(cancelUrl(), body, {
    timeout: 15000,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  })
  console.log('[hecto] cancel ←', data)
  return data
}

// ── 콜백 검증 (헥토 → 우리 서버) ──────────────────────────
function verifyCallback({ methodKey = 'card', mchtId, method, mchtTrdNo, trdDt, trdTm, trdAmt, pktHash }) {
  const cred = credentials[methodKey]
  if (!cred?.licenseKey) return false
  // 콜백의 trdAmt는 평문일 수도, 암호화된 값일 수도 있음 — 평문 기준 검증
  const expected = requestHash({
    mchtId, method, mchtTrdNo, trdDt, trdTm,
    trdAmt: String(trdAmt),
    licenseKey: cred.licenseKey,
  })
  return expected === pktHash
}

module.exports = {
  endpoints,
  paths,
  credentials,
  buildPaymentRequest,
  chargeBillingKey,
  cancelPayment,
  verifyCallback,
  reqDate,
  reqTime,
  makeOrderNo,
  sha256Hex,
  aesEncrypt,
  aesDecrypt,
  payWindowUrl,
  billingUrl,
  cancelUrl,
}
