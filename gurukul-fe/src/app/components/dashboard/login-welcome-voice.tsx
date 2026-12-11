"use client";

import { useEffect, useRef, useState } from "react";
import {
  consumeLoginWelcomePending,
  getLoginWelcomeVoice,
} from "@/services/auth-service";
import type { Student } from "@/services/auth-service";

function getWelcomeMessage(displayName: string) {
  const firstName = displayName.trim().split(/\s+/)[0] || "learner";
  return `Welcome to Gurukul.AI, ${firstName}. Your friendly AI learning companion is here to help you explore, learn, and grow at your own pace. We're happy you're here.`;
}

export function LoginWelcomeVoice({ student }: { student: Student | null }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const [needsUserGesture, setNeedsUserGesture] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  useEffect(() => {
    if (!student) return;
    let active = true;
    let controller: AbortController | null = null;
    const timerId = window.setTimeout(() => {
      if (!consumeLoginWelcomePending()) return;
      controller = new AbortController();

      void getLoginWelcomeVoice(
        getWelcomeMessage(student.display_name),
        controller.signal,
      )
        .then(async (blob) => {
          if (!active) return;
          if (!blob.size || (blob.type && !blob.type.startsWith("audio/"))) {
            throw new Error("The welcome voice returned empty audio or an unsupported format.");
          }

          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          audioRef.current = audio;
          audioUrlRef.current = audioUrl;
          audio.addEventListener("ended", () => {
            URL.revokeObjectURL(audioUrl);
            if (audioUrlRef.current === audioUrl) audioUrlRef.current = null;
          }, { once: true });

          try {
            await audio.play();
          } catch (error) {
            if (error instanceof DOMException && error.name === "NotAllowedError") {
              setNeedsUserGesture(true);
              return;
            }
            throw error;
          }
        })
        .catch((error: unknown) => {
          if (!active || controller?.signal.aborted) return;
          setVoiceError(error instanceof Error ? error.message : "Could not play the welcome message.");
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timerId);
      controller?.abort();
      audioRef.current?.pause();
      audioRef.current?.removeAttribute("src");
      audioRef.current?.load();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioRef.current = null;
      audioUrlRef.current = null;
    };
  }, [student]);

  async function playWelcome() {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      await audio.play();
      setNeedsUserGesture(false);
      setVoiceError("");
    } catch (error) {
      setNeedsUserGesture(false);
      setVoiceError(error instanceof Error ? error.message : "Could not play the welcome message.");
    }
  }

  if (needsUserGesture) {
    return (
      <button
        className="fixed bottom-5 right-5 z-50 border-[1.5px] border-[#292722] bg-[#fffefa] px-4 py-3 text-sm font-bold text-[#292722] shadow-[3px_4px_0_#ee5d58]"
        type="button"
        onClick={() => void playWelcome()}
      >
        Play your welcome message
      </button>
    );
  }

  if (voiceError) {
    return (
      <p className="fixed bottom-5 right-5 z-50 max-w-sm border-l-[3px] border-[#ee5d58] bg-[#fff3ef] px-4 py-3 text-sm text-[#5b332f]" role="alert">
        Welcome voice unavailable: {voiceError}
      </p>
    );
  }

  return null;
}
