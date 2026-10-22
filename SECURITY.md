# Security and private configuration

Do not commit `.env` files, database URLs, JWT secrets, real account credentials, database exports, or personal uploads. Use `server/.env.example` as the configuration template. GitHub Actions uses a disposable test database and needs no production secrets.

Protected actions enforce current roles and account status on the server. Confirmed orders preserve purchase names/prices and cannot be modified through the application.

Before deployment, use HTTPS, set `NODE_ENV=production`, configure allowed frontend origins and reverse-proxy trust, and store uploads on durable storage. Rotate any credential that has ever been published; removing it in a later commit is insufficient.

Explicit test-only credentials in isolated tests are not live shop credentials.
