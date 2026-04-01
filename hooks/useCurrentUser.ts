import { useAuth } from "@clerk/clerk-expo";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef } from "react";

import { api } from "../convex/_generated/api";

export function useCurrentUser() {
  const { isLoaded, isSignedIn } = useAuth();
  const upsertUser = useMutation(api.users.upsertUser);
  const user = useQuery(api.users.getMe, isSignedIn ? {} : "skip");
  const didUpsertRef = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || didUpsertRef.current || user !== null) {
      return;
    }

    didUpsertRef.current = true;
    void upsertUser({});
  }, [isLoaded, isSignedIn, upsertUser, user]);

  return {
    user: user ?? null,
    isLoading: !isLoaded || (isSignedIn && user === undefined),
  };
}
