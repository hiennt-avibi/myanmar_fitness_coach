# Myanmar admin login fix — 2026-11-13

Both admin environment variables were present and matched local values. The correct CMS login at `https://fitness.aibinhdan.vn/admin` returned403 because the reverse proxy forwarded an internal Host while the browser Origin was the public domain. The UI mapped every unrecognized login error to invalid credentials.

`requireSameOrigin` now accepts only the exact public origins configured by `BETTER_AUTH_URL`/the existing exact Modal app aliases. Missing, foreign, wrong-scheme and malformed origins are rejected; malformed public configuration fails closed. Arbitrary forwarded-host headers are not trusted. Local installations without a public URL retain exact host matching. UI distinguishes an Origin rejection from invalid credentials. Username/password and HMAC cookie verification are unchanged.

Deployed Myanmar-only working snapshot `20261113T121137Z`, SHA-256 `e49bcf88280aad93ec2277a629869b57355d037b295c0dc8dc47fa0293064cb4`. PASS: production build/TypeScript,4 tests/2 files, healthy web/scheduler, actual public login200 and subsequent `signedIn:true`. The probe then logs out its own cookie. Credentials/cookies were not printed or persisted in evidence. Data, passwords, stable configuration, Modal and AI Chat retained.

Full browser UI/physical-device testing NOT RUN. Evidence `evidence/admin-login-fix/`; full workspace logs `../evidence/admin-login-{stage,deploy}.txt`. CMS credentials apply to `/admin`, separately from normal product account sign-in.
