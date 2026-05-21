import { useState } from 'react'
import styles from '../styles/components/PaymentMethodModal.module.css'

const METHODS = [
  {
    key: 'card',
    label: '신용·체크카드',
    desc: '국내 모든 카드 사용 가능',
    icon: '💳',
  },
  {
    key: 'bank',
    label: '계좌이체',
    desc: '본인 명의 계좌에서 즉시 이체',
    icon: '🏦',
  },
]

export default function PaymentMethodModal({ onClose, onSelect, planLabel, amount }) {
  const [selected, setSelected] = useState('card')

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>
        <h2 className={styles.title}>결제 수단 선택</h2>
        {planLabel && (
          <p className={styles.desc}>
            <strong>{planLabel}</strong>
            {amount != null && ` · ${amount.toLocaleString('ko-KR')}원`}
          </p>
        )}

        <div className={styles.methods}>
          {METHODS.map((m) => (
            <button
              key={m.key}
              className={`${styles.method} ${selected === m.key ? styles.methodActive : ''}`}
              onClick={() => setSelected(m.key)}
            >
              <span className={styles.icon}>{m.icon}</span>
              <span className={styles.methodBody}>
                <span className={styles.methodLabel}>{m.label}</span>
                <span className={styles.methodDesc}>{m.desc}</span>
              </span>
            </button>
          ))}
        </div>

        <button
          className={styles.confirmBtn}
          onClick={() => onSelect(selected)}
        >
          {selected === 'card' ? '카드로 결제하기' : '계좌이체로 결제하기'}
        </button>
      </div>
    </div>
  )
}
