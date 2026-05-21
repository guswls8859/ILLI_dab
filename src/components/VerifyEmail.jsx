import { useEffect } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import styles from '../styles/components/VerifyEmail.module.css'

const MESSAGES = {
  success:  { icon: '✓',  title: '이메일 인증 완료', desc: '인증이 완료됐어요. 이제 모든 서비스를 이용할 수 있어요.', tone: 'success' },
  expired:  { icon: '⏱',  title: '링크가 만료됐어요', desc: '인증 링크는 24시간 동안만 유효해요. 마이페이지에서 다시 발송해주세요.', tone: 'warn' },
  invalid:  { icon: '✕',  title: '유효하지 않은 링크', desc: '이미 사용했거나 잘못된 링크예요. 마이페이지에서 새 인증 메일을 받아주세요.', tone: 'fail' },
  error:    { icon: '⚠',  title: '오류가 발생했어요', desc: '잠시 후 다시 시도해주세요.', tone: 'fail' },
}

export default function VerifyEmail({ onRefreshUser }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const status = params.get('status') || 'invalid'
  const info = MESSAGES[status] || MESSAGES.invalid

  // 성공 시 로컬 user 갱신
  useEffect(() => {
    if (status === 'success') {
      const stored = JSON.parse(localStorage.getItem('user') || 'null')
      if (stored) {
        const updated = { ...stored, email_verified: true }
        localStorage.setItem('user', JSON.stringify(updated))
        onRefreshUser?.(updated)
      }
    }
  }, [status])

  return (
    <div className={styles.page}>
      <div className={`${styles.card} ${styles[info.tone]}`}>
        <div className={styles.icon}>{info.icon}</div>
        <h1 className={styles.title}>{info.title}</h1>
        <p className={styles.desc}>{info.desc}</p>
        <div className={styles.actions}>
          <button className={styles.btn} onClick={() => navigate('/')}>홈으로</button>
          <button className={styles.btnSecondary} onClick={() => navigate('/mypage')}>마이페이지</button>
        </div>
      </div>
    </div>
  )
}
