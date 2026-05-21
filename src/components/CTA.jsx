import styles from '../styles/components/CTA.module.css'

export default function CTA({ onEstimate }) {
  return (
    <section className={styles.section}>
      <div className={styles.inner}>
        <h2 className={styles.title}>
          지금 바로 내 사이트의<br />
          서버 비용을 확인해보세요
        </h2>
        <p className={styles.desc}>
          회원가입 없이 무료로 첫 번째 견적을 받아볼 수 있어요.
        </p>
        <button className={styles.btn} onClick={onEstimate}>
          예상 견적 확인하기 →
        </button>
      </div>
    </section>
  )
}
