// 분석 결과 기반 월 비용 계산 (프론트의 calcMonthlyCost와 동일 로직)

const ILLIDAB_PLANS = [
  { label: '스타터',       spec: '1vCPU · 1GB RAM',  price: 20700  },
  { label: '베이직',       spec: '1vCPU · 2GB RAM',  price: 31100  },
  { label: '스탠다드',     spec: '2vCPU · 2GB RAM',  price: 43500  },
  { label: '프로',         spec: '2vCPU · 4GB RAM',  price: 74300  },
  { label: '엔터프라이즈', spec: '4vCPU · 4GB RAM',  price: 128700 },
]

function recommendTier({ monthlyPageViews, monthlyBandwidthGB, avgPageSizeKB, jsKB }) {
  const heavy = avgPageSizeKB > 500 || jsKB > 800
  if (monthlyPageViews > 500000 || monthlyBandwidthGB > 200) return 4
  if (monthlyPageViews > 200000 || monthlyBandwidthGB > 100) return 3
  if (monthlyPageViews > 100000 || monthlyBandwidthGB > 50 || heavy) return 2
  return 2 // 최소 2vCPU · 2GB
}

// 일리답 단가 (요금제 외 사용량 기반)
const BANDWIDTH_RATE = 90    // 원/GB
const STORAGE_RATE   = 28    // 원/GB

// 10원 단위 반올림 (프론트 calcMonthlyCost와 동기화)
const round10 = (n) => Math.round(n / 10) * 10

function calcIllidabCost(analysis) {
  const tier = recommendTier(analysis)
  const plan = ILLIDAB_PLANS[tier]
  const bandwidth = round10((analysis.monthlyBandwidthGB || 0) * BANDWIDTH_RATE)
  const storage   = round10(((analysis.totalImagesMB || 0) / 1024) * STORAGE_RATE)
  return {
    tier,
    plan: plan.label,
    spec: plan.spec,
    server: plan.price,
    bandwidth,
    storage,
    total: round10(plan.price + bandwidth + storage),
  }
}

// 분석 row → 비용
function calcFromAnalysisRow(row) {
  return calcIllidabCost({
    monthlyPageViews:   parseInt(row.monthly_page_views, 10),
    monthlyBandwidthGB: parseFloat(row.monthly_bandwidth_gb),
    avgPageSizeKB:      parseFloat(row.avg_page_size_kb),
    jsKB:               parseFloat(row.js_kb),
    totalImagesMB:      parseFloat(row.total_images_mb),
  })
}

// ── 커스텀 옵션 가격표 (프론트 EnterpriseModal과 동기화 필수) ────
const ENT_CPU = { 1: 10000, 2: 23000, 4: 80000, 8: 140000, 16: 260000, 32: 480000 }
const ENT_RAM = { 1: 10000, 2: 20000, 4: 50000, 8: 100000, 16: 200000, 32: 400000, 64: 800000 }
const ENT_STORAGE_PER_GB = 50
const ENT_ADDONS = {
  monitoring: 100000,
  manager:    200000,
  sla:        300000,
  backup:     80000,
  security:   150000,
}

function recalcEnterprise(config) {
  if (!config) return null
  const { cpu, ram, storage, addons = [] } = config

  const cpuCost = ENT_CPU[cpu]
  const ramCost = ENT_RAM[ram]
  if (cpuCost == null || ramCost == null || !Number.isInteger(storage)) return null

  const storageCost = storage * ENT_STORAGE_PER_GB
  const addonCost = (Array.isArray(addons) ? addons : []).reduce(
    (sum, k) => sum + (ENT_ADDONS[k] || 0), 0
  )

  return {
    cpu: cpuCost, ram: ramCost, storage: storageCost, addons: addonCost,
    total: round10(cpuCost + ramCost + storageCost + addonCost),
  }
}

module.exports = {
  ILLIDAB_PLANS,
  recommendTier,
  calcIllidabCost,
  calcFromAnalysisRow,
  recalcEnterprise,
}
