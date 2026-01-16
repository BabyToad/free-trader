import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SWRConfig } from 'swr'
import { GameProvider } from './context/GameContext'
import App from './App'

import './styles/tokens.css'
import './styles/typography.css'
import './styles/global.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SWRConfig
      value={{
        // Global SWR configuration
        revalidateOnFocus: true,
        revalidateOnReconnect: true,
        dedupingInterval: 1000,
        errorRetryCount: 3,
        errorRetryInterval: 5000,
      }}
    >
      <GameProvider>
        <App />
      </GameProvider>
    </SWRConfig>
  </StrictMode>
)
