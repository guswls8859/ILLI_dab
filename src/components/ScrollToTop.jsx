import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// SPA 라우트 이동 시 스크롤 위치가 유지되어 새 페이지가 중간/하단에서 시작되는 문제 방지
export default function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])
  return null
}
