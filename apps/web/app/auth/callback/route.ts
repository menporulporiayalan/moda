import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '../../../utils/supabase/server'
import { enabled } from '../../../utils/supabase/config'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  if (enabled && code) {
    const client = await createClient()
    const {error} = await client.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL('/', request.url))
  }
  return NextResponse.redirect(new URL('/?confirmation=retry', request.url))
}
