import type { ReactElement } from 'react'
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CollectionType } from '@/app/components/tools/types'
import { renderWithConsoleQuery } from '@/test/console/query-data'
import ToolBrowser from '../tool-browser'
import { createTool, createToolProvider } from './factories'

vi.mock('@/service/console', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/service/console')>()
  const { withConsoleResponses } = await import('@/test/console/service-responses')
  const { createToolProvider } = await import('./factories')
  return {
    ...actual,
    consoleQuery: withConsoleResponses(actual.consoleQuery, {
      'rag.pipelines.recommendedPlugins.get': async () => ({
        installed_recommended_plugins: [
          createToolProvider({
            id: 'recommended',
            label: { en_US: 'Recommended RAG', zh_Hans: 'Recommended RAG' },
          }),
        ],
        uninstalled_recommended_plugins: [],
      }),
    }),
  }
})

const render = (ui: ReactElement) => renderWithConsoleQuery(ui)

describe('ToolBrowser', () => {
  afterEach(async () => {
    await act(async () => cleanup())
  })

  it('shows the selected category empty state without a marketplace footer', async () => {
    const user = userEvent.setup()

    render(
      <ToolBrowser
        searchText=""
        tags={[]}
        onSelect={vi.fn()}
        buildInTools={[
          createToolProvider({
            id: 'provider-built-in',
            label: { en_US: 'Built In Provider', zh_Hans: 'Built In Provider' },
          }),
        ]}
        customTools={[]}
        workflowTools={[]}
        mcpTools={[]}
      />,
    )

    const customToolsFilter = screen.getByRole('button', {
      name: 'workflow.tabs.customTool',
    })
    customToolsFilter.focus()
    await user.keyboard('{Enter}')

    expect(customToolsFilter).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('Built In Provider')).not.toBeInTheDocument()
    expect(screen.getByText(/addToolModal\.custom\.title/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /addToolModal\.custom\.tip/ })).toHaveAttribute(
      'href',
      '/integrations/tools/api',
    )

    await user.click(screen.getByRole('button', { name: 'workflow.tabs.workflowTool' }))

    expect(screen.getByText(/addToolModal\.workflow\.title/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /addToolModal\.workflow\.tip/ })).toHaveAttribute(
      'href',
      '/integrations/tools/workflow',
    )
    expect(screen.queryByText(/workflowToolEmpty\.step/)).not.toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('filters providers and updates the heading for each category', async () => {
    const user = userEvent.setup()

    render(
      <ToolBrowser
        searchText=""
        tags={[]}
        onSelect={vi.fn()}
        buildInTools={[
          createToolProvider({
            id: 'provider-built-in',
            label: { en_US: 'Built In Provider', zh_Hans: 'Built In Provider' },
          }),
        ]}
        customTools={[
          createToolProvider({
            id: 'provider-custom',
            type: CollectionType.custom,
            label: { en_US: 'Swagger Provider', zh_Hans: 'Swagger Provider' },
          }),
        ]}
        workflowTools={[
          createToolProvider({
            id: 'provider-workflow',
            type: CollectionType.workflow,
            tools: [createTool('workflow-tool', 'Run Workflow')],

            label: { en_US: 'Workflow Provider', zh_Hans: 'Workflow Provider' },
          }),
        ]}
        mcpTools={[
          createToolProvider({
            id: 'provider-mcp',
            type: CollectionType.mcp,
            label: { en_US: 'MCP Provider', zh_Hans: 'MCP Provider' },
          }),
        ]}
      />,
    )

    expect(screen.getByText('tools.allTools')).toBeInTheDocument()

    await user.click(screen.getByText('workflow.tabs.plugin'))
    expect(screen.getByText('tools.allToolPlugins')).toBeInTheDocument()
    expect(screen.getByText('Built In Provider')).toBeInTheDocument()
    expect(screen.queryByText('Swagger Provider')).not.toBeInTheDocument()

    await user.click(screen.getByText('workflow.tabs.customTool'))
    expect(screen.getByText('tools.allSwaggerAPIAsTool')).toBeInTheDocument()
    expect(screen.getByText('Swagger Provider')).toBeInTheDocument()
    expect(screen.queryByText('Built In Provider')).not.toBeInTheDocument()

    await user.click(screen.getByText('workflow.tabs.workflowTool'))
    expect(screen.getByText('tools.allWorkflowAsTool')).toBeInTheDocument()
    expect(screen.getByText('Run Workflow')).toBeInTheDocument()
    expect(screen.queryByText('Built In Provider')).not.toBeInTheDocument()

    await user.click(screen.getByText('MCP'))
    expect(screen.getByText('tools.allMCP')).toBeInTheDocument()
    expect(screen.getByText('MCP Provider')).toBeInTheDocument()
    expect(screen.queryByText('Built In Provider')).not.toBeInTheDocument()
  })

  it('filters the rendered tools by the search text', () => {
    render(
      <ToolBrowser
        searchText="report"
        tags={[]}
        onSelect={vi.fn()}
        buildInTools={[
          createToolProvider({
            id: 'provider-report',
            label: { en_US: 'Report Toolkit', zh_Hans: 'Report Toolkit' },
          }),
          createToolProvider({
            id: 'provider-other',
            label: { en_US: 'Other Toolkit', zh_Hans: 'Other Toolkit' },
          }),
        ]}
        customTools={[]}
        workflowTools={[]}
        mcpTools={[]}
      />,
    )

    expect(screen.getByText('Report Toolkit')).toBeInTheDocument()
    expect(screen.queryByText('Other Toolkit')).not.toBeInTheDocument()
  })

  it('shows the empty state when no local tools match', async () => {
    render(
      <ToolBrowser
        searchText="missing"
        tags={[]}
        onSelect={vi.fn()}
        buildInTools={[]}
        customTools={[]}
        workflowTools={[]}
        mcpTools={[]}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('workflow.tabs.noPluginsFound')).toBeInTheDocument()
    })
    expect(screen.queryByRole('link', { name: 'workflow.tabs.requestToCommunity' })).toBeNull()
  })

  it('returns the next tag value when loading more RAG tools', async () => {
    const user = userEvent.setup()
    const onTagsChange = vi.fn()

    render(
      <ToolBrowser
        searchText=""
        tags={[]}
        onTagsChange={onTagsChange}
        onSelect={vi.fn()}
        buildInTools={[createToolProvider({ id: 'provider-built-in' })]}
        customTools={[]}
        workflowTools={[]}
        mcpTools={[]}
        isInRAGPipeline
      />,
    )

    expect(await screen.findByText('Recommended RAG')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'common.operation.more' }))

    expect(onTagsChange).toHaveBeenCalledExactlyOnceWith(['rag'])
  })
})
