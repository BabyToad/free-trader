/**
 * StarMap Component
 *
 * Interactive star map using PixiJS for the canvas rendering.
 * Shows locations as nodes, routes as lines, and current ship position.
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import { Application, Graphics, Text, TextStyle, Container } from 'pixi.js'
import type { LocationMapInfo, RouteMapInfo, SystemMapInfo } from '../api/types'

// ============================================================================
// TYPES
// ============================================================================

export interface StarMapProps {
  systems: SystemMapInfo[]
  locations: LocationMapInfo[]
  routes: RouteMapInfo[]
  currentLocationId: string | null
  shipInTransit: boolean
  onLocationSelect?: (locationId: string) => void
  onTravelClick?: (destinationId: string) => void
  width?: number
  height?: number
}

interface LocationNode {
  location: LocationMapInfo
  graphics: Graphics
  label: Text
  x: number
  y: number
}

// ============================================================================
// CONSTANTS
// ============================================================================

const COLORS = {
  background: 0x0a0a0f,
  route: 0x3d3d3d,
  routeHazard: 0x5c3d3d,
  node: 0xd4a84b,
  nodeHover: 0xffd700,
  nodeCurrent: 0x4CAF50,
  nodeSelected: 0x2196F3,
  text: 0xd4a84b,
  textDim: 0x8b7355,
  ship: 0x00ff88,
}

const NODE_SIZES = {
  station: 8,
  planet: 10,
  moon: 7,
  asteroid: 5,
  planetoid: 6,
  settlement: 6,
  gas_giant: 12,
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Calculate viewport transform to fit all locations with padding
 */
function calculateViewport(
  locations: LocationMapInfo[],
  width: number,
  height: number
): { scale: number; offsetX: number; offsetY: number } {
  if (locations.length === 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 }
  }

  const xs = locations.map(l => l.coordinates.x)
  const ys = locations.map(l => l.coordinates.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)

  const dataWidth = maxX - minX || 100
  const dataHeight = maxY - minY || 100
  const padding = 60

  const scaleX = (width - padding * 2) / dataWidth
  const scaleY = (height - padding * 2) / dataHeight
  const scale = Math.min(scaleX, scaleY)

  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2

  return {
    scale,
    offsetX: width / 2 - centerX * scale,
    offsetY: height / 2 - centerY * scale,
  }
}

/**
 * Transform data coordinates to screen coordinates
 */
function toScreen(
  x: number,
  y: number,
  viewport: { scale: number; offsetX: number; offsetY: number }
): { x: number; y: number } {
  return {
    x: x * viewport.scale + viewport.offsetX,
    y: y * viewport.scale + viewport.offsetY,
  }
}

// ============================================================================
// COMPONENT
// ============================================================================

