const MAX_SPEECH_TEXT_LENGTH = 12_000;
const TTS_MODEL = "mistralai/voxtral-mini-tts-2603";
const TTS_VOICE = "en_paul_neutral";

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPEN_ROUTER_VOICE?.trim();
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "");
  const authorization = request.headers.get("authorization");

  if (!apiKey) {
    return jsonError("Teacher voice is not configured. Set OPEN_ROUTER_VOICE on the Gurukul server.", 503);
  }
  if (!apiBaseUrl) {
    return jsonError("The Gurukul API base URL is not configured on the server.", 503);
  }
  if (!authorization?.startsWith("Bearer ")) {
    return jsonError("Please sign in again to listen to teacher replies.", 401);
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return jsonError("The teacher voice request was not valid JSON.", 400);
  }

  if (!input || typeof input !== "object" || !("text" in input) || typeof input.text !== "string") {
    return jsonError("Teacher response text is required.", 400);
  }
  const text = input.text.trim();
  if (!text || text.length > MAX_SPEECH_TEXT_LENGTH) {
    return jsonError(`Teacher responses must be between 1 and ${MAX_SPEECH_TEXT_LENGTH} characters.`, 400);
  }

  let profileResponse: Response;
  try {
    profileResponse = await fetch(`${apiBaseUrl}/api/v1/auth/me`, {
      headers: { Authorization: authorization },
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return jsonError("Could not verify your Gurukul sign-in. Please try again.", 502);
  }
  if (profileResponse.status === 401) {
    return jsonError("Your sign-in has expired. Please sign in again.", 401);
  }
  if (!profileResponse.ok) {
    return jsonError("Could not verify your Gurukul sign-in. Please try again.", 502);
  }

  let ttsResponse: Response;
  try {
    ttsResponse = await fetch("https://openrouter.ai/api/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: TTS_MODEL,
        input: text,
        voice: TTS_VOICE,
        response_format: "mp3",
      }),
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return jsonError("Could not reach OpenRouter to generate teacher audio.", 502);
  }

  if (!ttsResponse.ok) {
    if (ttsResponse.status === 401 || ttsResponse.status === 403) {
      return jsonError("OpenRouter rejected the server API key. Check OPEN_ROUTER_VOICE.", 502);
    }
    return jsonError(`OpenRouter could not generate teacher audio (HTTP ${ttsResponse.status}).`, 502);
  }

  const contentType = ttsResponse.headers.get("content-type") ?? "";
  if (!contentType.startsWith("audio/")) {
    return jsonError("OpenRouter returned an unsupported audio format.", 502);
  }

  return new Response(ttsResponse.body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
