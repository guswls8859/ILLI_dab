import { useState } from 'react'
import { API_BASE } from '../lib/api'
import styles from '../styles/components/EstimateModal.module.css'

const CLOUD_PROVIDERS = {
  illidab: { name: '일리답' },
  aws: { name: 'AWS' },
  gcp: { name: 'GCP' },
  azure: { name: 'Azure' },
}

const ILLIDAB_PLANS = [
  { label: '스타터',       spec: '1vCPU · 1GB RAM',  price: 20700  },  // 원가 19,800 · 마진 5%
  { label: '베이직',       spec: '1vCPU · 2GB RAM',  price: 31100  },  // 원가 29,700 · 마진 5%
  { label: '스탠다드',     spec: '2vCPU · 2GB RAM',  price: 43500  },  // 원가 39,600 · 마진 10%
  { label: '프로',         spec: '2vCPU · 4GB RAM',  price: 74300  },  // 원가 59,400 · 마진 25%
  { label: '엔터프라이즈', spec: '4vCPU · 4GB RAM',  price: 128700 },  // 원가 99,000 · 마진 30%
]

// 분석 결과 → 필요한 서버 티어
// 0: 스타터 (1vCPU·1GB)  1: 베이직 (1vCPU·2GB)  2: 스탠다드 (2vCPU·2GB)
// 3: 프로 (2vCPU·4GB)    4: 엔터프라이즈 (4vCPU·4GB)
function recommendTier(analysis) {
  const { monthlyPageViews, monthlyBandwidthGB, avgPageSizeKB, jsKB } = analysis
  const heavy = avgPageSizeKB > 500 || jsKB > 800
  if (monthlyPageViews > 500000 || monthlyBandwidthGB > 200) return 4
  if (monthlyPageViews > 200000 || monthlyBandwidthGB > 100) return 3
  if (monthlyPageViews > 100000 || monthlyBandwidthGB > 50 || heavy) return 2
  return 2  // 최소 2vCPU · 2GB
}

// 클라우드 서버 스펙별 월 비용 (KRW, 서울 리전 기준, 환율 1,450원/USD)
// 티어 0: 1vCPU·1GB  1: 1vCPU·2GB  2: 2vCPU·2GB  3: 2vCPU·4GB  4: 4vCPU·4GB
const CLOUD_SERVER_COST = {
  aws:   [13000, 26000, 52000, 104000, 208000], // t3.micro / t3.small / t3.medium / t3.large / t3.xlarge (ap-northeast-2)
  gcp:   [11000, 22000, 44000, 88000,  175000], // e2-micro / e2-small / e2-medium / e2-standard-2 / e2-standard-4 (asia-northeast3)
  azure: [15000, 30000, 58000, 116000, 232000], // B1s / B1ms / B2s / B2ms / B4ms (Korea Central)
}

// 10원 단위 반올림 (1의 자리 → 10의 자리)
function roundTo10(n) {
  return Math.round(n / 10) * 10
}

function calcMonthlyCost(analysis, provider) {
  const { monthlyBandwidthGB, totalImagesMB } = analysis
  const tier = recommendTier(analysis)

  const serverCost = provider === 'illidab'
    ? ILLIDAB_PLANS[tier].price
    : CLOUD_SERVER_COST[provider][tier]

  const bwRate = { illidab: 90, aws: 124, gcp: 110, azure: 124 }
  const bandwidthCost = roundTo10(monthlyBandwidthGB * bwRate[provider])

  const storageRate = { illidab: 28, aws: 40, gcp: 33, azure: 38 }
  const storageCost = roundTo10((totalImagesMB / 1024) * storageRate[provider])

  return {
    server: serverCost,
    bandwidth: bandwidthCost,
    storage: storageCost,
    tier,
    total: roundTo10(serverCost + bandwidthCost + storageCost),
  }
}

const TRAFFIC_OPTIONS = [
  { label: '1만 미만',  value: 5000,   desc: '소규모 / 초기 서비스' },
  { label: '1만~5만',  value: 30000,  desc: '성장 중인 서비스' },
  { label: '5만~20만', value: 120000, desc: '중규모 서비스' },
  { label: '20만 이상', value: 300000, desc: '대규모 서비스' },
]

async function fetchAnalysis(url, monthlyPageViews) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, monthlyPageViews }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || '분석 실패')
  return data
}

