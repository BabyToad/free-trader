/**
 * Free Trader - Main Application
 *
 * Orchestrates the game UI based on session and game state.
 */

import { useState, useMemo, useCallback } from 'react'
import useSWR from 'swr'
import { Layout } from './components/Layout'
import { Panel } from './components/Panel'
import { Button } from './components/Button'
import { Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell } from './components/Table'
import { Icon } from './components/Icon'
import { ActionGroup } from './components/ContextPanel'
import { ViewId } from './components/Sidebar'
import { Spinner } from './components/Spinner'
import { Toast } from './components/Toast'

// Context and hooks
import { useGameContext } from './context/GameContext'
import { useGameStatus, useMarket, useRoutes, useLog, useCommand, commands, formatDuration, useEvents, useUpgrades } from './api/hooks'
import { useMapData } from './api/hooks/useMapData'

// Views
import { SessionPicker } from './views/SessionPicker'
import { ShipPurchase } from './views/ShipPurchase'
import { FactionsView } from './views/FactionsView'
import { MissionsView } from './views/MissionsView'
import { NewsView } from './views/NewsView'
import { BankingView } from './views/BankingView'

// Canvas
import { StarMap } from './canvas/StarMap'

// Phase 4 components
import { EventModal, ContrabandBadge, RefuelPrompt } from './components'

/**
 * Main App Component
 */
export default function App() {
  const { activeSessionId, clearActiveSession } = useGameContext()

  // No session - show picker
  if (!activeSessionId) {
    return <SessionPicker />
  }

  // Session active - show game
  return <GameView onExit={clearActiveSession} />
}

/**
 * Main Game View - shown when session is active
 */
/** Pending refuel state for auto-refuel prompt */
interface PendingRefuel {
  destination: string
  destinationName: string
  fuelNeeded: number
  currentFuel: number
  cost: number
}

const FUEL_PRICE = 50 // CGC per unit - should match core constant

