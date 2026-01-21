/**
 * API Hooks
 *
 * SWR-based hooks for game data fetching and command execution.
 */

export { useGameStatus, getStatusKey } from './useGameStatus'
export type { UseGameStatusOptions, UseGameStatusResult } from './useGameStatus'

export { useMarket, getMarketKey } from './useMarket'
export type { UseMarketOptions, UseMarketResult } from './useMarket'

export { useRoutes, getRoutesKey, formatDuration } from './useRoutes'
export type { UseRoutesOptions, UseRoutesResult } from './useRoutes'

export { useLog, getLogKey } from './useLog'
export type { UseLogOptions, UseLogResult } from './useLog'

export { useCommand, commands } from './useCommand'
export type { UseCommandResult } from './useCommand'

// Phase 4 hooks
export { useNews, getNewsKey } from './useNews'
export type { UseNewsOptions, UseNewsResult } from './useNews'

export { useMissions, getMissionsKey } from './useMissions'
export type { UseMissionsOptions, UseMissionsResult } from './useMissions'

export { useFactions, getFactionsKey } from './useFactions'
export type { UseFactionsOptions, UseFactionsResult } from './useFactions'

export { useEvents, getEventsKey } from './useEvents'
export type { UseEventsOptions, UseEventsResult } from './useEvents'

export { useContraband, getContrabandKey } from './useContraband'
export type { UseContrabandOptions, UseContrabandResult } from './useContraband'

export { useUpgrades, getUpgradesKey } from './useUpgrades'
export type { UseUpgradesOptions, UseUpgradesResult, DisplayUpgrade, DisplayInstalledUpgrade, DisplayStoredUpgrade } from './useUpgrades'

export { useBanking, getBankingKey } from './useBanking'
export type { UseBankingOptions, UseBankingResult, DisplayCreditProfile, DisplayScoreFactors, DisplayLoan, DisplayLoanProduct, DisplayLender, CreditTier, LoanStatus, LoanType } from './useBanking'
