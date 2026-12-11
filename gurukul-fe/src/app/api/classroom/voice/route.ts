const MAX_SPEECH_TEXT_LENGTH = 12_000;
const TTS_MODEL = "mistralai/voxtral-mini-tts-2603";
const TTS_VOICES = {
  teacher: "en_paul_neutral",
  science_teacher: "gb_jane_curious",
  english_teacher: "gb_oliver_neutral",
  quiz: "gb_jane_curious",
  welcome: "gb_jane_curious",
} as const;

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPEN_ROUTER_VOICE?.trim();
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "");
  const authorization = request.headers.get("authorization");

  if (!apiKey) {
    return jsonError("Voice announcements are not configured. Set OPEN_ROUTER_VOICE on the Gurukul server.", 503);
  }
  if (!apiBaseUrl) {
    return jsonError("The Gurukul API base URL is not configured on the server.", 503);
  }
  if (!authorization?.startsWith("Bearer ")) {
    return jsonError("Please sign in again to generate voice announcements.", 401);
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return jsonError("The teacher voice request was not valid JSON.", 400);
  }

  if (!input || typeof input !== "object" || !("text" in input) || typeof input.text !== "string") {
    return jsonError("Speech text is required.", 400);
  }
  const speechRole = "speech_role" in input ? input.speech_role : "teacher";
  if (
    speechRole !== "teacher" &&
    speechRole !== "science_teacher" &&
    speechRole !== "english_teacher" &&
    speechRole !== "quiz" &&
    speechRole !== "welcome"
  ) {
    return jsonError("Speech role must be teacher, science_teacher, english_teacher, quiz, or welcome.", 400);
  }
  const text = input.text.trim();
  if (!text || text.length > MAX_SPEECH_TEXT_LENGTH) {
    return jsonError(`Speech text must be between 1 and ${MAX_SPEECH_TEXT_LENGTH} characters.`, 400);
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
        voice: TTS_VOICES[speechRole],
        response_format: "mp3",
      }),
      cache: "no-store",
      signal: request.signal,
    });
  } catch {
    return jsonError("Could not reach OpenRouter to generate voice audio.", 502);
  }

  if (!ttsResponse.ok) {
    if (ttsResponse.status === 401) {
      return jsonError("OpenRouter rejected the server API key. Check OPEN_ROUTER_VOICE.", 502);
    }
    if (ttsResponse.status === 403) {
      return jsonError("OpenRouter denied the request. Check the key's spending limit and model access.", 502);
    }

    let upstreamMessage: string | undefined;
    try {
      const payload: unknown = await ttsResponse.json();
      if (payload && typeof payload === "object" && "error" in payload) {
        const upstreamError = payload.error;
        if (
          upstreamError &&
          typeof upstreamError === "object" &&
          "message" in upstreamError &&
          typeof upstreamError.message === "string"
        ) {
          upstreamMessage = upstreamError.message.replace(/\s+/g, " ").slice(0, 240);
        }
      }
    } catch {
      // Keep the HTTP status when OpenRouter doesn't return a JSON error.
    }

    if (ttsResponse.status === 404) {
      const details = upstreamMessage ? `: ${upstreamMessage}` : "";
      return jsonError(`OpenRouter could not route ${TTS_MODEL} (HTTP 404)${details}`, 502);
    }

    const details = upstreamMessage ? `: ${upstreamMessage}` : "";
    return jsonError(`OpenRouter could not generate teacher audio (HTTP ${ttsResponse.status})${details}.`, 502);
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
