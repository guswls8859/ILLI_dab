import styles from '../styles/components/Pricing.module.css'

const plans = [
  {
    name: '무료',
    price: '0원',
    period: '',
    desc: '소규모 사이트 분석에 딱 맞아요',
    features: [
      'URL 분석 월 3회',
      '기본 비용 예측 리포트',
      '이메일 견적 전송',
    ],
    cta: '무료로 시작',
    highlight: false,
  },
  {
    name: '프로',
    price: '74,300원',
    period: '/ 월',
    desc: '성장하는 서비스를 위한 완전한 분석',
    features: [
      'URL 분석 무제한',
      '상세 비용 최적화 리포트',
      'AWS·GCP·Azure 비교',
      '트래픽 시뮬레이션',
      '우선 이메일 지원',
    ],
    cta: '프로 시작하기',
    highlight: true,
  },
  {
    name: '엔터프라이즈',
    price: '문의',
    period: '',
    desc: '대규모 인프라 맞춤 컨설팅',
    features: [
      '맞춤형 인프라 분석',
      '전담 서버 매니저',
      '월간 비용 모니터링',
      '24/7 기술 지원',
      'SLA 보장',
    ],
    cta: '상담 신청',
    highlight: false,
  },
]

export default function Pricing({ onEstimate, onPlanStart, onEnterprise, onCustomize }) {
  return (
    <section className={styles.section} id="pricing">
      <div className={styles.inner}>
        <div className={styles.header}>
          <div className={styles.badge}>요금제</div>
          <h2 className={styles.title}>
            내 서비스에 맞는<br />
            플랜을 선택하세요
          </h2>
        </div>
        <div className={styles.grid}>
          {plans.map((plan, i) => (
            <div
              className={`${styles.card} ${plan.highlight ? styles.highlighted : ''}`}
              key={i}
            >
              {plan.highlight && (
                <div className={styles.popularBadge}>가장 인기</div>
              )}
              <div className={styles.planName}>{plan.name}</div>
              <div className={styles.priceRow}>
                <span className={styles.price}>{plan.price}</span>
                {plan.period && (
                  <span className={styles.period}>{plan.period}</span>
                )}
              </div>
              <p className={styles.planDesc}>{plan.desc}</p>
              <ul className={styles.featureList}>
                {plan.features.map((f, j) => (
                  <li key={j}>
                    <span className={styles.check}>✓</span>
                    {f}
                  </li>
                ))}
              </ul>
              <button
                className={`${styles.planBtn} ${plan.highlight ? styles.planBtnHighlight : ''}`}
                onClick={() => {
                  if (plan.name === '무료') onEstimate?.()
                  else if (plan.name === '프로') onPlanStart?.('프로')
                  else if (plan.name === '엔터프라이즈') onEnterprise?.()
                }}
              >
                {plan.name === '엔터프라이즈' ? '옵션 구성하기' : plan.cta}
              </button>
              {plan.name === '프로' && (
                <button
                  className={styles.customizeLink}
                  onClick={() => onCustomize?.('프로')}
                  type="button"
                >
                  세부 옵션 조정 →
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
