import styles from '../styles/components/Features.module.css'

const features = [
  {
    icon: '🔍',
    title: 'URL 하나로 전체 분석',
    desc: '사이트 URL만 입력하면 페이지 수, 이미지 용량, 스크립트 크기, API 호출 패턴을 자동으로 스캔해요.',
  },
  {
    icon: '📊',
    title: '트래픽 기반 비용 예측',
    desc: '현재 또는 목표 트래픽을 입력하면 AWS, GCP, Azure 기준으로 월 운영비를 계산해 비교해드려요.',
  },
  {
    icon: '⚡',
    title: '최적화 제안',
    desc: '이미지 압축, CDN 도입, 캐싱 전략 등 비용을 낮출 수 있는 구체적인 방법을 제안해드려요.',
  },
  {
    icon: '💳',
    title: '관리형 서버 플랜',
    desc: '예산에 맞는 서버를 직접 구성하고 모니터링까지 맡겨보세요. 운영 걱정은 저희가 할게요.',
  },
]

export default function Features() {
  return (
    <section className={styles.section} id="features">
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.badge}>핵심 기능</div>
          <h2 className={styles.title}>
            복잡한 서버 비용 계산,<br />
            이제 자동으로
          </h2>
          <p className={styles.desc}>
            기술을 몰라도 괜찮아요. URL 입력 하나로 시작하세요.
          </p>
        </div>
        <div className={styles.grid}>
          {features.map((f, i) => (
            <div className={styles.card} key={i}>
              <div className={styles.icon}>{f.icon}</div>
              <h3 className={styles.cardTitle}>{f.title}</h3>
              <p className={styles.cardDesc}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