function GameView({ onExit }: { onExit: () => void }) {
  const [activeView, setActiveView] = useState<ViewId>('market')
  const [pendingRefuel, setPendingRefuel] = useState<PendingRefuel | null>(null)
  const [selectedCommodity, setSelectedCommodity] = useState<string | null>(null)

  // Fetch game data
  const { status, display, isLoading: statusLoading } = useGameStatus()
  const { items: marketItems, locationName, refresh: refreshMarket } = useMarket()
  const { display: routes, refresh: refreshRoutes } = useRoutes()
  const { display: logEntries, refresh: refreshLog } = useLog({ count: 50 })
  const { execute, isExecuting, error: cmdError, clearError } = useCommand()
  const { mapData, refresh: refreshMap } = useMapData()
  const { activeEvents, pendingCount, refresh: refreshEvents } = useEvents()

  // Transform log entries for Layout component
  const log = useMemo(() => {
    return logEntries.map((entry) => ({
      id: entry.id,
      time: entry.time,
      message: entry.message,
      type: entry.type,
    }))
  }, [logEntries])

  // Transform status for Layout component
  const layoutStatus = useMemo(() => {
    if (!display) return undefined
    return {
      time: display.time,
      speed: display.speed,
      credits: display.credits,
      ship: display.ship
        ? {
            name: display.ship.name,
            location: display.ship.location,
            inTransit: display.ship.inTransit,
            fuel: display.ship.fuel,
            maxFuel: display.ship.maxFuel,
            cargo: display.ship.cargo,
            maxCargo: display.ship.maxCargo,
          }
        : undefined,
    }
  }, [display])

  // Handle speed changes
  const handleSpeedChange = useCallback(async (speed: 0 | 1 | 2 | 3) => {
    await execute(commands.setSpeed(speed))
  }, [execute])

  // Handle command execution
  const handleCommand = async (command: string) => {
    clearError()
    try {
      await execute(command)
      // Refresh relevant data after command
      await Promise.all([refreshMarket(), refreshRoutes(), refreshLog(), refreshMap(), refreshEvents()])
    } catch {
      // Error displayed via cmdError
    }
  }

  // Handle event choice
  const handleEventChoice = async (eventId: string, choiceId: string) => {
    await handleCommand(`respond_event ${eventId} ${choiceId}`)
  }

  // Get the first event that requires a response (for modal display)
  const pendingEvent = activeEvents.find(e => e.requiresResponse)

  // Handle travel from map - with auto-refuel prompt
  const handleTravel = useCallback(async (destinationId: string) => {
    clearError()
    try {
      const route = routes.find(r => r.destinationId === destinationId)
      if (!route || !display?.ship) return

      // Check if we have insufficient fuel - show prompt directly
      const fuelNeeded = route.fuelCost
      const currentFuel = display.ship.fuel

      if (currentFuel < fuelNeeded) {
        // Show refuel prompt
        const fuelToAdd = fuelNeeded - currentFuel
        const cost = fuelToAdd * FUEL_PRICE
        setPendingRefuel({
          destination: destinationId,
          destinationName: route.destinationName,
          fuelNeeded,
          currentFuel,
          cost,
        })
        return
      }

      // We have enough fuel - if docked, undock first
      if (display.ship.docked) {
        const undockResult = await execute(commands.undock())
        if (!undockResult.success) return
      }

      // Now travel
      const result = await execute(commands.travel(destinationId))
      if (result.success) {
        await Promise.all([refreshMarket(), refreshRoutes(), refreshLog(), refreshMap(), refreshEvents()])
      }
    } catch {
      // Error displayed via cmdError
    }
  }, [execute, clearError, routes, display, refreshMarket, refreshRoutes, refreshLog, refreshMap, refreshEvents])

  // Handle refuel + travel acceptance
  const handleRefuelAccept = useCallback(async () => {
    if (!pendingRefuel || !display?.ship) return

    const fuelToAdd = pendingRefuel.fuelNeeded - pendingRefuel.currentFuel

    try {
      // If undocked, dock first to refuel
      if (!display.ship.docked) {
        const dockResult = await execute(commands.dock())
        if (!dockResult.success) {
          setPendingRefuel(null)
          return
        }
      }

      // Refuel (now docked)
      const refuelResult = await execute(commands.refuel(fuelToAdd))
      if (!refuelResult.success) {
        setPendingRefuel(null)
        return
      }

      // Undock
      const undockResult = await execute(commands.undock())
      if (!undockResult.success) {
        setPendingRefuel(null)
        return
      }

      // Travel
      await execute(commands.travel(pendingRefuel.destination))

      // Refresh data
      await Promise.all([refreshMarket(), refreshRoutes(), refreshLog(), refreshMap(), refreshEvents()])
    } finally {
      setPendingRefuel(null)
    }
  }, [pendingRefuel, display, execute, refreshMarket, refreshRoutes, refreshLog, refreshMap, refreshEvents])

  // Handle refuel prompt cancel
  const handleRefuelCancel = useCallback(() => {
    setPendingRefuel(null)
  }, [])

  // Handler for news headline clicks (navigate to news view for now)
  const handleNewsClick = useCallback((_headlineId: string) => {
    setActiveView('news')
  }, [])

  // Quick buy/sell handlers for sidebar buttons
  const handleQuickBuy = useCallback(async () => {
    if (!selectedCommodity) return
    // Buy max affordable quantity (up to cargo capacity)
    const item = marketItems.find(i => i.commodityId === selectedCommodity)
    if (!item || !display?.ship) return
    const maxAffordable = Math.floor(display.credits / item.price)
    const cargoSpace = display.ship.maxCargo - display.ship.cargo
    const quantity = Math.min(maxAffordable, cargoSpace, 10) // Default to 10 or less
    if (quantity > 0) {
      await execute(commands.buy(selectedCommodity, quantity))
      await Promise.all([refreshMarket(), refreshLog()])
    }
  }, [selectedCommodity, marketItems, display, execute, refreshMarket, refreshLog])

  const handleQuickSell = useCallback(async () => {
    if (!selectedCommodity) return
    // Sell all of this commodity
    const item = marketItems.find(i => i.commodityId === selectedCommodity)
    if (!item || item.inCargo === 0) return
    await execute(commands.sell(selectedCommodity, item.inCargo))
    await Promise.all([refreshMarket(), refreshLog()])
  }, [selectedCommodity, marketItems, execute, refreshMarket, refreshLog])

  // Loading state
  if (statusLoading && !status) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-deepest)' }}>
        <Spinner size="lg" label="Loading game..." />
      </div>
    )
  }

  // No ship - show purchase screen
  if (status && !status.ship) {
    return (
      <ShipPurchase
        credits={status.credits}
        onPurchase={() => {
          // Status will auto-refresh via SWR
        }}
      />
    )
  }

  // Calculate alerts (low fuel warning only - pending events shown separately)
  const fuelAlert = display?.ship && display.ship.fuelPercent < 25 ? 1 : 0

  return (
    <Layout
      status={layoutStatus}
      log={log}
      alerts={fuelAlert}
      pendingEvents={pendingCount}
      activeView={activeView}
      onViewChange={setActiveView}
      onCommand={handleCommand}
      onSpeedChange={handleSpeedChange}
      loading={isExecuting}
      contextTitle="Actions"
      onNewsClick={handleNewsClick}
      contextContent={
        <GameActions
          view={activeView}
          status={status}
          onExecute={execute}
          onExit={onExit}
          selectedCommodity={selectedCommodity}
          onQuickBuy={handleQuickBuy}
          onQuickSell={handleQuickSell}
        />
      }
    >
      {activeView === 'market' && (
        <MarketView
          items={marketItems}
          locationName={locationName}
          onExecute={execute}
          selectedCommodity={selectedCommodity}
          onSelectCommodity={setSelectedCommodity}
        />
      )}
      {activeView === 'map' && (
        <MapView
          mapData={mapData}
          routes={routes}
          currentLocation={display?.ship?.location}
          shipInTransit={display?.ship?.inTransit ?? false}
          onTravel={handleTravel}
        />
      )}
      {activeView === 'ship' && (
        <ShipView status={display} onExecute={execute} />
      )}
      {activeView === 'crew' && (
        <CrewView />
      )}
      {activeView === 'missions' && (
        <MissionsView />
      )}
      {activeView === 'factions' && (
        <FactionsView />
      )}
      {activeView === 'news' && (
        <NewsView />
      )}
      {activeView === 'banking' && (
        <BankingView />
      )}

      {/* Event modal - shown when there are events requiring response */}
      {pendingEvent && (
        <EventModal
          event={pendingEvent}
          onChoice={handleEventChoice}
        />
      )}

      {/* Refuel prompt - shown when travel fails due to insufficient fuel */}
      {pendingRefuel && (
        <RefuelPrompt
          destination={pendingRefuel.destinationName}
          fuelNeeded={pendingRefuel.fuelNeeded}
          currentFuel={pendingRefuel.currentFuel}
          cost={pendingRefuel.cost}
          canAfford={display ? display.credits >= pendingRefuel.cost : false}
          onAccept={handleRefuelAccept}
          onCancel={handleRefuelCancel}
        />
      )}

      {/* Command error toast */}
      {cmdError && (
        <Toast
          message={cmdError.message}
          type="error"
          duration={5000}
          onDismiss={clearError}
        />
      )}
    </Layout>
  )
}

