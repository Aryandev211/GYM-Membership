import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const REMINDER_KIND = "membership-expiry";

function isMembershipReminder(request: Notifications.NotificationRequest, userId: string) {
  const data = request.content.data;
  return Boolean(
    data &&
      typeof data === "object" &&
      "kind" in data &&
      data.kind === REMINDER_KIND &&
      "userId" in data &&
      data.userId === userId,
  );
}

export async function cancelMembershipExpiryReminders(userId: string): Promise<void> {
  if (Platform.OS === "web") return;
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    requests
      .filter((request) => isMembershipReminder(request, userId))
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
}

export async function scheduleMembershipExpiryReminders(
  userId: string,
  expiresOn: string,
): Promise<"scheduled" | "permission-denied" | "unsupported"> {
  if (Platform.OS === "web") return "unsupported";
  await cancelMembershipExpiryReminders(userId);

  let permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted) permissions = await Notifications.requestPermissionsAsync();
  if (!permissions.granted) return "permission-denied";

  await Notifications.setNotificationChannelAsync("membership-expiry", {
    name: "Membership reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
  });

  const expiry = new Date(`${expiresOn}T09:00:00`);
  if (!Number.isFinite(expiry.getTime())) throw new Error("Membership expiry date is invalid.");

  const schedules = [7, 1]
    .map((daysBefore) => {
      const date = new Date(expiry);
      date.setDate(date.getDate() - daysBefore);
      return { daysBefore, date };
    })
    .filter(({ date }) => date.getTime() > Date.now());

  await Promise.all(
    schedules.map(({ daysBefore, date }) =>
      Notifications.scheduleNotificationAsync({
        content: {
          title: daysBefore === 1 ? "Your membership ends tomorrow" : "Your membership ends in 7 days",
          body: "Renew your Pulse Club membership to keep your training on track.",
          data: { kind: REMINDER_KIND, userId, path: "/customer" },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          channelId: "membership-expiry",
        },
      }),
    ),
  );
  return "scheduled";
}
