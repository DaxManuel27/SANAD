import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { supabase } from "./supabase";

// Show notifications while the app is foregrounded.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Request permission, get the Expo push token, and register it in `device_tokens`
 * (RLS lets a user upsert their own). No-ops on simulators (push needs a real
 * device) and when permission is denied. Returns the token, or null.
 */
export async function registerForPush(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== "granted") {
    const req = await Notifications.requestPermissionsAsync();
    status = req.status;
  }
  if (status !== "granted") return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    (Constants as any)?.easConfig?.projectId;

  let token: string;
  try {
    const res = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    token = res.data;
  } catch (e) {
    // Happens until the app is linked to an EAS project (`eas init`).
    console.warn("Expo push token unavailable:", e);
    return null;
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (user && token) {
    await supabase.from("device_tokens").upsert(
      {
        user_id: user.id,
        expo_token: token,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "expo_token" }
    );
  }

  return token;
}

/** Remove this device's token (call on sign-out). */
export async function unregisterPush() {
  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      (Constants as any)?.easConfig?.projectId;
    const res = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    if (res.data) {
      await supabase.from("device_tokens").delete().eq("expo_token", res.data);
    }
  } catch {
    // best-effort
  }
}
