import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from '../styles/components/Navbar.module.css'

export default function Navbar({ onEstimate, onLogin, onSignup, onContact, user, onLogout }) {
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <nav className={`${styles.nav} ${scrolled ? styles.scrolled : ''}`}>
      <div className={styles.inner}>
        <button className={styles.logo} onClick={() => navigate('/')}>일리답</button>
        <div className={styles.links}>
          <a href="/#features" onClick={(e) => { e.preventDefault(); navigate('/'); setTimeout(() => document.querySelector('#features')?.scrollIntoView({ behavior: 'smooth' }), 50) }}>서비스</a>
          <a href="/#pricing"  onClick={(e) => { e.preventDefault(); navigate('/'); setTimeout(() => document.querySelector('#pricing')?.scrollIntoView({ behavior: 'smooth' }), 50) }}>요금제</a>
          <a href="#" onClick={(e) => { e.preventDefault(); onContact?.() }}>문의</a>
        </div>
        <div className={styles.actions}>
          {user ? (
            <>
              {user.is_admin && (
                <button className={styles.adminBtn} onClick={() => navigate('/admin')}>
                  관리자
                </button>
              )}
              <button className={styles.myPageBtn} onClick={() => navigate('/mypage')}>
                <span className={styles.userIcon}>👤</span>
                {user.plan
                  ? <span className={styles.planBadge}>{user.plan}</span>
                  : <span className={styles.noPlan}>플랜 없음</span>
                }
              </button>
              <button className={styles.loginBtn} onClick={onLogout}>로그아웃</button>
            </>
          ) : (
            <>
              <button className={styles.loginBtn} onClick={onLogin}>로그인</button>
              <button className={styles.signupBtn} onClick={onSignup}>회원가입</button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
