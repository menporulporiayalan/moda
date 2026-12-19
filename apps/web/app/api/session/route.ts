import { createClient } from '../../../utils/supabase/server'

export async function GET() {
  const client = await createClient()
  const {data, error} = await client.auth.getUser()
  const headers = {'Cache-Control':'private, no-store'}
  if (!data.user) {
    const offline = error?.name === 'AuthRetryableFetchError'
    return Response.json({error:offline?'Authentication unavailable':'Please sign in.'},{status:offline?503:401,headers})
  }
  return Response.json({id:data.user.id,email:data.user.email},{headers})
}
