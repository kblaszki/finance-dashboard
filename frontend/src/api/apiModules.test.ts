import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    getBlob: vi.fn(),
  },
}))

import { apiClient } from './client'
import {
  register,
  login,
  fetchMe,
  logoutRemote,
  fetchAuthConfig,
  updateProfile,
  updatePassword,
  updateEmail,
} from './authApi'
import {
  fetchAccounts,
  createAccount,
  fetchAccount,
  fetchAccountBalanceHistory,
  updateAccount,
  deleteAccount,
  supportsAssetTrades,
  supportsPreciousMetals,
  supportsTreasuryBonds,
} from './accountsApi'
import { fetchAccountHoldings } from './holdingsApi'
import {
  fetchAssetTrades,
  createAssetTrade,
  deleteAssetTrade,
} from './assetTradesApi'
import {
  fetchBondPositions,
  createBondPosition,
  updateBondPosition,
  deleteBondPosition,
} from './bondPositionsApi'
import {
  fetchMetalPositions,
  createMetalPosition,
  updateMetalPosition,
  deleteMetalPosition,
} from './metalPositionsApi'
import {
  fetchCorporateActions,
  createCorporateAction,
} from './corporateActionsApi'
import {
  fetchPositionTransfers,
  createPositionTransfer,
} from './positionTransfersApi'
import {
  fetchTaxOverview,
  fetchTaxChecklist,
  setTaxChecklistItem,
  fetchPit38Report,
  freezePit38Report,
  downloadPit38Csv,
  fetchPitZg,
  freezePitZg,
  downloadPitZgCsv,
  fetchCryptoPit,
  freezeCryptoPit,
  downloadCryptoPitCsv,
  fetchRental,
  downloadRentalCsv,
  fetchWrapperEvents,
  createWrapperEvent,
  deleteWrapperEvent,
  fetchLossCarryforwards,
  createLossCarryforward,
  updateLossCarryforward,
  deleteLossCarryforward,
  simulatePreSell,
} from './taxApi'
import {
  fetchTransactions,
  createTransaction,
  deleteTransaction,
  updateTransaction,
  exportTransactionsCsv,
  importTransactionsCsv,
  previewTransactionsImport,
  previewImportColumns,
  applyImportColumnMapping,
  commitImportColumnMapping,
  fetchImportPresets,
  createImportPreset,
  updateImportPreset,
  deleteImportPreset,
} from './transactionsApi'
import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  exportCategoriesCsv,
  previewCategoriesImport,
  importCategoriesCsv,
} from './categoriesApi'
import {
  fetchTags,
  createTag,
  updateTag,
  deleteTag,
} from './tagsApi'
import {
  fetchSharedPeople,
  createSharedPerson,
  updateSharedPerson,
  deleteSharedPerson,
  fetchSharedPools,
  fetchSharedPool,
  createSharedPool,
  updateSharedPool,
  deleteSharedPool,
  createSharedContribution,
  updateSharedContribution,
  deleteSharedContribution,
  setSharedPoolTransaction,
  clearSharedPoolTransaction,
} from './sharedPoolsApi'
import {
  fetchCategoryDescriptionRules,
  createCategoryDescriptionRule,
  updateCategoryDescriptionRule,
  deleteCategoryDescriptionRule,
} from './categoryDescriptionRulesApi'
import {
  fetchCategoryBreakdown,
  fetchPeriodSummary,
  fetchTagBreakdown,
  fetchCashflowHistory,
  fetchNetWorth,
  fetchNetWorthHistory,
  fetchCashflowRolling12m,
  fetchRecentActivity,
} from './statisticsApi'
import {
  fetchTransfers,
  createTransfer,
  updateTransfer,
  deleteTransfer,
  exportTransfersCsv,
  previewTransfersImport,
  importTransfersCsv,
} from './transfersApi'
import {
  searchInstruments,
  addInstrumentToAllowlist,
  fetchInstrumentHistory,
} from './instrumentsApi'
import { fetchAppConfig, updateAppConfig } from './appConfigApi'
import {
  fetchWatchlist,
  addToWatchlist,
  removeFromWatchlist,
} from './watchlistApi'

