const cheerio = require('cheerio')

const FETCH_TIMEOUT = 8000
const MAX_PAGES = 20        // 크롤링할 최대 페이지 수
const MAX_RESOURCES = 30    // 페이지당 리소스 HEAD 요청 최대 수

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; IllidabBot/1.0)',
  'Accept': 'text/html,application/xhtml+xml',
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT)
  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    return res
  } finally {
    clearTimeout(timer)
  }
}

async function getResourceSize(url, baseUrl) {
  try {
    const absUrl = url.startsWith('http') ? url : new URL(url, baseUrl).href
    const res = await fetchWithTimeout(absUrl, { method: 'HEAD' })
    const len = res.headers.get('content-length')
    return len ? parseInt(len, 10) : 0
  } catch {
    return 0
  }
}

// 같은 도메인 내부 링크만 추출
function extractInternalLinks($, baseUrl, currentUrl) {
  const base = new URL(baseUrl)
  const links = new Set()

  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')
    if (!href) return
    try {
      const abs = new URL(href, currentUrl)
      // 같은 호스트, http/https, 해시/쿼리 제거
      if (abs.hostname === base.hostname && (abs.protocol === 'http:' || abs.protocol === 'https:')) {
        abs.hash = ''
        links.add(abs.href)
      }
    } catch {
      // 잘못된 URL 무시
    }
  })

  return [...links]
}

// 페이지 1개 분석 (리소스 목록 반환)
async function analyzePage(pageUrl, baseUrl) {
  let html = ''
  try {
    const res = await fetchWithTimeout(pageUrl, { headers: HEADERS })
    if (!res.ok) return null
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('html')) return null
    html = await res.text()
  } catch {
    return null
  }

  const $ = cheerio.load(html)

  const imgSrcs = []
  $('img[src]').each((_, el) => {
    const src = $(el).attr('src')
    if (src && !src.startsWith('data:')) imgSrcs.push(src)
  })

  const jsSrcs = []
  $('script[src]').each((_, el) => {
    const src = $(el).attr('src')
    if (src) jsSrcs.push(src)
  })

  const cssSrcs = []
  $('link[rel="stylesheet"][href]').each((_, el) => {
    const href = $(el).attr('href')
    if (href) cssSrcs.push(href)
  })

  const internalLinks = extractInternalLinks($, baseUrl, pageUrl)

  return { html, imgSrcs, jsSrcs, cssSrcs, internalLinks }
}

async function analyzeUrl(targetUrl, monthlyPageViews) {
  const base = new URL(targetUrl)

  // BFS 크롤링
  const visited = new Set()
  const queue = [targetUrl]
  const allPages = []

  while (queue.length > 0 && visited.size < MAX_PAGES) {
    const url = queue.shift()
    if (visited.has(url)) continue
    visited.add(url)

    const result = await analyzePage(url, targetUrl)
    if (!result) continue

    allPages.push(result)

    // 아직 방문 안 한 내부 링크를 큐에 추가
    for (const link of result.internalLinks) {
      if (!visited.has(link) && queue.length + visited.size < MAX_PAGES) {
        queue.push(link)
      }
    }
  }

  if (allPages.length === 0) {
    throw new Error('페이지를 불러올 수 없어요.')
  }

  // 전체 페이지에서 리소스 집계 (중복 URL 제거)
  const allImgs = [...new Set(allPages.flatMap(p => p.imgSrcs))]
  const allJs   = [...new Set(allPages.flatMap(p => p.jsSrcs))]
  const allCss  = [...new Set(allPages.flatMap(p => p.cssSrcs))]

  // 리소스 크기 병렬 측정
  const [imgSizes, jsSizes, cssSizes] = await Promise.all([
    Promise.all(allImgs.slice(0, MAX_RESOURCES).map(s => getResourceSize(s, targetUrl))),
    Promise.all(allJs.slice(0, MAX_RESOURCES).map(s => getResourceSize(s, targetUrl))),
    Promise.all(allCss.slice(0, MAX_RESOURCES).map(s => getResourceSize(s, targetUrl))),
  ])

  const totalImagesBytes = imgSizes.reduce((a, b) => a + b, 0)
  const totalJsBytes     = jsSizes.reduce((a, b) => a + b, 0)
  const totalCssBytes    = cssSizes.reduce((a, b) => a + b, 0)
  const totalHtmlBytes   = allPages.reduce((a, p) => a + Buffer.byteLength(p.html, 'utf8'), 0)

  const avgPageSizeBytes = (totalHtmlBytes + totalImagesBytes + totalJsBytes + totalCssBytes) / allPages.length
  const avgPageSizeKB    = Math.round(avgPageSizeBytes / 1024)
  const totalImagesMB    = Math.round((totalImagesBytes / (1024 * 1024)) * 10) / 10
  const jsKB             = Math.round(totalJsBytes / 1024)
  const cssKB            = Math.round(totalCssBytes / 1024)

  const monthlyBandwidthGB = Math.round(
    ((monthlyPageViews * avgPageSizeBytes) / (1024 * 1024 * 1024)) * 10
  ) / 10

  return {
    pages: allPages.length,
    totalImagesMB,
    jsKB,
    cssKB,
    imgCount: allImgs.length,
    jsCount: allJs.length,
    cssCount: allCss.length,
    monthlyPageViews,
    monthlyBandwidthGB,
    avgPageSizeKB,
    domain: base.hostname,
    raw: {
      htmlKB: Math.round(totalHtmlBytes / 1024),
      totalImagesMB,
      jsKB,
      cssKB,
    },
  }
}

module.exports = { analyzeUrl }
