import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'
import { enabled, url, key } from './config'

export async function refreshSession(request: NextRequest) {
  if (!enabled) return NextResponse.next()
  let response = NextResponse.next({request})
  const client = createServerClient(url!,key!,{cookies:{
    getAll: () => request.cookies.getAll(),
    setAll(changes) {
      for (const {name,value} of changes) request.cookies.set(name,value)
      response = NextResponse.next({request})
      for (const {name,value,options} of changes) response.cookies.set(name,value,options)
    }
  }})
  await client.auth.getClaims()
  response.headers.set('Cache-Control','private, no-store')
  return response
}
