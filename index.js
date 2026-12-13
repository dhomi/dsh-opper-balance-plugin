import z from '@deepseek-ai/schemastery'
import { credentialRef } from '@deepseek-ai/dsh-credentials'

export const name = 'dsh-opper-balance'

// The schema has no API-key field: the key is stored in the native credential
// store, never in cordis.patch.yml or the browser boot graph.
export const Config = z.object({})

const ROUTE = '/opper-balance/api/me'
const OPPER_ME_URL = 'https://api.opper.ai/v3/me'
const OPPER_KEY_REF = credentialRef('OPPER_API_KEY')

function sendJson(res, status, value) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store, private',
    'x-content-type-options': 'nosniff',
  })
  res.end(JSON.stringify(value))
}

async function readJsonBody(req, maxBytes = 8192) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) throw new Error('Request body is too large.')
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return JSON.parse(raw || '{}')
}

function publicSnapshot(data) {
  return {
    configured: true,
    object: data?.object,
    organization: data?.organization,
    project: data?.project,
    balance: data?.balance,
    spend: data?.spend,
    project_spend: data?.project_spend,
    member_spend: data?.member_spend,
    blocked: data?.blocked,
    block_reason: data?.block_reason,
    visibility: data?.visibility,
  }
}

export function apply(ctx) {
  // Mount only in the Web composition. Credentials are written to the
  // Harness credential store, not to plugin config or a browser storage API.
  ctx.inject(['webServer', 'connection', 'credentials'], (webCtx) => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: ROUTE,
      handler: async (req, res) => {
        const rejection = webCtx.connection.requestRejection(req)
        if (rejection !== undefined) {
          sendJson(res, rejection, { error: 'Harness request rejected' })
          return
        }

        if (req.method === 'POST') {
          try {
            const body = await readJsonBody(req)
            const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
            if (!apiKey || apiKey.length > 4096 || /[\r\n]/.test(apiKey)) {
              sendJson(res, 400, { error: 'Enter a valid Opper API key.' })
              return
            }
            await webCtx.credentials.set(OPPER_KEY_REF, apiKey)
            sendJson(res, 200, { configured: true })
          } catch (error) {
            sendJson(res, 400, { error: error?.message || 'Could not save the API key.' })
          }
          return
        }

        if (req.method === 'DELETE') {
          try {
            await webCtx.credentials.unset(OPPER_KEY_REF)
            sendJson(res, 200, { configured: false })
          } catch {
            sendJson(res, 500, { error: 'Could not remove the saved API key.' })
          }
          return
        }

        if (req.method !== 'GET') {
          res.setHeader('allow', 'GET, POST, DELETE')
          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }

        try {
          const info = await webCtx.credentials.describe(OPPER_KEY_REF)
          if (!info?.configured) {
            sendJson(res, 200, { configured: false })
            return
          }

          const hit = await webCtx.credentials.resolve(OPPER_KEY_REF)
          const apiKey = hit?.value
          if (typeof apiKey !== 'string' || apiKey.length === 0) {
            sendJson(res, 400, { configured: false, error: 'The saved Opper API key is unavailable. Check the credential store.' })
            return
          }

          const upstream = await fetch(OPPER_ME_URL, {
            method: 'GET',
            headers: {
              authorization: `Bearer ${apiKey}`,
              accept: 'application/json',
            },
            signal: AbortSignal.timeout(12000),
          })

          if (!upstream.ok) {
            const status = upstream.status
            if (status === 401) {
              sendJson(res, 401, { configured: true, error: 'Opper rejected the API key. Replace it in this tab.' })
            } else if (status === 403) {
              sendJson(res, 403, { configured: true, error: 'Opper denied access. Check the key and its permissions.' })
            } else {
              sendJson(res, 502, { configured: true, error: `Opper API returned HTTP ${status}.` })
            }
            return
          }

          const data = await upstream.json()
          sendJson(res, 200, publicSnapshot(data))
        } catch (error) {
          const message = error?.name === 'TimeoutError' || error?.name === 'AbortError'
            ? 'The Opper API request timed out.'
            : 'Could not retrieve Opper account information.'
          ctx.logger.warn(`[dsh-opper-balance] ${message}`)
          sendJson(res, 502, { error: message })
        }
      },
    }), 'opper-balance: account API and credential route')
  })
}
