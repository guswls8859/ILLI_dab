import { useState } from 'react'
import { API_BASE } from '../lib/api'
import { useNavigate, useSearchParams } from 'react-router-dom'
import styles from '../styles/components/ResetPassword.module.css'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') || ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [done, setDone]         = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    setError('')

    if (!token) {
      setError('잘못된 접근이에요. 메일의 링크를 다시 클릭해주세요.')
      return
    }
    if (password.length < 8) {
      setError('비밀번호는 8자 이상이어야 해요.')
      return
    }
    if (password !== confirm) {
      setError('비밀번호가 일치하지 않아요.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '재설정 실패')
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        {done ? (
          <div className={styles.done}>
            <div className={styles.icon}>✓</div>
            <h1 className={styles.title}>비밀번호가 변경됐어요</h1>
            <p className={styles.desc}>새 비밀번호로 로그인해주세요.</p>
            <button className={styles.submitBtn} onClick={() => navigate('/')}>
              메인으로 돌아가기
            </button>
          </div>
        ) : (
          <>
            <h1 className={styles.title}>비밀번호 재설정</h1>
            <p className={styles.desc}>새로 사용할 비밀번호를 입력해주세요.</p>

            <form onSubmit={handleSubmit}>
              <label className={styles.label}>새 비밀번호</label>
              <input
                className={styles.input}
                type="password"
                placeholder="8자 이상 입력해주세요"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
              />

              <label className={styles.label}>새 비밀번호 확인</label>
              <input
                className={styles.input}
                type="password"
                placeholder="다시 한 번 입력해주세요"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />

              {error && <p className={styles.error}>{error}</p>}

              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {loading ? '변경 중...' : '비밀번호 변경'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
