import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { url, key } from './config'

// Used by route handlers, where writing refreshed cookies is supported.
export async function createClient() {
  const jar = await cookies()
  return createServerClient(url!, key!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(changes) {
        for (const {name,value,options} of changes) jar.set(name,value,options)
      }
    }
  })
}
