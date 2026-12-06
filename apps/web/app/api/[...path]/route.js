import { NextResponse } from 'next/server';

const cookieName = 'tdc_session';
const maxAge = 30 * 24 * 60 * 60;
const upstream = process.env.API_URL || 'http://127.0.0.1:4000';
const routes = {
  GET: /^(me|cards|plans|services|users|cards\/[a-f0-9-]+)$/,
  POST: /^(login|logout|cards|plans|services|cards\/[a-f0-9-]+\/(cancel|share))$/,
  PATCH: /^((cards|plans|services|users)\/[a-f0-9-]+|cards\/[a-f0-9-]+\/services)$/,
};

function respond(body, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function session(response, token, age) {
  response.cookies.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && process.env.SESSION_COOKIE_SECURE !== 'false',
    sameSite: 'lax',
    path: '/',
    maxAge: age,
  });
  return response;
}

async function handle(request, context) {
  const { path } = await context.params;
  const endpoint = path.join('/');
  const method = request.method;
  if (!routes[method]?.test(endpoint)) return respond({ message: 'Endpoint not found.' }, 404);
  if (method !== 'GET' && request.headers.get('x-portal-request') !== '1') {
    return respond({ message: 'Invalid portal request.' }, 403);
  }
  if (endpoint === 'logout') return session(respond({ ok: true }), '', 0);

  const token = request.cookies.get(cookieName)?.value;
  const headers = { 'Content-Type': 'application/json' };
  if (token && endpoint !== 'login') headers.Authorization = 'Bearer ' + token;
  try {
    const target = new URL('/' + endpoint, upstream);
    if (method === 'GET' && endpoint === 'cards') target.search = request.nextUrl.search;
    const result = await fetch(target, {
      method,
      headers,
      body: method === 'GET' ? undefined : request.body,
      ...(method !== 'GET' && request.body ? { duplex: 'half' } : {}),
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
    });
    const body = await result.json();
    if (endpoint === 'login' && result.ok) return session(respond({ ok: true }), body.token, maxAge);
    if (endpoint.endsWith('/share') && result.ok) {
      return respond({ ...body, publicOrigin: process.env.PUBLIC_PORTAL_URL || null });
    }
    const response = respond(body, result.status);
    if (result.status === 401 && endpoint !== 'login') return session(response, '', 0);
    return response;
  } catch {
    return respond({ message: 'The portal API is unavailable. Please try again.' }, 503);
  }
}

export { handle as GET, handle as POST, handle as PATCH };
