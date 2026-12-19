import { createBrowserClient } from '@supabase/ssr'
import { url, key } from './config'

export const createClient = () => createBrowserClient(url!, key!)
