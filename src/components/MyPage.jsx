import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import styles from '../styles/components/MyPage.module.css'
import EnterpriseModal from './EnterpriseModal'
import { defaultsFor } from '../lib/planSpecs'

const PLANS = [
  { key: '스탠다드',     spec: '2vCPU · 2GB RAM',  price: 43560  },
  { key: '프로',         spec: '2vCPU · 4GB RAM',  price: 74250  },
  { key: '엔터프라이즈', spec: '4vCPU · 4GB RAM',  price: 128700 },
]

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('token')}`,
  }
}

async function apiPatch(path, body) {
  const res = await fetch(`http://localhost:4000/api/auth${path}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiGet(path) {
  const res = await fetch(`http://localhost:4000/api/auth${path}`, { headers: authHeaders() })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiDelete(path) {
  const res = await fetch(`http://localhost:4000/api/auth${path}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

export default function MyPage({ user, onUserUpdate, onLogout, onPaymentRequest }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryPlan    = searchParams.get('plan')
  const queryAction  = searchParams.get('action')
  const queryPayment = searchParams.get('payment')
  const initialTab   = (queryAction === 'pay' || queryPayment) ? 'payment' : 'profile'
  const [tab, setTab] = useState(initialTab)
  const [banner, setBanner] = useState(queryPayment)

  // 결과 배너 표시 후 URL 파라미터 정리
  useEffect(() => {
    if (queryPayment) {
      const t = setTimeout(() => {
        setBanner(null)
        searchParams.delete('payment')
        setSearchParams(searchParams, { replace: true })
      }, 5000)
      return () => clearTimeout(t)
    }
  }, [queryPayment])

  if (!user) {
    navigate('/')
    return null
  }

  const TABS = [
    { key: 'profile', label: '프로필' },
    { key: 'plan',    label: '플랜' },
    { key: 'payment', label: '결제 정보' },
    { key: 'history', label: '결제 내역' },
  ]

  const BANNER = {
    success: { text: '✓ 결제가 완료됐어요. 카드가 등록되고 플랜이 시작됐어요.', cls: styles.bannerSuccess },
    fail:    { text: '✕ 결제에 실패했어요. 카드 정보를 확인하고 다시 시도해주세요.', cls: styles.bannerFail },
    cancel:  { text: '결제가 취소됐어요. 언제든 다시 시도하실 수 있어요.', cls: styles.bannerCancel },
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        {banner && BANNER[banner] && (
          <div className={`${styles.banner} ${BANNER[banner].cls}`}>
            {BANNER[banner].text}
          </div>
        )}
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>마이페이지</h1>
            <p className={styles.subtitle}>{user.email}</p>
          </div>
          {user.plan && <span className={styles.planBadge}>{user.plan}</span>}
        </div>

        <div className={styles.layout}>
          <nav className={styles.sidebar}>
            {TABS.map((t) => (
              <button
                key={t.key}
                className={`${styles.sideItem} ${tab === t.key ? styles.sideItemActive : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className={styles.content}>
            {tab === 'profile' && <ProfileTab user={user} onUserUpdate={onUserUpdate} onLogout={onLogout} />}
            {tab === 'plan'    && <PlanTab user={user} onUserUpdate={onUserUpdate} onPaymentRequest={onPaymentRequest} />}
            {tab === 'payment' && <PaymentTab user={user} requestedPlan={queryPlan} autoStart={queryAction === 'pay'} />}
            {tab === 'history' && <HistoryTab />}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── 프로필 탭 ── */
function ProfileTab({ user, onUserUpdate, onLogout }) {
  const navigate = useNavigate()
  const [curPw, setCurPw]     = useState('')
  const [newPw, setNewPw]     = useState('')
  const [msg, setMsg]         = useState('')
  const [isError, setIsError] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showDelete, setShowDelete] = useState(false)

  async function handlePasswordChange(e) {
    e.preventDefault()
    setMsg('')
    setLoading(true)
    try {
      await apiPatch('/password', { currentPassword: curPw, newPassword: newPw })
      setIsError(false)
      setMsg('비밀번호가 변경됐어요.')
      setCurPw('')
      setNewPw('')
    } catch (err) {
      setIsError(true)
      setMsg(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    try {
      await apiDelete('/me')
      onLogout()
      navigate('/')
    } catch (err) {
      setIsError(true)
      setMsg(err.message)
    }
  }

  const [resendState, setResendState] = useState('idle') // idle | sending | sent

  async function handleResendVerification() {
    setResendState('sending')
    try {
      const res = await fetch('http://localhost:4000/api/auth/resend-verification', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setResendState('sent')
    } catch (err) {
      setIsError(true)
      setMsg(err.message)
      setResendState('idle')
    }
  }

  return (
    <div>
      {user.email_verified === false && (
        <div className={styles.verifyBanner}>
          <div>
            <strong>⚠ 이메일 인증이 필요해요</strong>
            <p>가입 시 발송한 인증 메일의 링크를 클릭해주세요. 인증을 완료해야 결제 등 모든 기능을 사용할 수 있어요.</p>
          </div>
          <button
            className={styles.resendBtn}
            onClick={handleResendVerification}
            disabled={resendState !== 'idle'}
          >
            {resendState === 'sending' ? '발송 중...' :
             resendState === 'sent'    ? '발송 완료' :
                                         '인증 메일 재전송'}
          </button>
        </div>
      )}

      <h2 className={styles.sectionTitle}>기본 정보</h2>
      <div className={styles.infoCard}>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>이메일</span>
          <span className={styles.infoValue}>
            {user.email}
            {user.email_verified
              ? <span className={styles.verifiedTag}>✓ 인증됨</span>
              : <span className={styles.unverifiedTag}>미인증</span>}
          </span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>현재 플랜</span>
          <span className={styles.planBadge}>{user.plan || '미선택'}</span>
        </div>
        <div className={styles.infoRow}>
          <span className={styles.infoLabel}>가입일</span>
          <span className={styles.infoValue}>
            {user.created_at ? new Date(user.created_at).toLocaleDateString('ko-KR') : '-'}
          </span>
        </div>
      </div>

      <h2 className={styles.sectionTitle}>비밀번호 변경</h2>
      <form onSubmit={handlePasswordChange} className={styles.form}>
        <input
          className={styles.input}
          type="password"
          placeholder="현재 비밀번호"
          value={curPw}
          onChange={(e) => setCurPw(e.target.value)}
          required
        />
        <input
          className={styles.input}
          type="password"
          placeholder="새 비밀번호 (8자 이상)"
          value={newPw}
          onChange={(e) => setNewPw(e.target.value)}
          required
        />
        {msg && <p className={isError ? styles.error : styles.success}>{msg}</p>}
        <button type="submit" className={styles.btn} disabled={loading}>
          {loading ? '변경 중...' : '비밀번호 변경'}
        </button>
      </form>

      <h2 className={styles.sectionTitle}>계정 관리</h2>
      {!showDelete ? (
        <button className={styles.deleteLink} onClick={() => setShowDelete(true)}>
          회원 탈퇴
        </button>
      ) : (
        <div className={styles.deleteConfirm}>
          <p>정말 탈퇴할까요? 모든 데이터가 삭제돼요.</p>
          <div className={styles.deleteActions}>
            <button className={styles.cancelBtn} onClick={() => setShowDelete(false)}>취소</button>
            <button className={styles.deleteBtn} onClick={handleDelete}>탈퇴하기</button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── 플랜 탭 ── */
function PlanTab({ user, onUserUpdate, onPaymentRequest }) {
  const [selected, setSelected] = useState(user.plan || null)
  const [msg, setMsg]           = useState('')
  const [isError, setIsError]   = useState(false)
  const [showEnterprise, setShowEnterprise] = useState(false)
  const [customizeFrom, setCustomizeFrom]   = useState(null)

  function handleChange() {
    if (!selected || selected === user.plan) return
    if (!onPaymentRequest) return
    setIsError(false)
    setMsg('결제수단을 선택하면 결제창이 열려요.')
    onPaymentRequest({ plan: selected })
  }

  function handleEnterpriseConfirm(config) {
    setShowEnterprise(false)
    if (!onPaymentRequest) return
    setIsError(false)
    setMsg('결제수단을 선택하면 결제창이 열려요.')
    onPaymentRequest({
      enterprise: true,
      plan: config.label,
      amount: config.amount,
      config,
    })
  }

  return (
    <div>
      <h2 className={styles.sectionTitle}>플랜 변경</h2>
      <div className={styles.plans}>
        {PLANS.map((plan) => (
          <div key={plan.key} className={styles.planWrap}>
            <button
              className={`${styles.plan} ${selected === plan.key ? styles.planActive : ''} ${user.plan === plan.key ? styles.planCurrent : ''}`}
              onClick={() => setSelected(plan.key)}
            >
              <div>
                <div className={styles.planName}>
                  {plan.key}
                  {user.plan === plan.key && <span className={styles.currentTag}>현재</span>}
                </div>
                <div className={styles.planSpec}>{plan.spec}</div>
              </div>
              <div className={styles.planPrice}>
                {plan.price.toLocaleString('ko-KR')}원<span>/월</span>
              </div>
            </button>
            <button
              type="button"
              className={styles.customizeLink}
              onClick={() => { setCustomizeFrom(plan.key); setShowEnterprise(true) }}
            >
              세부 옵션 조정 →
            </button>
          </div>
        ))}
        <button
          className={`${styles.plan} ${styles.planCustom}`}
          onClick={() => { setCustomizeFrom('엔터프라이즈'); setShowEnterprise(true) }}
        >
          <div>
            <div className={styles.planName}>완전 커스텀</div>
            <div className={styles.planSpec}>CPU·RAM·스토리지·옵션 직접 구성</div>
          </div>
          <div className={styles.planPrice} style={{ fontSize: 14 }}>
            옵션 구성하기 →
          </div>
        </button>
      </div>
      {msg && <p className={isError ? styles.error : styles.success}>{msg}</p>}
      <button
        className={styles.btn}
        onClick={handleChange}
        disabled={!selected || selected === user.plan}
      >
        플랜 변경
      </button>

      {showEnterprise && (
        <EnterpriseModal
          onClose={() => { setShowEnterprise(false); setCustomizeFrom(null) }}
          onConfirm={handleEnterpriseConfirm}
          defaultConfig={customizeFrom ? defaultsFor(customizeFrom) : undefined}
          title={customizeFrom && customizeFrom !== '엔터프라이즈'
            ? `${customizeFrom} 세부 옵션 조정`
            : undefined}
        />
      )}
    </div>
  )
}

/* ── 결제 정보 탭 ── */
function PaymentTab({ user, requestedPlan, autoStart }) {
  const [method, setMethod] = useState(undefined)
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const targetPlan = requestedPlan || user?.plan || '스탠다드'

  function reload() {
    apiGet('/payment-method')
      .then((d) => setMethod(d.method))
      .catch(() => setMethod(null))
  }

  useEffect(() => { reload() }, [])

  // ?action=pay 로 진입 + 카드 미등록 → 자동으로 결제창 열기
  useEffect(() => {
    if (autoStart && method === null) handleAddCard()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, method])

  async function handleAddCard() {
    setLoading(true)
    setMsg('')
    try {
      const res = await fetch('http://localhost:4000/api/payment/prepare-card', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ plan: targetPlan }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)

      console.log('[payment] prepare-card 응답:', data)

      // 헥토 공식 SDK 사용 (SETTLE_PG.pay)
      if (!window.SETTLE_PG) throw new Error('결제 SDK를 불러올 수 없어요.')

      window.SETTLE_PG.pay(
        {
          env: data.envUrl || 'https://tbnpg.settlebank.co.kr',
          ui:  { type: 'popup', width: 430, height: 660 },
          ...data.params,
        },
        (response) => {
          // iframe 방식에서만 호출됨 (popup은 nextUrl로 리다이렉트)
          if (response.outStatCd === '0021') {
            console.log('결제 성공:', response.trdNo)
            reload()
          } else {
            console.log('결제 실패:', response.outRsltMsg)
            setMsg(response.outRsltMsg || '결제에 실패했어요.')
          }
        }
      )

      // popup 방식이라 콜백 안 와도 일정 주기로 카드 정보 새로고침
      const timer = setInterval(() => {
        apiGet('/payment-method').then((d) => {
          if (d.method) {
            clearInterval(timer)
            setMethod(d.method)
          }
        }).catch(() => {})
      }, 1500)
      setTimeout(() => clearInterval(timer), 5 * 60 * 1000) // 5분 후 중단
    } catch (err) {
      setMsg(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRemoveCard() {
    if (!confirm('등록된 카드를 삭제할까요?')) return
    try {
      const res = await fetch('http://localhost:4000/api/payment/method', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      })
      if (!res.ok) throw new Error('삭제 실패')
      reload()
    } catch (err) {
      setMsg(err.message)
    }
  }

  return (
    <div>
      <h2 className={styles.sectionTitle}>등록된 카드</h2>
      {method === undefined ? (
        <p className={styles.empty}>불러오는 중...</p>
      ) : method ? (
        <>
          <div className={styles.card}>
            <div className={styles.cardTop}>
              <span className={styles.cardCompany}>{method.card_company}</span>
              <span className={styles.cardNum}>**** **** **** {method.card_last4}</span>
            </div>
            <div className={styles.cardBadge}>기본 결제 수단</div>
          </div>
          <button className={styles.deleteLink} onClick={handleRemoveCard}>
            카드 삭제
          </button>
        </>
      ) : (
        <div className={styles.emptyCard}>
          <p>등록된 카드가 없어요</p>
          {msg && <p className={styles.error}>{msg}</p>}
          <button className={styles.btn} onClick={handleAddCard} disabled={loading}>
            {loading ? '준비 중...' : '카드 등록하기'}
          </button>
          <p style={{ fontSize: 12, color: '#aaa', marginTop: 12 }}>
            헥토파이낸셜 안전 결제창으로 이동합니다 (테스트 환경)
          </p>
        </div>
      )}
    </div>
  )
}

// 헥토 결제창을 팝업으로 열기 (form POST → popup target)
function submitToPaymentWindow(url, params) {
  const popupName = 'hectoPay'
  const popup = window.open('', popupName,
    'width=500,height=700,scrollbars=yes,resizable=yes')

  if (!popup) {
    alert('팝업이 차단됐어요. 팝업 차단을 해제해주세요.')
    return null
  }

  const form = document.createElement('form')
  form.method = 'POST'
  form.action = url
  form.target = popupName
  form.acceptCharset = 'UTF-8'

  Object.entries(params).forEach(([k, v]) => {
    const input = document.createElement('input')
    input.type  = 'hidden'
    input.name  = k
    input.value = v
    form.appendChild(input)
  })

  document.body.appendChild(form)
  form.submit()
  document.body.removeChild(form)
  return popup
}

/* ── 결제 내역 탭 ── */
function HistoryTab() {
  const [histories, setHistories] = useState(null)
  const [canceling, setCanceling] = useState(null)

  function load() {
    apiGet('/payment-history')
      .then((d) => setHistories(d.histories))
      .catch(() => setHistories([]))
  }

  useEffect(() => { load() }, [])

  async function handleCancel(h) {
    const elapsedHr = (Date.now() - new Date(h.paid_at).getTime()) / (1000 * 60 * 60)
    const isImmediate = elapsedHr <= 1
    const msg = isImmediate
      ? `${h.plan} ${h.amount.toLocaleString('ko-KR')}원 결제를 즉시 취소할까요?\n취소 사유를 입력해주세요`
      : `결제 후 1시간이 지나서 관리자 승인이 필요해요.\n취소를 요청할까요? 취소 사유를 입력해주세요`
    const reason = prompt(msg, '단순 변심')
    if (reason == null) return
    setCanceling(h.id)
    try {
      const res = await fetch('http://localhost:4000/api/payment/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ historyId: h.id, reason }),
      })
      const data = await res.json()
      if (!res.ok || (!data.ok && !data.pending)) throw new Error(data.error || '취소 실패')
      alert(data.pending
        ? data.message || '취소 요청이 접수됐어요. 관리자 승인 후 처리돼요.'
        : '취소가 완료됐어요.')
      load()
    } catch (err) {
      alert(err.message)
    } finally {
      setCanceling(null)
    }
  }

  const statusLabel = {
    paid: '결제 완료',
    failed: '결제 실패',
    refunded: '환불',
    cancel_requested: '취소 요청 중',
  }

  const methodLabel = {
    card: '신용카드', corp: '간편결제',
    kakao: '카카오페이', naver: '네이버페이', payco: '페이코', samsung: '삼성페이',
    vbank: '가상계좌', bank: '계좌이체',
  }

  return (
    <div>
      <h2 className={styles.sectionTitle}>결제 내역</h2>
      {histories === null ? (
        <p className={styles.empty}>불러오는 중...</p>
      ) : histories.length === 0 ? (
        <p className={styles.empty}>아직 결제 내역이 없어요</p>
      ) : (
        <div className={styles.historyList}>
          {histories.map((h) => (
            <div key={h.id} className={styles.historyItem}>
              <div style={{ flex: 1 }}>
                <div className={styles.historyPlan}>{h.plan}</div>
                <div className={styles.historyDate}>
                  {new Date(h.paid_at).toLocaleDateString('ko-KR')}
                  {h.hecto_method && (
                    <span style={{ marginLeft: 8, color: '#6b21a8' }}>
                      · {methodLabel[h.hecto_method] || h.hecto_method}
                    </span>
                  )}
                </div>
              </div>
              <div className={styles.historyRight} style={{ marginRight: 12 }}>
                <div className={styles.historyAmount}>
                  {h.amount.toLocaleString('ko-KR')}원
                </div>
                <div className={`${styles.historyStatus} ${styles[h.status]}`}>
                  {statusLabel[h.status] || h.status}
                </div>
              </div>
              {h.status === 'paid' && (
                <button
                  className={styles.cancelHistoryBtn}
                  onClick={() => handleCancel(h)}
                  disabled={canceling === h.id}
                >
                  {canceling === h.id ? '취소 중...' : '결제 취소'}
                </button>
              )}
              {h.status === 'cancel_requested' && (
                <span className={styles.pendingTag} title={h.cancel_reason || ''}>
                  관리자 승인 대기
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
