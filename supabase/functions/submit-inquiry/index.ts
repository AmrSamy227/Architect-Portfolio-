import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleSubmitInquiryRequest } from './handler.js';

Deno.serve((req: Request) =>
  handleSubmitInquiryRequest(req, {
    env: Deno.env.toObject(),
    createAdminClient: (url: string, serviceRoleKey: string) =>
      createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    fetchImpl: fetch,
  })
);
