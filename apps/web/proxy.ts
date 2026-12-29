import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { backendOn, isLiveTreeId, supabaseKey, supabaseUrl } from '@/lib/backend';

/** Pages that need a signed in person once real accounts are on. The sample trees stay open. */
function needsAccount(path: string) {
  if (
    path === '/trees' ||
    path === '/trees/new' ||
    path === '/account' ||
    path === '/notifications'
  )
    return true;
  const tree = path.match(/^\/trees\/([^/]+)/)?.[1];
  return !!tree && isLiveTreeId(tree);
}

/**
 * A change sent to our API from another site's page. Sign in cookies are SameSite=Lax, which
 * already keeps them off most such requests; this refuses the rest, whatever the browser.
 * Calls from servers (the code hook, the jobs) send no Origin and pass.
 */
function crossSite(request: NextRequest) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return false;
  if (!request.nextUrl.pathname.startsWith('/api/')) return false;
  if (request.headers.get('sec-fetch-site') === 'cross-site') return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

/** Keeps the sign in fresh on every request and sends signed out people to the login page. */
export async function proxy(request: NextRequest) {
  if (crossSite(request))
    return Response.json(
      { error: { code: 'cross_site', message: 'طلب من موقع آخر' } },
      { status: 403 },
    );
  if (!backendOn) return NextResponse.next();
  let response = NextResponse.next({ request });
  const client = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const {
    data: { user },
  } = await client.auth.getUser();

  const path = request.nextUrl.pathname;
  if (!user && needsAccount(path)) {
    const login = request.nextUrl.clone();
    login.pathname = '/login';
    login.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)',
  ],
};
