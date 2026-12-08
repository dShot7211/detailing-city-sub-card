# The Detailing City subscription portal

This npm monorepo contains the Next.js portal in `apps/web` and the Node.js API and Prisma schema in `apps/api`.

## Local setup

Use Node.js 22.12 or later and a PostgreSQL database. Docker Compose can start the local database.

```powershell
npm ci
Copy-Item .env.example .env
node -p "require('node:crypto').randomBytes(48).toString('base64url')"
docker compose up -d --wait
```

Set `JWT_SECRET` in `.env` to the generated value and fill in a different initial password of 12 to 128 characters for each account. Adjust `DATABASE_URL` if you are using another PostgreSQL instance.

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000 and sign in with one of the four configured mobile numbers and its initial password. Rerunning the seed leaves existing accounts intact. The API listens on loopback port 4000 by default.

## Portal behavior

- All four accounts can add reusable entries to the Services catalog. Plans have an INR price, a duration of 3 months, 6 months or 1 year, and a quantity for each fixed service. A plan can also offer a group of two or more alternatives. The customer gets the quantity set for their chosen option. Existing free-text benefits stay on their plans until you replace them with catalog services.
- A mobile number can have one subscription card. The database preserves duplicate cards created before this rule and rejects new assignments to a number already on file, including cancelled or expired cards. Vehicle details are omitted from the portal.
- New subscription cards start on the creation date in India and are valid through the day before the plan anniversary. The portal fills in both dates when a plan is selected. An edit to a plan leaves existing card dates intact. Selecting a different plan on an existing card calculates its end date from the original start date.
- Avinash can change the three admins' names and passwords. Resetting a password invalidates sessions for that admin.
- The API verifies 30-day JWT bearer tokens on authenticated routes. The web portal stores the JWT in an HTTP-only cookie and forwards it as a bearer token from the Next.js server. A valid session opens the dashboard on return.
- The portal uses Inter, Tailwind CSS, and shadcn/ui components. The black-and-gold dark theme and the light theme share the same layout. The theme switch remembers your preference.

## Subscription card search

The cards table loads 10 records per page and searches PostgreSQL by customer name or mobile. Names use case-insensitive substring matching and a trigram GIN index. Digit-only queries use a B-tree mobile prefix index. Short name fragments can still match but may scan more rows. An index on creation time and ID supports stable newest-first ordering. The paginated endpoint returns the matching total and reads the count and page in the same snapshot.

## Production configuration

Run `npm run build` and `npm run db:migrate` before starting the deployed services. The database migration enables PostgreSQL?s `pg_trgm` and `btree_gist` extensions. Serve the web portal over HTTPS. The session cookie is secure in production. Set `API_URL` on the Next.js service if the API is reached at a different private URL. Set `API_HOST` and `API_PORT` on the API service as needed for that network. For a local HTTP production preview, set `SESSION_COOKIE_SECURE=false` in the web process environment.

## Digital card sharing

Open a subscription row to see the digital card and record service usage. Included quantities are read-only on the card and come from the plan at assignment. The download button saves the selected design as a PNG with up to 4,096 pixels on the longest side. On phones that support file sharing, the WhatsApp button passes the high-resolution PNG and a message to the phone's share menu. Staff choose WhatsApp and the recipient. In browsers without file sharing, the button opens the customer's chat with a prefilled message, and staff can attach the downloaded PNG. On a public HTTPS deployment, that prefilled message includes a signed, read-only card link that expires after one year. Set `PUBLIC_PORTAL_URL` if the public URL differs from the site origin.

## Automated tests

With Docker running, install the browser once with `npx playwright install chromium`. Run `npm test` after frontend or backend changes. It starts a temporary PostgreSQL container, runs the migrations, seeds test accounts, builds Next.js, and runs both suites. It removes the test container at the end and uses ports separate from the local development portal.

- `npm run test:api` runs the backend integration tests.
- `npm run test:web` builds the frontend and runs the browser tests against the real API and test database.

GitHub Actions runs the full suite on pushes and pull requests.

<!--  -->