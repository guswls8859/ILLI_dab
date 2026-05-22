const { Pool } = require('pg')

// 운영(클라우드타입 등): DATABASE_URL 환경변수 사용 + SSL 자동 활성화
// 로컬 개발: 개별 환경변수 또는 기본값
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      // 일부 PaaS는 자체 서명 인증서를 사용하므로 rejectUnauthorized 비활성화
      ssl: process.env.DATABASE_SSL === 'false'
        ? false
        : { rejectUnauthorized: false },
    })
  : new Pool({
      database: process.env.PGDATABASE || 'illidab',
      user:     process.env.PGUSER     || 'postgres',
      password: process.env.PGPASSWORD || '1235gg',
      host:     process.env.PGHOST     || 'localhost',
      port:     parseInt(process.env.PGPORT || '5432', 10),
    })

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS url_analyses (
      id SERIAL PRIMARY KEY,
      url TEXT NOT NULL,
      domain TEXT NOT NULL,
      pages INT,
      total_images_mb NUMERIC,
      js_kb NUMERIC,
      css_kb NUMERIC,
      monthly_page_views INT,
      monthly_bandwidth_gb NUMERIC,
      avg_page_size_kb NUMERIC,
      raw_data JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      plan TEXT,
      is_admin BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_expires TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token TEXT`)
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_expires TIMESTAMPTZ`)
  // .env의 ADMIN_EMAIL 자동 어드민 지정 (관리자는 이메일 인증 자동 통과)
  if (process.env.ADMIN_EMAIL) {
    await pool.query(
      'UPDATE users SET is_admin = TRUE, email_verified = TRUE WHERE email = $1',
      [process.env.ADMIN_EMAIL]
    )
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS payment_methods (
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      card_company TEXT,
      card_last4 TEXT,
      billing_key TEXT,
      is_default BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS payment_histories (
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT,
      amount INT,
      status TEXT DEFAULT 'paid',
      order_no TEXT,
      paid_at TIMESTAMPTZ DEFAULT NOW()
    )
  `)
  // 기존 테이블에 컬럼이 없으면 추가
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS order_no TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS hecto_trd_no TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS hecto_method TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS hecto_mcht_id TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS auth_dt TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS raw_response JSONB`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS payment_type TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS canceled_at TIMESTAMPTZ`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS cancel_reason TEXT`)
  await pool.query(`ALTER TABLE payment_histories ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ`)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      user_id INT REFERENCES users(id) ON DELETE SET NULL,
      status TEXT DEFAULT 'new',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS faqs (
      id SERIAL PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sort_order INT DEFAULT 0,
      is_published BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `)
  // 최초 1회 시드: 비어있을 때만 기본 FAQ 등록
  const faqCount = await pool.query('SELECT COUNT(*)::int AS c FROM faqs')
  if (faqCount.rows[0].c === 0) {
    const seeds = [
      ['일리답은 호스팅 서비스인가요?',
       '아닙니다. 일리답은 호스팅(서버 공간) 판매 서비스가 아니라, 홈페이지의 콘텐츠 수정, 보안 점검, 백업, 장애 대응 등 실제 운영에 필요한 관리 업무를 대행하는 서비스입니다. 서버는 요금제에 포함되어 제공됩니다.'],
      ['기존에 가비아나 AWS를 사용하고 있어도 일리답을 이용할 수 있나요?',
       '네, 가능합니다. 기존 호스팅 환경을 유지하면서 운영·관리만 일리답에 맡기실 수 있습니다. 다만, 일리답 서버로 이전하시면 서버 비용이 요금제에 포함되어 더 효율적으로 운영할 수 있습니다.'],
      ['계약 기간은 어떻게 되나요?',
       '기본 계약 기간은 6개월이며, 이후 월 단위 연장이 가능합니다. 장기 계약 시 추가 할인이 적용됩니다.'],
      ['콘텐츠 수정은 어떤 범위까지 가능한가요?',
       '텍스트 변경, 이미지 교체, 배너 수정, 공지사항 등록 등 기존 페이지 내에서의 콘텐츠 변경이 포함됩니다. 새로운 페이지 제작이나 기능 추가는 별도 견적으로 진행됩니다.'],
      ['장애 대응은 얼마나 빨리 이루어지나요?',
       '요금제에 따라 다릅니다. 프리미엄 이상 요금제는 24시간 이내 대응을 보장하며, 엔터프라이즈 요금제는 실시간 대응이 가능합니다. 기본/라이트 요금제는 영업일 기준 대응합니다.'],
      ['리포트는 어떤 내용을 포함하나요?',
       '방문자 수, 페이지뷰, 유입 경로 등 트래픽 분석과 서버 성능, 보안 상태, 속도 지표 등을 포함한 운영 리포트를 제공합니다. 요금제에 따라 월간/주간/실시간으로 제공됩니다.'],
      ['서버 이전도 도와주시나요?',
       '네, 일리답 서비스 시작 시 기존 서버에서 일리답 관리 서버로의 이전을 무료로 지원합니다. 이전 과정에서 사이트 다운타임이 발생하지 않도록 안전하게 진행합니다.'],
      ['요금제 변경은 가능한가요?',
       '네, 운영 중에도 상위 또는 하위 요금제로 변경이 가능합니다. 변경 시점은 다음 결제일 기준으로 적용되며, 상위 요금제로 변경 시 차액만 추가로 결제됩니다.'],
      ['디자인 작업은 어떤 요금제부터 가능한가요?',
       '디자인 작업은 프리미엄 이상 요금제에 포함되어 있습니다. 기본~스탠다드 요금제에서는 별도 견적으로 디자인 작업을 의뢰하실 수 있습니다.'],
      ['엔터프라이즈 요금제는 어떤 경우에 적합한가요?',
       '대규모 트래픽을 처리해야 하거나, 실시간 장애 대응이 필요하거나, 맞춤형 서버 구성이 필요한 경우에 적합합니다. 상세 요구사항을 말씀해주시면 맞춤 견적을 제안드립니다.'],
    ]
    for (let i = 0; i < seeds.length; i++) {
      await pool.query(
        'INSERT INTO faqs (question, answer, sort_order) VALUES ($1, $2, $3)',
        [seeds[i][0], seeds[i][1], i]
      )
    }
    console.log(`✅ FAQ 시드 데이터 ${seeds.length}건 등록`)
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS seo_settings (
      id INT PRIMARY KEY DEFAULT 1,
      site_title TEXT,
      description TEXT,
      keywords TEXT,
      og_title TEXT,
      og_description TEXT,
      og_image_url TEXT,
      canonical_url TEXT,
      robots TEXT DEFAULT 'index, follow',
      google_verification TEXT,
      naver_verification TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      CHECK (id = 1)
    )
  `)
  const seoCount = await pool.query('SELECT COUNT(*)::int AS c FROM seo_settings')
  if (seoCount.rows[0].c === 0) {
    await pool.query(`
      INSERT INTO seo_settings
        (id, site_title, description, keywords, og_title, og_description, og_image_url, canonical_url, robots)
      VALUES
        (1,
         '일리답 - 스마트한 서버 운영의 시작',
         '일리답은 사이트 URL 분석 기반 클라우드 비용 최적화와 서버 운영·관리 대행 서비스입니다. AWS·GCP·Azure 비용 비교부터 실시간 장애 대응, 보안 점검, 백업까지 한 번에 맡기세요.',
         '일리답, illidab, 서버 관리, 호스팅 대행, 클라우드 비용 최적화, AWS 비용, GCP, Azure, 서버 운영 대행, 사이트 분석',
         '일리답 - 스마트한 서버 운영의 시작',
         '사이트 URL을 입력하면 트래픽·인프라를 분석해서 가장 합리적인 서버 운영 비용을 알려드려요.',
         'https://illi-dab.kr/og-image.png',
         'https://illi-dab.kr/',
         'index, follow')
    `)
    console.log('✅ SEO 기본 설정 시드 완료')
  }

  console.log('DB 초기화 완료')
}

module.exports = { pool, initDB }
