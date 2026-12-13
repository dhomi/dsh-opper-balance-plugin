/**
 * Browser half: Opper.ai balance dashboard in the DeepSeek Harness right sidebar.
 * API keys are entered transiently here and sent only to the same-origin Host
 * route, which stores them through the native DSH credential service.
 */
window.__ModuleLoader__.load({
  id: 'dsh-opper-balance',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useState, useCallback } = React
    const NS = 'dsh-opper-balance'
    const KIND = 'opper-balance'
    const API = '/opper-balance/api/me'

    const styles = {
      root: { display: 'flex', flexDirection: 'column', gap: 14, padding: 16, color: 'var(--dsw-alias-text, var(--vscode-foreground, inherit))' },
      header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
      title: { margin: 0, fontSize: 15, fontWeight: 650 },
      muted: { color: 'var(--dsw-alias-text-muted, var(--vscode-descriptionForeground, #888))', fontSize: 12, lineHeight: 1.5 },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 9 },
      card: { minWidth: 0, padding: 12, border: '1px solid var(--dsw-alias-border, var(--vscode-panel-border, rgba(127,127,127,.25)))', borderRadius: 10, background: 'var(--dsw-alias-surface, var(--vscode-editor-background, transparent))' },
      label: { fontSize: 11, color: 'var(--dsw-alias-text-muted, var(--vscode-descriptionForeground, #888))', marginBottom: 7 },
      value: { fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' },
      section: { display: 'flex', flexDirection: 'column', gap: 8 },
      sectionTitle: { margin: 0, fontSize: 12, fontWeight: 650 },
      row: { display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12, padding: '7px 0', borderBottom: '1px solid var(--dsw-alias-border, var(--vscode-panel-border, rgba(127,127,127,.18)))' },
      button: { border: '1px solid var(--dsw-alias-border, var(--vscode-panel-border, rgba(127,127,127,.35)))', background: 'var(--dsw-alias-surface, var(--vscode-button-secondaryBackground, transparent))', color: 'inherit', borderRadius: 8, padding: '7px 10px', cursor: 'pointer', fontSize: 12 },
      input: { width: '100%', boxSizing: 'border-box', border: '1px solid var(--dsw-alias-border, var(--vscode-input-border, rgba(127,127,127,.4)))', background: 'var(--vscode-input-background, transparent)', color: 'var(--vscode-input-foreground, inherit)', borderRadius: 8, padding: '9px 10px', fontSize: 12 },
      error: { border: '1px solid var(--vscode-inputValidation-errorBorder, #b44)', background: 'var(--vscode-inputValidation-errorBackground, rgba(180,50,50,.08))', padding: 11, borderRadius: 8, fontSize: 12, lineHeight: 1.5 },
      status: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 },
    }

    function money(value, currency = 'USD') {
      if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—'
      return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(value))
    }
    function cents(value, currency = 'USD') {
      if (value === null || value === undefined || !Number.isFinite(Number(value))) return null
      return money(Number(value) / 100, currency)
    }
    function spendBudget(item) {
      if (!item) return '—'
      const currency = item.currency?.toUpperCase() || 'USD'
      const spent = item.spent_dollars !== undefined ? money(item.spent_dollars, currency) : cents(item.spent_cents, currency)
      const remaining = cents(item.remaining_cents, currency)
      const limit = cents(item.limit_cents, currency)
      if (limit === null) return `${spent} spent · no specific cap reported`
      return `${spent} spent · ${remaining ?? '—'} left of ${limit}`
    }
    function Metric({ label, value, accent }) {
      return h('div', { style: styles.card },
        h('div', { style: styles.label }, label),
        h('div', { style: { ...styles.value, ...(accent ? { color: accent } : {}) } }, value)
      )
    }
    function Detail({ label, value }) {
      return h('div', { style: styles.row },
        h('span', { style: styles.muted }, label),
        h('span', { style: { textAlign: 'right', overflowWrap: 'anywhere' } }, value ?? '—')
      )
    }

    function Panel() {
      const [data, setData] = useState(null)
      const [error, setError] = useState('')
      const [loading, setLoading] = useState(false)
      const [saving, setSaving] = useState(false)
      const [apiKeyDraft, setApiKeyDraft] = useState('')
      const [updatedAt, setUpdatedAt] = useState(null)

      const refresh = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
          const response = await fetch(API, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { accept: 'application/json' },
            cache: 'no-store',
          })
          const result = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(result.error || `Request failed (HTTP ${response.status})`)
          setData(result)
          if (result.configured) setUpdatedAt(new Date())
        } catch (err) {
          setError(err?.message || 'Could not load Opper balance.')
        } finally {
          setLoading(false)
        }
      }, [])

      const saveKey = useCallback(async () => {
        if (!apiKeyDraft.trim()) {
          setError('Paste your Opper API key first.')
          return
        }
        setSaving(true)
        setError('')
        try {
          const response = await fetch(API, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ apiKey: apiKeyDraft }),
          })
          const result = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(result.error || `Could not save key (HTTP ${response.status})`)
          setApiKeyDraft('')
          await refresh()
        } catch (err) {
          setError(err?.message || 'Could not save the API key.')
        } finally {
          setSaving(false)
        }
      }, [apiKeyDraft, refresh])

      const removeKey = useCallback(async () => {
        if (!window.confirm('Remove the saved Opper API key from the Harness credential store?')) return
        setSaving(true)
        setError('')
        try {
          const response = await fetch(API, { method: 'DELETE', credentials: 'same-origin', headers: { accept: 'application/json' } })
          const result = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(result.error || `Could not remove key (HTTP ${response.status})`)
          setData({ configured: false })
          setUpdatedAt(null)
        } catch (err) {
          setError(err?.message || 'Could not remove the API key.')
        } finally {
          setSaving(false)
        }
      }, [])

      useEffect(() => {
        refresh()
        const timer = setInterval(refresh, 60000)
        return () => clearInterval(timer)
      }, [refresh])

      const balance = data?.balance
      const orgFinance = data?.visibility?.organization_finance === true
      const currency = balance?.currency?.toUpperCase() || 'USD'
      const balanceValue = balance?.balance_dollars !== undefined
        ? money(balance.balance_dollars, currency)
        : cents(balance?.balance_cents, currency) ?? 'Not available'
      const blocked = data?.blocked === true

      return h('div', { style: styles.root },
        h('div', { style: styles.header },
          h('div', null,
            h('h2', { style: styles.title }, 'Opper.ai balance'),
            h('div', { style: styles.muted }, 'Prepaid credits and current-period spending')
          ),
          h('button', { type: 'button', style: styles.button, onClick: refresh, disabled: loading, 'data-testid': 'refresh' }, loading ? 'Refreshing…' : 'Refresh')
        ),

        h('section', { style: styles.section },
          h('h3', { style: styles.sectionTitle }, 'API key settings'),
          h('div', { style: styles.muted }, data?.configured ? 'An Opper API key is saved in the Harness credential store.' : 'Enter your Opper API key. It is stored by the Harness Host, not in browser storage or the plugin configuration file.'),
          h('input', {
            type: 'password',
            autoComplete: 'new-password',
            spellCheck: false,
            value: apiKeyDraft,
            onChange: event => setApiKeyDraft(event.target.value),
            placeholder: data?.configured ? 'Paste a replacement key' : 'Paste your Opper API key',
            style: styles.input,
            'aria-label': 'Opper API key',
          }),
          h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
            h('button', { type: 'button', style: styles.button, onClick: saveKey, disabled: saving || !apiKeyDraft.trim() }, saving ? 'Saving…' : data?.configured ? 'Replace API key' : 'Save API key'),
            data?.configured ? h('button', { type: 'button', style: styles.button, onClick: removeKey, disabled: saving }, 'Remove key') : null
          )
        ),

        error ? h('div', { style: styles.error, role: 'alert' },
          h('strong', null, 'Notice'),
          h('div', { style: { marginTop: 4 } }, error)
        ) : null,

        data?.configured ? h(React.Fragment, null,
          data.balance || data.project_spend || data.spend
            ? h('div', { style: styles.grid },
                h(Metric, { label: 'Prepaid wallet balance', value: orgFinance ? balanceValue : 'Not visible', accent: orgFinance ? 'var(--vscode-charts-green, #16a34a)' : undefined }),
                h(Metric, { label: 'Organization spending', value: orgFinance && data.spend ? money(data.spend.spent_dollars, data.spend.currency?.toUpperCase() || 'USD') : 'Not visible' }),
                h(Metric, { label: 'Project spending', value: data.project_spend ? money(data.project_spend.spent_dollars, data.project_spend.currency?.toUpperCase() || 'USD') : '—' }),
                h(Metric, { label: 'Spending status', value: blocked ? 'Blocked' : 'Not blocked', accent: blocked ? 'var(--vscode-errorForeground, #dc4444)' : 'var(--vscode-charts-green, #16a34a)' })
              )
            : null,

          !orgFinance ? h('div', { style: styles.error },
            'Organization-wide wallet balance and spending are not included for this API key. Opper indicates that the key owner needs the billing:read permission (typically an owner/admin or a custom role with that permission). This does not mean the balance is zero.'
          ) : null,

          h('section', { style: styles.section },
            h('h3', { style: styles.sectionTitle }, 'Account'),
            h(Detail, { label: 'Organization', value: data.organization?.name || '—' }),
            h(Detail, { label: 'Project', value: data.project?.name || '—' }),
            h(Detail, { label: 'Plan', value: data.organization?.plan || '—' })
          ),

          h('section', { style: styles.section },
            h('h3', { style: styles.sectionTitle }, 'Budget usage · current billing period'),
            h(Detail, { label: 'Organization budget', value: orgFinance && data.spend ? spendBudget(data.spend) : 'Not visible' }),
            h(Detail, { label: 'Project budget', value: data.project_spend ? spendBudget(data.project_spend) : 'Not reported' }),
            h(Detail, { label: 'Personal budget', value: data.member_spend ? spendBudget(data.member_spend) : 'Not applicable / not reported' })
          ),

          blocked ? h('div', { style: styles.error },
            h('strong', null, 'Spending is blocked'),
            h('div', { style: { marginTop: 4 } }, `Reason: ${data.block_reason || 'Not specified'}`)
          ) : null
        ) : null,

        !data?.configured && !error ? h('div', { style: styles.muted }, 'Save your API key above to load your Opper account balance.') : null,
        h('div', { style: styles.muted },
          updatedAt ? `Last updated ${updatedAt.toLocaleTimeString()}. Auto-refresh every 60 seconds.` : 'Auto-refresh every 60 seconds when connected.',
          ' The API key is stored in the native Harness credential store and is never returned to the browser.'
        )
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.inject(['sidebarRightTabs', 'sidebarRight'], (tabCtx) => {
          if (!tabCtx.slots) return
          tabCtx.effect(() => tabCtx.sidebarRightTabs.register({
            id: NS,
            kind: KIND,
            title: () => 'Opper Balance',
          }), 'opper-balance: tab type')
          tabCtx.effect(() => tabCtx.slots.inject('sidebar.right.pane.tab', () =>
            tabCtx.slots.register({ name: 'sidebar.right.pane.tab', key: NS }, Panel)
          ), 'opper-balance: tab body')
        })
      },
    }
  },
})
