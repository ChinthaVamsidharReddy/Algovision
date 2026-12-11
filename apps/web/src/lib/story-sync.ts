import type { AuthClient } from "./auth-client";
import { applyRemote, localSnapshot, type StorySnapshot } from "./story-progress";

interface Remote {
  watched: string[];
  chaptersPassed: string[];
  finishedOn: string | null;
}

/**
 * Sends this browser's story progress to the account and merges the account's copy back (a union, so nothing is
 * lost on either side). Best effort: a failure leaves the local progress untouched and returns false, and the next
 * change or sign-in tries again.
 */
export async function syncStories(request: Pick<AuthClient, "request">): Promise<boolean> {
  try {
    const local: StorySnapshot = localSnapshot();
    const remote = await request.request<Remote>("/api/v1/me/stories", {
      method: "PUT",
      body: { watched: local.watched, chaptersPassed: local.chaptersPassed, finishedOn: local.finishedOn },
    });
    applyRemote({
      watched: Array.isArray(remote?.watched) ? remote.watched : [],
      chaptersPassed: Array.isArray(remote?.chaptersPassed) ? remote.chaptersPassed : [],
      finishedOn: typeof remote?.finishedOn === "string" ? remote.finishedOn : null,
    });
    return true;
  } catch {
    return false;
  }
}
