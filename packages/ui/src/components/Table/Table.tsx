import { ReactNode, ThHTMLAttributes, TdHTMLAttributes } from 'react'
import styles from './Table.module.css'

/* ========================================
   TABLE
   ======================================== */

interface TableProps {
  children: ReactNode
  className?: string
}

export function Table({ children, className = '' }: TableProps) {
  return (
    <table className={`${styles.table} ${className}`}>
      {children}
    </table>
  )
}

/* ========================================
   TABLE HEAD
   ======================================== */

interface TableHeadProps {
  children: ReactNode
}

export function TableHead({ children }: TableHeadProps) {
  return <thead className={styles.thead}>{children}</thead>
}

/* ========================================
   TABLE BODY
   ======================================== */

interface TableBodyProps {
  children: ReactNode
}

export function TableBody({ children }: TableBodyProps) {
  return <tbody className={styles.tbody}>{children}</tbody>
}

/* ========================================
   TABLE ROW
   ======================================== */

interface TableRowProps {
  children: ReactNode
  /** Highlight row on hover */
  hoverable?: boolean
  /** Selected state */
  selected?: boolean
  onClick?: () => void
  /** Additional class name */
  className?: string
  /** Inline styles */
  style?: React.CSSProperties
}

export function TableRow({
  children,
  hoverable = true,
  selected = false,
  onClick,
  className,
  style,
}: TableRowProps) {
  const rowClasses = [
    styles.tr,
    hoverable && styles.hoverable,
    selected && styles.selected,
    onClick && styles.clickable,
    className,
  ].filter(Boolean).join(' ')

  return (
    <tr className={rowClasses} onClick={onClick} style={style}>
      {children}
    </tr>
  )
}

/* ========================================
   TABLE HEADER CELL
   ======================================== */

type Alignment = 'left' | 'center' | 'right'

interface TableHeaderCellProps extends ThHTMLAttributes<HTMLTableCellElement> {
  children: ReactNode
  /** Text alignment */
  align?: Alignment
  /** Sortable column */
  sortable?: boolean
  /** Current sort direction */
  sortDirection?: 'asc' | 'desc' | null
}

export function TableHeaderCell({
  children,
  align = 'left',
  sortable = false,
  sortDirection = null,
  className = '',
  ...props
}: TableHeaderCellProps) {
  const cellClasses = [
    styles.th,
    styles[`align-${align}`],
    sortable && styles.sortable,
    sortDirection && styles[`sort-${sortDirection}`],
    className
  ].filter(Boolean).join(' ')

  return (
    <th className={cellClasses} {...props}>
      <span className={styles.headerContent}>
        {children}
        {sortable && (
          <span className={styles.sortIndicator}>
            {sortDirection === 'asc' ? '▲' : sortDirection === 'desc' ? '▼' : '○'}
          </span>
        )}
      </span>
    </th>
  )
}

/* ========================================
   TABLE DATA CELL
   ======================================== */

interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  children: ReactNode
  /** Text alignment */
  align?: Alignment
  /** Numeric data (uses tabular figures) */
  numeric?: boolean
  /** Semantic color */
  color?: 'default' | 'profit' | 'loss' | 'warning' | 'illegal'
}

export function TableCell({
  children,
  align = 'left',
  numeric = false,
  color = 'default',
  className = '',
  ...props
}: TableCellProps) {
  const cellClasses = [
    styles.td,
    styles[`align-${align}`],
    numeric && styles.numeric,
    color !== 'default' && styles[color],
    className
  ].filter(Boolean).join(' ')

  return (
    <td className={cellClasses} {...props}>
      {children}
    </td>
  )
}

export default Table
