/**
 * ShipPurchase View
 *
 * Displayed when player has no ship. Allows purchasing a starter ship.
 */

import { useState } from 'react'
import { Panel } from '../../components/Panel'
import { Button } from '../../components/Button'
import { Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell } from '../../components/Table'
import { Icon } from '../../components/Icon'
import { useCommand, commands } from '../../api/hooks'
import styles from './ShipPurchase.module.css'

// Ship classes available at game start (must match data/ships.yaml)
const SHIP_CLASSES = [
  {
    id: 'shuttle',
    name: 'Shuttle',
    description: 'Basic interplanetary transport. Minimal cargo, cheap to operate.',
    price: 5000,
    cargo: 10,
    fuel: 5,
    crew: '1-2',
    speed: 'Slow',
  },
  {
    id: 'courier',
    name: 'Courier',
    description: 'Fast light ship for small valuable cargo. Popular with messengers.',
    price: 8000,
    cargo: 5,
    fuel: 8,
    crew: '1-2',
    speed: 'Fast',
  },
  {
    id: 'worn_merchant',
    name: 'Worn Free Merchant',
    description: 'Old but serviceable trader. Good cargo space, needs maintenance.',
    price: 12000,
    cargo: 40,
    fuel: 10,
    crew: '2-6',
    speed: 'Normal',
  },
]

interface ShipPurchaseProps {
  credits: number
  onPurchase?: () => void
}

export function ShipPurchase({ credits, onPurchase }: ShipPurchaseProps) {
  const { execute, isExecuting, error: cmdError } = useCommand()
  const [selectedShip, setSelectedShip] = useState<string | null>(null)
  const [shipName, setShipName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handlePurchase = async () => {
    if (!selectedShip) {
      setError('Select a ship class first')
      return
    }

    const name = shipName.trim() || 'Unnamed'

    try {
      const result = await execute(commands.buyShip(selectedShip, name))
      if (result.success) {
        onPurchase?.()
      } else {
        setError(result.message || 'Failed to purchase ship')
      }
    } catch {
      setError(cmdError?.message || 'Failed to purchase ship')
    }
  }

  const selectedClass = SHIP_CLASSES.find((s) => s.id === selectedShip)
  const canAfford = selectedClass ? credits >= selectedClass.price : false

  return (
    <div className={styles.container}>
      <Panel title="Purchase Your Ship" level="major" ornate>
        <div className={styles.intro}>
          <p>
            You have <strong>{credits.toLocaleString()} CGC</strong> to start your trading empire.
            Choose a ship to begin your journey across the sector.
          </p>
        </div>

        <Table>
          <TableHead>
            <TableRow hoverable={false}>
              <TableHeaderCell>Class</TableHeaderCell>
              <TableHeaderCell align="right">Price</TableHeaderCell>
              <TableHeaderCell align="right">Cargo</TableHeaderCell>
              <TableHeaderCell align="right">Fuel</TableHeaderCell>
              <TableHeaderCell align="center">Crew</TableHeaderCell>
              <TableHeaderCell align="center">Speed</TableHeaderCell>
              <TableHeaderCell align="center">Select</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {SHIP_CLASSES.map((ship) => {
              const affordable = credits >= ship.price
              const isSelected = selectedShip === ship.id
              return (
                <TableRow
                  key={ship.id}
                  className={isSelected ? styles.selected : undefined}
                >
                  <TableCell>
                    <div className={styles.shipInfo}>
                      <span className={styles.shipName}>
                        <Icon name="ship" size="sm" />
                        {ship.name}
                      </span>
                      <span className={styles.shipDesc}>{ship.description}</span>
                    </div>
                  </TableCell>
                  <TableCell
                    numeric
                    color={affordable ? 'default' : 'loss'}
                  >
                    {ship.price.toLocaleString()}
                  </TableCell>
                  <TableCell numeric>{ship.cargo}</TableCell>
                  <TableCell numeric>{ship.fuel}</TableCell>
                  <TableCell align="center">{ship.crew}</TableCell>
                  <TableCell align="center">{ship.speed}</TableCell>
                  <TableCell align="center">
                    <Button
                      size="sm"
                      variant={isSelected ? 'primary' : 'secondary'}
                      onClick={() => setSelectedShip(ship.id)}
                      disabled={!affordable}
                    >
                      {isSelected ? 'Selected' : affordable ? 'Select' : 'Too Expensive'}
                    </Button>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>

        {/* Ship naming and purchase */}
        {selectedShip && canAfford && (
          <div className={styles.purchaseForm}>
            <div className={styles.nameInput}>
              <label htmlFor="ship-name">Name Your Ship:</label>
              <input
                id="ship-name"
                type="text"
                className={styles.input}
                placeholder="Enter ship name..."
                value={shipName}
                onChange={(e) => setShipName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handlePurchase()}
              />
            </div>

            <div className={styles.summary}>
              <div className={styles.summaryRow}>
                <span>Ship Class:</span>
                <span>{selectedClass?.name}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Price:</span>
                <span>{selectedClass?.price.toLocaleString()} CGC</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Remaining:</span>
                <span className={styles.remaining}>
                  {(credits - (selectedClass?.price ?? 0)).toLocaleString()} CGC
                </span>
              </div>
            </div>

            <Button
              fullWidth
              onClick={handlePurchase}
              disabled={isExecuting}
            >
              {isExecuting ? 'Purchasing...' : `Purchase ${selectedClass?.name}`}
            </Button>
          </div>
        )}

        {/* Error display */}
        {(error || cmdError) && (
          <div className={styles.error}>
            <Icon name="warning" size="sm" />
            {error || cmdError?.message}
          </div>
        )}
      </Panel>
    </div>
  )
}

export default ShipPurchase