describe('API modules', () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockResolvedValue({})
    vi.mocked(apiClient.post).mockResolvedValue({ user: {} })
    vi.mocked(apiClient.put).mockResolvedValue({})
    vi.mocked(apiClient.patch).mockResolvedValue({})
    vi.mocked(apiClient.delete).mockResolvedValue(undefined)
    vi.mocked(apiClient.getBlob).mockResolvedValue(new Blob(['csv']))
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('authApi calls correct endpoints', async () => {
    await fetchAuthConfig()
    expect(apiClient.get).toHaveBeenCalledWith('/api/auth/config')

    await register('a@b.c', 'user', 'pass')
    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/register', {
      email: 'a@b.c',
      username: 'user',
      password: 'pass',
    })

    await login('a@b.c', 'pass')
    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/login', {
      login: 'a@b.c',
      password: 'pass',
    })

    await fetchMe()
    expect(apiClient.get).toHaveBeenCalledWith('/api/auth/me')

    await updateProfile('newname')
    expect(apiClient.patch).toHaveBeenCalledWith('/api/auth/profile', { username: 'newname' })

    await updatePassword('old', 'newpass99')
    expect(apiClient.patch).toHaveBeenCalledWith('/api/auth/password', {
      currentPassword: 'old',
      newPassword: 'newpass99',
    })

    await updateEmail('x@y.z', 'old')
    expect(apiClient.patch).toHaveBeenCalledWith('/api/auth/email', {
      email: 'x@y.z',
      currentPassword: 'old',
    })

    await logoutRemote()
    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/logout', {})
  })

  it('accountsApi calls correct endpoints', async () => {
    await fetchAccounts()
    expect(apiClient.get).toHaveBeenCalledWith('/api/accounts')

    await createAccount({
      name: 'Checking',
      currency: 'PLN',
      openingBalance: 10,
      accountType: 'BANK',
    })
    expect(apiClient.post).toHaveBeenCalledWith('/api/accounts', {
      name: 'Checking',
      currency: 'PLN',
      openingBalance: 10,
      accountType: 'BANK',
    })

    await fetchAccount(7)
    expect(apiClient.get).toHaveBeenCalledWith('/api/accounts/7')

    await fetchAccountBalanceHistory(7, { month: '2026-01', months: 6 })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/7/balance-history?month=2026-01&months=6',
    )

    await fetchAccountBalanceHistory(7)
    expect(apiClient.get).toHaveBeenCalledWith('/api/accounts/7/balance-history')

    await updateAccount(7, { name: 'Renamed', description: null })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/accounts/7', {
      name: 'Renamed',
      description: null,
    })

    await deleteAccount(7)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/accounts/7')
  })

  it('transactionsApi calls correct endpoints', async () => {
    await fetchTransactions(3, { month: '2026-03' })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/3/transactions?month=2026-03',
    )

    await createTransaction(3, {
      type: 'INCOME',
      amount: 12.5,
      description: 'Pay',
      categoryId: 4,
      tagIds: [1, 2],
    })
    expect(apiClient.post).toHaveBeenCalledWith('/api/accounts/3/transactions', {
      type: 'INCOME',
      amount: 12.5,
      description: 'Pay',
      categoryId: 4,
      tagIds: [1, 2],
    })

    await deleteTransaction(3, 9)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/accounts/3/transactions/9')

    await updateTransaction(3, 9, { amount: 4, type: 'EXPENSE', tagIds: [] })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/accounts/3/transactions/9', {
      amount: 4,
      type: 'EXPENSE',
      tagIds: [],
    })

    await exportTransactionsCsv(3)
    expect(apiClient.getBlob).toHaveBeenCalledWith(
      '/api/accounts/3/transactions/export',
    )

    await previewTransactionsImport(3, 'id,type\n')
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/transactions/import/preview',
      { csv: 'id,type\n' },
    )

    await importTransactionsCsv(3, 'id,type\n', [])
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/transactions/import',
      { csv: 'id,type\n', categoryMappings: [], descriptionMappings: [] },
    )

    await previewImportColumns(3, 'Date,Amount\n')
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/transactions/import/columns/preview',
      { csv: 'Date,Amount\n' },
    )

    const columnMapping = {
      occurredAt: 0,
      amount: 1,
      amountSignMode: 'negativeIsExpense' as const,
    }
    await applyImportColumnMapping(3, 'Date,Amount\n', columnMapping)
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/transactions/import/columns/apply',
      { csv: 'Date,Amount\n', columnMapping },
    )

    await commitImportColumnMapping(3, 'Date,Amount\n', columnMapping, [])
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/transactions/import/columns/commit',
      {
        csv: 'Date,Amount\n',
        columnMapping,
        categoryMappings: [],
        descriptionMappings: [],
      },
    )

    await fetchImportPresets(3)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/3/import-presets',
    )

    await createImportPreset(3, {
      name: 'Bank',
      headers: ['Date', 'Amount'],
      columnMapping,
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/import-presets',
      {
        name: 'Bank',
        headers: ['Date', 'Amount'],
        columnMapping,
      },
    )

    await updateImportPreset(3, 9, { name: 'Card' })
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/accounts/3/import-presets/9',
      { name: 'Card' },
    )

    await deleteImportPreset(3, 9)
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/accounts/3/import-presets/9',
    )
  })

  it('categoryDescriptionRulesApi calls correct endpoints', async () => {
    await fetchCategoryDescriptionRules()
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/category-description-rules',
    )

    await createCategoryDescriptionRule({
      pattern: 'zabka',
      ledgerType: 'EXPENSE',
      categoryId: 2,
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/category-description-rules',
      { pattern: 'zabka', ledgerType: 'EXPENSE', categoryId: 2 },
    )

    await updateCategoryDescriptionRule(5, { pattern: 'uber' })
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/category-description-rules/5',
      { pattern: 'uber' },
    )

    await deleteCategoryDescriptionRule(5)
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/category-description-rules/5',
    )
  })

  it('categoriesApi calls correct endpoints', async () => {
    await fetchCategories()
    expect(apiClient.get).toHaveBeenCalledWith('/api/categories')

    await createCategory({ name: 'Food', parentId: 1 })
    expect(apiClient.post).toHaveBeenCalledWith('/api/categories', {
      name: 'Food',
      parentId: 1,
    })

    await updateCategory(2, { name: 'Groceries', parentId: null })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/categories/2', {
      name: 'Groceries',
      parentId: null,
    })

    await deleteCategory(2)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/categories/2')

    await exportCategoriesCsv()
    expect(apiClient.getBlob).toHaveBeenCalledWith('/api/categories/export')

    await previewCategoriesImport('csv-body')
    expect(apiClient.post).toHaveBeenCalledWith('/api/categories/import/preview', {
      csv: 'csv-body',
    })

    await importCategoriesCsv('csv-body')
    expect(apiClient.post).toHaveBeenCalledWith('/api/categories/import', {
      csv: 'csv-body',
    })
  })

  it('tagsApi calls correct endpoints', async () => {
    await fetchTags()
    expect(apiClient.get).toHaveBeenCalledWith('/api/tags')

    await createTag({ name: 'Work' })
    expect(apiClient.post).toHaveBeenCalledWith('/api/tags', { name: 'Work' })

    await updateTag(2, { name: 'Office' })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/tags/2', { name: 'Office' })

    await deleteTag(2)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/tags/2')
  })

  it('sharedPoolsApi calls correct endpoints', async () => {
    await fetchSharedPeople()
    expect(apiClient.get).toHaveBeenCalledWith('/api/shared-people')

    await createSharedPerson({ name: 'Anna' })
    expect(apiClient.post).toHaveBeenCalledWith('/api/shared-people', { name: 'Anna' })

    await updateSharedPerson(3, { name: 'Ann' })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/shared-people/3', { name: 'Ann' })

    await deleteSharedPerson(3)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/shared-people/3')

    await fetchSharedPools()
    expect(apiClient.get).toHaveBeenCalledWith('/api/shared-pools')

    await fetchSharedPool(4)
    expect(apiClient.get).toHaveBeenCalledWith('/api/shared-pools/4')

    await createSharedPool({ name: 'Flat', currency: 'PLN' })
    expect(apiClient.post).toHaveBeenCalledWith('/api/shared-pools', {
      name: 'Flat',
      currency: 'PLN',
    })

    await updateSharedPool(4, { shareMode: 'EQUAL' })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/shared-pools/4', { shareMode: 'EQUAL' })

    await deleteSharedPool(4)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/shared-pools/4')

    await createSharedContribution(4, {
      personId: null,
      amount: 10,
      occurredAt: '2026-03-01',
    })
    expect(apiClient.post).toHaveBeenCalledWith('/api/shared-pools/4/contributions', {
      personId: null,
      amount: 10,
      occurredAt: '2026-03-01',
    })

    await updateSharedContribution(4, 8, {
      personId: 3,
      amount: 12,
      occurredAt: '2026-03-02',
    })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/shared-pools/4/contributions/8', {
      personId: 3,
      amount: 12,
      occurredAt: '2026-03-02',
    })

    await deleteSharedContribution(4, 8)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/shared-pools/4/contributions/8')

    await setSharedPoolTransaction(4, 9, { amount: 5 })
    expect(apiClient.put).toHaveBeenCalledWith('/api/shared-pools/4/transactions/9', { amount: 5 })

    await clearSharedPoolTransaction(4, 9)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/shared-pools/4/transactions/9')
  })

  it('statisticsApi calls correct endpoints', async () => {
    await fetchCategoryBreakdown('2026-08')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/category-breakdown?month=2026-08',
    )

    await fetchCategoryBreakdown('2026-02', 'quarter')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/category-breakdown?month=2026-02&period=quarter',
    )

    await fetchPeriodSummary('2026-08', 'PLN')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/period-summary?month=2026-08&currency=PLN',
    )

    await fetchTagBreakdown('2026-08', 'PLN', 'year')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/tag-breakdown?month=2026-08&currency=PLN&period=year',
    )

    await fetchCashflowHistory('2026-01', 'EUR', 6)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/cashflow-history?month=2026-01&currency=EUR&months=6',
    )

    await fetchNetWorth('PLN')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/net-worth?currency=PLN',
    )

    await fetchNetWorthHistory('EUR', 24, '2026-10')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/net-worth-history?currency=EUR&months=24&month=2026-10',
    )

    await fetchCashflowRolling12m('USD')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/cashflow-rolling-12m?currency=USD',
    )

    await fetchRecentActivity(8)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/statistics/recent-activity?limit=8',
    )
  })

  it('transfersApi calls correct endpoints', async () => {
    await fetchTransfers({ limit: 50 })
    expect(apiClient.get).toHaveBeenCalledWith('/api/transfers?limit=50')

    await createTransfer({
      fromAccountId: 1,
      toAccountId: 2,
      amountFrom: 100,
      amountTo: 25,
      description: 'FX move',
      categoryId: 10,
    })
    expect(apiClient.post).toHaveBeenCalledWith('/api/transfers', {
      fromAccountId: 1,
      toAccountId: 2,
      amountFrom: 100,
      amountTo: 25,
      description: 'FX move',
      categoryId: 10,
    })

    await updateTransfer(9, { amountFrom: 50, categoryId: null })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/transfers/9', {
      amountFrom: 50,
      categoryId: null,
    })

    await deleteTransfer(9)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/transfers/9')

    await exportTransfersCsv()
    expect(apiClient.getBlob).toHaveBeenCalledWith('/api/transfers/export')

    await previewTransfersImport('csv-body')
    expect(apiClient.post).toHaveBeenCalledWith('/api/transfers/import/preview', {
      csv: 'csv-body',
    })

    await previewTransfersImport('csv-body', [
      { name: 'A', currency: 'PLN', accountId: 1 },
    ])
    expect(apiClient.post).toHaveBeenCalledWith('/api/transfers/import/preview', {
      csv: 'csv-body',
      accountMappings: [{ name: 'A', currency: 'PLN', accountId: 1 }],
    })

    await importTransfersCsv(
      'csv-body',
      [{ name: 'A', currency: 'PLN', accountId: 1 }],
      [2],
    )
    expect(apiClient.post).toHaveBeenCalledWith('/api/transfers/import', {
      csv: 'csv-body',
      accountMappings: [{ name: 'A', currency: 'PLN', accountId: 1 }],
      skipRows: [2],
    })
  })

  it('appConfigApi calls correct endpoints', async () => {
    await fetchAppConfig()
    expect(apiClient.get).toHaveBeenCalledWith('/api/app-config')

    await updateAppConfig({ marketLiveApi: true })
    expect(apiClient.patch).toHaveBeenCalledWith('/api/app-config', {
      marketLiveApi: true,
    })
  })

  it('instrumentsApi and watchlistApi call correct endpoints', async () => {
    await searchInstruments({ q: 'AAPL', assetClass: 'STOCK', limit: 10 })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/instruments?q=AAPL&assetClass=STOCK&limit=10',
    )

    await searchInstruments({ q: 'TSLA', scope: 'catalog', limit: 5 })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/instruments?q=TSLA&limit=5&scope=catalog',
    )

    await addInstrumentToAllowlist(7)
    expect(apiClient.post).toHaveBeenCalledWith('/api/instruments/allowlist', {
      instrumentId: 7,
    })

    await fetchInstrumentHistory(7, { months: 6 })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/instruments/7/history?months=6',
    )

    await fetchInstrumentHistory(7, { year: 2020 })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/instruments/7/history?year=2020',
    )

    await fetchWatchlist()
    expect(apiClient.get).toHaveBeenCalledWith('/api/watchlist')

    await addToWatchlist(42)
    expect(apiClient.post).toHaveBeenCalledWith('/api/watchlist', {
      instrumentId: 42,
    })

    await removeFromWatchlist(42)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/watchlist/42')
  })

  it('holdingsApi and assetTradesApi call correct endpoints', async () => {
    await fetchAccountHoldings(3)
    expect(apiClient.get).toHaveBeenCalledWith('/api/accounts/3/holdings')

    await fetchAssetTrades(3, { month: '2026-01' })
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/3/asset-trades?month=2026-01',
    )

    await createAssetTrade(3, {
      instrumentId: 7,
      side: 'BUY',
      quantity: 2,
      unitPrice: 10,
      commission: 0.5,
    })
    expect(apiClient.post).toHaveBeenCalledWith('/api/accounts/3/asset-trades', {
      instrumentId: 7,
      side: 'BUY',
      quantity: 2,
      unitPrice: 10,
      commission: 0.5,
    })

    await deleteAssetTrade(3, 9)
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/accounts/3/asset-trades/9',
    )
  })

  it('supportsAssetTrades and supportsTreasuryBonds gate account types', () => {
    expect(supportsAssetTrades('BROKERAGE')).toBe(true)
    expect(supportsAssetTrades('CRYPTO')).toBe(true)
    expect(supportsAssetTrades('IKE')).toBe(true)
    expect(supportsAssetTrades('BANK')).toBe(false)
    expect(supportsTreasuryBonds('TREASURY_BONDS')).toBe(true)
    expect(supportsTreasuryBonds('BROKERAGE')).toBe(false)
    expect(supportsPreciousMetals('PRECIOUS_METAL')).toBe(true)
    expect(supportsPreciousMetals('BROKERAGE')).toBe(false)
  })

  it('bondPositionsApi calls correct endpoints', async () => {
    await fetchBondPositions(4)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/4/bond-positions',
    )

    await createBondPosition(4, {
      seriesCode: 'COI0328',
      quantity: 10,
      unitPurchasePrice: 100,
      purchasedAt: '2025-01-01T12:00:00.000Z',
      rateKind: 'FIXED',
      currentAnnualRatePct: 6.5,
      couponFrequency: 'ANNUAL',
      periodStart: '2025-01-01T12:00:00.000Z',
      maturityDate: '2028-03-01T12:00:00.000Z',
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/4/bond-positions',
      expect.objectContaining({ seriesCode: 'COI0328', quantity: 10 }),
    )

    await updateBondPosition(4, 2, { currentAnnualRatePct: 7 })
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/accounts/4/bond-positions/2',
      { currentAnnualRatePct: 7 },
    )

    await deleteBondPosition(4, 2)
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/accounts/4/bond-positions/2',
    )
  })

  it('metalPositionsApi calls correct endpoints', async () => {
    await fetchMetalPositions(5)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/5/metal-positions',
    )

    await createMetalPosition(5, {
      metal: 'GOLD',
      form: 'BULLION_BAR',
      quantity: 1,
      unitMassGrams: 31.1034768,
      purity: 0.9999,
      purchasedAt: '2025-06-01T12:00:00.000Z',
      unitCost: 8000,
      costCurrency: 'PLN',
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/5/metal-positions',
      expect.objectContaining({ metal: 'GOLD', quantity: 1 }),
    )

    await updateMetalPosition(5, 2, { quantity: 2 })
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/accounts/5/metal-positions/2',
      { quantity: 2 },
    )

    await deleteMetalPosition(5, 2)
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/accounts/5/metal-positions/2',
    )
  })

  it('corporateActionsApi calls account corporate-actions endpoints', async () => {
    await fetchCorporateActions(3)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/3/corporate-actions',
    )

    await createCorporateAction(3, {
      kind: 'SPLIT',
      instrumentId: 7,
      ratioNum: 2,
      ratioDen: 1,
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/corporate-actions',
      expect.objectContaining({ kind: 'SPLIT', ratioNum: 2 }),
    )
  })

  it('positionTransfersApi calls account position-transfers endpoints', async () => {
    await fetchPositionTransfers(3)
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/accounts/3/position-transfers',
    )

    await createPositionTransfer(3, {
      toAccountId: 5,
      instrumentId: 7,
      quantity: 2,
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/accounts/3/position-transfers',
      expect.objectContaining({ toAccountId: 5, instrumentId: 7, quantity: 2 }),
    )
  })

  it('taxApi calls PIT-38 endpoints', async () => {
    await fetchTaxOverview(2025, 'live')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/tax/2025/overview?mode=live',
    )

    await fetchTaxChecklist(2025)
    expect(apiClient.get).toHaveBeenCalledWith('/api/tax/2025/checklist')

    await setTaxChecklistItem(2025, 'review_pit38', true)
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/tax/2025/checklist/review_pit38',
      { done: true },
    )

    await fetchPit38Report(2025, 'live')
    expect(apiClient.get).toHaveBeenCalledWith('/api/tax/2025/pit38?mode=live')

    await freezePit38Report(2025)
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/tax/2025/pit38/freeze',
      {},
    )

    await downloadPit38Csv(2025, 'frozen')
    expect(apiClient.getBlob).toHaveBeenCalledWith(
      '/api/tax/2025/pit38.csv?mode=frozen',
    )

    await fetchLossCarryforwards()
    expect(apiClient.get).toHaveBeenCalledWith('/api/tax/loss-carryforwards')

    await createLossCarryforward({
      originYear: 2024,
      originalAmountPln: 100,
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/tax/loss-carryforwards',
      expect.objectContaining({ originYear: 2024 }),
    )

    await updateLossCarryforward(1, { remainingAmountPln: 40 })
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/tax/loss-carryforwards/1',
      { remainingAmountPln: 40 },
    )

    await deleteLossCarryforward(1)
    expect(apiClient.delete).toHaveBeenCalledWith(
      '/api/tax/loss-carryforwards/1',
    )

    await simulatePreSell({
      accountId: 3,
      instrumentId: 7,
      quantity: 1,
      unitPrice: 10,
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/tax/pre-sell-simulator',
      expect.objectContaining({ accountId: 3, instrumentId: 7 }),
    )

    await fetchPitZg(2025, 'live')
    expect(apiClient.get).toHaveBeenCalledWith('/api/tax/2025/pit-zg?mode=live')

    await freezePitZg(2025)
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/tax/2025/pit-zg/freeze',
      {},
    )

    await downloadPitZgCsv(2025, 'frozen')
    expect(apiClient.getBlob).toHaveBeenCalledWith(
      '/api/tax/2025/pit-zg.csv?mode=frozen',
    )

    await fetchCryptoPit(2025, 'live')
    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/tax/2025/crypto-pit?mode=live',
    )

    await freezeCryptoPit(2025)
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/tax/2025/crypto-pit/freeze',
      {},
    )

    await downloadCryptoPitCsv(2025, 'live')
    expect(apiClient.getBlob).toHaveBeenCalledWith(
      '/api/tax/2025/crypto-pit.csv?mode=live',
    )

    await fetchRental(2025)
    expect(apiClient.get).toHaveBeenCalledWith('/api/tax/2025/rental')

    await downloadRentalCsv(2025)
    expect(apiClient.getBlob).toHaveBeenCalledWith('/api/tax/2025/rental.csv')

    await fetchWrapperEvents()
    expect(apiClient.get).toHaveBeenCalledWith('/api/tax/wrapper-events')

    await createWrapperEvent({
      accountId: 3,
      kind: 'CONTRIBUTION',
      amount: 100,
      occurredAt: '2025-01-01',
    })
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/tax/wrapper-events',
      expect.objectContaining({ accountId: 3, kind: 'CONTRIBUTION' }),
    )

    await deleteWrapperEvent(9)
    expect(apiClient.delete).toHaveBeenCalledWith('/api/tax/wrapper-events/9')
  })
})
