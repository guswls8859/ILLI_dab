import { useEffect } from 'react'
import { API_BASE } from '../lib/api'

// DB의 SEO 설정을 <head>에 동적 반영
// SPA 한계상 검색엔진의 노출엔 한계가 있지만, 카톡/페북 공유 시 OG, 브라우저 탭 제목 등에 영향.
export default function SeoHead() {
  useEffect(() => {
    let canceled = false
    fetch(`${API_BASE}/api/seo`)
      .then((r) => r.json())
      .then((d) => {
        if (canceled || !d.seo) return
        applySeo(d.seo)
      })
      .catch((e) => console.warn('[SEO] 로드 실패:', e.message))
    return () => { canceled = true }
  }, [])
  return null
}

function setMeta(name, content, { property } = {}) {
  if (content == null) return
  const selector = property
    ? `meta[property="${name}"]`
    : `meta[name="${name}"]`
  let el = document.head.querySelector(selector)
  if (!el) {
    el = document.createElement('meta')
    if (property) el.setAttribute('property', name)
    else el.setAttribute('name', name)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setLink(rel, href) {
  if (!href) return
  let el = document.head.querySelector(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function applySeo(seo) {
  if (seo.site_title)         document.title = seo.site_title
  if (seo.description)        setMeta('description', seo.description)
  if (seo.keywords)           setMeta('keywords', seo.keywords)
  if (seo.robots)             setMeta('robots', seo.robots)

  // Open Graph
  setMeta('og:title',       seo.og_title || seo.site_title, { property: true })
  setMeta('og:description', seo.og_description || seo.description, { property: true })
  setMeta('og:image',       seo.og_image_url, { property: true })
  setMeta('og:url',         seo.canonical_url, { property: true })

  // Twitter
  setMeta('twitter:title',       seo.og_title || seo.site_title)
  setMeta('twitter:description', seo.og_description || seo.description)
  setMeta('twitter:image',       seo.og_image_url)

  // Canonical
  setLink('canonical', seo.canonical_url)

  // 검색엔진 소유권 인증
  if (seo.google_verification) setMeta('google-site-verification', seo.google_verification)
  if (seo.naver_verification)  setMeta('naver-site-verification',  seo.naver_verification)
}
