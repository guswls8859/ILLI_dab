import { useState } from 'react'
import { API_BASE } from '../lib/api'
import styles from '../styles/components/PlanSelect.module.css'

const PLANS = [
  { key: '스탠다드',     spec: '2vCPU · 2GB RAM',  price: 43560  },
  { key: '프로',         spec: '2vCPU · 4GB RAM',  price: 74250  },
  { key: '엔터프라이즈', spec: '4vCPU · 4GB RAM',  price: 128700 },
]

async function apiSelectPlan(plan) {
  const token = localStorage.getItem('token')
  const res = await fetch(`${API_BASE}/api/auth/plan`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ plan }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}

export default function PlanSelect({ onClose, onDone }) {
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm() {
    if (!selected) return
    setLoading(true)
    setError('')
    try {
      await apiSelectPlan(selected)
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      user.plan = selected
      localStorage.setItem('user', JSON.stringify(user))
      onDone(selected)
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
        <h2 className={styles.title}>플랜 선택</h2>
        <p className={styles.desc}>서비스 규모에 맞는 플랜을 선택해주세요</p>

        <div className={styles.plans}>
          {PLANS.map((plan) => (
            <button
              key={plan.key}
              className={`${styles.plan} ${selected === plan.key ? styles.planActive : ''}`}
              onClick={() => setSelected(plan.key)}
            >
              <div className={styles.planName}>{plan.key}</div>
              <div className={styles.planSpec}>{plan.spec}</div>
              <div className={styles.planPrice}>
                {plan.price.toLocaleString('ko-KR')}원<span>/월</span>
              </div>
            </button>
          ))}
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <button
          className={styles.confirmBtn}
          onClick={handleConfirm}
          disabled={!selected || loading}
        >
          {loading ? '처리 중...' : '선택 완료'}
        </button>
      </div>
    </div>
  )
}
