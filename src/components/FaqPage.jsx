import { useEffect, useState } from 'react'
import { API_BASE } from '../lib/api'
import styles from '../styles/components/FaqPage.module.css'

export default function FaqPage() {
  const [faqs, setFaqs] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${API_BASE}/api/faqs`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setFaqs(d.faqs || [])
      })
      .catch((e) => setError(e.message))
  }, [])

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.badge}>FAQ</div>
          <h1 className={styles.title}>자주 묻는 질문</h1>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        {faqs === null ? (
          <p className={styles.empty}>불러오는 중...</p>
        ) : faqs.length === 0 ? (
          <p className={styles.empty}>등록된 질문이 없어요.</p>
        ) : (
          <div className={styles.list}>
            {faqs.map((f) => (
              <article key={f.id} className={styles.item}>
                <h2 className={styles.question}>{f.question}</h2>
                <p className={styles.answer}>{f.answer}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
