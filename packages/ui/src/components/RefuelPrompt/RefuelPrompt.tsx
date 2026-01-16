/**
 * RefuelPrompt Component
 *
 * Modal prompt shown when travel fails due to insufficient fuel.
 * Offers to refuel and then travel in one action.
 */

import { Button } from '../Button'
import { Icon } from '../Icon'
import styles from './RefuelPrompt.module.css'

interface RefuelPromptProps {
  /** Destination name */
  destination: string
  /** Fuel needed for the trip */
  fuelNeeded: number
  /** Current fuel */
  currentFuel: number
  /** Cost in CGC */
  cost: number
  /** Whether the player can afford it */
  canAfford: boolean
  /** Handler for accept (refuel + travel) */
  onAccept: () => void
  /** Handler for cancel */
  onCancel: () => void
}

export function RefuelPrompt({
  destination,
  fuelNeeded,
  currentFuel,
  cost,
  canAfford,
  onAccept,
  onCancel,
}: RefuelPromptProps) {
  const fuelToAdd = fuelNeeded - currentFuel

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <Icon name="fuel" size="lg" className={styles.icon} />
          <h2 className={styles.title}>Insufficient Fuel</h2>
        </div>

        <div className={styles.content}>
          <p className={styles.description}>
            You need <strong>{fuelNeeded}</strong> fuel to travel to{' '}
            <strong>{destination}</strong>, but you only have{' '}
            <strong>{currentFuel}</strong>.
          </p>

          <div className={styles.details}>
            <div className={styles.row}>
              <span className={styles.label}>Fuel to add:</span>
              <span className={styles.value}>{fuelToAdd} units</span>
            </div>
            <div className={styles.row}>
              <span className={styles.label}>Cost:</span>
              <span className={`${styles.value} ${!canAfford ? styles.error : ''}`}>
                {cost.toLocaleString()} CGC
              </span>
            </div>
          </div>

          {!canAfford && (
            <p className={styles.warning}>
              <Icon name="alert" size="sm" /> Insufficient credits
            </p>
          )}
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onAccept} disabled={!canAfford}>
            <Icon name="fuel" size="sm" /> Refuel &amp; Travel
          </Button>
        </div>
      </div>
    </div>
  )
}

export default RefuelPrompt
