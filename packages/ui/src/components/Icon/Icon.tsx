import { SVGProps } from 'react'
import styles from './Icon.module.css'

export type IconName =
  | 'ship'
  | 'cargo'
  | 'fuel'
  | 'credits'
  | 'crew'
  | 'travel'
  | 'trade'
  | 'warning'
  | 'chevronUp'
  | 'chevronDown'
  | 'missions'
  | 'factions'
  | 'news'
  // News type icons
  | 'market'
  | 'conflict'
  | 'political'
  | 'discovery'
  | 'location'
  | 'commodity'
  // Event type icons
  | 'encounter'
  | 'opportunity'
  | 'person'
  | 'question'
  // Mission type icons
  | 'delivery'
  | 'smuggling'
  | 'courier'
  | 'salvage'
  | 'clipboard'
  // UI icons
  | 'dock'
  | 'alert'
  | 'close'

export type IconSize = 'sm' | 'md' | 'lg'

interface IconProps extends SVGProps<SVGSVGElement> {
  /** Icon name */
  name: IconName
  /** Icon size */
  size?: IconSize
  /** Additional CSS class */
  className?: string
}

/**
 * Icon Component
 * Wayang silhouette principle - solid fill, no internal detail
 * All icons legible as pure shapes
 */
export function Icon({
  name,
  size = 'md',
  className = '',
  ...props
}: IconProps) {
  const iconClasses = [styles.icon, styles[size], className].filter(Boolean).join(' ')

  return (
    <svg
      className={iconClasses}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {iconPaths[name]}
    </svg>
  )
}

/**
 * Icon paths - simple silhouettes
 */
const iconPaths: Record<IconName, JSX.Element> = {
  // Ship: Simple hull profile
  ship: (
    <path d="M12 2L4 10v6l2 4h12l2-4v-6L12 2zm0 3l5 5v4H7v-4l5-5z" />
  ),

  // Cargo: Stacked cubes
  cargo: (
    <path d="M4 8l8-4 8 4v8l-8 4-8-4V8zm8-1.5L6 9.5v5l6 3 6-3v-5l-6-3z" />
  ),

  // Fuel: Drop/tank shape
  fuel: (
    <path d="M12 2C8 2 6 6 6 10c0 4 2 8 6 10 4-2 6-6 6-10 0-4-2-8-6-8z" />
  ),

  // Credits: Coin with C
  credits: (
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2c0-3.25 3-3 3-5 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 2.5-3 2.75-3 5z" />
  ),

  // Crew: Person silhouette
  crew: (
    <path d="M12 4a4 4 0 100 8 4 4 0 000-8zM6 20c0-4 3-6 6-6s6 2 6 6H6z" />
  ),

  // Travel: Arrow pointing right
  travel: (
    <path d="M4 12l12-8v5h4v6h-4v5L4 12z" />
  ),

  // Trade: Two arrows exchanging
  trade: (
    <path d="M7 8l4-4v3h6v2h-6v3L7 8zm10 8l-4 4v-3H7v-2h6v-3l4 4z" />
  ),

  // Warning: Triangle with exclamation
  warning: (
    <path d="M12 2L1 21h22L12 2zm0 14v2h-0v-2h0zm0-8v6h-0V8h0z" />
  ),

  // Chevron Up
  chevronUp: (
    <path d="M12 8l-6 6h12l-6-6z" />
  ),

  // Chevron Down
  chevronDown: (
    <path d="M12 16l6-6H6l6 6z" />
  ),

  // Missions: Clipboard/contract
  missions: (
    <path d="M8 2v2H5v18h14V4h-3V2H8zm8 4v2H8V6h8zm-6 5h4v2h-4v-2zm-2 4h8v2H8v-2z" />
  ),

  // Factions: Shield/banner
  factions: (
    <path d="M12 2L4 6v6c0 5.55 3.84 10.74 8 12 4.16-1.26 8-6.45 8-12V6l-8-4zm0 3l5 2.5v4.5c0 3.5-2.5 7-5 8-2.5-1-5-4.5-5-8V7.5L12 5z" />
  ),

  // News: Document/newspaper
  news: (
    <path d="M4 4v16h16V4H4zm14 14H6V8h12v10zM8 10h8v2H8v-2zm0 4h5v2H8v-2z" />
  ),

  // Market: Rising chart line
  market: (
    <path d="M3 18h2l4-8 3 4 4-10 5 14h2v2H3v-2zm4-4l-2 4h14l-3-8-4 6-3-4-2 2z" />
  ),

  // Conflict: Crossed swords
  conflict: (
    <path d="M6.92 5L5.5 6.42 10.08 11 5.5 15.58 6.92 17l6-6-6-6zm10.16 0l-6 6 6 6 1.42-1.42L14 11l4.5-4.58L17.08 5z" />
  ),

  // Political: Column/pillar
  political: (
    <path d="M6 2v2h12V2H6zM4 6v2h2v10H4v2h16v-2h-2V8h2V6H4zm4 2h8v10H8V8z" />
  ),

  // Discovery: Star burst
  discovery: (
    <path d="M12 2l2.4 7.2H22l-6 4.8 2.4 7.2L12 16.8l-6.4 4.4 2.4-7.2-6-4.8h7.6L12 2z" />
  ),

  // Location: Map pin
  location: (
    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
  ),

  // Commodity: Crate/box
  commodity: (
    <path d="M4 4v16h16V4H4zm7 14H6v-5h5v5zm0-7H6V6h5v5zm7 7h-5v-5h5v5zm0-7h-5V6h5v5z" />
  ),

  // Encounter: Exclamation in hexagon (alert)
  encounter: (
    <path d="M12 2L3 7v10l9 5 9-5V7l-9-5zm1 14h-2v-2h2v2zm0-4h-2V8h2v4z" />
  ),

  // Opportunity: Light bulb silhouette
  opportunity: (
    <path d="M12 2C8.14 2 5 5.14 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.86-3.14-7-7-7zm2 15H10v-1h4v1zm1-3H9v-1.27c-1.21-.84-2-2.21-2-3.73 0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.52-.79 2.89-2 3.73V14zM9 20h6v2H9v-2z" />
  ),

  // Person: Single person silhouette
  person: (
    <path d="M12 4a4 4 0 100 8 4 4 0 000-8zM6 20c0-4 3-6 6-6s6 2 6 6H6z" />
  ),

  // Question: Question mark in circle
  question: (
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z" />
  ),

  // Delivery: Box with arrow (cargo delivery)
  delivery: (
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10h-4v4h-2v-4H7l5-5 5 5z" />
  ),

  // Smuggling: Box with X (contraband)
  smuggling: (
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3.5 13.5l-1.5-1.5-2 2-2-2-1.5 1.5L12 14l-3.5-3.5L10 9l2 2 2-2 1.5 1.5L12 14l3.5 3.5z" />
  ),

  // Courier: Envelope/message
  courier: (
    <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
  ),

  // Salvage: Gear/cog
  salvage: (
    <path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />
  ),

  // Clipboard: Task list
  clipboard: (
    <path d="M19 3h-4.18C14.4 1.84 13.3 1 12 1c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm-2 14l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
  ),

  // Dock: Anchor/mooring
  dock: (
    <path d="M17 15l-5 5-5-5h3v-4H6v-2h4V6c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2v3h4v2h-4v4h3z" />
  ),

  // Alert: Triangle with exclamation (warning variant)
  alert: (
    <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
  ),

  // Close: X shape
  close: (
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z" />
  )
}

export default Icon
