# MyID login integration proposal

Status: Mytel integration design only, 2026-12-02. Guest entry deployed as release `20261202T030721Z`. No Mytel protocol, credentials or sandbox have been supplied; MyID auto-login and phone OTP are NOT enabled.

## User flow

1. Existing service deeplink opens `/`; subscription deeplink opens `/billing`.
2. The application initiates a login transaction, binding state and an allowlisted destination (`/` or `/billing`) to the browser. MyID authenticates the user through the agreed handoff.
3. Prefer OpenID Connect authorization code with PKCE S256, state and nonce if Mytel supports it. Alternatively agree a short-lived, single-use ticket verified server-to-server, with equivalent transaction/browser binding. A proposed HTTPS callback is `/auth/myid/callback`; it is not an implemented endpoint or confirmed Mytel contract.
4. Backend exchanges/verifies the code and validates issuer, audience, expiry, signature and transaction binding. Reject replay, invalid or expired responses. Never accept a phone number/user ID in a URL as proof of identity. Keep credentials/tokens out of URLs, analytics and logs; redact callback codes and redirect to a clean URL.
5. Resolve a unique `(provider=myid, externalSubject)` identity into the existing unified user/authentication system. Issue the existing secure HttpOnly session cookie, then return to the saved destination. Authentication does not grant a paid package.
6. Preserve public `/billing` prices if login fails. Show a clear retry action; phone OTP fallback is enabled only after the real Mytel send/verify contract is integrated. Email/password registration and sign-in are disabled. Until Mytel is connected, direct visits automatically create/reuse a private guest session using the existing Better Auth anonymous plugin. Do not automatically merge existing accounts by matching phone/email; require verified account linking. Do not retry auth writes silently.

For an app-initiated ticket without a prior browser transaction, Mytel must agree a secure bootstrap/confirmation protocol preventing login CSRF and ticket forwarding. Do not simply append a reusable token to today's static deeplink.

## Request from Mytel technical team

- Actual SSO/deeplink/WebView specification, supported iOS/Android versions, sandbox and production environments, technical contact and test accounts.
- OIDC discovery/issuer, authorization/token/userinfo endpoints and JWKS, scopes, client ID and securely delivered client credentials; or the exact ticket creation/verification API and signing contract if OIDC is unavailable.
- Stable non-reassigned user identifier, claim examples, verified phone flag and MSISDN format (E.164), account deletion/change/reassignment behavior and consent requirements.
- Code/ticket TTL, one-use/replay guarantees, error codes, state/nonce/PKCE support, clock skew, server authentication, IP allowlisting/mTLS requirements and key rotation.
- Callback URL registration, exact `mytel://webgamemyid?ref=...` encoding rules, how MyID passes identity, cookie/storage/JavaScript support in WebView, and external browser fallback behavior. Test both service and billing destinations.
- Phone fallback: OTP send/verify APIs, test numbers, expiry/resend/attempt/rate limits, verified identity returned and responsibility for SMS costs. No real charging is authorized by this design.
- Redacted request/correlation IDs and an acceptance-test plan: successful login, cancelled/expired/replayed code, network loss, missing cookie, returning user, account linking, logout and both destinations.

Subscription/payment APIs and signed, idempotent callbacks are a separate integration. Neither a Daily Quest URL nor successful login proves payment or reward eligibility.

## References

- [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0-35.html): identity claims and ID token validation.
- [OAuth security best current practice, RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html): code flow, PKCE and transaction binding.

These standards inform the proposal; they do not establish which protocol Mytel supports.

## Current public Home / member access (2026-12-02, local)

This supersedes automatic guest entry. Home and public package prices (`/billing`) are readable without authentication. Plan, workouts and other tabs lead to the Profile sign-in surface. No automatic anonymous account is created; the anonymous POST route returns403 and `requiredUser` rejects legacy anonymous sessions. Existing guest records are retained, with no automatic account merge.

Members see their package and personal data. Owner correction: a new/incomplete profile immediately enters onboarding after a valid session, including Profile or billing entry; completed returning profiles skip onboarding regardless of legacy intake version. Public Home preserves the member Home layout, including water/streak/week cards and the top package button, with unavailable personal values shown as dashes. The requested destination is remembered through authentication and onboarding. This storage is navigation only, never proof of identity.

MyID SSO and Mytel OTP are still NOT CONNECTED. The owner subsequently authorized explicit demo phone login: server flag DEMO_PHONE_LOGIN=1 enables `/api/auth/sign-in/demo-phone`. Numbers0989403965 and0963948901 require the fixed demo OTP332004; other valid numbers enter without OTP. No SMS is sent and no subscriber ownership is verified. The UI labels this as demo. Email/password registration and Google remain disabled. A plain deeplink does not authenticate anyone; future verified MyID sessions will bypass this screen. CMS authentication remains separate. No real charging.

Validation: local browser12 language/theme/viewport layouts; real local signed test sessions verify legacy guest401, member200, deferred intake and remembered Plan destination. Temporary QA accounts/sessions are deleted by the script. No real MyID login was tested.


## Phone demo implementation and retirement

Deployed at owner request as release `20261202T052701Z` on2026-12-02. Server flag enabled on the existing deployment only. Optimized build/179 tests PASS; live demo OTP, arbitrary-number entry, isolation, reload, deferred intake and billing-selection retention PASS. MyID/real OTP remain unconnected.

`server/demo-phone-plugin.ts` creates normal Better Auth server sessions in an isolated `@demo.mingalar.invalid` identity namespace. Identical normalized numbers reuse the same demo user; different numbers do not link automatically. Original accounts and guest records are not merged. The synthetic email is not displayed in the product bootstrap. No verified-phone/email claim is set. OTP is checked on the server, not in the browser; failed/missing OTP on the two designated numbers cannot issue a session. Exact origin checks, Better Auth CSRF/session cookie handling and a20-per-minute endpoint rate limit apply. Writes are persisted by the existing auth route before acknowledging success.

Set DEMO_PHONE_LOGIN=0 (or remove it) to retire the demo: new demo login is denied and requiredUser rejects existing demo identities. Connect the real provider adapter to the same session boundary, using a separate verified subject/issuer mapping. Do not reuse the fixed OTP or treat a user-entered number as evidence of ownership; no automatic demo-to-subscriber merge is authorized.

Vietnamese product/CMS walkthrough: `docs/HUONG_DAN_SAN_PHAM_VA_CMS_VI.md`.
