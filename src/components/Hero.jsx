import { Fragment, useEffect, useRef, useState } from 'react'
import styles from '../styles/components/Hero.module.css'

const STATS = [
  { value: 2400, suffix: '+',  label: '분석 완료 사이트', format: (n) => n.toLocaleString('ko-KR') },
  { value: 34,   prefix: '평균 ', suffix: '%', label: '비용 절감 효과', format: (n) => String(n) },
  { value: 30,   suffix: '초', label: '견적 분석 시간', format: (n) => String(n) },
]

const DURATION = 1500 // ms

function useCountUp(target, start, duration = DURATION) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!start) return
    let raf
    const startTs = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - startTs) / duration)
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3)
      setN(Math.round(target * eased))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, start, duration])
  return n
}

function Stat({ stat, visible, delay }) {
  const n = useCountUp(stat.value, visible)
  return (
    <div
      className={`${styles.stat} ${visible ? styles.statVisible : ''}`}
      style={{ transitionDelay: `${delay}ms`, animationDelay: `${delay}ms` }}
    >
      <span className={styles.statNum}>
        {stat.prefix || ''}{stat.format(n)}{stat.suffix || ''}
      </span>
      <span className={styles.statLabel}>{stat.label}</span>
    </div>
  )
}

export default function Hero({ onEstimate }) {
  const statsRef = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = statsRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setVisible(true)
            obs.disconnect()
            break
          }
        }
      },
      { threshold: 0.3 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.badge}>클라우드 서버 비용 최적화 플랫폼</div>
        <h1 className={styles.title}>
          서버 비용,<br />
          더 이상 <span className={styles.highlight}>막막하지</span> 않아요
        </h1>
        <p className={styles.desc}>
          URL 하나만 입력하면 트래픽·이미지·리소스를 분석해<br />
          최적의 서버 운영 비용을 바로 예측해드려요.
        </p>
        <div className={styles.actions}>
          <button className={styles.estimateBtn} onClick={onEstimate}>
            예상 견적 확인하기
            <span className={styles.arrow}>→</span>
          </button>
          <button className={styles.learnBtn}>서비스 알아보기</button>
        </div>
        <div className={styles.stats} ref={statsRef}>
          {STATS.map((s, i) => (
            <Fragment key={s.label}>
              {i > 0 && <div className={styles.divider} />}
              <Stat stat={s} visible={visible} delay={i * 120} />
            </Fragment>
          ))}
        </div>
      </div>
      <div className={styles.bgGradient} />
    </section>
  )
}
