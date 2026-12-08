import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const project = process.argv[2];
if (project && !['api', 'web'].includes(project)) throw new Error('Use api or web as the test project.');

const container = 'tdc-test-' + randomBytes(6).toString('hex');
const password = () => randomBytes(24).toString('base64url');
const databasePassword = password();
const docker = (args, options) => execFileSync('docker', args, { encoding: 'utf8', ...options });
const apiEnv = {
  ...process.env,
  JWT_SECRET: password() + password(),
  AVINASH_PASSWORD: password(),
  SHUBHAM_PASSWORD: password(),
  RAHUL_PASSWORD: password(),
  AVIRAL_PASSWORD: password(),
  API_HOST: '127.0.0.1',
  SESSION_COOKIE_SECURE: 'false',
};

async function reservePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

async function waitForPostgres() {
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      docker(['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'portal_test', '-d', 'portal_test'],
        { stdio: 'ignore' });
      return;
    } catch {
      await delay(500);
    }
  }
  throw new Error('The isolated test PostgreSQL instance did not start.');
}

function runNode(args, cwd) {
  execFileSync(process.execPath, args, { cwd, env: apiEnv, stdio: 'inherit' });
}

let containerStarted = false;
try {
  console.log('Starting isolated PostgreSQL for portal tests.');
  docker(['run', '--detach', '--rm', '--name', container, '--publish', '127.0.0.1::5432',
    '--env', 'POSTGRES_USER=portal_test', '--env', 'POSTGRES_DB=portal_test',
    '--env', 'POSTGRES_PASSWORD=' + databasePassword, 'postgres:17']);
  containerStarted = true;
  await waitForPostgres();
  const binding = docker(['port', container, '5432/tcp']).trim();
  const port = /^127\.0\.0\.1:(\d+)$/.exec(binding)?.[1];
  if (!port) throw new Error('Could not resolve the test PostgreSQL port.');
  apiEnv.DATABASE_URL = 'postgresql://portal_test:' + databasePassword + '@127.0.0.1:' + port + '/portal_test';

  const prisma = '../../node_modules/prisma/build/index.js';
  runNode([prisma, 'generate'], 'apps/api');
  runNode([prisma, 'migrate', 'deploy'], 'apps/api');
  runNode(['seed.js'], 'apps/api');
  apiEnv.AVINASH_PASSWORD = randomBytes(6).toString('base64url');
  runNode(['seed.js'], 'apps/api');
  if (project !== 'api') runNode(['../../node_modules/next/dist/bin/next', 'build'], 'apps/web');

  const servers = await Promise.all([reservePort(), reservePort()]);
  const [apiPort, webPort] = servers.map(server => server.address().port);
  for (const server of servers) server.close();
  apiEnv.API_PORT = String(apiPort);
  apiEnv.API_URL = 'http://127.0.0.1:' + apiPort;
  apiEnv.PORTAL_TEST_WEB_URL = 'http://127.0.0.1:' + webPort;
  apiEnv.PUBLIC_PORTAL_URL = apiEnv.PORTAL_TEST_WEB_URL;
  apiEnv.PORTAL_TEST_PROJECT = project || 'all';

  const args = ['node_modules/@playwright/test/cli.js', 'test'];
  if (project) args.push('--project=' + project);
  const tests = spawn(process.execPath, args, { env: apiEnv, stdio: 'inherit' });
  const [code] = await once(tests, 'exit');
  process.exitCode = code ?? 1;
} finally {
  if (containerStarted) {
    docker(['rm', '--force', container], { stdio: 'ignore' });
  }
}