/**
 * Context panel actions based on current view
 */
function GameActions({
  view,
  status,
  onExecute,
  onExit,
  selectedCommodity,
  onQuickBuy,
  onQuickSell,
}: {
  view: ViewId
  status: ReturnType<typeof useGameStatus>['status']
  onExecute: (cmd: string) => Promise<unknown>
  onExit: () => void
  selectedCommodity: string | null
  onQuickBuy: () => void
  onQuickSell: () => void
}) {
  const isDocked = status?.ship?.docked ?? false

  return (
    <>
      {view === 'market' && (
        <ActionGroup title="Trade">
          <Button fullWidth disabled={!isDocked || !selectedCommodity} onClick={onQuickBuy}>
            <Icon name="trade" size="sm" /> Quick Buy
          </Button>
          <Button fullWidth variant="secondary" disabled={!isDocked || !selectedCommodity} onClick={onQuickSell}>
            <Icon name="trade" size="sm" /> Quick Sell
          </Button>
        </ActionGroup>
      )}

      {view === 'ship' && (
        <ActionGroup title="Ship">
          {isDocked ? (
            <Button fullWidth onClick={() => onExecute(commands.undock())}>
              <Icon name="ship" size="sm" /> Undock
            </Button>
          ) : (
            <Button fullWidth onClick={() => onExecute(commands.dock())} disabled={status?.ship?.inTransit}>
              <Icon name="ship" size="sm" /> Dock
            </Button>
          )}
          <Button fullWidth variant="secondary" onClick={() => onExecute(commands.refuel(10))} disabled={!isDocked}>
            <Icon name="fuel" size="sm" /> Refuel
          </Button>
        </ActionGroup>
      )}

      <ActionGroup title="Game">
        <Button fullWidth variant="secondary" onClick={onExit}>
          <Icon name="chevronUp" size="sm" /> Exit to Menu
        </Button>
      </ActionGroup>
    </>
  )
}

/**
 * Market View - Commodity prices and trading
 */
