# Home TV setup

1. Create a **private** GitHub repository and upload these files, keeping the `src` and `public` folders.
2. In Cloudflare: Workers & Pages → Create → Import a repository → pick it → Deploy. Keep the name `home-tv`.
3. Open the Worker → Settings → Domains & Routes → `workers.dev` → enable Cloudflare Access.
4. Edit the Access policy so only your household's email addresses are allowed (login method: one-time PIN). Note the **Application Audience (AUD) tag** and your team domain.
5. Worker → Settings → Variables and Secrets → add these as type **Secret**:

| Name | Value |
|---|---|
| `XTREAM_HOST` | Server address with port, e.g. `http://example.com:8080` |
| `XTREAM_USER` | Your Xtream username |
| `XTREAM_PASS` | Your Xtream password |
| `TOKEN_KEY` | Any long random text (30+ characters) |
| `TEAM_DOMAIN` | `https://yourteam.cloudflareaccess.com` (no slash at the end) |
| `POLICY_AUD` | The AUD tag from step 4 |

Never put these values in GitHub.

6. Open your `workers.dev` address.

## If something fails

- **Not allowed:** Access is off, or `TEAM_DOMAIN` / `POLICY_AUD` is wrong.
- **Bare IP address:** your provider needs a different connection method. Tell Claude.
- **Provider answered HTTP 403 (or similar):** it may be blocking Cloudflare, or the login is wrong.
- **Sound or picture missing on some channels:** the browser may not support that channel's format (such as HEVC or AC3).
