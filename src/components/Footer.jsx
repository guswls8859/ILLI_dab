import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from '../styles/components/Footer.module.css'
import PrivacyModal from './PrivacyModal'

export default function Footer({ onContact }) {
  const navigate = useNavigate()
  const [policyDoc, setPolicyDoc] = useState(null) // 'service' | 'privacy' | null
  return (
    <footer className={styles.footer} id="contact">
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <div className={styles.logo}>일리답</div>
            <p className={styles.tagline}>번잡한 서버 일, 일리 있게 답해드려요</p>
          </div>
          <div className={styles.links}>
            <div className={styles.linkGroup}>
              <div className={styles.groupTitle}>서비스</div>
              <a href="#features">URL 분석</a>
              <a href="#pricing">요금제</a>
              {/* <a href="#">API</a> */}
            </div>
            <div className={styles.linkGroup}>
              <div className={styles.groupTitle}>회사</div>
              <a>소개</a>
              {/* <a href="#">블로그</a>
              <a href="#">채용</a> */}
            </div>
            <div className={styles.linkGroup}>
              <div className={styles.groupTitle}>고객지원</div>
              <a
                href="/faq"
                onClick={(e) => { e.preventDefault(); navigate('/faq') }}
              >FAQ</a>
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); onContact?.() }}
              >문의하기</a>
            </div>
          </div>
        </div>
        <div className={styles.bottom}>
          <div className={styles.legal}>
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); setPolicyDoc('service') }}
            >이용약관</a>
            <span className={styles.divider}>|</span>
            <a
              href="#"
              className={styles.legalBold}
              onClick={(e) => { e.preventDefault(); setPolicyDoc('privacy') }}
            >개인정보처리방침</a>
          </div>

          <div className={styles.business}>
            <div className={styles.businessRow}>
              <span className={styles.businessItem}>일리(ILLI)</span>
              <span className={styles.businessSep}>|</span>
              <span className={styles.businessItem}>(04387) 서울특별시 용산구서빙고로 17, 제타워동 2101호 (제50호)(한강로3가, 센트럴파크)</span>
              <span className={styles.businessSep}>|</span>
              <span className={styles.businessItem}>사업자등록번호 : 209-27-65193</span>
            </div>
            <div className={styles.businessRow}>
              <span className={styles.businessItem}>TEL. 070-7777-9272</span>
              <span className={styles.businessSep}>|</span>
              <span className={styles.businessItem}>FAX. 0504-282-0429</span>
              <span className={styles.businessSep}>|</span>
              <span className={styles.businessItem}>E-mail. developer@illi.kr</span>
              <span className={styles.businessSep}>|</span>
              <span className={styles.businessItem}><strong>대표 :</strong> 전엄지</span>
            </div>
          </div>

          <div className={styles.copyright}>
            Copyright © 일리(ILLI), INC. All Rights Reserved.
          </div>
        </div>
      </div>

      {policyDoc && (
        <PrivacyModal type={policyDoc} onClose={() => setPolicyDoc(null)} />
      )}
    </footer>
  )
}
