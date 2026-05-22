import { useState } from 'react'
import { API_BASE } from './lib/api'
import { Routes, Route, useNavigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Features from './components/Features'
import EstimateModal from './components/EstimateModal'
import Pricing from './components/Pricing'
import CTA from './components/CTA'
import Footer from './components/Footer'
import AuthModal from './components/AuthModal'
import PlanSelect from './components/PlanSelect'
import MyPage from './components/MyPage'
import EnterpriseModal from './components/EnterpriseModal'
import PaymentMethodModal from './components/PaymentMethodModal'
import ContactModal from './components/ContactModal'
import Admin from './components/Admin'
import VerifyEmail from './components/VerifyEmail'
import ResetPassword from './components/ResetPassword'
import FaqPage from './components/FaqPage'
import SeoHead from './components/SeoHead'
import ScrollToTop from './components/ScrollToTop'
import { defaultsFor } from './lib/planSpecs'

function getStoredUser() {
  try { return JSON.parse(localStorage.getItem('user')) } catch { return null }
}

function App() {
  const navigate = useNavigate()
  const [isEstimateOpen, setIsEstimateOpen] = useState(false)
  const [authMode, setAuthMode] = useState(null)
  const [showPlanSelect, setShowPlanSelect] = useState(false)
  const [showEnterprise, setShowEnterprise] = useState(false)
  const [customizeFrom, setCustomizeFrom] = useState(null) // 플랜명 (defaultConfig 적용용)
  const [user, setUser] = useState(getStoredUser)
  const [pendingPlan, setPendingPlan] = useState(null) // 가입 후 자동 결제로 보낼 플랜
  const [methodPickerCtx, setMethodPickerCtx] = useState(null) // 결제수단 선택 모달용 결제 컨텍스트
  const [isContactOpen, setIsContactOpen] = useState(false)

  function handleAuthSuccess(newUser) {
    setUser(newUser)
    setAuthMode(null)
    if (pendingPlan) {
      // 가입 후 결제수단 선택 모달 노출
      const ctx = typeof pendingPlan === 'object' ? pendingPlan : { plan: pendingPlan }
      setMethodPickerCtx(ctx)
      setPendingPlan(null)
    }
    // 가입만 한 경우 PlanSelect 자동 노출 안 함 — 결제 없이 플랜이 설정되는 걸 방지
  }

  function handlePlanDone(plan) {
    setUser((u) => ({ ...u, plan }))
    setShowPlanSelect(false)
  }

  // 결제수단 선택 모달에서 카드/계좌이체 선택 후 실제 결제창 호출
  async function executePayment(ctx, method) {
    setMethodPickerCtx(null)

    // ctx 형태:
    //   { plan: '프로' }                                       → 플랜 고정가 결제
    //   { analysisId: 12, plan: '프로' }                       → 분석 기반 실비용 결제
    //   { enterprise: true, amount, plan, config }             → 엔터프라이즈 커스텀 결제
    const body = ctx.enterprise
      ? { method, custom: true, amount: ctx.amount, plan: ctx.plan, config: ctx.config }
      : ctx.analysisId
        ? { method, analysisId: ctx.analysisId }
        : { method, plan: ctx.plan }

    try {
      const res = await fetch(`${API_BASE}/api/payment/prepare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '결제 준비 실패')

      if (method === 'bank') {
        // 계좌이체: 헥토는 SDK 없이 form POST → popup 방식
        openBankPaymentPopup(data.paymentWindowUrl, data.params)
        return
      }

      // 카드: SETTLE_PG JS SDK 사용
      if (!window.SETTLE_PG) {
        alert('결제 SDK를 불러올 수 없어요. 페이지를 새로고침해주세요.')
        return
      }
      window.SETTLE_PG.pay(
        {
          env: data.envUrl || 'https://tbnpg.settlebank.co.kr',
          ui:  { type: 'popup', width: 430, height: 660 },
          ...data.params,
        },
        (response) => {
          if (response.outStatCd === '0021') {
            navigate('/mypage?payment=success')
          } else {
            navigate('/mypage?payment=fail')
          }
        }
      )
    } catch (err) {
      alert(err.message)
    }
  }

  // 계좌이체 결제창은 SDK가 없어 hidden form POST 로 팝업 띄움
  function openBankPaymentPopup(actionUrl, params) {
    const width = 430, height = 660
    const left = (window.screen.width - width) / 2
    const top = (window.screen.height - height) / 2
    const popup = window.open(
      'about:blank',
      'paymentPopup',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`,
    )
    if (!popup) {
      alert('팝업이 차단되었어요. 팝업 차단을 해제해주세요.')
      return
    }
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = actionUrl
    form.target = 'paymentPopup'
    Object.entries(params).forEach(([k, v]) => {
      if (v == null) return
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = k
      input.value = v
      form.appendChild(input)
    })
    document.body.appendChild(form)
    form.submit()
    document.body.removeChild(form)
  }

  function handlePlanStart(plan) {
    if (user) {
      setMethodPickerCtx({ plan })
    } else {
      setPendingPlan({ plan })
      setAuthMode('open')
    }
  }

  function handleEnterpriseOpen() {
    setCustomizeFrom('엔터프라이즈')
    setShowEnterprise(true)
  }

  function handleCustomize(planName) {
    setCustomizeFrom(planName)
    setShowEnterprise(true)
  }

  function handleEnterpriseConfirm(config) {
    setShowEnterprise(false)
    const ctx = {
      enterprise: true,
      plan: config.label,
      amount: config.amount,
      config,
    }
    if (user) {
      setMethodPickerCtx(ctx)
    } else {
      setPendingPlan(ctx)
      setAuthMode('open')
    }
  }

  function handleLogout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  // EstimateModal '플랜 시작하기' / '세부 옵션 조정' — 분석 기반 실비용 결제 또는 커스텀
  function handleReportCta(ctx) {
    setIsEstimateOpen(false)
    if (ctx?.customize) {
      // 세부 옵션 조정 → 커스텀 모달 열기 (추천 플랜을 기본값으로)
      setCustomizeFrom(ctx.plan || '스탠다드')
      setShowEnterprise(true)
      return
    }
    if (user) {
      setMethodPickerCtx(ctx)
    } else {
      setPendingPlan(ctx)
      setAuthMode('open')
    }
  }

  const sharedNavbar = (
    <Navbar
      onEstimate={() => setIsEstimateOpen(true)}
      onLogin={() => setAuthMode('open')}
      onSignup={() => setAuthMode('open')}
      onContact={() => setIsContactOpen(true)}
      user={user}
      onLogout={handleLogout}
    />
  )

  return (
    <>
      <SeoHead />
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={
            <div>
              {sharedNavbar}
              <Hero onEstimate={() => setIsEstimateOpen(true)} />
              <Features />
              <Pricing
                onEstimate={() => setIsEstimateOpen(true)}
                onPlanStart={handlePlanStart}
                onEnterprise={handleEnterpriseOpen}
                onCustomize={handleCustomize}
              />
              <CTA onEstimate={() => setIsEstimateOpen(true)} />
              <Footer onContact={() => setIsContactOpen(true)} />
            </div>
          }
        />
        <Route
          path="/mypage"
          element={
            <div>
              {sharedNavbar}
              <MyPage
                user={user}
                onUserUpdate={(updated) => {
                  setUser(updated)
                  localStorage.setItem('user', JSON.stringify(updated))
                }}
                onLogout={handleLogout}
                onPaymentRequest={setMethodPickerCtx}
              />
            </div>
          }
        />
        <Route
          path="/admin"
          element={
            <div>
              {sharedNavbar}
              <Admin user={user} />
            </div>
          }
        />
        <Route
          path="/verify-email"
          element={
            <div>
              {sharedNavbar}
              <VerifyEmail onRefreshUser={setUser} />
            </div>
          }
        />
        <Route
          path="/reset-password"
          element={
            <div>
              {sharedNavbar}
              <ResetPassword />
            </div>
          }
        />
        <Route
          path="/faq"
          element={
            <div>
              {sharedNavbar}
              <FaqPage />
              <Footer onContact={() => setIsContactOpen(true)} />
            </div>
          }
        />
      </Routes>

      {isEstimateOpen && (
        <EstimateModal
          onClose={() => setIsEstimateOpen(false)}
          onReportCta={handleReportCta}
        />
      )}
      {authMode && (
        <AuthModal
          onClose={() => setAuthMode(null)}
          onSuccess={handleAuthSuccess}
        />
      )}
      {showPlanSelect && (
        <PlanSelect
          onClose={() => setShowPlanSelect(false)}
          onDone={handlePlanDone}
        />
      )}
      {showEnterprise && (
        <EnterpriseModal
          onClose={() => { setShowEnterprise(false); setCustomizeFrom(null) }}
          onConfirm={handleEnterpriseConfirm}
          defaultConfig={customizeFrom ? defaultsFor(customizeFrom) : undefined}
          title={customizeFrom && customizeFrom !== '엔터프라이즈'
            ? `${customizeFrom} 플랜 세부 옵션 조정`
            : undefined}
        />
      )}
      {methodPickerCtx && (
        <PaymentMethodModal
          onClose={() => setMethodPickerCtx(null)}
          onSelect={(method) => executePayment(methodPickerCtx, method)}
          planLabel={methodPickerCtx.plan}
          amount={methodPickerCtx.amount}
        />
      )}
      {isContactOpen && (
        <ContactModal
          onClose={() => setIsContactOpen(false)}
          user={user}
        />
      )}
    </>
  )
}

export default App
