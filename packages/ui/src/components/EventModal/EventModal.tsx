/**
 * EventModal Component
 *
 * Modal overlay for responding to game events with choices.
 * Uses wayang silhouette icons per aesthetic vision.
 */

import type { DisplayEvent, DisplayEventChoice } from '../../api/types'
import { Button } from '../Button'
import { Icon } from '../Icon'
import type { IconName } from '../Icon'
import styles from './EventModal.module.css'

interface EventModalProps {
  /** Event to display */
  event: DisplayEvent
  /** Handler for choice selection */
  onChoice: (eventId: string, choiceId: string) => void
  /** Handler for dismiss (non-interactive events) */
  onDismiss?: () => void
}

/** Map event types to Icon names */
const EVENT_TYPE_ICONS: Record<string, IconName> = {
  encounter: 'encounter',
  market: 'market',
  faction: 'factions',
  news: 'news',
  opportunity: 'opportunity',
  personal: 'person',
}

/**
 * Get icon name for event type
 */
function getEventTypeIconName(type: string): IconName {
  return EVENT_TYPE_ICONS[type] || 'question'
}

function ChoiceButton({
  choice,
  eventId,
  onChoice,
}: {
  choice: DisplayEventChoice
  eventId: string
  onChoice: (eventId: string, choiceId: string) => void
}) {
  const hasNegativeEffects = choice.effects.some(e => e.isNegative)

  return (
    <button
      className={`${styles.choiceButton} ${!choice.isAvailable ? styles.disabled : ''} ${hasNegativeEffects ? styles.risky : ''}`}
      onClick={() => choice.isAvailable && onChoice(eventId, choice.id)}
      disabled={!choice.isAvailable}
      title={choice.unavailableReason}
    >
      <span className={styles.choiceText}>{choice.text}</span>
      {choice.effects.length > 0 && (
        <div className={styles.choiceEffects}>
          {choice.effects.map((effect, i) => (
            <span
              key={i}
              className={`${styles.effect} ${effect.isNegative ? styles.negative : styles.positive}`}
            >
              {effect.description}
            </span>
          ))}
        </div>
      )}
      {!choice.isAvailable && choice.unavailableReason && (
        <span className={styles.unavailableReason}>{choice.unavailableReason}</span>
      )}
    </button>
  )
}

export function EventModal({ event, onChoice, onDismiss }: EventModalProps) {
  return (
    <div className={styles.overlay}>
      <div className={`${styles.modal} ${event.isUrgent ? styles.urgent : ''}`}>
        <div className={styles.header}>
          <Icon name={getEventTypeIconName(event.type)} size="lg" className={styles.icon} />
          <h2 className={styles.title}>{event.title}</h2>
          {event.timeRemainingFormatted && (
            <span className={`${styles.timer} ${event.isUrgent ? styles.urgentTimer : ''}`}>
              {event.timeRemainingFormatted}
            </span>
          )}
        </div>

        <div className={styles.content}>
          <p className={styles.description}>{event.description}</p>

          {event.choices && event.choices.length > 0 && (
            <div className={styles.choices}>
              {event.choices.map(choice => (
                <ChoiceButton
                  key={choice.id}
                  choice={choice}
                  eventId={event.id}
                  onChoice={onChoice}
                />
              ))}
            </div>
          )}

          {!event.requiresResponse && onDismiss && (
            <div className={styles.actions}>
              <Button variant="primary" onClick={onDismiss}>
                Acknowledge
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default EventModal
