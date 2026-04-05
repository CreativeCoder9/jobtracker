import { useAuth } from "@clerk/clerk-expo";
import { useMutation } from "convex/react";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useEffect, useMemo, useState } from "react";

import { api } from "../convex/_generated/api";

type NotificationPermissionStatus = Notifications.PermissionStatus | "unavailable";

type ExpoExtra = {
  projectId?: string;
  eas?: {
    projectId?: string;
  };
};

export function usePushNotifications() {
  const { isLoaded, isSignedIn } = useAuth();
  const storePushToken = useMutation(api.users.storePushToken);
  const [permissionStatus, setPermissionStatus] =
    useState<NotificationPermissionStatus>("unavailable");
  const [token, setToken] = useState<string | null>(null);

  const projectId = useMemo(() => {
    const extra = Constants.expoConfig?.extra as ExpoExtra | undefined;
    return extra?.projectId ?? extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  }, []);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      setPermissionStatus("unavailable");
      setToken(null);
      return;
    }

    let active = true;

    const registerForPush = async () => {
      try {
        const permissionResponse = await Notifications.requestPermissionsAsync();
        const status = permissionResponse.status;

        if (!active) {
          return;
        }

        setPermissionStatus(status);

        if (status !== "granted") {
          return;
        }

        const pushTokenResponse = projectId
          ? await Notifications.getExpoPushTokenAsync({ projectId })
          : await Notifications.getExpoPushTokenAsync();

        if (!active) {
          return;
        }

        const expoToken = pushTokenResponse.data;
        setToken(expoToken);
        await storePushToken({ expoPushToken: expoToken });
      } catch (error) {
        if (!active) {
          return;
        }

        console.warn("Failed to register for push notifications", error);
      }
    };

    void registerForPush();

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, projectId, storePushToken]);

  return { permissionStatus, token };
}
