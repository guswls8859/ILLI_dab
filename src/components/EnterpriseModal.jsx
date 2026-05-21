import { useState, useMemo } from 'react'
import styles from '../styles/components/EnterpriseModal.module.css'

const CPU_OPTIONS = [
  { value: 1,  label: '1 vCPU',  price: 10000  },
  { value: 2,  label: '2 vCPU',  price: 23000  },
  { value: 4,  label: '4 vCPU',  price: 80000  },
  { value: 8,  label: '8 vCPU',  price: 140000 },
  { value: 16, label: '16 vCPU', price: 260000 },
  { value: 32, label: '32 vCPU', price: 480000 },
]

const RAM_OPTIONS = [
  { value: 1,   label: '1 GB',   price: 10000  },
  { value: 2,   label: '2 GB',   price: 20000  },
  { value: 4,   label: '4 GB',   price: 50000  },
  { value: 8,   label: '8 GB',   price: 100000 },
  { value: 16,  label: '16 GB',  price: 200000 },
  { value: 32,  label: '32 GB',  price: 400000 },
  { value: 64,  label: '64 GB',  price: 800000 },
]

const STORAGE_TIERS = [
  { value: 50,   label: '50 GB'  },
  { value: 100,  label: '100 GB' },
  { value: 500,  label: '500 GB' },
  { value: 1000, label: '1 TB'   },
  { value: 2000, label: '2 TB'   },
  { value: 5000, label: '5 TB'   },
]
const STORAGE_PRICE_PER_GB = 50  // 원/GB

const ADD_ONS = [
  { key: 'monitoring', label: '24/7 실시간 모니터링',          price: 100000 },
  { key: 'manager',    label: '전담 운영 매니저',              price: 200000 },
  { key: 'sla',        label: 'SLA 99.99% 보장',              price: 300000 },
  { key: 'backup',     label: '다중 지역 백업',                price: 80000  },
  { key: 'security',   label: '심화 보안 점검 (월 4회)',       price: 150000 },
]

export default function EnterpriseModal({ onClose, onConfirm, defaultConfig, title }) {
  const [cpu, setCpu] = useState(defaultConfig?.cpu ?? 2)
  const [ram, setRam] = useState(defaultConfig?.ram ?? 4)
  const [storage, setStorage] = useState(defaultConfig?.storage ?? 100)
  const [addons, setAddons] = useState(
    Array.isArray(defaultConfig?.addons)
      ? Object.fromEntries(defaultConfig.addons.map((k) => [k, true]))
      : {}
  )

  const cost = useMemo(() => {
    const round10 = (n) => Math.round(n / 10) * 10
    const cpuCost = CPU_OPTIONS.find(o => o.value === cpu)?.price || 0
    const ramCost = RAM_OPTIONS.find(o => o.value === ram)?.price || 0
    const storageCost = storage * STORAGE_PRICE_PER_GB
    const addonCost = ADD_ONS.reduce((sum, a) => sum + (addons[a.key] ? a.price : 0), 0)
    return {
      cpu: cpuCost,
      ram: ramCost,
      storage: storageCost,
      addons: addonCost,
      total: round10(cpuCost + ramCost + storageCost + addonCost),
    }
  }, [cpu, ram, storage, addons])

  const fmt = (n) => `${n.toLocaleString('ko-KR')}원`

  function toggleAddon(key) {
    setAddons((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function handleSubmit() {
    const specStr = `${cpu}vCPU · ${ram}GB · ${storage >= 1000 ? `${storage/1000}TB` : `${storage}GB`}`
    onConfirm({
      cpu, ram, storage,
      addons: Object.keys(addons).filter((k) => addons[k]),
      amount: cost.total,
      label: `커스텀 (${specStr})`,
    })
  }

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <button className={styles.closeBtn} onClick={onClose} aria-label="닫기">✕</button>

        <div className={styles.header}>
          <h2 className={styles.title}>{title || '서버 옵션 구성'}</h2>
          <p className={styles.subtitle}>필요한 사양과 옵션을 선택하면 월 비용이 자동으로 계산돼요</p>
        </div>

        <div className={styles.body}>
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>CPU</h3>
            <div className={styles.options}>
              {CPU_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`${styles.option} ${cpu === opt.value ? styles.optionActive : ''}`}
                  onClick={() => setCpu(opt.value)}
                >
                  <div className={styles.optLabel}>{opt.label}</div>
                  <div className={styles.optPrice}>{fmt(opt.price)}</div>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>RAM</h3>
            <div className={styles.options}>
              {RAM_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`${styles.option} ${ram === opt.value ? styles.optionActive : ''}`}
                  onClick={() => setRam(opt.value)}
                >
                  <div className={styles.optLabel}>{opt.label}</div>
                  <div className={styles.optPrice}>{fmt(opt.price)}</div>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>스토리지</h3>
            <div className={styles.options}>
              {STORAGE_TIERS.map((opt) => (
                <button
                  key={opt.value}
                  className={`${styles.option} ${storage === opt.value ? styles.optionActive : ''}`}
                  onClick={() => setStorage(opt.value)}
                >
                  <div className={styles.optLabel}>{opt.label}</div>
                  <div className={styles.optPrice}>{fmt(opt.value * STORAGE_PRICE_PER_GB)}</div>
                </button>
              ))}
            </div>
            <p className={styles.hint}>GB당 {STORAGE_PRICE_PER_GB}원</p>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>추가 옵션</h3>
            <div className={styles.addons}>
              {ADD_ONS.map((a) => (
                <label
                  key={a.key}
                  className={`${styles.addon} ${addons[a.key] ? styles.addonActive : ''}`}
                >
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={!!addons[a.key]}
                    onChange={() => toggleAddon(a.key)}
                  />
                  <span className={styles.addonLabel}>{a.label}</span>
                  <span className={styles.addonPrice}>+{fmt(a.price)}</span>
                </label>
              ))}
            </div>
          </section>

          <div className={styles.summary}>
            <div className={styles.summaryRow}>
              <span>CPU ({cpu} vCPU)</span>
              <span>{fmt(cost.cpu)}</span>
            </div>
            <div className={styles.summaryRow}>
              <span>RAM ({ram} GB)</span>
              <span>{fmt(cost.ram)}</span>
            </div>
            <div className={styles.summaryRow}>
              <span>스토리지 ({storage >= 1000 ? `${storage/1000} TB` : `${storage} GB`})</span>
              <span>{fmt(cost.storage)}</span>
            </div>
            {cost.addons > 0 && (
              <div className={styles.summaryRow}>
                <span>추가 옵션</span>
                <span>{fmt(cost.addons)}</span>
              </div>
            )}
            <div className={styles.summaryTotal}>
              <span>월 예상 비용</span>
              <span className={styles.totalAmount}>{fmt(cost.total)}</span>
            </div>
          </div>

          <button className={styles.confirmBtn} onClick={handleSubmit}>
            {fmt(cost.total)}으로 시작하기
          </button>
        </div>
      </div>
    </div>
  )
}