function MarketView({
  items,
  locationName,
  onExecute,
  selectedCommodity,
  onSelectCommodity,
}: {
  items: ReturnType<typeof useMarket>['items']
  locationName: string | undefined
  onExecute: (cmd: string) => Promise<unknown>
  selectedCommodity: string | null
  onSelectCommodity: (commodityId: string | null) => void
}) {
  const [quantity, setQuantity] = useState(1)

  const handleBuy = async () => {
    if (!selectedCommodity) return
    await onExecute(commands.buy(selectedCommodity, quantity))
    onSelectCommodity(null)
    setQuantity(1)
  }

  const handleSell = async () => {
    if (!selectedCommodity) return
    await onExecute(commands.sell(selectedCommodity, quantity))
    onSelectCommodity(null)
    setQuantity(1)
  }

  const selectedItem = items.find((i) => i.commodityId === selectedCommodity)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Warning if carrying contraband at this location */}
      <ContrabandBadge expandable />

      <Panel title={`Market - ${locationName || 'Unknown'}`} level="major" ornate>
        <Table>
          <TableHead>
            <TableRow hoverable={false}>
              <TableHeaderCell>Commodity</TableHeaderCell>
              <TableHeaderCell align="right">Price</TableHeaderCell>
              <TableHeaderCell align="center">Supply</TableHeaderCell>
              <TableHeaderCell align="right">In Cargo</TableHeaderCell>
              <TableHeaderCell align="center">Trade</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow
                key={item.commodityId}
                onClick={() => onSelectCommodity(item.commodityId)}
                style={{
                  cursor: 'pointer',
                  background: selectedCommodity === item.commodityId ? 'rgba(255, 106, 0, 0.1)' : undefined,
                }}
              >
                <TableCell>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <Icon name="cargo" size="sm" />
                    {item.name}
                    {item.illegal && (
                      <span style={{ color: 'var(--illegal)', marginLeft: 'var(--space-2)' }}>
                        <Icon name="alert" size="sm" />
                      </span>
                    )}
                  </span>
                </TableCell>
                <TableCell numeric>{item.price.toLocaleString()}</TableCell>
                <TableCell align="center">
                  <SupplyIndicator level={item.supply} />
                </TableCell>
                <TableCell numeric>{item.inCargo > 0 ? item.inCargo : '—'}</TableCell>
                <TableCell align="center">
                  <Button
                    size="sm"
                    variant={selectedCommodity === item.commodityId ? 'primary' : 'secondary'}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectCommodity(item.commodityId)
                    }}
                  >
                    Select
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      {/* Trade panel */}
      {selectedItem && (
        <Panel title={`Trade ${selectedItem.name}`} level="panel">
          <div style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', marginBottom: 'var(--space-2)', color: 'var(--amber-dim)', fontSize: 'var(--text-sm)' }}>
                Quantity:
              </label>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                style={{
                  width: '100px',
                  background: 'var(--bg-deepest)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '2px',
                  padding: 'var(--space-2) var(--space-3)',
                  color: 'var(--amber)',
                  fontFamily: 'var(--font-mono)',
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Button onClick={handleBuy}>
                Buy ({(selectedItem.price * quantity).toLocaleString()} CGC)
              </Button>
              <Button variant="secondary" onClick={handleSell} disabled={selectedItem.inCargo === 0}>
                Sell
              </Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  )
}

function SupplyIndicator({ level }: { level: 'high' | 'medium' | 'low' | 'rare' }) {
  const colors = {
    high: 'var(--profit)',
    medium: 'var(--amber)',
    low: 'var(--warning)',
    rare: 'var(--illegal)',
  }
  const bars = { high: 4, medium: 3, low: 2, rare: 1 }

  return (
    <span style={{ display: 'flex', gap: '2px', justifyContent: 'center' }}>
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          style={{
            width: '4px',
            height: '12px',
            backgroundColor: i <= bars[level] ? colors[level] : 'var(--bg-highlight)',
            borderRadius: '1px',
          }}
        />
      ))}
    </span>
  )
}

/**
 * Map View - Star map with travel routes
 */
function MapView({
  mapData,
  routes,
  currentLocation,
  shipInTransit,
  onTravel,
}: {
  mapData: ReturnType<typeof useMapData>['mapData']
  routes: ReturnType<typeof useRoutes>['display']
  currentLocation: string | undefined
  shipInTransit: boolean
  onTravel: (destination: string) => void
}) {
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null)

  // Find selected route for info panel (reserved for future use)
  const _selectedRoute = selectedLocationId
    ? routes.find((r) => r.destinationId === selectedLocationId)
    : null
  void _selectedRoute // Suppress unused warning

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Star Map Canvas */}
      <Panel title={`Star Map - ${currentLocation || 'Unknown'}`} level="major" ornate>
        {!mapData ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '400px',
            }}
          >
            <Spinner size="md" label="Loading map data..." />
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <StarMap
              systems={mapData.systems}
              locations={mapData.locations}
              routes={mapData.routes}
              currentLocationId={mapData.currentLocationId}
              shipInTransit={shipInTransit}
              onLocationSelect={setSelectedLocationId}
              onTravelClick={onTravel}
              width={700}
              height={400}
            />
          </div>
        )}
      </Panel>

      {/* Routes Table */}
      <Panel title="Available Routes" level="panel">
        {routes.length === 0 ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100px',
              color: 'var(--amber-dim)',
              fontStyle: 'italic',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <Icon name="travel" size="md" />
              <p style={{ marginTop: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
                {shipInTransit ? 'Currently in transit' : 'Dock at a station to access travel routes'}
              </p>
            </div>
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow hoverable={false}>
                <TableHeaderCell>Destination</TableHeaderCell>
                <TableHeaderCell align="right">Travel Time</TableHeaderCell>
                <TableHeaderCell align="right">Fuel Cost</TableHeaderCell>
                <TableHeaderCell align="center">Hazard</TableHeaderCell>
                <TableHeaderCell align="center">Action</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {routes.map((route) => (
                <TableRow
                  key={route.destinationId}
                  style={{
                    background:
                      selectedLocationId === route.destinationId
                        ? 'rgba(255, 106, 0, 0.1)'
                        : undefined,
                  }}
                  onClick={() => setSelectedLocationId(route.destinationId)}
                >
                  <TableCell>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <Icon name="travel" size="sm" />
                      {route.destinationName}
                    </span>
                    <span
                      style={{
                        fontSize: 'var(--text-xs)',
                        color: 'var(--amber-dim)',
                        marginLeft: 'calc(20px + var(--space-2))',
                      }}
                    >
                      {route.description}
                    </span>
                  </TableCell>
                  <TableCell numeric>{formatDuration(route.hours)}</TableCell>
                  <TableCell numeric color={route.canAfford ? 'default' : 'loss'}>
                    {route.fuelCost}
                  </TableCell>
                  <TableCell align="center">
                    <HazardBadge level={route.hazardLabel} />
                  </TableCell>
                  <TableCell align="center">
                    <Button
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        onTravel(route.destinationId)
                      }}
                      variant={route.canAfford ? 'primary' : 'secondary'}
                    >
                      {route.canAfford ? 'Travel' : 'Refuel & Travel'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </div>
  )
}

function HazardBadge({ level }: { level: 'safe' | 'low' | 'moderate' | 'dangerous' }) {
  const colors = {
    safe: 'var(--profit)',
    low: 'var(--amber)',
    moderate: 'var(--warning)',
    dangerous: 'var(--loss)',
  }

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '2px',
        background: `${colors[level]}22`,
        color: colors[level],
        fontSize: 'var(--text-xs)',
        textTransform: 'capitalize',
      }}
    >
      {level}
    </span>
  )
}

