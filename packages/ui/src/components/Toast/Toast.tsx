import { useEffect, useState } from 'react'
import styles from './Toast.module.css'

export interface ToastProps {
  /** Toast message */
  message: string
  /** Toast type */
  type?: 'info' | 'success' | 'warning' | 'error'
  /** Duration in ms before auto-dismiss (0 = no auto-dismiss) */
  duration?: number
  /** Called when toast is dismissed */
  onDismiss?: () => void
}

/**
 * Toast Component
 * Auto-dismissing notification with type-based styling
 */
export function Toast({
  message,
  type = 'info',
  duration = 4000,
  onDismiss
}: ToastProps) {
  const [isExiting, setIsExiting] = useState(false)

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        setIsExiting(true)
        setTimeout(() => onDismiss?.(), 200)
      }, duration)
      return () => clearTimeout(timer)
    }
  }, [duration, onDismiss])

  const handleDismiss = () => {
    setIsExiting(true)
    setTimeout(() => onDismiss?.(), 200)
  }

  return (
    <div
      className={`${styles.toast} ${styles[type]} ${isExiting ? styles.exit : ''}`}
      onClick={handleDismiss}
      role="alert"
    >
      <span className={styles.icon}>{getIcon(type)}</span>
      <span className={styles.message}>{message}</span>
      <button className={styles.close} onClick={handleDismiss}>×</button>
    </div>
  )
}

/** Get simple ASCII indicator for toast type */
function getIcon(type: ToastProps['type']) {
  switch (type) {
    case 'success': return '[OK]'
    case 'warning': return '[!]'
    case 'error': return '[X]'
    default: return '[i]'
  }
}

export default Toast
