import { useState, KeyboardEvent, useRef, useEffect } from 'react'
import styles from './Footer.module.css'

interface FooterProps {
  /** Command execution handler */
  onCommand?: (command: string) => void
  /** Whether commands are currently being processed */
  loading?: boolean
  /** Placeholder text for input */
  placeholder?: string
}

/**
 * Footer Component
 * Command input and keyboard shortcuts help
 */
export function Footer({
  onCommand,
  loading = false,
  placeholder = 'Enter command...'
}: FooterProps) {
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && input.trim() && onCommand && !loading) {
      onCommand(input.trim())
      setInput('')
    }
    if (e.key === 'Escape') {
      setInput('')
      inputRef.current?.blur()
    }
  }

  // Focus input on / key
  useEffect(() => {
    const handleGlobalKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  return (
    <footer className={styles.footer}>
      {/* Command Input */}
      <div className={styles.commandSection}>
        <span className={styles.prompt}>&gt;</span>
        <input
          ref={inputRef}
          type="text"
          className={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={loading}
          spellCheck={false}
          autoComplete="off"
        />
        {loading && <span className={styles.spinner}>⟳</span>}
      </div>

      {/* Keyboard Shortcuts */}
      <div className={styles.shortcuts}>
        <Shortcut keys={['/']} label="Focus" />
        <Shortcut keys={['M']} label="Market" />
        <Shortcut keys={['N']} label="Map" />
        <Shortcut keys={['S']} label="Ship" />
        <Shortcut keys={['Esc']} label="Clear" />
      </div>
    </footer>
  )
}

interface ShortcutProps {
  keys: string[]
  label: string
}

function Shortcut({ keys, label }: ShortcutProps) {
  return (
    <div className={styles.shortcut}>
      {keys.map((key, i) => (
        <span key={i}>
          <kbd className={styles.key}>{key}</kbd>
          {i < keys.length - 1 && <span className={styles.plus}>+</span>}
        </span>
      ))}
      <span className={styles.shortcutLabel}>{label}</span>
    </div>
  )
}

export default Footer
