import { useState } from 'react'
import { API_BASE } from '../lib/api'
import styles from '../styles/components/FindAccountModal.module.css'

export default function FindAccountModal({ onClose }) {
  const [tab, setTab] = useState('id')

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>

        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${tab === 'id' ? styles.tabActive : ''}`}
            onClick={() => setTab('id')}
          >
            아이디 찾기
          </button>
          <button
            className={`${styles.tab} ${tab === 'pw' ? styles.tabActive : ''}`}
            onClick={() => setTab('pw')}
          >
            비밀번호 찾기
          </button>
        </div>

        {tab === 'id' ? <FindIdForm /> : <ResetPasswordRequest />}
      </div>
    </div>
  )
}

function FindIdForm() {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [accounts, setAccounts] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim() || loading) return
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/api/auth/find-id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '조회 실패')
      setAccounts(data.accounts || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (accounts !== null) {
    return (
      <div>
        <p className={styles.desc}>아래 이메일로 가입되어 있어요.</p>
        <ul className={styles.accountList}>
          {accounts.map((a, i) => (
            <li key={i} className={styles.accountItem}>
              <span className={styles.accountEmail}>{a.email}</span>
              <span className={styles.accountDate}>
                {new Date(a.createdAt).toLocaleDateString('ko-KR')} 가입
              </span>
            </li>
          ))}
        </ul>
        <p className={styles.hint}>
          보안을 위해 이메일 일부를 가렸어요. 전체 이메일이 기억나지 않는다면 비밀번호 찾기를 이용해주세요.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className={styles.desc}>가입 시 입력한 이름으로 이메일을 조회해드릴게요.</p>
      <label className={styles.label}>이름</label>
      <input
        className={styles.input}
        type="text"
        placeholder="홍길동"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={100}
        autoFocus
        required
      />
      {error && <p className={styles.error}>{error}</p>}
      <button type="submit" className={styles.submitBtn} disabled={loading}>
        {loading ? '조회 중...' : '아이디 찾기'}
      </button>
    </form>
  )
}

function ResetPasswordRequest() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!email.trim() || loading) return
    setError('')
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/api/auth/request-password-reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '요청 실패')
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div className={styles.done}>
        <div className={styles.doneIcon}>📧</div>
        <p className={styles.descCenter}>
          입력하신 이메일로<br />재설정 링크를 보내드렸어요.
        </p>
        <p className={styles.hint}>
          링크는 1시간 동안 유효해요. 메일이 오지 않으면 스팸함도 확인해주세요.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className={styles.desc}>가입한 이메일로 비밀번호 재설정 링크를 보내드려요.</p>
      <label className={styles.label}>이메일</label>
      <input
        className={styles.input}
        type="email"
        placeholder="hello@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoFocus
        required
      />
      {error && <p className={styles.error}>{error}</p>}
      <button type="submit" className={styles.submitBtn} disabled={loading}>
        {loading ? '전송 중...' : '재설정 메일 받기'}
      </button>
    </form>
  )
}