export default function EstimateModal({ onClose, onReportCta }) {
  const [url, setUrl] = useState('')
  const [trafficIdx, setTrafficIdx] = useState(null)
  const [step, setStep] = useState('input')
  const [analysis, setAnalysis] = useState(null)
  const [error, setError] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    const trimmed = url.trim()
    if (!trimmed) return
    if (trafficIdx === null) {
      setError('예상 월 방문자 수를 선택해주세요.')
      return
    }

    let normalized = trimmed
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = 'https://' + normalized
    }

    try {
      new URL(normalized)
    } catch {
      setError('올바른 URL 형식을 입력해주세요. 예: https://example.com')
      return
    }

    setError('')
    setStep('loading')

    fetchAnalysis(normalized, TRAFFIC_OPTIONS[trafficIdx].value)
      .then((result) => {
        setAnalysis(result)
        setStep('result')
      })
      .catch((err) => {
        setError(err.message)
        setStep('input')
      })
  }

  function handleReset() {
    setStep('input')
    setUrl('')
    setTrafficIdx(null)
    setAnalysis(null)
  }

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>

        {step === 'input' && (
          <InputStep
            url={url}
            setUrl={setUrl}
            trafficIdx={trafficIdx}
            setTrafficIdx={setTrafficIdx}
            onSubmit={handleSubmit}
            error={error}
          />
        )}
        {step === 'loading' && <LoadingStep url={url} />}
        {step === 'result' && analysis && (
          <ResultStep
            analysis={analysis}
            onReset={handleReset}
            onClose={onClose}
            onReportCta={(ctx) => onReportCta ? onReportCta(ctx) : onClose()}
          />
        )}
      </div>
    </div>
  )
}

function InputStep({ url, setUrl, trafficIdx, setTrafficIdx, onSubmit, error }) {
  return (
    <div className={styles.content}>
      <div className={styles.modalIcon}>🔍</div>
      <h2 className={styles.modalTitle}>예상 서버 비용 확인</h2>
      <p className={styles.modalDesc}>
        URL과 예상 방문자 수를 입력하면<br />
        리소스를 분석해 월 운영비를 예측해드려요.
      </p>
      <form onSubmit={onSubmit} className={styles.form}>
        <div className={styles.inputWrap}>
          <span className={styles.inputIcon}>🌐</span>
          <input
            className={styles.urlInput}
            type="text"
            placeholder="https://yoursite.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoFocus
          />
        </div>

        <div className={styles.trafficLabel}>예상 월 방문자 수</div>
        <div className={styles.trafficGrid}>
          {TRAFFIC_OPTIONS.map((opt, i) => (
            <button
              key={i}
              type="button"
              className={`${styles.trafficBtn} ${trafficIdx === i ? styles.trafficBtnActive : ''}`}
              onClick={() => setTrafficIdx(i)}
            >
              <span className={styles.trafficValue}>{opt.label}</span>
              <span className={styles.trafficDesc}>{opt.desc}</span>
            </button>
          ))}
        </div>

        {error && <p className={styles.error}>{error}</p>}
        <button type="submit" className={styles.analyzeBtn}>
          분석 시작하기
        </button>
      </form>
      <p className={styles.hint}>분석에 약 5~15초 소요돼요. 회원가입 없이 무료로 이용할 수 있어요.</p>
    </div>
  )
}

