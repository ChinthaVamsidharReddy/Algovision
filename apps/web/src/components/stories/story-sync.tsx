"use client";

import { useEffect, useRef } from "react";
import { CHANGED_EVENT, clearStoryProgress } from "@/lib/story-progress";
import { syncStories } from "@/lib/story-sync";
import { useAuth, useAuthClient } from "../auth/auth-provider";

const DELAY_MS = 1500;

/**
 * Keeps story progress the same on every device. Renders nothing. On sign-in it merges this browser's progress with
 * the account's; while signed in it sends changes shortly after they happen; on sign-out it clears this browser's
 * copy so the next person on a shared device starts clean (the account keeps its own).
 */
export function StorySync() {
  const client = useAuthClient();
  const state = useAuth();
  const userId = state.status === "authenticated" ? state.user.id : null;
  const wasSignedIn = useRef(false);

  useEffect(() => {
    if (userId) {
      wasSignedIn.current = true;
      void syncStories(client);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onChange = () => {
        clearTimeout(timer);
        timer = setTimeout(() => void syncStories(client), DELAY_MS);
      };
      window.addEventListener(CHANGED_EVENT, onChange);
      return () => {
        clearTimeout(timer);
        window.removeEventListener(CHANGED_EVENT, onChange);
      };
    }
    if (state.status === "anonymous" && wasSignedIn.current) {
      wasSignedIn.current = false;
      clearStoryProgress();
    }
    return undefined;
  }, [userId, state.status, client]);

  return null;
}