/**
 * Ship View - Ship status, cargo, and crew
 */
function ShipView({
  status,
  onExecute,
}: {
  status: ReturnType<typeof useGameStatus>['display']
  onExecute: (cmd: string) => Promise<unknown>
}) {
  if (!status?.ship) {
    return (
      <Panel title="Ship Status" level="major" ornate>
        <p style={{ color: 'var(--amber-dim)', textAlign: 'center', padding: 'var(--space-6)' }}>
          No ship owned
        </p>
      </Panel>
    )
  }

  const ship = status.ship

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Travel Progress - shown when in transit */}
      {ship.travel && (
        <Panel title="In Transit" level="major">
          <div style={{ padding: 'var(--space-2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-2)' }}>
              <span style={{ color: 'var(--amber-dim)' }}>{ship.travel.from}</span>
              <span style={{ color: 'var(--warning)', fontFamily: 'var(--font-mono)' }}>
                ETA: {ship.travel.etaFormatted}
              </span>
              <span style={{ color: 'var(--amber-bright)' }}>{ship.travel.to}</span>
            </div>
            <div
              style={{
                height: '12px',
                backgroundColor: 'var(--bg-deepest)',
                borderRadius: '2px',
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              <div
                style={{
                  width: `${ship.travel.progress}%`,
                  height: '100%',
                  backgroundColor: 'var(--warning)',
                  transition: 'width var(--duration-normal) var(--ease-out)',
                }}
              />
              <Icon
                name="ship"
                size="sm"
                style={{
                  position: 'absolute',
                  left: `calc(${ship.travel.progress}% - 8px)`,
                  top: '-2px',
                  color: 'var(--amber-bright)',
                }}
              />
            </div>
            {/* Skip to Arrival button */}
            <div style={{ marginTop: 'var(--space-3)', textAlign: 'center' }}>
              <Button
                onClick={() => onExecute(commands.wait(ship.travel!.etaHours))}
                variant="secondary"
              >
                <Icon name="travel" size="sm" /> Skip to Arrival ({ship.travel.etaFormatted})
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {/* Ship Overview */}
      <Panel title="Ship Status" level="major" ornate>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
          <Panel level="group">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <Icon name="ship" size="lg" />
              <div>
                <div
                  style={{
                    fontSize: 'var(--text-xl)',
                    fontWeight: 'var(--font-bold)',
                    color: 'var(--amber-bright)',
                  }}
                >
                  {ship.name}
                </div>
                <div style={{ color: 'var(--amber-dim)' }}>{ship.class}</div>
              </div>
            </div>
          </Panel>

          <Panel level="group">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <StatusBar
                label="Hull"
                current={ship.hull}
                max={ship.maxHull}
                color={ship.hullPercent < 25 ? 'var(--loss)' : ship.hullPercent < 50 ? 'var(--warning)' : 'var(--profit)'}
              />
              <StatusBar
                label="Fuel"
                current={ship.fuel}
                max={ship.maxFuel}
                color="var(--info)"
              />
              <StatusBar
                label="Cargo"
                current={ship.cargo}
                max={ship.maxCargo}
                color="var(--amber)"
              />
            </div>
          </Panel>
        </div>

        <div style={{ marginTop: 'var(--space-4)' }}>
          <Panel level="group">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-4)', textAlign: 'center' }}>
              <div>
                <div style={{ color: 'var(--amber-dim)', fontSize: 'var(--text-xs)', marginBottom: 'var(--space-1)' }}>
                  Location
                </div>
                <div style={{ color: 'var(--amber)', fontFamily: 'var(--font-mono)' }}>
                  {ship.location}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--amber-dim)', fontSize: 'var(--text-xs)', marginBottom: 'var(--space-1)' }}>
                  Status
                </div>
                <div style={{ color: ship.inTransit ? 'var(--warning)' : ship.docked ? 'var(--profit)' : 'var(--amber)', fontFamily: 'var(--font-mono)' }}>
                  {ship.inTransit ? 'In Transit' : ship.docked ? 'Docked' : 'In Space'}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--amber-dim)', fontSize: 'var(--text-xs)', marginBottom: 'var(--space-1)' }}>
                  Crew
                </div>
                <div style={{ color: 'var(--amber)', fontFamily: 'var(--font-mono)' }}>
                  {ship.crew}/{ship.maxCrew}
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </Panel>

      {/* Contraband Warning - shown when carrying illegal goods */}
      <ContrabandBadge expandable />

      {/* Cargo Hold */}
      <Panel title={`Cargo Hold (${ship.cargo}/${ship.maxCargo})`} level="panel">
        {ship.cargoItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-4)', color: 'var(--amber-dim)', fontStyle: 'italic' }}>
            <Icon name="cargo" size="lg" />
            <p style={{ marginTop: 'var(--space-2)' }}>Cargo hold empty</p>
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow hoverable={false}>
                <TableHeaderCell>Commodity</TableHeaderCell>
                <TableHeaderCell align="right">Qty</TableHeaderCell>
                <TableHeaderCell align="right">Paid</TableHeaderCell>
                <TableHeaderCell>From</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {ship.cargoItems.map((item) => (
                <TableRow key={item.commodityId}>
                  <TableCell>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <Icon name="cargo" size="sm" />
                      {item.name}
                    </span>
                  </TableCell>
                  <TableCell numeric>{item.quantity}</TableCell>
                  <TableCell numeric>{item.purchasePrice.toLocaleString()}</TableCell>
                  <TableCell>{item.purchaseLocation}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {/* Crew Roster */}
      <Panel title={`Crew (${ship.crew}/${ship.maxCrew})`} level="panel">
        {ship.crewMembers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-4)', color: 'var(--amber-dim)', fontStyle: 'italic' }}>
            <Icon name="crew" size="lg" />
            <p style={{ marginTop: 'var(--space-2)' }}>No crew hired</p>
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow hoverable={false}>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell>Role</TableHeaderCell>
                <TableHeaderCell align="center">Skill</TableHeaderCell>
                <TableHeaderCell align="center">Loyalty</TableHeaderCell>
                <TableHeaderCell align="right">Wage/day</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {ship.crewMembers.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <Icon name="crew" size="sm" />
                      {member.name}
                    </span>
                  </TableCell>
                  <TableCell>{member.roleLabel}</TableCell>
                  <TableCell align="center">
                    <SkillBadge level={member.skill} label={member.skillLabel} />
                  </TableCell>
                  <TableCell align="center">
                    <LoyaltyBadge loyalty={member.loyalty} label={member.loyaltyLabel} />
                  </TableCell>
                  <TableCell numeric>{member.wage}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {/* Ship Upgrades */}
      <UpgradesPanel onExecute={onExecute} />
    </div>
  )
}

/**
 * Ship Upgrades Panel
 */
function UpgradesPanel({ onExecute }: { onExecute: (cmd: string) => Promise<unknown> }) {
  const { available, installed, stored, slotsUsed, slotsTotal, isLoading, refresh } = useUpgrades()
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

  const filteredAvailable = selectedCategory
    ? available.filter(u => u.category === selectedCategory)
    : available

  const categories = ['cargo', 'fuel', 'hull', 'engine', 'utility']

  const handleInstall = async (upgradeId: string) => {
    await onExecute(commands.installUpgrade(upgradeId))
    await refresh()
  }

  const handleRemove = async (upgradeId: string) => {
    await onExecute(commands.removeUpgrade(upgradeId))
    await refresh()
  }

  if (isLoading) {
    return (
      <Panel title="Ship Upgrades" level="panel">
        <div style={{ textAlign: 'center', padding: 'var(--space-4)', color: 'var(--amber-dim)' }}>
          <Spinner size="sm" label="Loading upgrades..." />
        </div>
      </Panel>
    )
  }

  return (
    <Panel title={`Ship Upgrades (${slotsUsed}/${slotsTotal} slots)`} level="panel">
      {/* Installed Upgrades */}
      {installed.length > 0 && (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <h4 style={{ color: 'var(--amber)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-2)' }}>
            Installed
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {installed.map((upgrade, idx) => (
              <div
                key={`${upgrade.upgradeId}-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 'var(--space-2) var(--space-3)',
                  background: 'var(--bg-highlight)',
                  border: '1px solid var(--profit)',
                  borderRadius: '2px',
                }}
              >
                <div>
                  <div style={{ color: 'var(--amber-bright)', fontWeight: 500 }}>
                    {upgrade.name}
                    {upgrade.stackNumber > 1 && (
                      <span style={{ color: 'var(--amber-dim)', marginLeft: 'var(--space-2)' }}>
                        (#{upgrade.stackNumber})
                      </span>
                    )}
                  </div>
                  <div style={{ color: 'var(--profit)', fontSize: 'var(--text-xs)' }}>
                    {upgrade.effectsDescription}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleRemove(upgrade.upgradeId)}
                  title={`Remove for ${upgrade.removalCostFormatted}`}
                >
                  Remove ({upgrade.removalCostFormatted})
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stored Upgrades */}
      {stored.length > 0 && (
        <div style={{ marginBottom: 'var(--space-4)' }}>
          <h4 style={{ color: 'var(--amber)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-2)' }}>
            In Storage (free to install)
          </h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            {stored.map((upgrade, idx) => (
              <Button
                key={`${upgrade.upgradeId}-${idx}`}
                size="sm"
                onClick={() => handleInstall(upgrade.upgradeId)}
                title={upgrade.description}
              >
                {upgrade.name}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div style={{ marginBottom: 'var(--space-3)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <Button
            size="sm"
            variant={selectedCategory === null ? 'primary' : 'secondary'}
            onClick={() => setSelectedCategory(null)}
          >
            All
          </Button>
          {categories.map(cat => (
            <Button
              key={cat}
              size="sm"
              variant={selectedCategory === cat ? 'primary' : 'secondary'}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* Available Upgrades */}
      {filteredAvailable.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-4)', color: 'var(--amber-dim)', fontStyle: 'italic' }}>
          <Icon name="ship" size="lg" />
          <p style={{ marginTop: 'var(--space-2)' }}>No upgrades available</p>
        </div>
      ) : (
        <Table>
          <TableHead>
            <TableRow hoverable={false}>
              <TableHeaderCell>Upgrade</TableHeaderCell>
              <TableHeaderCell align="right">Price</TableHeaderCell>
              <TableHeaderCell align="center">Slots</TableHeaderCell>
              <TableHeaderCell align="center">Action</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredAvailable.map((upgrade) => (
              <TableRow key={upgrade.id}>
                <TableCell>
                  <div>
                    <span style={{ color: 'var(--amber-bright)' }}>{upgrade.name}</span>
                    {upgrade.currentStack > 0 && (
                      <span style={{ color: 'var(--profit)', marginLeft: 'var(--space-2)', fontSize: 'var(--text-xs)' }}>
                        ({upgrade.currentStack}/{upgrade.maxStack})
                      </span>
                    )}
                  </div>
                  <div style={{ color: 'var(--amber-dim)', fontSize: 'var(--text-xs)' }}>
                    {upgrade.effectsDescription}
                  </div>
                  {upgrade.factionRequired && !upgrade.factionRequired.hasRequiredRep && (
                    <div style={{ color: 'var(--warning)', fontSize: 'var(--text-xs)' }}>
                      Requires {upgrade.factionRequired.minReputation}+ rep with {upgrade.factionRequired.factionName}
                    </div>
                  )}
                </TableCell>
                <TableCell numeric>{upgrade.priceFormatted}</TableCell>
                <TableCell align="center">{upgrade.slotCost}</TableCell>
                <TableCell align="center">
                  {upgrade.canInstall ? (
                    <Button size="sm" onClick={() => handleInstall(upgrade.id)}>
                      Install
                    </Button>
                  ) : (
                    <span style={{ color: 'var(--amber-dim)', fontSize: 'var(--text-xs)' }}>
                      {upgrade.cannotInstallReason}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  )
}

function SkillBadge({ level, label }: { level: number; label: string }) {
  const colors: Record<number, string> = {
    1: 'var(--amber-dim)',
    2: 'var(--amber)',
    3: 'var(--amber-bright)',
    4: 'var(--profit)',
    5: 'var(--gold)',
  }
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '2px',
        background: `${colors[level] ?? colors[1]}22`,
        color: colors[level] ?? colors[1],
        fontSize: 'var(--text-xs)',
      }}
    >
      {'★'.repeat(level)}
      <span style={{ marginLeft: '4px' }}>{label}</span>
    </span>
  )
}

function LoyaltyBadge({ loyalty, label }: { loyalty: number; label: string }) {
  let color = 'var(--amber)'
  if (loyalty >= 80) color = 'var(--profit)'
  else if (loyalty >= 60) color = 'var(--amber-bright)'
  else if (loyalty < 40) color = 'var(--warning)'
  else if (loyalty < 20) color = 'var(--loss)'

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '2px',
        background: `${color}22`,
        color,
        fontSize: 'var(--text-xs)',
      }}
    >
      {label}
    </span>
  )
}

function StatusBar({
  label,
  current,
  max,
  color,
}: {
  label: string
  current: number
  max: number
  color: string
}) {
  const percent = (current / max) * 100
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--amber-dim)' }}>{label}</span>
        <span style={{ fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)' }}>
          {current}/{max}
        </span>
      </div>
      <div
        style={{
          height: '8px',
          backgroundColor: 'var(--bg-deepest)',
          borderRadius: '2px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            backgroundColor: color,
            transition: 'width var(--duration-normal) var(--ease-out)',
          }}
        />
      </div>
    </div>
  )
}

/**
 * Crew View - Crew roster with hiring functionality
 */
function CrewView() {
  const { activeSessionId } = useGameContext()
  const { execute, isExecuting } = useCommand()
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  // Fetch crew data
  const fetcher = useCallback(async () => {
    if (!activeSessionId) return null
    const [crew, shipDocked, shipClassId, shipClasses, shipCrewIds] = await Promise.all([
      fetch(`/api/games/${activeSessionId}/state/player.crew`).then(r => r.json()).then(d => d.value),
      fetch(`/api/games/${activeSessionId}/state/playerShip.docked`).then(r => r.json()).then(d => d.value),
      fetch(`/api/games/${activeSessionId}/state/playerShip.classId`).then(r => r.json()).then(d => d.value),
      fetch(`/api/games/${activeSessionId}/state/shipClasses`).then(r => r.json()).then(d => d.value),
      fetch(`/api/games/${activeSessionId}/state/playerShip.crew`).then(r => r.json()).then(d => d.value),
    ])
    return { crew, shipDocked, shipClassId, shipClasses, shipCrewIds }
  }, [activeSessionId, refreshTrigger])

  const { data, isLoading } = useSWR(
    activeSessionId ? `crew-${activeSessionId}-${refreshTrigger}` : null,
    fetcher,
    { refreshInterval: 5000 }
  )

  const crew = data?.crew ?? []
  const isDocked = data?.shipDocked ?? false
  const maxCrew = data?.shipClasses?.[data?.shipClassId]?.crewMax ?? 0
  const currentCrew = data?.shipCrewIds?.length ?? 0

  const CREW_ROLES = [
    { role: 'pilot', name: 'Pilot', wage: 75, desc: 'Navigates the ship' },
    { role: 'engineer', name: 'Engineer', wage: 50, desc: 'Maintains ship systems' },
    { role: 'gunner', name: 'Gunner', wage: 40, desc: 'Operates weapons' },
    { role: 'medic', name: 'Medic', wage: 60, desc: 'Provides medical care' },
    { role: 'cargo_master', name: 'Cargo Master', wage: 35, desc: 'Manages cargo' },
    { role: 'general', name: 'General Crew', wage: 20, desc: 'General duties' },
  ]

  const handleHire = async (role: string) => {
    await execute(`hire ${role}`)
    setRefreshTrigger(t => t + 1)
  }

  const handleFire = async (crewId: string) => {
    if (confirm('Are you sure you want to fire this crew member?')) {
      await execute(`fire ${crewId}`)
      setRefreshTrigger(t => t + 1)
    }
  }

  if (isLoading && !data) {
    return (
      <Panel title="Crew Roster" level="major" ornate scrollable>
        <div style={{ padding: 'var(--space-4)', color: 'var(--amber-dim)' }}>
          Loading crew...
        </div>
      </Panel>
    )
  }

  return (
    <Panel title="Crew Roster" level="major" ornate scrollable>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        {/* Current crew section */}
        <div>
          <h3 style={{ color: 'var(--amber)', fontSize: 'var(--font-size-md)', marginBottom: 'var(--space-3)' }}>
            Current Crew ({currentCrew}/{maxCrew})
          </h3>
          {crew.length === 0 ? (
            <p style={{ color: 'var(--amber-dim)', fontStyle: 'italic' }}>No crew members yet</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {crew.map((member: any) => (
                <div
                  key={member.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: 'var(--space-3)',
                    background: 'var(--bg-panel)',
                    border: '1px solid var(--brass)',
                    borderRadius: '2px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                    <Icon name="crew" size="sm" />
                    <div>
                      <div style={{ color: 'var(--amber)', fontWeight: 500 }}>{member.name}</div>
                      <div style={{ color: 'var(--amber-dim)', fontSize: 'var(--font-size-sm)' }}>
                        {member.role.replace('_', ' ')} • Skill {member.skill} • {member.wage} CGC/day
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleFire(member.id)}
                    disabled={isExecuting}
                  >
                    Fire
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Hire section */}
        <div>
          <h3 style={{ color: 'var(--amber)', fontSize: 'var(--font-size-md)', marginBottom: 'var(--space-3)' }}>
            Hire Crew
          </h3>
          {!isDocked ? (
            <p style={{ color: 'var(--warning)', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <Icon name="alert" size="sm" /> Must be docked to hire crew
            </p>
          ) : currentCrew >= maxCrew ? (
            <p style={{ color: 'var(--warning)', fontStyle: 'italic' }}>
              Ship at maximum crew capacity
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 'var(--space-3)' }}>
              {CREW_ROLES.map(({ role, name, wage, desc }) => (
                <button
                  key={role}
                  onClick={() => handleHire(role)}
                  disabled={isExecuting || !isDocked || currentCrew >= maxCrew}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 'var(--space-1)',
                    padding: 'var(--space-3)',
                    background: 'var(--bg-panel)',
                    border: '1px solid var(--brass)',
                    borderRadius: '2px',
                    cursor: isDocked && currentCrew < maxCrew ? 'pointer' : 'not-allowed',
                    opacity: isDocked && currentCrew < maxCrew ? 1 : 0.5,
                    textAlign: 'left',
                    transition: 'all var(--duration-fast)',
                  }}
                  onMouseEnter={e => {
                    if (isDocked && currentCrew < maxCrew) {
                      e.currentTarget.style.background = 'var(--bg-highlight)'
                      e.currentTarget.style.borderColor = 'var(--amber)'
                    }
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'var(--bg-panel)'
                    e.currentTarget.style.borderColor = 'var(--brass)'
                  }}
                >
                  <span style={{ color: 'var(--amber)', fontWeight: 500 }}>{name}</span>
                  <span style={{ color: 'var(--amber-dim)', fontSize: 'var(--font-size-sm)' }}>
                    {desc}
                  </span>
                  <span style={{ color: 'var(--profit)', fontSize: 'var(--font-size-sm)' }}>
                    {wage} CGC/day
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Panel>
  )
}
