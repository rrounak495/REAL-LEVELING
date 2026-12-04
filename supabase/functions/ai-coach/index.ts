import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.42.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// In-memory rate limiting map: userId -> array of request timestamps (ms)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 15; // 15 requests per minute

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(userId) || [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    rateLimitMap.set(userId, recent);
    return true;
  }
  recent.push(now);
  rateLimitMap.set(userId, recent);
  return false;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface RequestBody {
  message?: string;
  history?: ChatMessage[];
  stream?: boolean;
}

serve(async (req: Request) => {
  // 1. Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 405,
    });
  }

  try {
    // 2. Validate Authorization Header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');

    if (!supabaseUrl || !supabaseAnonKey) {
      return new Response(JSON.stringify({ error: 'Server configuration error' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      });
    }

    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({
          error:
            'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Supabase secrets.',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 503,
        }
      );
    }

    // 3. Authenticate user exclusively against server-configured Supabase project
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized user session' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      });
    }

    // 4. Rate Limiting Check (Distributed Database Sliding Window with In-Memory Fallback)
    let rateLimitExceeded = false;
    try {
      const { data: limitCheck, error: rpcError } = await supabaseClient.rpc(
        'check_and_record_ai_rate_limit',
        {
          p_max_requests: MAX_REQUESTS_PER_WINDOW,
          p_window_seconds: Math.floor(RATE_LIMIT_WINDOW_MS / 1000),
        }
      );
      if (rpcError || !limitCheck) {
        // Fallback to in-memory tracking if database check is unavailable (DO NOT FAIL OPEN)
        console.warn(
          '[AI Coach Rate Limit] Database check unavailable, using bounded in-memory limiter:',
          rpcError
        );
        rateLimitExceeded = isRateLimited(user.id);
      } else if (limitCheck.allowed === false) {
        rateLimitExceeded = true;
      }
    } catch (err) {
      console.warn(
        '[AI Coach Rate Limit] Database check threw exception, using bounded in-memory limiter:',
        err
      );
      rateLimitExceeded = isRateLimited(user.id);
    }

    if (rateLimitExceeded) {
      return new Response(
        JSON.stringify({
          error: 'Rate limit exceeded. Please wait a moment before sending another message.',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 429,
        }
      );
    }

    // 5. Parse and Validate Request Payload
    let body: RequestBody;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON request body' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      });
    }

    const userMessage = body.message?.trim();
    if (!userMessage || typeof userMessage !== 'string') {
      return new Response(JSON.stringify({ error: 'Message cannot be empty' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      });
    }

    if (userMessage.length > 2000) {
      return new Response(
        JSON.stringify({ error: 'Message exceeds maximum length of 2,000 characters' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    // Sanitize conversation history (last 10 messages max)
    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const validHistory: ChatMessage[] = rawHistory
      .filter(
        (m): m is ChatMessage =>
          typeof m === 'object' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-10);

    // 6. Real Leveling AI Coach Instruction (concise, actionable, motivating)
    const systemInstruction =
      'You are the Real Leveling AI Coach. Be concise, motivating, and actionable. Answer directly and naturally in the user\'s language. Keep answers concise (2 to 4 sentences or a compact bulleted list) unless the user asks for in-depth detail. Do not include robotic conversational filler.';

    // 7. Format contents array for Gemini API (strict alternating user -> model turns)
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

    let expectedRole: 'user' | 'model' = 'user';
    for (const msg of validHistory) {
      const mappedRole: 'user' | 'model' = msg.role === 'assistant' ? 'model' : 'user';
      if (mappedRole === expectedRole && msg.content && typeof msg.content === 'string' && msg.content.trim().length > 0) {
        contents.push({
          role: mappedRole,
          parts: [{ text: msg.content.trim() }],
        });
        expectedRole = expectedRole === 'user' ? 'model' : 'user';
      }
    }

    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
      contents.pop();
    }

    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });

    // 8. Configure Gemini with existing Gemini Flash Lite model and fast streaming
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
    const isStream = body.stream !== false;
    const geminiEndpoint = isStream ? 'streamGenerateContent?alt=sse' : 'generateContent';
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:${geminiEndpoint}`;

    const generationConfig: Record<string, any> = {
      temperature: 0.7,
      maxOutputTokens: 2048,
      topP: 0.95,
    };

    // If Gemini 2.5 series model, disable thinking tokens for instant sub-second response start
    if (geminiModel.includes('2.5')) {
      generationConfig.thinkingConfig = { thinkingBudget: 0, includeThoughts: false };
    }

    const geminiPayload = {
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents,
      generationConfig,
    };

    const fetchWithTimeout = async (payload: any, timeoutMs = 30000): Promise<Response> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timer);
        return response;
      } catch (e: any) {
        clearTimeout(timer);
        throw e;
      }
    };

    let geminiResponse: Response;
    try {
      geminiResponse = await fetchWithTimeout(geminiPayload, 30000);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return new Response(
          JSON.stringify({
            error: 'AI Coach request timed out. Please try again with a shorter message.',
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 504 }
        );
      }
      throw err;
    }

    // If invalid argument due to thinkingConfig, retry once without it
    if (!geminiResponse.ok && geminiResponse.status === 400 && generationConfig.thinkingConfig) {
      delete generationConfig.thinkingConfig;
      try {
        geminiResponse = await fetchWithTimeout(geminiPayload, 30000);
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return new Response(
            JSON.stringify({
              error: 'AI Coach request timed out. Please try again.',
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 504 }
          );
        }
        throw err;
      }
    }

    if (!geminiResponse.ok) {
      const errText = await geminiResponse.text();
      console.error('Gemini API Provider Error (status ' + geminiResponse.status + '):', errText.slice(0, 200));

      if (geminiResponse.status === 429) {
        return new Response(
          JSON.stringify({
            error: 'AI is experiencing high traffic. Please wait a moment and try again.',
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
        );
      }

      return new Response(
        JSON.stringify({
          error: 'AI Assistant is temporarily unavailable. Please try again shortly.',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 502 }
      );
    }

    // 9. Non-streaming fallback if stream === false
    if (!isStream) {
      const geminiData = await geminiResponse.json();
      const candidate = geminiData.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const replyText =
        parts
          .filter((p: any) => p.text && !p.thought)
          .map((p: any) => p.text)
          .join('\n')
          .trim() || parts[0]?.text?.trim();

      if (!replyText) {
        return new Response(
          JSON.stringify({ error: 'No response received. Please try rephrasing your question.' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
        );
      }

      return new Response(JSON.stringify({ success: true, reply: replyText }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    // 10. Streaming SSE Response (text/event-stream)
    const textDecoder = new TextDecoder();
    const textEncoder = new TextEncoder();
    let buffer = '';

    const transformStream = new TransformStream({
      transform(chunk, controller) {
        buffer += textDecoder.decode(chunk, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;
          if (trimmedLine.startsWith('data: ')) {
            const dataStr = trimmedLine.slice(6).trim();
            if (dataStr === '[DONE]') {
              controller.enqueue(textEncoder.encode('data: [DONE]\n\n'));
              continue;
            }
            try {
              const parsed = JSON.parse(dataStr);
              const candidate = parsed.candidates?.[0];
              const parts = candidate?.content?.parts || [];
              const textChunk = parts
                .filter((p: any) => p.text && !p.thought)
                .map((p: any) => p.text)
                .join('');

              if (textChunk) {
                controller.enqueue(
                  textEncoder.encode(`data: ${JSON.stringify({ delta: textChunk })}\n\n`)
                );
              }
            } catch {
              // Ignore incomplete lines
            }
          }
        }
      },
      flush(controller) {
        if (buffer.trim()) {
          const trimmedLine = buffer.trim();
          if (trimmedLine.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(trimmedLine.slice(6).trim());
              const candidate = parsed.candidates?.[0];
              const parts = candidate?.content?.parts || [];
              const textChunk = parts
                .filter((p: any) => p.text && !p.thought)
                .map((p: any) => p.text)
                .join('');
              if (textChunk) {
                controller.enqueue(
                  textEncoder.encode(`data: ${JSON.stringify({ delta: textChunk })}\n\n`)
                );
              }
            } catch {}
          }
        }
        controller.enqueue(textEncoder.encode('data: [DONE]\n\n'));
      },
    });

    const transformedBody = geminiResponse.body?.pipeThrough(transformStream);

    return new Response(transformedBody, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
      },
      status: 200,
    });
  } catch (err: any) {
    console.error('Unhandled Edge Function error:', err?.message || String(err));
    return new Response(
      JSON.stringify({
        error: 'An unexpected error occurred while communicating with AI Coach.',
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
