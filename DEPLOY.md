# 일리답 배포 가이드 (클라우드타입 / CloudType)

운영 환경을 **클라우드타입(CloudType)** 에 배포할 때의 체크리스트와 환경변수 설정 가이드.

GitHub 레포: https://github.com/guswls8859/ILLI_dab

---

## 1. 배포 구조

```
┌─────────────────────┐         ┌─────────────────────┐
│  Frontend (Vite)    │ ─HTTPS▶ │   Backend (Node)    │
│  illi-dab.kr        │         │   api.illi-dab.kr    │
│  CloudType 정적 빌드 │         │   CloudType Node    │
└─────────────────────┘         └──────────┬──────────┘
                                           │
                                           ▼
                                ┌─────────────────────┐
                                │  PostgreSQL (CT)    │
                                └─────────────────────┘
```

- 프론트: `npm run build` → `dist/` 정적 서빙
- 백엔드: Node.js Express 서버
- DB: 클라우드타입 관리형 PostgreSQL (DATABASE_URL로 주입)

---

## 2. CloudType 프로젝트 생성

### 2-1. PostgreSQL 추가
1. CloudType 대시보드 → 새 서비스 → **PostgreSQL** 선택
2. 생성 후 "연결 정보" 탭에서 `DATABASE_URL` (예: `postgres://USER:PW@HOST:PORT/DB`) 확인 → 복사

### 2-2. 백엔드 (Node.js)
1. 새 서비스 → **Node.js** 선택
2. GitHub 연동: `guswls8859/ILLI_dab` 레포 선택
3. **빌드 설정**:
   - Branch: `main`
   - Root Directory: `server`
   - Install Command: `npm install`
   - Start Command: `npm start`
   - Port: `4000` (또는 PORT 자동 주입)
4. **환경변수 등록** (대시보드 → 환경변수):
   ```
   NODE_ENV=production
   PORT=4000
   ALLOWED_ORIGINS=https://illi-dab.kr,https://www.illi-dab.kr

   DATABASE_URL=postgres://... (2-1에서 복사한 값)

   JWT_SECRET=<랜덤 시크릿 — openssl rand -base64 48 같은 도구로 생성>
   ADMIN_EMAIL=developer@illi.kr

   SERVER_BASE_URL=https://api.illi-dab.kr
   CLIENT_BASE_URL=https://illi-dab.kr

   # SMTP (운영용 — 미설정 시 Ethereal 테스트 SMTP가 자동 생성됨)
   SMTP_HOST=...
   SMTP_PORT=587
   SMTP_USER=...
   SMTP_PASS=...
   SMTP_FROM="일리답" <noreply@illi-dab.kr>

   # 헥토 (테스트 환경 그대로 유지 — 실서비스 키 발급 후 교체)
   HECTO_ENV=test
   HECTO_CARD_MID=nxca_jt_il
   HECTO_CARD_LICENSE_KEY=ST1009281328226982205
   HECTO_CARD_ENCRYPTION_KEY=pgSettle30y739r82jtd709yOfZ2yK5K
   HECTO_BANK_MID=nx_mid_il
   HECTO_BANK_LICENSE_KEY=ST1009281328226982205
   HECTO_BANK_ENCRYPTION_KEY=pgSettle30y739r82jtd709yOfZ2yK5K
   HECTO_PAY_PATH=/card/main.do
   HECTO_BANK_PAY_PATH=/bank/main.do
   HECTO_BILLING_PATH=/spay/APIRecurPayBilling.do
   HECTO_CANCEL_PATH=/spay/APICancel.do
   ```
5. 배포 → 생성된 도메인 (`xxx.cloudtype.app`) 확인 후 커스텀 도메인 `api.illi-dab.kr` 연결

### 2-3. 프론트엔드 (Static / Vite)
1. 새 서비스 → **Static Site** (또는 Node.js로 `npm start` 사용)
2. GitHub 연동: `guswls8859/ILLI_dab` 레포 선택
3. **빌드 설정**:
   - Branch: `main`
   - Root Directory: `.` (프로젝트 루트)
   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Publish Directory: `dist`
