import { useState, useEffect } from 'react'
import { API_BASE } from '../lib/api'
import { useNavigate, useSearchParams } from 'react-router-dom'
import styles from '../styles/components/Admin.module.css'

const API = `${API_BASE}/api/admin`

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('token')}`,
  }
}

async function apiGet(path) {
  const res = await fetch(`${API}${path}`, { headers: authHeaders() })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiPatch(path, body) {
  const res = await fetch(`${API}${path}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiPost(path, body) {
  const res = await fetch(`${API}${path}`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiPut(path, body) {
  const res = await fetch(`${API}${path}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(body) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiDelete(path) {
  const res = await fetch(`${API}${path}`, { method: 'DELETE', headers: authHeaders() })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

const fmt = (n) => Number(n).toLocaleString('ko-KR')
const won = (n) => `${fmt(n)}원`

export default function Admin({ user }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') || 'dashboard'

  useEffect(() => {
    if (!user || !user.is_admin) navigate('/', { replace: true })
  }, [user, navigate])

  if (!user || !user.is_admin) return null

  const TABS = [
    { key: 'dashboard', label: '대시보드',    icon: '📊' },
    { key: 'members',   label: '회원 관리',   icon: '👥' },
    { key: 'payments',  label: '결제 내역',   icon: '💳' },
    { key: 'revenue',   label: '매출 분석',   icon: '📈' },
    { key: 'contacts',  label: '문의 관리',   icon: '📨' },
    { key: 'faqs',      label: 'FAQ 관리',    icon: '❓' },
    { key: 'seo',       label: 'SEO 관리',    icon: '🔍' },
  ]

  function setTab(key) {
    searchParams.set('tab', key)
    setSearchParams(searchParams, { replace: true })
  }

  return (
    <div className={styles.page}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h2 className={styles.sidebarTitle}>관리자</h2>
          <p className={styles.sidebarEmail}>{user.email}</p>
        </div>
        <nav className={styles.nav}>
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`${styles.navItem} ${tab === t.key ? styles.navItemActive : ''}`}
              onClick={() => setTab(t.key)}
            >
              <span className={styles.navIcon}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>
        <button className={styles.backBtn} onClick={() => navigate('/')}>
          ← 사이트로 돌아가기
        </button>
      </aside>

      <main className={styles.main}>
        {tab === 'dashboard' && <Dashboard />}
        {tab === 'members'   && <Members />}
        {tab === 'payments'  && <Payments />}
        {tab === 'revenue'   && <Revenue />}
        {tab === 'contacts'  && <Contacts />}
        {tab === 'faqs'      && <Faqs />}
        {tab === 'seo'       && <Seo />}
      </main>
    </div>
  )
}

/* ── 대시보드 ── */
function Dashboard() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    apiGet('/stats').then(setStats).catch((e) => console.error(e))
  }, [])

  if (!stats) return <p className={styles.empty}>불러오는 중...</p>

  const cards = [
    { label: '전체 회원',       value: fmt(stats.totalUsers) + '명',     accent: '#4f46e5' },
    { label: '유료 회원',       value: fmt(stats.paidUsers)  + '명',     accent: '#10b981' },
    { label: '이번 달 매출',    value: won(stats.monthlyRevenue),         accent: '#f59e0b' },
    { label: '이번 달 결제건',  value: fmt(stats.monthlyCount) + '건',   accent: '#06b6d4' },
    { label: '연 매출',         value: won(stats.annualRevenue),          accent: '#8b5cf6' },
    { label: '연 결제건',       value: fmt(stats.annualCount) + '건',    accent: '#ec4899' },
  ]

  return (
    <div>
      <h1 className={styles.pageTitle}>대시보드</h1>

      <div className={styles.cards}>
        {cards.map((c, i) => (
          <div key={i} className={styles.card} style={{ borderTopColor: c.accent }}>
            <div className={styles.cardLabel}>{c.label}</div>
            <div className={styles.cardValue}>{c.value}</div>
          </div>
        ))}
      </div>

      <h2 className={styles.sectionTitle}>플랜별 가입자</h2>
      <div className={styles.planList}>
        {stats.plansBreakdown.length === 0 ? (
          <p className={styles.empty}>아직 유료 가입자가 없어요</p>
        ) : (
          stats.plansBreakdown.map((p, i) => (
            <div key={i} className={styles.planRow}>
              <span className={styles.planName}>{p.plan}</span>
              <span className={styles.planCount}>{fmt(p.cnt)}명</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

/* ── 회원 관리 ── */
function Members() {
  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)

  function load(query = q) {
    apiGet(`/users?q=${encodeURIComponent(query)}&limit=100`)
      .then((d) => { setUsers(d.users); setTotal(d.total) })
      .catch((e) => console.error(e))
  }

  useEffect(() => { load('') }, [])

  async function handleSave(id, patch) {
    try {
      await apiPatch(`/users/${id}`, patch)
      setEditing(null)
      load()
    } catch (e) { alert(e.message) }
  }

  async function handleDelete(id, email) {
    if (!confirm(`${email} 계정을 정말 삭제할까요? 모든 데이터가 함께 삭제돼요.`)) return
    try {
      await apiDelete(`/users/${id}`)
      load()
    } catch (e) { alert(e.message) }
  }

  return (
    <div>
      <h1 className={styles.pageTitle}>회원 관리 <span className={styles.count}>({fmt(total)}명)</span></h1>

      <form className={styles.searchBar} onSubmit={(e) => { e.preventDefault(); load() }}>
        <input
          className={styles.searchInput}
          placeholder="이메일 검색..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className={styles.searchBtn} type="submit">검색</button>
      </form>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>ID</th>
              <th>이메일</th>
              <th>플랜</th>
              <th>관리자</th>
              <th>가입일</th>
              <th>총 결제액</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.email}</td>
                <td>
                  {editing === u.id ? (
                    <select
                      defaultValue={u.plan || ''}
                      onChange={(e) => handleSave(u.id, { plan: e.target.value || null })}
                      className={styles.select}
                    >
                      <option value="">없음</option>
                      <option>스타터</option>
                      <option>베이직</option>
                      <option>스탠다드</option>
                      <option>프로</option>
                      <option>엔터프라이즈</option>
                    </select>
                  ) : (
                    u.plan
                      ? <span className={styles.planBadge}>{u.plan}</span>
                      : <span className={styles.dim}>—</span>
                  )}
                </td>
                <td>
                  <label className={styles.toggle}>
                    <input
                      type="checkbox"
                      checked={u.is_admin}
                      onChange={(e) => handleSave(u.id, { is_admin: e.target.checked })}
                    />
                  </label>
                </td>
                <td>{new Date(u.created_at).toLocaleDateString('ko-KR')}</td>
                <td>{won(u.total_paid)}</td>
                <td>
                  <button className={styles.linkBtn} onClick={() => setEditing(editing === u.id ? null : u.id)}>
                    {editing === u.id ? '닫기' : '수정'}
                  </button>
                  <button className={styles.dangerBtn} onClick={() => handleDelete(u.id, u.email)}>삭제</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ── 결제 내역 ── */
function Payments() {
  const [list, setList] = useState([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('')
  const [canceling, setCanceling] = useState(null)

  function load() {
    apiGet(`/payments?${status ? `status=${status}` : ''}`)
      .then((d) => { setList(d.payments); setTotal(d.total) })
      .catch((e) => console.error(e))
  }

  useEffect(() => { load() }, [status])

  async function postCancel(path, p, body) {
    setCanceling(p.id)
    try {
      const res = await fetch(`${API_BASE}/api/payment/${path}`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || '처리 실패')
      load()
    } catch (err) {
      alert(err.message)
    } finally {
      setCanceling(null)
    }
  }

  async function handleCancel(p) {
    const reason = prompt(`${p.user_email} 회원의 ${won(p.amount)} 결제를 취소할까요?\n취소 사유를 입력해주세요`, '관리자 취소')
    if (reason == null) return
    await postCancel(`admin/cancel/${p.id}`, p, { reason })
    alert('취소가 완료됐어요.')
  }

  async function handleApprove(p) {
    if (!confirm(`${p.user_email} 회원의 취소 요청을 승인할까요?\n사유: ${p.cancel_reason || '없음'}`)) return
    await postCancel(`admin/approve-cancel/${p.id}`, p, {})
    alert('취소 승인됐어요.')
  }

  async function handleReject(p) {
    if (!confirm(`${p.user_email} 회원의 취소 요청을 거절할까요?`)) return
    await postCancel(`admin/reject-cancel/${p.id}`, p, {})
    alert('취소 요청을 거절했어요.')
  }

  const statusLabel = {
    paid: '결제 완료', failed: '결제 실패', refunded: '환불',
    cancel_requested: '취소 요청 중',
  }

  const typeLabel = {
    card:   '신용카드',
    simple: '간편결제',
    vbank:  '가상계좌',
    bank:   '계좌이체',
  }

  // 헥토 내부 method 더 상세 표시 (kakao, naver, payco 등 식별)
  const methodLabel = {
    card:    '신용카드',
    corp:    '간편결제',
    kakao:   '카카오페이',
    naver:   '네이버페이',
    payco:   '페이코',
    samsung: '삼성페이',
    vbank:   '가상계좌',
    bank:    '계좌이체',
  }

  return (
    <div>
      <h1 className={styles.pageTitle}>결제 내역 <span className={styles.count}>({fmt(total)}건)</span></h1>

      <div className={styles.filterBar}>
        {['', 'paid', 'cancel_requested', 'failed', 'refunded'].map((s) => (
          <button
            key={s}
            className={`${styles.filterBtn} ${status === s ? styles.filterBtnActive : ''}`}
            onClick={() => setStatus(s)}
          >
            {s === '' ? '전체' : statusLabel[s]}
          </button>
        ))}
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>ID</th>
              <th>회원</th>
              <th>플랜</th>
              <th>금액</th>
              <th>결제 방식</th>
              <th>상태</th>
              <th>주문번호</th>
              <th>결제일</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{p.id}</td>
                <td>{p.user_email || '-'}</td>
                <td>{p.plan}</td>
                <td>{won(p.amount)}</td>
                <td>
                  {p.payment_type ? (
                    <span className={`${styles.typeBadge} ${styles[`type_${p.payment_type}`]}`}>
                      {methodLabel[p.hecto_method] || typeLabel[p.payment_type] || p.payment_type}
                    </span>
                  ) : (
                    <span className={styles.dim}>—</span>
                  )}
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${styles[p.status]}`}>
                    {statusLabel[p.status] || p.status}
                  </span>
                </td>
                <td className={styles.mono}>{p.order_no || '-'}</td>
                <td>{new Date(p.paid_at).toLocaleString('ko-KR')}</td>
                <td>
                  {p.status === 'paid' && (
                    <button
                      className={styles.pillDanger}
                      onClick={() => handleCancel(p)}
                      disabled={canceling === p.id}
                    >
                      {canceling === p.id ? '처리 중...' : '결제 취소'}
                    </button>
                  )}
                  {p.status === 'cancel_requested' && (
                    <div className={styles.actionGroup}>
                      <button
                        className={styles.pillSuccess}
                        onClick={() => handleApprove(p)}
                        disabled={canceling === p.id}
                      >
                        승인
                      </button>
                      <button
                        className={styles.pillDanger}
                        onClick={() => handleReject(p)}
                        disabled={canceling === p.id}
                      >
                        거절
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ── 매출 분석 ── */
function Revenue() {
  const [months, setMonths] = useState([])

  useEffect(() => {
    apiGet('/revenue/monthly').then((d) => setMonths(d.months)).catch(console.error)
  }, [])

  const max = Math.max(1, ...months.map((m) => m.revenue))
  const total = months.reduce((sum, m) => sum + m.revenue, 0)

  return (
    <div>
      <h1 className={styles.pageTitle}>매출 분석</h1>

      <div className={styles.cards} style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
        <div className={styles.card} style={{ borderTopColor: '#4f46e5' }}>
          <div className={styles.cardLabel}>최근 12개월 누적 매출</div>
          <div className={styles.cardValue}>{won(total)}</div>
        </div>
        <div className={styles.card} style={{ borderTopColor: '#10b981' }}>
          <div className={styles.cardLabel}>월 평균 매출</div>
          <div className={styles.cardValue}>
            {won(Math.round(total / Math.max(1, months.length)))}
          </div>
        </div>
      </div>

      <h2 className={styles.sectionTitle}>월별 매출 추이</h2>
      {months.length === 0 ? (
        <p className={styles.empty}>아직 매출 데이터가 없어요</p>
      ) : (
        <div className={styles.chart}>
          {months.map((m) => (
            <div key={m.month} className={styles.bar}>
              <div className={styles.barValue}>{won(m.revenue)}</div>
              <div
                className={styles.barFill}
                style={{ height: `${(m.revenue / max) * 100}%` }}
              />
              <div className={styles.barLabel}>{m.month}</div>
              <div className={styles.barCount}>{fmt(m.count)}건</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── 문의 관리 ── */
function Contacts() {
  const [list, setList] = useState([])
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('')
  const [updating, setUpdating] = useState(null)

  function load() {
    apiGet(`/contacts?${status ? `status=${status}` : ''}`)
      .then((d) => { setList(d.contacts); setTotal(d.total) })
      .catch((e) => console.error(e))
  }

  useEffect(() => { load() }, [status])

  async function updateStatus(id, next) {
    setUpdating(id)
    try {
      await apiPatch(`/contacts/${id}`, { status: next })
      load()
    } catch (err) {
      alert(err.message)
    } finally {
      setUpdating(null)
    }
  }

  const statusLabel = { new: '신규', replied: '답변 완료', closed: '종료' }

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>문의 관리</h1>
        <div className={styles.filters}>
          {['', 'new', 'replied', 'closed'].map((s) => (
            <button
              key={s || 'all'}
              className={`${styles.filterBtn} ${status === s ? styles.filterBtnActive : ''}`}
              onClick={() => setStatus(s)}
            >
              {s ? statusLabel[s] : '전체'}
            </button>
          ))}
        </div>
      </div>

      <p className={styles.totalLabel}>총 {fmt(total)}건</p>

      {list.length === 0 ? (
        <p className={styles.empty}>접수된 문의가 없어요</p>
      ) : (
        <div className={styles.contactList}>
          {list.map((c) => (
            <div key={c.id} className={styles.contactCard}>
              <div className={styles.contactHead}>
                <div>
                  <div className={styles.contactName}>{c.name}</div>
                  <div className={styles.contactEmail}>
                    <a href={`mailto:${c.email}`}>{c.email}</a>
                    {c.user_id && <span className={styles.memberTag}>회원</span>}
                  </div>
                </div>
                <div className={styles.contactMeta}>
                  <span className={`${styles.statusBadge} ${styles[`contact_${c.status}`] || ''}`}>
                    {statusLabel[c.status] || c.status}
                  </span>
                  <span className={styles.contactDate}>
                    {new Date(c.created_at).toLocaleString('ko-KR')}
                  </span>
                </div>
              </div>
              <p className={styles.contactMessage}>{c.message}</p>
              <div className={styles.actionGroup}>
                {c.status !== 'replied' && (
                  <button
                    className={styles.pillSuccess}
                    onClick={() => updateStatus(c.id, 'replied')}
                    disabled={updating === c.id}
                  >
                    답변 완료로
                  </button>
                )}
                {c.status !== 'closed' && (
                  <button
                    className={styles.pillDanger}
                    onClick={() => updateStatus(c.id, 'closed')}
                    disabled={updating === c.id}
                  >
                    종료
                  </button>
                )}
                {c.status !== 'new' && (
                  <button
                    className={styles.pillNeutral}
                    onClick={() => updateStatus(c.id, 'new')}
                    disabled={updating === c.id}
                  >
                    신규로 되돌리기
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── FAQ 관리 ── */
function Faqs() {
  const [list, setList] = useState([])
  const [editing, setEditing] = useState(null) // null | 'new' | {id, ...}
  const [busy, setBusy] = useState(false)

  function load() {
    apiGet('/faqs').then((d) => setList(d.faqs)).catch((e) => alert(e.message))
  }
  useEffect(() => { load() }, [])

  async function handleSave(form) {
    setBusy(true)
    try {
      if (editing === 'new') {
        await apiPost('/faqs', form)
      } else {
        await apiPatch(`/faqs/${editing.id}`, form)
      }
      setEditing(null)
      load()
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(faq) {
    if (!confirm(`"${faq.question}" 항목을 삭제할까요?`)) return
    try {
      await apiDelete(`/faqs/${faq.id}`)
      load()
    } catch (err) {
      alert(err.message)
    }
  }

  async function togglePublish(faq) {
    try {
      await apiPatch(`/faqs/${faq.id}`, { is_published: !faq.is_published })
      load()
    } catch (err) {
      alert(err.message)
    }
  }

  async function moveOrder(faq, delta) {
    const idx = list.findIndex((f) => f.id === faq.id)
    const target = list[idx + delta]
    if (!target) return
    try {
      await Promise.all([
        apiPatch(`/faqs/${faq.id}`,    { sort_order: target.sort_order }),
        apiPatch(`/faqs/${target.id}`, { sort_order: faq.sort_order }),
      ])
      load()
    } catch (err) {
      alert(err.message)
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>FAQ 관리</h1>
        <button className={styles.primaryBtn} onClick={() => setEditing('new')}>
          + 새 FAQ 추가
        </button>
      </div>

      <p className={styles.totalLabel}>총 {fmt(list.length)}건</p>

      {list.length === 0 ? (
        <p className={styles.empty}>등록된 FAQ가 없어요</p>
      ) : (
        <div className={styles.contactList}>
          {list.map((f, i) => (
            <div key={f.id} className={styles.contactCard}>
              <div className={styles.contactHead}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className={styles.faqOrder}>#{f.sort_order}</div>
                  <div className={styles.contactName}>{f.question}</div>
                </div>
                <div className={styles.contactMeta}>
                  <span className={`${styles.statusBadge} ${f.is_published ? styles.contact_replied : styles.contact_closed}`}>
                    {f.is_published ? '공개' : '비공개'}
                  </span>
                </div>
              </div>
              <p className={styles.contactMessage}>{f.answer}</p>
              <div className={styles.actionGroup}>
                <button
                  className={styles.pillNeutral}
                  onClick={() => moveOrder(f, -1)}
                  disabled={i === 0}
                >↑ 위로</button>
                <button
                  className={styles.pillNeutral}
                  onClick={() => moveOrder(f, 1)}
                  disabled={i === list.length - 1}
                >↓ 아래로</button>
                <button className={styles.pillNeutral} onClick={() => togglePublish(f)}>
                  {f.is_published ? '비공개로' : '공개로'}
                </button>
                <button className={styles.pillSuccess} onClick={() => setEditing(f)}>수정</button>
                <button className={styles.pillDanger} onClick={() => handleDelete(f)}>삭제</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <FaqEditModal
          faq={editing === 'new' ? null : editing}
          busy={busy}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function FaqEditModal({ faq, busy, onSave, onClose }) {
  const [question, setQuestion] = useState(faq?.question || '')
  const [answer, setAnswer]     = useState(faq?.answer || '')
  const [isPublished, setIsPublished] = useState(faq?.is_published ?? true)

  function submit(e) {
    e.preventDefault()
    if (!question.trim() || !answer.trim()) {
      alert('질문과 답변을 입력해주세요.')
      return
    }
    onSave({
      question: question.trim(),
      answer: answer.trim(),
      is_published: isPublished,
    })
  }

  return (
    <div className={styles.modalOverlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modalBox}>
        <button className={styles.modalClose} onClick={onClose} aria-label="닫기">✕</button>
        <h2 className={styles.modalTitle}>{faq ? 'FAQ 수정' : '새 FAQ 추가'}</h2>
        <form onSubmit={submit} className={styles.modalForm}>
          <label className={styles.modalLabel}>질문</label>
          <input
            className={styles.modalInput}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="궁금한 점을 입력해주세요"
            autoFocus
            required
          />

          <label className={styles.modalLabel}>답변</label>
          <textarea
            className={styles.modalTextarea}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="답변 내용을 입력해주세요"
            rows={8}
            required
          />

          <label className={styles.modalCheck}>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
            <span>공개 (사이트 FAQ에 노출)</span>
          </label>

          <div className={styles.modalActions}>
            <button type="button" className={styles.pillNeutral} onClick={onClose}>취소</button>
            <button type="submit" className={styles.primaryBtn} disabled={busy}>
              {busy ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ── SEO 관리 ── */
const SEO_FIELDS = [
  { key: 'site_title',          label: '사이트 제목 (title)',          type: 'text',     hint: '브라우저 탭과 검색결과에 표시되는 제목' },
  { key: 'description',         label: '메타 설명 (description)',       type: 'textarea', hint: '검색결과 본문에 노출. 150자 내외 권장' },
  { key: 'keywords',            label: '키워드 (keywords)',             type: 'text',     hint: '쉼표로 구분. 네이버 일부 활용, 구글은 무시' },
  { key: 'canonical_url',       label: 'Canonical URL',                 type: 'text',     hint: '대표 URL. 예: https://illi-dab.kr/' },
  { key: 'og_title',            label: 'OG 제목',                       type: 'text',     hint: '카톡·페북 공유 시 제목 (미지정 시 site_title 사용)' },
  { key: 'og_description',      label: 'OG 설명',                       type: 'textarea', hint: '공유 시 설명문 (미지정 시 description 사용)' },
  { key: 'og_image_url',        label: 'OG 이미지 URL',                 type: 'text',     hint: '공유 시 미리보기 이미지. 1200×630 권장' },
  { key: 'robots',              label: 'robots 메타',                   type: 'text',     hint: '예: index, follow / noindex, nofollow' },
  { key: 'google_verification', label: 'Google Search Console 인증',    type: 'text',     hint: 'google-site-verification 메타 코드' },
  { key: 'naver_verification',  label: '네이버 서치어드바이저 인증',     type: 'text',     hint: 'naver-site-verification 메타 코드' },
]

function Seo() {
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [isError, setIsError] = useState(false)

  useEffect(() => {
    apiGet('/seo').then((d) => setForm(d.seo || {})).catch((e) => alert(e.message))
  }, [])

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSave() {
    setSaving(true)
    setMsg('')
    try {
      const payload = {}
      for (const { key } of SEO_FIELDS) {
        payload[key] = form[key] ?? ''
      }
      await apiPut('/seo', payload)
      setIsError(false)
      setMsg('저장됐어요. 페이지를 새로고침하면 반영돼요.')
    } catch (err) {
      setIsError(true)
      setMsg(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (!form) return <p className={styles.empty}>불러오는 중...</p>

  return (
    <div>
      <h1 className={styles.pageTitle}>SEO 관리</h1>
      <p className={styles.totalLabel}>
        검색엔진 노출용 메타 정보를 관리해요. 변경 후 사이트를 새로고침하면 적용돼요.
      </p>

      <div className={styles.seoForm}>
        {SEO_FIELDS.map((f) => (
          <div key={f.key} className={styles.seoField}>
            <label className={styles.seoLabel}>{f.label}</label>
            {f.type === 'textarea' ? (
              <textarea
                className={styles.modalTextarea}
                rows={3}
                value={form[f.key] || ''}
                onChange={(e) => update(f.key, e.target.value)}
              />
            ) : (
              <input
                className={styles.modalInput}
                type="text"
                value={form[f.key] || ''}
                onChange={(e) => update(f.key, e.target.value)}
              />
            )}
            <p className={styles.seoHint}>{f.hint}</p>
          </div>
        ))}
      </div>

      {msg && (
        <p className={isError ? styles.seoError : styles.seoSuccess}>{msg}</p>
      )}

      <div className={styles.seoActions}>
        <button className={styles.primaryBtn} onClick={handleSave} disabled={saving}>
          {saving ? '저장 중...' : '저장하기'}
        </button>
      </div>
    </div>
  )
}
