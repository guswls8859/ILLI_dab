import { useState } from 'react'
import { API_BASE } from '../lib/api'
import styles from '../styles/components/ContactModal.module.css'

export default function ContactModal({ onClose, user }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(user?.email || '')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    setError('')

    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('이름, 이메일, 내용을 모두 입력해주세요.')
      return
    }

    setLoading(true)
    try {
      const headers = { 'Content-Type': 'application/json' }
      const token = localStorage.getItem('token')
      if (token) headers.Authorization = `Bearer ${token}`

      const res = await fetch(`${API_BASE}/api/contact`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ name: name.trim(), email: email.trim(), message: message.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '문의 전송에 실패했어요.')
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>

        {done ? (
          <div className={styles.done}>
            <div className={styles.doneIcon}>✓</div>
            <h2 className={styles.title}>문의가 접수됐어요</h2>
            <p className={styles.desc}>빠르게 검토 후 입력하신 이메일로 답변드릴게요.</p>
            <button className={styles.submitBtn} onClick={onClose}>닫기</button>
          </div>
        ) : (
          <>
            <h2 className={styles.title}>문의하기</h2>
            <p className={styles.desc}>궁금한 점이나 상담이 필요하면 알려주세요. 영업일 기준 1~2일 내 답변드릴게요.</p>

            <form onSubmit={handleSubmit} className={styles.form}>
              <label className={styles.field}>
                <span className={styles.label}>이름</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="홍길동"
                  maxLength={100}
                  required
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>이메일</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hello@example.com"
                  maxLength={200}
                  required
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>문의 내용</span>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="어떤 점이 궁금하신가요?"
                  rows={6}
                  maxLength={5000}
                  required
                />
              </label>

              {error && <p className={styles.error}>{error}</p>}

              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {loading ? '전송 중...' : '문의 보내기'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
