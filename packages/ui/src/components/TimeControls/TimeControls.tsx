/**
 * TimeControls Component
 *
 * Play/pause toggle and speed controls for game time.
 * Uses wayang silhouette icons per aesthetic vision.
 */

import { useCallback } from 'react'
import styles from './TimeControls.module.css'

type GameSpeed = 0 | 1 | 2 | 3

interface TimeControlsProps {
  /** Current game speed (0=paused, 1/2/3=running) */
  speed: GameSpeed
  /** Callback when speed changes */
  onSpeedChange: (speed: GameSpeed) => void
  /** Whether controls are disabled */
  disabled?: boolean
}

const SPEED_LABELS: Record<GameSpeed, string> = {
  0: 'Paused',
  1: '1x',
  2: '2x',
  3: '3x',
}

/**
 * TimeControls - Play/pause and speed selector
 */
export function TimeControls({
  speed,
  onSpeedChange,
  disabled = false,
}: TimeControlsProps) {
  const isPaused = speed === 0

  const handlePlayPause = useCallback(() => {
    if (isPaused) {
      // Resume at normal speed
      onSpeedChange(1)
    } else {
      // Pause
      onSpeedChange(0)
    }
  }, [isPaused, onSpeedChange])

  const handleSpeedClick = useCallback(
    (newSpeed: 1 | 2 | 3) => {
      onSpeedChange(newSpeed)
    },
    [onSpeedChange]
  )

  return (
    <div className={styles.container}>
      {/* Play/Pause button */}
      <button
        className={`${styles.playPause} ${isPaused ? styles.paused : styles.playing}`}
        onClick={handlePlayPause}
        disabled={disabled}
        title={isPaused ? 'Resume (Space)' : 'Pause (Space)'}
        aria-label={isPaused ? 'Resume game' : 'Pause game'}
      >
        {isPaused ? (
          <span className={styles.playIcon}>{'▶'}</span>
        ) : (
          <span className={styles.pauseIcon}>{'❚❚'}</span>
        )}
      </button>

      {/* Speed selector */}
      <div className={styles.speedButtons}>
        {([1, 2, 3] as const).map((s) => (
          <button
            key={s}
            className={`${styles.speedButton} ${speed === s ? styles.active : ''}`}
            onClick={() => handleSpeedClick(s)}
            disabled={disabled || isPaused}
            title={`Set speed to ${s}x`}
            aria-label={`Speed ${s}x`}
          >
            {SPEED_LABELS[s]}
          </button>
        ))}
      </div>

      {/* Status indicator */}
      <span className={`${styles.status} ${isPaused ? styles.statusPaused : ''}`}>
        {isPaused ? 'PAUSED' : SPEED_LABELS[speed]}
      </span>
    </div>
  )
}

export default TimeControls