export function StarMap({
  systems: _systems, // Reserved for multi-system view
  locations,
  routes,
  currentLocationId,
  shipInTransit,
  onLocationSelect,
  onTravelClick,
  width = 600,
  height = 400,
}: StarMapProps) {
  void _systems // Suppress unused warning
  const containerRef = useRef<HTMLDivElement>(null)
  const appRef = useRef<Application | null>(null)
  const nodesRef = useRef<Map<string, LocationNode>>(new Map())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [isReady, setIsReady] = useState(false)

  // Initialize PixiJS application
  useEffect(() => {
    if (!containerRef.current) return

    let destroyed = false
    const app = new Application()

    const init = async () => {
      try {
        await app.init({
          width,
          height,
          backgroundColor: COLORS.background,
          antialias: true,
          resolution: window.devicePixelRatio || 1,
          autoDensity: true,
        })

        // Check if component unmounted during async init
        if (destroyed) {
          app.destroy(true, { children: true })
          return
        }

        containerRef.current?.appendChild(app.canvas)
        appRef.current = app
        setIsReady(true)
      } catch (err) {
        console.error('PixiJS init failed:', err)
      }
    }

    init()

    return () => {
      destroyed = true
      setIsReady(false)
      // Only destroy if app was fully initialized
      if (appRef.current) {
        appRef.current.destroy(true, { children: true })
        appRef.current = null
      }
    }
  }, [width, height])

  // Render map content
  useEffect(() => {
    if (!isReady) return
    const app = appRef.current
    if (!app || !app.stage) return

    // Clear existing content
    app.stage.removeChildren()
    nodesRef.current.clear()

    const viewport = calculateViewport(locations, width, height)

    // Create containers for layering
    const routesContainer = new Container()
    const nodesContainer = new Container()
    const labelsContainer = new Container()

    app.stage.addChild(routesContainer)
    app.stage.addChild(nodesContainer)
    app.stage.addChild(labelsContainer)

    // Draw routes first (background layer)
    routes.forEach(route => {
      const fromLoc = locations.find(l => l.id === route.from)
      const toLoc = locations.find(l => l.id === route.to)
      if (!fromLoc || !toLoc) return

      const from = toScreen(fromLoc.coordinates.x, fromLoc.coordinates.y, viewport)
      const to = toScreen(toLoc.coordinates.x, toLoc.coordinates.y, viewport)

      const graphics = new Graphics()
      const color = route.hazardLevel > 0.2 ? COLORS.routeHazard : COLORS.route
      const alpha = 0.4 + route.hazardLevel * 0.3

      graphics.moveTo(from.x, from.y)
      graphics.lineTo(to.x, to.y)
      graphics.stroke({ width: 1, color, alpha })

      routesContainer.addChild(graphics)
    })

    // Draw location nodes
    locations.forEach(location => {
      const screen = toScreen(location.coordinates.x, location.coordinates.y, viewport)
      const size = NODE_SIZES[location.type] || 6

      // Create node graphics
      const graphics = new Graphics()
      const isCurrent = location.id === currentLocationId
      const isSelected = location.id === selectedId

      let nodeColor = COLORS.node
      if (isCurrent) nodeColor = COLORS.nodeCurrent
      else if (isSelected) nodeColor = COLORS.nodeSelected

      // Draw glow for current location
      if (isCurrent) {
        graphics.circle(0, 0, size + 4)
        graphics.fill({ color: nodeColor, alpha: 0.2 })
      }

      // Draw main node
      graphics.circle(0, 0, size)
      graphics.fill({ color: nodeColor, alpha: 0.8 })
      graphics.stroke({ width: 1, color: nodeColor, alpha: 1 })

      graphics.position.set(screen.x, screen.y)
      graphics.eventMode = 'static'
      graphics.cursor = 'pointer'

      // Hover handlers
      graphics.on('pointerover', () => {
        setHoveredId(location.id)
        graphics.scale.set(1.3)
      })

      graphics.on('pointerout', () => {
        setHoveredId(null)
        graphics.scale.set(1.0)
      })

      // Click handler
      graphics.on('pointertap', () => {
        setSelectedId(location.id)
        onLocationSelect?.(location.id)
      })

      nodesContainer.addChild(graphics)

      // Create label
      const labelStyle = new TextStyle({
        fontFamily: '"IBM Plex Mono", monospace',
        fontSize: 10,
        fill: isCurrent ? COLORS.nodeCurrent : COLORS.textDim,
      })
      const label = new Text({ text: location.name, style: labelStyle })
      label.anchor.set(0.5, 0)
      label.position.set(screen.x, screen.y + size + 4)
      labelsContainer.addChild(label)

      // Store reference
      nodesRef.current.set(location.id, {
        location,
        graphics,
        label,
        x: screen.x,
        y: screen.y,
      })
    })

    // Draw ship indicator if in transit
    if (shipInTransit && currentLocationId) {
      const current = nodesRef.current.get(currentLocationId)
      if (current) {
        const shipGraphics = new Graphics()
        shipGraphics.moveTo(0, -8)
        shipGraphics.lineTo(4, 8)
        shipGraphics.lineTo(0, 5)
        shipGraphics.lineTo(-4, 8)
        shipGraphics.closePath()
        shipGraphics.fill({ color: COLORS.ship, alpha: 0.9 })
        shipGraphics.position.set(current.x + 15, current.y - 15)
        nodesContainer.addChild(shipGraphics)
      }
    }

  }, [isReady, locations, routes, currentLocationId, shipInTransit, selectedId, width, height, onLocationSelect])

  // Update hover effect
  useEffect(() => {
    nodesRef.current.forEach((node, id) => {
      if (id === hoveredId) {
        node.label.style.fill = COLORS.nodeHover
      } else if (id === currentLocationId) {
        node.label.style.fill = COLORS.nodeCurrent
      } else {
        node.label.style.fill = COLORS.textDim
      }
    })
  }, [hoveredId, currentLocationId])

  // Handle travel click
  const handleTravelClick = useCallback(() => {
    if (selectedId && selectedId !== currentLocationId) {
      onTravelClick?.(selectedId)
    }
  }, [selectedId, currentLocationId, onTravelClick])

  // Find selected location info
  const selectedLocation = selectedId ? locations.find(l => l.id === selectedId) : null
  const selectedRoute = selectedId ? routes.find(r =>
    (r.from === currentLocationId && r.to === selectedId) ||
    (r.to === currentLocationId && r.from === selectedId)
  ) : null
  const canTravel = selectedId && selectedId !== currentLocationId && selectedRoute && !shipInTransit

  return (
    <div className="star-map">
      <div
        ref={containerRef}
        style={{
          width,
          height,
          borderRadius: '4px',
          overflow: 'hidden',
        }}
      />

      {/* Selection info panel */}
      {selectedLocation && (
        <div className="star-map-info" style={{
          position: 'absolute',
          bottom: '8px',
          left: '8px',
          padding: '8px 12px',
          background: 'rgba(10, 10, 15, 0.9)',
          border: '1px solid var(--brass)',
          borderRadius: '4px',
          fontSize: '12px',
          color: 'var(--amber-text)',
          maxWidth: '200px',
        }}>
          <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
            {selectedLocation.name}
          </div>
          <div style={{ color: 'var(--amber-dim)', fontSize: '10px' }}>
            {selectedLocation.type.charAt(0).toUpperCase() + selectedLocation.type.slice(1)}
            {' • '}TL{selectedLocation.techLevel}
            {' • '}Pop {selectedLocation.population}
          </div>
          <div style={{ marginTop: '4px', fontSize: '10px', opacity: 0.8 }}>
            {selectedLocation.description}
          </div>
          {selectedRoute && (
            <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid var(--border-dim)' }}>
              <div style={{ fontSize: '10px', color: 'var(--amber-dim)' }}>
                {selectedRoute.baseHours}h • {selectedRoute.fuelCost} fuel
                {selectedRoute.hazardLevel > 0.2 && (
                  <span style={{ color: 'var(--loss)' }}> • Hazardous</span>
                )}
              </div>
            </div>
          )}
          {canTravel && (
            <button
              onClick={handleTravelClick}
              style={{
                marginTop: '8px',
                padding: '4px 8px',
                background: 'var(--amber-dim)',
                border: 'none',
                borderRadius: '2px',
                color: 'var(--bg-deepest)',
                fontSize: '10px',
                fontWeight: 'bold',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              TRAVEL
            </button>
          )}
        </div>
      )}
    </div>
  )
}
