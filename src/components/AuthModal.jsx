import { useState } from 'react'
import { API_BASE } from '../lib/api'
import styles from '../styles/components/AuthModal.module.css'
import PrivacyModal from './PrivacyModal'
import FindAccountModal from './FindAccountModal'

async function apiSignup(name, email, password, marketingAgreed) {
  const res = await fetch(`${API_BASE}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, marketingAgreed }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

async function apiLogin(email, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

const TERMS = [
  { key: 'all',       label: '전체 동의',                          required: null,  bold: true },
  { key: 'service',   label: '[필수] 이용약관 동의',                required: true,  doc: 'service' },
  { key: 'privacy',   label: '[필수] 개인정보 수집·이용 동의',      required: true,  doc: 'privacy' },
  { key: 'age',       label: '[필수] 만 14세 이상입니다',           required: true,  doc: null },
  { key: 'marketing', label: '[선택] 마케팅 정보 수신 동의',        required: false, doc: 'marketing' },
]

export default function AuthModal({ onClose, onSuccess }) {
  const [mode, setMode]       = useState('signup')
  const [name, setName]       = useState('')
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]     = useState('')
  const [loading, setLoading] = useState(false)
  const [agreed, setAgreed]   = useState({ service: false, privacy: false, age: false, marketing: false })
  const [privacyDoc, setPrivacyDoc] = useState(null) // 'service' | 'privacy' | 'marketing'
  const [showFindAccount, setShowFindAccount] = useState(false)

  const allRequired = agreed.service && agreed.privacy && agreed.age
  const allChecked  = allRequired && agreed.marketing

  function toggleAll() {
    const next = !allChecked
    setAgreed({ service: next, privacy: next, age: next, marketing: next })
  }

  function toggle(key) {ㄱ
    if (key === 'all') { toggleAll(); return }
    setAgreed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const [signupSuccessEmail, setSignupSuccessEmail] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (mode === 'signup' && !allRequired) {
      setError('필수 항목에 모두 동의해주세요.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const data = mode === 'signup'
        ? await apiSignup(name, email, password, agreed.marketing)
        : await apiLogin(email, password)
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))

      // 회원가입 + 이메일 인증 필요 → 안내 화면
      if (mode === 'signup' && data.needsVerification) {
        setSignupSuccessEmail(email)
        return
      }
      onSuccess(data.user)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (signupSuccessEmail) {
    return (
      <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className={styles.modal}>
          <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%', background: '#ede9fe',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px', fontSize: 32,
            }}>📧</div>
            <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 12px' }}>
              인증 메일을 발송했어요
            </h2>
            <p style={{ fontSize: 14, color: '#555', lineHeight: 1.7, margin: '0 0 24px' }}>
              <strong>{signupSuccessEmail}</strong>로<br />
              인증 메일을 보냈어요.<br />
              메일의 인증 링크를 클릭해주세요.
            </p>
            <p style={{ fontSize: 12, color: '#888', margin: '0 0 24px' }}>
              메일이 오지 않으면 스팸함을 확인해주세요.<br />
              마이페이지에서 인증 메일을 다시 받을 수 있어요.
            </p>
            <button
              className={styles.submitBtn}
              onClick={() => {
                const stored = JSON.parse(localStorage.getItem('user') || 'null')
                if (stored) onSuccess(stored)
                else onClose()
              }}
              style={{ marginTop: 0 }}
            >
              확인
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className={styles.modal}>
          <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>

          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${mode === 'signup' ? styles.tabActive : ''}`}
              onClick={() => { setMode('signup'); setError('') }}
            >
              회원가입
            </button>
            <button
              className={`${styles.tab} ${mode === 'login' ? styles.tabActive : ''}`}
              onClick={() => { setMode('login'); setError('') }}
            >
              로그인
            </button>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            {mode === 'signup' && (
              <>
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
              </>
            )}

            <label className={styles.label}>이메일</label>
            <input
              className={styles.input}
              type="email"
              placeholder="hello@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus={mode !== 'signup'}
              required
            />

            <label className={styles.label}>비밀번호</label>
            <input
              className={styles.input}
              type="password"
              placeholder={mode === 'signup' ? '8자 이상 입력해주세요' : '비밀번호 입력'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {mode === 'signup' && (
              <div className={styles.terms}>
                {TERMS.map((term) => {
                  const checked = term.key === 'all' ? allChecked : agreed[term.key]
                  return (
                    <div
                      key={term.key}
                      className={`${styles.termRow} ${term.key === 'all' ? styles.termAll : ''}`}
                    >
                      <label className={styles.termLabel}>
                        <input
                          type="checkbox"
                          className={styles.checkbox}
                          checked={checked}
                          onChange={() => toggle(term.key)}
                        />
                        <span className={term.bold ? styles.termBold : styles.termText}>
                          {term.label}
                        </span>
                      </label>
                      {term.doc && (
                        <button
                          type="button"
                          className={styles.viewBtn}
                          onClick={() => setPrivacyDoc(term.doc)}
                        >
                          보기
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {error && <p className={styles.error}>{error}</p>}

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? '처리 중...' : mode === 'signup' ? '가입하기' : '로그인'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                className={styles.findLink}
                onClick={() => setShowFindAccount(true)}
              >
                아이디 / 비밀번호를 잊으셨나요?
              </button>
            )}
          </form>
        </div>
      </div>

      {privacyDoc && (
        <PrivacyModal type={privacyDoc} onClose={() => setPrivacyDoc(null)} />
      )}
      {showFindAccount && (
        <FindAccountModal onClose={() => setShowFindAccount(false)} />
      )}
    </>
  )
}
