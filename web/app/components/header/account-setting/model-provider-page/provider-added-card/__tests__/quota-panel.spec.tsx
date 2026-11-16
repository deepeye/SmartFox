import type { ModelProviderCreditsResponse } from '@dify/contracts/api/console/workspaces/types.gen'
import type { ReactElement } from 'react'
import type { ModelProvider } from '../../declarations'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { consoleQuery } from '@/service/console'
import { createConsoleQueryClient, renderWithConsoleQuery } from '@/test/console/query-data'
import { createDeferred } from '@/test/deferred'
import QuotaPanel from '../quota-panel'

const createCredits = (
  overrides: Partial<ModelProviderCreditsResponse> = {},
): ModelProviderCreditsResponse => ({
  quota_limit: 100,
  quota_used: 30,
  remaining_credits: 70,
  is_unlimited: false,
  is_exhausted: false,
  exhausted_at: null,
  next_credit_reset_date: 1735603200,
  pool_type: 'trial',
  ...overrides,
})
let credits: ModelProviderCreditsResponse | undefined
const getCredits = vi.hoisted(() => vi.fn())
vi.mock('@/service/console', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/service/console')>()
  const { withConsoleResponses } = await import('@/test/console/service-responses')
  return {
    ...actual,
    consoleQuery: withConsoleResponses(actual.consoleQuery, {
      'workspaces.current.modelProviders.credits.get': getCredits,
    }),
  }
})
let mockTrialModels: string[] | undefined = ['langgenius/openai/openai']

const renderQuotaPanel = (ui: ReactElement) => {
  const queryClient = createConsoleQueryClient()
  if (credits)
    queryClient.setQueryData(
      consoleQuery.workspaces.current.modelProviders.credits.get.queryKey(),
      credits,
    )
  return renderWithConsoleQuery(ui, { queryClient, trialModels: mockTrialModels ?? [] })
}

vi.mock('@/hooks/use-timestamp', () => ({
  default: () => ({
    formatTime: () => 'Dec 31',
    formatMonthDay: () => 'Dec 31',
  }),
}))

describe('QuotaPanel', () => {
  const mockProviders = [
    {
      provider: 'langgenius/openai/openai',
      preferred_provider_type: 'custom',
      custom_configuration: { available_credentials: [{ id: '1' }] },
    },
  ] as unknown as ModelProvider[]

  beforeEach(() => {
    vi.clearAllMocks()
    credits = createCredits()
    getCredits.mockReset().mockImplementation(() => new Promise(() => {}))
    mockTrialModels = ['langgenius/openai/openai']
  })

  it('should render loading state', () => {
    credits = undefined

    renderQuotaPanel(<QuotaPanel providers={mockProviders} />)
    expect(screen.getByRole('status', { name: 'common.loading' })).toBeInTheDocument()
    expect(screen.queryByText(/modelProvider\.used/)).not.toBeInTheDocument()
  })

  it('should show used credits, total credits, and reset date', () => {
    renderQuotaPanel(<QuotaPanel providers={mockProviders} />)

    expect(screen.getByText(/modelProvider\.quota/)).toBeInTheDocument()
    expect(screen.getByText('30')).toBeInTheDocument()
    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.getByText(/modelProvider\.used/)).toBeInTheDocument()
    expect(screen.queryByText(/modelProvider\.ranOutDate/)).not.toBeInTheDocument()
    expect(screen.getByText(/modelProvider\.resetDate/)).toBeInTheDocument()
  })

  it('keeps cached quota visible during refetch and displays the updated response', async () => {
    const request = createDeferred<ModelProviderCreditsResponse>()
    getCredits.mockReturnValue(request.promise)
    const { queryClient } = renderQuotaPanel(<QuotaPanel providers={mockProviders} />)
    act(() => {
      void queryClient.invalidateQueries({
        queryKey: consoleQuery.workspaces.current.modelProviders.credits.get.queryKey(),
      })
    })
    await waitFor(() => expect(getCredits).toHaveBeenCalledOnce())
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByText('30')).toBeInTheDocument()
    await act(async () => request.resolve(createCredits({ quota_used: 40, remaining_credits: 60 })))
    expect(await screen.findByText('40')).toBeInTheDocument()
    expect(screen.queryByText('30')).not.toBeInTheDocument()
  })

  it('shows exhausted quota and the exhaustion date from the server', () => {
    credits = createCredits({
      quota_limit: 10,
      quota_used: 10,
      remaining_credits: 0,
      is_exhausted: true,
      exhausted_at: 1733011200,
      next_credit_reset_date: null,
    })

    renderQuotaPanel(<QuotaPanel providers={mockProviders} />)

    const usageNumbers = screen.getAllByText('10')
    expect(usageNumbers).toHaveLength(2)
    expect(screen.getByText(/modelProvider\.ranOutDate/)).toBeInTheDocument()
    expect(screen.queryByText(/modelProvider\.resetDate/)).not.toBeInTheDocument()
  })

  it('should show unlimited credits instead of backend sentinel values', () => {
    credits = createCredits({
      quota_limit: -1,
      quota_used: 999,
      remaining_credits: -1,
      is_unlimited: true,
      next_credit_reset_date: null,
    })

    renderQuotaPanel(<QuotaPanel providers={mockProviders} />)

    expect(screen.getByText('common.license.unlimited')).toBeInTheDocument()
    expect(screen.queryByText('999')).not.toBeInTheDocument()
    expect(screen.queryByText('-1')).not.toBeInTheDocument()
    expect(screen.queryByText(/modelProvider\.used/)).not.toBeInTheDocument()
  })

  it('should tolerate missing trial model configuration', () => {
    mockTrialModels = undefined

    renderQuotaPanel(<QuotaPanel providers={mockProviders} />)

    expect(
      screen.queryByRole('button', { name: /model(?:NotSupported|Supported|API)/ }),
    ).not.toBeInTheDocument()
  })

  it('should render installed custom providers without opening the install modal', async () => {
    const user = userEvent.setup()
    renderQuotaPanel(<QuotaPanel providers={mockProviders} />)

    expect(screen.getByLabelText(/modelAPI/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /modelAPI/ }))

    expect(screen.queryByText('install modal')).not.toBeInTheDocument()
  })

  it('should show the supported-model tooltip for installed non-custom providers', () => {
    renderQuotaPanel(
      <QuotaPanel
        providers={
          [
            {
              provider: 'langgenius/openai/openai',
              preferred_provider_type: 'system',
              custom_configuration: { available_credentials: [] },
            },
          ] as unknown as ModelProvider[]
        }
      />,
    )

    expect(screen.getByLabelText(/modelSupported/)).toBeInTheDocument()
  })
})
