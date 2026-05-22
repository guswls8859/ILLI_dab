// API base URL — Vite 환경변수 VITE_API_BASE_URL 우선, 없으면 로컬 개발용 기본값
export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'
