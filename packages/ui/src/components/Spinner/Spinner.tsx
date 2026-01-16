import styles from './Spinner.module.css'

interface SpinnerProps {
  /** Size variant */
  size?: 'sm' | 'md' | 'lg'
  /** Optional label */
  label?: string
}

/**
 * Spinner Component
 * Animated loading indicator with amber glow
 */
export function Spinner({ size = 'md', label }: SpinnerProps) {
  return (
    <div className={styles.container}>
      <div className={`${styles.spinner} ${styles[size]}`}>
        <div className={styles.ring} />
        <div className={styles.ring} />
        <div className={styles.ring} />
      </div>
      {label && <span className={styles.label}>{label}</span>}
    </div>
  )
}

export default Spinner
