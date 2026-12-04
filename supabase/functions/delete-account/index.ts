import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.42.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

async function deleteUserBucketFiles(
  supabaseAdmin: any,
  bucket: string,
  uid: string
): Promise<{ error?: string }> {
  try {
    const limit = 100
    const prefixesToVisit = [uid]
    let totalFilesRemoved = 0
    const maxTotalFiles = 20000

    while (prefixesToVisit.length > 0 && totalFilesRemoved < maxTotalFiles) {
      const currentPrefix = prefixesToVisit.pop()!
      let iterations = 0
      const maxIterations = 50 // safety limit per directory

      while (iterations < maxIterations && totalFilesRemoved < maxTotalFiles) {
        iterations++
        const { data: entries, error: listError } = await supabaseAdmin.storage
          .from(bucket)
          .list(currentPrefix, { limit, offset: 0 })

        if (listError) {
          return {
            error: `Failed to list files in bucket '${bucket}' at '${currentPrefix}': ${listError.message || JSON.stringify(listError)}`,
          }
        }

        if (!entries || entries.length === 0) {
          break
        }

        const filePaths: string[] = []
        for (const entry of entries) {
          if (!entry.name || entry.name === '.emptyFolderPlaceholder') continue
          const fullPath = `${currentPrefix}/${entry.name}`
          if (entry.id === null) {
            // Supabase Storage represents nested folders as entries with id === null
            prefixesToVisit.push(fullPath)
          } else {
            filePaths.push(fullPath)
          }
        }

        if (filePaths.length === 0) {
          break
        }

        const { error: removeError } = await supabaseAdmin.storage
          .from(bucket)
          .remove(filePaths)

        if (removeError) {
          return {
            error: `Failed to delete files in bucket '${bucket}' at '${currentPrefix}': ${removeError.message || JSON.stringify(removeError)}`,
          }
        }

        totalFilesRemoved += filePaths.length
        if (entries.length < limit) {
          break
        }
      }
    }
    return {}
  } catch (err: any) {
    return {
      error: `Unexpected error cleaning bucket '${bucket}' for user ${uid}: ${err?.message || String(err)}`,
    }
  }
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 405,
    })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      console.error('Missing required Supabase environment variables')
      return new Response(JSON.stringify({ error: 'Server configuration error' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      })
    }

    // 1. Authenticate the caller using their JWT
    const supabaseClient = createClient(
      supabaseUrl,
      supabaseAnonKey,
      { global: { headers: { Authorization: authHeader } } }
    )

    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser()

    if (userError || !user) {
      console.error('Auth verification failed:', userError?.message || 'No user found')
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      })
    }

    // Authenticated user's UID (authority is the JWT, never the client body)
    const uid = user.id

    // 2. Initialize the admin client with the service role key to perform the deletion
    const supabaseAdmin = createClient(
      supabaseUrl,
      supabaseServiceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    // 3. Clean up user's uploaded files across all storage buckets
    const storageBuckets = ['avatars', 'feed_images']
    for (const bucket of storageBuckets) {
      const cleanupResult = await deleteUserBucketFiles(supabaseAdmin, bucket, uid)
      if (cleanupResult.error) {
        console.error(`Storage cleanup failed for user ${uid} in bucket ${bucket}:`, cleanupResult.error)
        return new Response(JSON.stringify({
          error: 'Failed to delete user media files during account deletion. Account deletion aborted.',
          detail: cleanupResult.error,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        })
      }
    }

    // 4. Delete the user via Supabase Auth Admin API
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(uid)

    if (deleteError) {
      console.error(`Failed to delete user ${uid}:`, deleteError.message || deleteError)
      return new Response(JSON.stringify({ error: 'Failed to delete account' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      })
    }

    console.log(`Successfully deleted user account and storage assets: ${uid}`)
    return new Response(JSON.stringify({ success: true, message: 'Account successfully deleted' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error: any) {
    console.error('Unexpected error in delete-account function:', error?.message || error)
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
