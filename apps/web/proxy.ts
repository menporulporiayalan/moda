import { refreshSession } from './utils/supabase/middleware'
export const proxy = refreshSession
export const config = { matcher: ['/'] }