function LoadingStep({ url }) {
  const domain = url.replace(/https?:\/\//, '').split('/')[0]
  const steps = [
    { label: `${domain} 접속 중`, done: true },
    { label: '페이지 구조 스캔', done: true },
    { label: '이미지 용량 계산', done: false },
    { label: '트래픽 기반 비용 예측', done: false },
  ]

  return (
    <div className={styles.content}>
      <div className={styles.loadingSpinner} />
      <h2 className={styles.modalTitle}>분석 중이에요</h2>
      <p className={styles.modalDesc}>{domain}를 분석하고 있어요</p>
      <div className={styles.stepList}>
        {steps.map((s, i) => (
          <div key={i} className={`${styles.stepItem} ${s.done ? styles.stepDone : styles.stepPending}`}>
            <span className={styles.stepDot}>{s.done ? '✓' : '···'}</span>
            {s.label}
          </div>
        ))}
      </div>
    </div>
  )
}

async function sendReportEmail(payload) {
  const res = await fetch(`${API_BASE}/api/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || '메일 발송 실패')
  return data
}

function ResultStep({ analysis, onReset, onClose, onReportCta }) {
  const [activeProvider, setActiveProvider] = useState('illidab')
  const cost = calcMonthlyCost(analysis, activeProvider)

  const formatNum = (n) => n.toLocaleString('ko-KR')
  const formatWon = (n) => `${n.toLocaleString('ko-KR')}원`

  // 리포트 메일 전송 상태
  const stored = (() => { try { return JSON.parse(localStorage.getItem('user') || 'null') } catch { return null } })()
  const [reportEmail, setReportEmail]   = useState(stored?.email || '')
  const [reportState, setReportState]   = useState('idle') // idle | sending | sent
  const [reportError, setReportError]   = useState('')

  async function handleSendReport(e) {
    e.preventDefault()
    if (!reportEmail) return
    setReportState('sending')
    setReportError('')
    try {
      const recommendedPlan = ILLIDAB_PLANS[cost.tier]
      const illidabCost = calcMonthlyCost(analysis, 'illidab')
      const awsCost     = calcMonthlyCost(analysis, 'aws')
      const gcpCost     = calcMonthlyCost(analysis, 'gcp')
      const azureCost   = calcMonthlyCost(analysis, 'azure')

      await sendReportEmail({
        email: reportEmail,
        analysis,
        recommendedPlan,
        illidabCost, awsCost, gcpCost, azureCost,
      })
      setReportState('sent')
    } catch (err) {
      setReportError(err.message)
      setReportState('idle')
    }
  }

  return (
    <div className={styles.content}>
      <h2 className={styles.modalTitle}>월 예상 서버 비용</h2>

      <div className={styles.providerTabs}>
        {Object.entries(CLOUD_PROVIDERS).map(([key, p]) => (
          <button
            key={key}
            className={`${styles.providerTab} ${activeProvider === key ? styles.providerTabActive : ''} ${key === 'illidab' ? styles.providerTabIllidab : ''}`}
            onClick={() => setActiveProvider(key)}
          >
            {p.name}
          </button>
        ))}
      </div>
      
      <>
        <div className={styles.tierBadge}>
          기준 서버: {ILLIDAB_PLANS[cost.tier].spec}
          {activeProvider === 'illidab' && ` · ${ILLIDAB_PLANS[cost.tier].label} 플랜`}
        </div>
        <div className={styles.totalCost}>
          <span className={styles.totalLabel}>월 예상 비용</span>
          <span className={styles.totalAmount}>{formatWon(cost.total)}</span>
        </div>

        <div className={styles.breakdown}>
          <div className={styles.breakdownItem}>
            <span>서버 인스턴스 ({ILLIDAB_PLANS[cost.tier].spec})</span>
            <span>{formatWon(cost.server)}</span>
          </div>
          <div className={styles.breakdownItem}>
            <span>대역폭 ({analysis.monthlyBandwidthGB}GB)</span>
            <span>{formatWon(cost.bandwidth)}</span>
          </div>
          <div className={styles.breakdownItem}>
            <span>스토리지</span>
            <span>{formatWon(cost.storage)}</span>
          </div>
        </div>
      </>

      <div className={styles.analysisGrid}>
        <div className={styles.analysisItem}>
          <span className={styles.analysisVal}>{analysis.pages}개</span>
          <span className={styles.analysisKey}>페이지 수</span>
        </div>
        <div className={styles.analysisItem}>
          <span className={styles.analysisVal}>{analysis.totalImagesMB}MB</span>
          <span className={styles.analysisKey}>이미지 총 용량</span>
        </div>
        <div className={styles.analysisItem}>
          <span className={styles.analysisVal}>{formatNum(analysis.monthlyPageViews)}</span>
          <span className={styles.analysisKey}>월 예상 PV</span>
        </div>
        <div className={styles.analysisItem}>ㅇ
          <span className={styles.analysisVal}>{analysis.monthlyBandwidthGB}GB</span>
          <span className={styles.analysisKey}>예상 트래픽</span>
        </div>
      </div>

      {reportState === 'sent' ? (
        <div className={styles.reportSent}>
          <div className={styles.reportSentIcon}>✓</div>
          <p className={styles.reportSentText}>
            <strong>{reportEmail}</strong>으로 상세 리포트를 보냈어요!
          </p>
          <p className={styles.reportSentHint}>받은편지함을 확인해주세요.</p>
        </div>
      ) : (
        <form className={styles.reportForm} onSubmit={handleSendReport}>
          <p className={styles.reportLabel}>이메일로 상세 리포트 받기</p>
          <div className={styles.reportInputRow}>
            <input
              type="email"
              className={styles.reportInput}
              placeholder="이메일 주소"
              value={reportEmail}
              onChange={(e) => setReportEmail(e.target.value)}
              required
            />
            <button
              type="submit"
              className={styles.reportBtn}
              disabled={reportState === 'sending'}
            >
              {reportState === 'sending' ? '발송 중...' : '리포트 받기'}
            </button>
          </div>
          {reportError && <p className={styles.error}>{reportError}</p>}
          <p className={styles.reportHint}>
            최적화 제안 + AWS·GCP·Azure 비교가 포함된 상세 분석 리포트를 보내드려요.
          </p>
        </form>
      )}

      <div className={styles.resultActions}>
        <button className={styles.resetBtn} onClick={onReset}>다시 분석</button>
        <button
          className={styles.signupCta}
          onClick={() => onReportCta?.({
            analysisId: analysis.analysisId,
            plan: ILLIDAB_PLANS[cost.tier].label,
            amount: calcMonthlyCost(analysis, 'illidab').total,
          })}
        >
          {`${calcMonthlyCost(analysis, 'illidab').total.toLocaleString('ko-KR')}원으로 시작하기`}
        </button>
      </div>
      <button
        type="button"
        className={styles.customizeLink}
        onClick={() => onReportCta?.({
          customize: true,
          plan: ILLIDAB_PLANS[cost.tier].label,
        })}
      >
        세부 옵션 조정 →
      </button>
    </div>
  )
}
