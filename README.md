# DeepSeek Harness — Opper Balance

A DeepSeek Harness right-sidebar tab that shows the live Opper.ai prepaid wallet balance and current-period spending.

## Features

- Right-sidebar tab named **Opper Balance**.
- Reads the Opper account snapshot from `GET https://api.opper.ai/v3/me`.
- Shows organization, project, plan, prepaid balance, project spend, organization spend, budget remaining, and blocked status when the API returns them.
- Manual refresh and automatic refresh every 60 seconds.
- An API-key settings section is built into the tab.
- The API key is stored through the native DeepSeek Harness credential store (`OPPER_API_KEY`), not in `cordis.patch.yml`, plugin config, or browser storage.
- The Host exposes a same-origin read-only balance endpoint and checks the Harness connection request fence.

## Requirements

- DeepSeek Harness `>= 0.2.0` (right-sidebar tab API).
- Node.js `>= 22`.
- A valid Opper.ai API key.
- Organization-wide wallet data requires the API key owner to have `billing:read`. Without it, Opper may still return project and personal usage while omitting the organization balance.

## Install

### Option A — through the Harness Plugins UI

1. Unzip this project to a permanent local folder.
2. Open **Settings → Plugins** in DeepSeek Harness.
3. Choose **Add plugin** and install the folder/package `dsh-opper-balance`.
4. Enable the plugin for the active profile.
5. Reload the Web UI if the plugin manager asks you to.

### Option B — CLI

From the folder containing this plugin, install it into the `web` profile:

```bash
dsh plugin --profile web add /absolute/path/to/dsh-opper-balance
```

If your active profile is not named `web`, replace `web` with its name. CLI syntax can vary by Harness release; the Plugins UI is the alternative.

## Configure the API key

1. Open the **Opper Balance** tab in the right sidebar.
2. Under **API key settings**, paste your Opper API key.
3. Select **Save API key**.
4. The dashboard loads your account. Use **Replace API key** or **Remove key** to manage it later.

Create/manage Opper API keys at:
https://platform.opper.ai/settings/api-keys

The key is sent once to the authenticated same-origin Harness Host route, then stored using the native credential service. The browser never receives the stored value. The credential reference is `OPPER_API_KEY`.

## Data and permissions

The plugin calls:

```http
GET https://api.opper.ai/v3/me
Authorization: Bearer <your Opper API key>
```

The browser calls only the local Harness route `/opper-balance/api/me`; the Opper key is used by the Host process and is never sent directly to Opper from the browser.

Opper documents these fields:

- `balance`: organization-wide remaining prepaid credits; only present when `visibility.organization_finance` is true.
- `spend`: organization spend and organization budget for the current billing period; same permission requirement.
- `project_spend`: current-period spend and any project budget for the API key's project.
- `member_spend`: personal-key owner's spend and applicable personal/role budget.
- `blocked` and `block_reason`: whether new spending is currently rejected.

A missing `balance` is displayed as **Not visible**, never as zero. A missing budget limit is not described as unlimited.

## Security notes

- The API key is stored by the native DSH credential store; it is not written into the plugin's profile config.
- The key is never logged, returned by a read endpoint, or written to localStorage/sessionStorage.
- The plugin performs read-only Opper GET requests; POST/DELETE are only used against the local Harness endpoint to save/remove the credential.
- The local endpoint uses `connection.requestRejection(req)` before reading or changing credentials.
- Do not expose the Harness Web UI publicly without its normal authentication and network protections.

## Development / verification

```bash
node --check index.js
node --check client.js
```

Then install the folder in a test Harness profile and verify:
1. The plugin loads without a failed fiber.
2. The Opper Balance tab appears in the right sidebar.
3. No key configured → setup message appears.
4. Save key → credential store reports configured and dashboard loads.
5. Valid key with `billing:read` → wallet balance appears.
6. Valid key without `billing:read` → balance says Not visible; project/member spend may still appear.
7. Invalid key → HTTP 401 message.
8. Replace and remove key work.
9. Refresh works and auto-refreshes every 60 seconds.

This is an initial implementation against the public DSH plugin surfaces. Test it against your installed Harness release before using it with a production Opper key.
