# Connect Instagram

Estúdio de Conteúdo publishes through the **Instagram API with Instagram Login**. Every installation uses its own Meta app, so nothing is shared between installations.

## What you need

- **An Instagram professional account**, business or creator. A personal account cannot be connected: switch it in the Instagram app under *Settings → Account type and tools*.
- **A public `https` address for the app.** Instagram sends people back to it after login and downloads post images from it.
  - **On a server:** use your domain with HTTPS.
  - **On your computer:** use a tunnel that gives `localhost` a public address, such as [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/) (`cloudflared tunnel --url http://localhost:3000`).
- **`ENCRYPTION_KEY`** set on the server ([ai.md](ai.md), step 1). The app secret and the Instagram tokens are stored encrypted with it.

## 1. Tell the app its public address

Set `APP_URL` in `.env` to the public address, without a trailing slash, and restart:

```bash
APP_URL=https://studio.example.com
```

## 2. Create the Meta app

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps) and create an app.
2. Add the **Instagram** product, and choose **API setup with Instagram login**.
3. In **Business login settings**, paste the three addresses that the studio shows under **Integrações → Instagram (Meta) → App da Meta**:
   - **OAuth redirect URI:** `APP_URL/auth/instagram/callback`
   - **Deauthorize callback URL:** `APP_URL/api/meta/deauthorize`
   - **Data deletion request URL:** `APP_URL/api/meta/data-deletion`
4. Under **Instagram testers** (or the app's roles), add each Instagram account you will connect, then accept the invitation in that account's Instagram settings.
5. Copy the **Instagram app ID** and the **Instagram app secret**. These are the Instagram ones, not the Facebook app ID.

Accounts that have a role on the app can be connected without App Review. To connect accounts that are not yours, Meta requires App Review of the app.

## 3. Save the app in the studio

As an admin, open **Integrações**, and in the **Instagram (Meta)** card under **App da Meta**, paste the app ID and secret, and save. The secret is encrypted and never shown again.

`META_APP_ID` and `META_APP_SECRET` in the environment work too. Values saved in the app take precedence.

## 4. Connect each account

Open **Integrações**. In the **Instagram (Meta)** card, find the account and click **Conectar com o Instagram**, log in with the professional account and allow access. You come back to the studio with the account connected.

The app asks only for `instagram_business_basic` (profile) and `instagram_business_content_publish` (publishing).

## How publishing works

- Every minute, the app looks for approved posts whose time has come and publishes them.
  - **Carousels** become one image per slide.
  - **Single images** use the cover.
  - **Captions** get the hashtags added at the end.
  - **Alt text** goes on the cover.
- Images are rendered as 1080 × 1350 JPEG from the account's template. Instagram downloads them through links that are signed and expire after 2 hours. Nobody can list or guess other images.
- **Before publishing**, the app checks the account's 24-hour publishing quota.
- **Temporary failures**, such as limits or network errors, are retried up to 3 times. Other failures show on the post, with a **Tentar publicar de novo** button.
- **Late posts:** a post whose time passed more than 24 hours ago is not published late on its own. The post shows why, and a person can still choose to publish it.
- **Reels** are published from their final video, once the team has uploaded the narration and confirmed the captions. See [reels.md](reels.md).
- **The Feed view** of the calendar shows the profile's latest real posts under the planned ones.

## Tokens

Instagram access lasts 60 days. The app refreshes it automatically every day for connections that expire within 20 days. If a token still expires, for example because the server was off, the account page asks you to connect again.

## Removing access

- **Desconectar** in **Integrações** deletes the token from the studio.
- If someone removes the app from Instagram, Meta calls the deauthorize and data deletion addresses. The studio checks Meta's signature and deletes that account's connection and token. Posts made by the team are kept.

## Troubleshooting

**"Falta configurar o app da Meta ou o APP_URL do servidor."** Do steps 1 and 3.

**Instagram says the redirect URI does not match.** The address in the Meta dashboard must be exactly `APP_URL/auth/instagram/callback`, with the same `https` and domain.

**"Este perfil do Instagram já está conectado a outra conta do Estúdio."** Each Instagram profile can be connected to one studio account only. Disconnect it there first.

**Posts fail with "O Instagram recusou a imagem ou o texto do post."** Check that `APP_URL` is reachable from the internet. Instagram must be able to download the images.