4. **환경변수**:
   ```
   VITE_API_BASE_URL=https://api.illi-dab.kr
   ```
5. 배포 후 커스텀 도메인 `illi-dab.kr` 연결

---

## 3. 도메인 / SSL

1. 도메인 등록업체(가비아 등)에서 DNS 설정:
   - `illi-dab.kr` (A 또는 CNAME) → CloudType 프론트 IP/도메인
   - `api.illi-dab.kr` (CNAME) → CloudType 백엔드 도메인
2. CloudType 대시보드의 "도메인 연결" 메뉴에서 자동 SSL(Let's Encrypt) 발급

---

## 4. 배포 후 체크리스트

- [ ] `https://illi-dab.kr` 접속 → Hero 페이지 정상 표시
- [ ] `https://api.illi-dab.kr/health` → `{"ok":true}` 응답
- [ ] 회원가입 → 인증 메일 수신 (Ethereal preview URL은 백엔드 로그에서 확인)
- [ ] 로그인 → `/mypage` 정상 진입
- [ ] `developer@illi.kr` 가입 시 자동으로 관리자 권한 적용 → `/admin` 접근 가능
- [ ] 관리자 페이지의 SEO 관리에서 `canonical_url`, OG 이미지 URL 등 운영 도메인으로 업데이트
- [ ] 결제(테스트 환경) → 카드/계좌이체 테스트 흐름 확인
- [ ] Google Search Console / 네이버 서치어드바이저에서 사이트 소유권 인증
  - 콘솔에서 발급한 verification 코드를 관리자 → SEO 관리에서 입력 → 저장

---

## 5. 운영 전환 시 추가 작업

### 결제 (헥토파이낸셜) — 현재는 테스트 그대로 유지
실서비스 전환 시:
1. 헥토 가맹점 관리 페이지에서 운영용 MID/라이선스키/암호화키 발급
2. CloudType 백엔드 환경변수에서:
   - `HECTO_ENV=production`
   - `HECTO_CARD_*`, `HECTO_BANK_*` 등 운영 키로 교체
3. 통신판매업 신고번호 푸터에 표시 등 법적 표기 보강

### SEO
- `og-image.png`, `logo.png`를 `public/` 폴더에 추가 후 재배포
- 도메인 인증 후 sitemap.xml 콘솔에 제출

### 모니터링
- CloudType 대시보드의 로그/메트릭 탭에서 에러 모니터링
- 외부 모니터링이 필요하면 Sentry, Datadog 등 연동 고려

---

## 6. 로컬 개발

```bash
# 프론트
npm install
npm run dev   # http://localhost:5173

# 백엔드 (별도 터미널)
cd server
nvm use 20    # Node 20 필요
cp .env.example .env  # 한 번만
npm install
npm run dev   # http://localhost:4000

# PostgreSQL은 로컬에 미리 설치되어 있어야 함
# (Postgres.app 또는 brew install postgresql)
```

---

## 7. 트러블슈팅

| 증상 | 원인 / 해결 |
|---|---|
| `CORS: xxx 차단됨` | `ALLOWED_ORIGINS` 환경변수에 프론트 도메인 추가 후 재배포 |
| `DB 연결 실패` | `DATABASE_URL` 정확한지, SSL 옵션 (`DATABASE_SSL=false` 필요한지) 확인 |
| 프론트에서 API 404 | `VITE_API_BASE_URL` 잘못됐는지 또는 빌드 후 환경변수 미반영 → 재빌드 필요 |
| 결제 1901 hash mismatch | 라이선스키/암호화키 오타 확인, HECTO_ENV가 test인지 |
| 메일 발송 실패 | SMTP_HOST/USER/PASS 확인. 미설정 시 Ethereal로 자동 폴백되어 운영에선 발송 안 됨 |
