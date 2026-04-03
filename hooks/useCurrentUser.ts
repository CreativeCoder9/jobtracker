import { useAuth, useUser } from "@clerk/clerk-expo";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";

import { api } from "../convex/_generated/api";

export function useCurrentUser() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user: clerkUser } = useUser();
  const upsertUser = useMutation(api.users.upsertUser);
  const user = useQuery(api.users.getMe, isSignedIn ? {} : "skip");
  const didUpsertRef = useRef(false);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    // Reset the ref when the user signs out so it can re-run on next sign-in
    if (!isSignedIn) {
      didUpsertRef.current = false;
      retryCountRef.current = 0;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      return;
    }

    // Wait until: Clerk is loaded, user is signed in, query has settled
    // (user === undefined means getMe is still loading — Convex may not have
    // the auth token yet, so calling upsertUser now would throw "Not authenticated")
    if (!isLoaded || didUpsertRef.current || user === undefined) {
      return;
    }

    const clerkName = clerkUser?.fullName ?? undefined;
    const clerkFirstName = clerkUser?.firstName ?? undefined;
    const clerkLastName = clerkUser?.lastName ?? undefined;
    const clerkEmail = clerkUser?.primaryEmailAddress?.emailAddress ?? undefined;
    const clerkAvatarUrl = clerkUser?.imageUrl ?? undefined;

    const shouldCreateUser = user === null;
    const shouldBackfillProfile =
      user !== null &&
      ((clerkEmail && !user.email) ||
        (clerkName && !user.name) ||
        (clerkFirstName && !user.firstName) ||
        (clerkLastName && !user.lastName) ||
        (clerkAvatarUrl && !user.avatarUrl));

    if (!shouldCreateUser && !shouldBackfillProfile) {
      return;
    }

    didUpsertRef.current = true;
    void upsertUser({
      name: clerkName,
      firstName: clerkFirstName,
      lastName: clerkLastName,
      email: clerkEmail,
      avatarUrl: clerkAvatarUrl,
    }).catch((error: unknown) => {
      didUpsertRef.current = false;

      const message = error instanceof Error ? error.message : String(error);
      const isAuthRace = message.includes("Not authenticated");
      if (isAuthRace && retryCountRef.current < 8) {
        retryCountRef.current += 1;
        const delayMs = Math.min(1200, 150 * retryCountRef.current);
        retryTimeoutRef.current = setTimeout(() => {
          retryTimeoutRef.current = null;
          setRetryNonce((value) => value + 1);
        }, delayMs);
        return;
      }

      console.warn("Failed to upsert current user", error);
    });
  }, [clerkUser, isLoaded, isSignedIn, retryNonce, upsertUser, user]);

  useEffect(
    () => () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    },
    [],
  );

  return {
    user: user ?? null,
    isLoading: !isLoaded || (isSignedIn && user === undefined),
  };
}
