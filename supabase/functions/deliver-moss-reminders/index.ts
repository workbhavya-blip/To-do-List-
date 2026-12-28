import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ApplicationServer, importVapidKeys } from "jsr:@negrel/webpush@0.5.0";

type DueReminder = {
  id: string;
  user_id: string;
  category: "daily_task" | "yearly_goal" | "focus" | "encouragement";
  title: string;
  body: string;
  reminder_at: string;
  repeat_mode: "none" | "daily" | "weekly" | "custom";
  custom_interval_days: number | null;
  snoozed_until: string | null;
  source_type: "goal" | "custom";
};

type Preferences = {
  reminders_enabled: boolean;
  categories: string[];
  quiet_start: string | null;
  quiet_end: string | null;
  max_per_day: number;
  desktop_notifications_enabled: boolean;
  timezone: string;
};

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth_secret: string;
  expires_at: string | null;
};

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const cronSecret = Deno.env.get("MOSS_CRON_SECRET")!;
const vapidKeysJson = Deno.env.get("VAPID_PRIVATE_KEY_JSON")!;
const vapidSubject = Deno.env.get("VAPID_SUBJECT")!;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function isQuietNow(preferences: Preferences, now: Date): boolean {
  if (!preferences.quiet_start || !preferences.quiet_end) return false;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: preferences.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const current = Number(parts.find((part) => part.type === "hour")?.value) * 60 +
    Number(parts.find((part) => part.type === "minute")?.value);
  const toMinutes = (value: string) => {
    const [hour, minute] = value.slice(0, 5).split(":").map(Number);
    return hour * 60 + minute;
  };
  const start = toMinutes(preferences.quiet_start);
  const end = toMinutes(preferences.quiet_end);
  return start <= end ? current >= start && current < end : current >= start || current < end;
}

function nextRepeatDate(reminder: DueReminder, scheduledAt: Date): Date | null {
  if (reminder.repeat_mode === "none") return null;
  const intervalDays = reminder.repeat_mode === "daily" ? 1
    : reminder.repeat_mode === "weekly" ? 7
      : Number(reminder.custom_interval_days);
  if (!Number.isInteger(intervalDays) || intervalDays < 1 || intervalDays > 365) return null;
  const next = new Date(scheduledAt);
  do {
    next.setUTCDate(next.getUTCDate() + intervalDays);
  } while (next.getTime() <= Date.now());
  return next;
}

async function updateReminder(admin: ReturnType<typeof createClient>, reminder: DueReminder, deliveredAt: string, skip = false) {
  const table = reminder.source_type === "goal" ? "goal_reminders" : "moss_scheduled_reminders";
  const patch: Record<string, unknown> = { last_notified_at: deliveredAt };
  if (reminder.source_type === "custom" && !skip) {
    const next = nextRepeatDate(reminder, new Date(reminder.reminder_at));
    if (next) {
      patch.reminder_at = next.toISOString();
      patch.snoozed_until = null;
    }
  }
  const { error } = await admin.from(table).update(patch).eq("id", reminder.id).eq("user_id", reminder.user_id);
  if (error) throw error;
}

async function deliver(admin: ReturnType<typeof createClient>, server: ApplicationServer, reminder: DueReminder) {
  const { data: preferences, error: preferencesError } = await admin
    .from("moss_reminder_preferences")
    .select("reminders_enabled,categories,quiet_start,quiet_end,max_per_day,desktop_notifications_enabled,timezone")
    .eq("user_id", reminder.user_id)
    .maybeSingle();
  if (preferencesError) throw preferencesError;
  if (!preferences) return "skipped";

  const scheduledFor = reminder.snoozed_until || reminder.reminder_at;
  const { data: historyId, error: historyError } = await admin.rpc("record_moss_notification", {
    p_source_type: reminder.source_type,
    p_reminder_id: reminder.id,
    p_user_id: reminder.user_id,
    p_category: reminder.category,
    p_title: reminder.title,
    p_scheduled_for: scheduledFor,
  });
  if (historyError) throw historyError;
  if (!historyId) return "duplicate";

  const markSkipped = async (reason: string) => {
    const now = new Date().toISOString();
    const { error } = await admin.from("moss_notification_history")
      .update({ status: "skipped", error_code: reason })
      .eq("id", historyId)
      .eq("user_id", reminder.user_id);
    if (error) throw error;
    await updateReminder(admin, reminder, now, true);
    return "skipped";
  };

  const prefs = preferences as Preferences;
  const now = new Date();
  if (isQuietNow(prefs, now)) {
    await admin.from("moss_notification_history").delete().eq("id", historyId).eq("user_id", reminder.user_id);
    return "quiet";
  }
  if (!prefs.reminders_enabled || !prefs.desktop_notifications_enabled || !prefs.categories.includes(reminder.category)) {
    return markSkipped("reminders_disabled");
  }

  const { data: recent, error: recentError } = await admin.from("moss_notification_history")
    .select("id")
    .eq("user_id", reminder.user_id)
    .eq("status", "delivered")
    .gte("created_at", new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString())
    .limit(prefs.max_per_day);
  if (recentError) throw recentError;
  if ((recent || []).length >= prefs.max_per_day) return markSkipped("daily_limit");

  const { data: subscriptions, error: subscriptionError } = await admin.from("moss_push_subscriptions")
    .select("id,endpoint,p256dh,auth_secret,expires_at")
    .eq("user_id", reminder.user_id);
  if (subscriptionError) throw subscriptionError;
  if (!subscriptions?.length) return markSkipped("no_subscription");

  const payload = JSON.stringify({
    title: reminder.title,
    body: reminder.body || "One small step is plenty. BloomList is here whenever you are.",
    tag: `moss-${reminder.source_type}-${reminder.id}`,
    url: reminder.category === "yearly_goal" ? "/#yearly-goals"
      : reminder.category === "focus" ? "/#focus-room"
        : "/#today",
  });
  let delivered = 0;
  const expiredIds: string[] = [];
  const errors: string[] = [];
  for (const row of subscriptions as SubscriptionRow[]) {
    if (row.expires_at && Date.parse(row.expires_at) <= now.getTime()) {
      expiredIds.push(row.id);
      continue;
    }
    try {
      const subscriber = server.subscribe({
        endpoint: row.endpoint,
        expirationTime: row.expires_at ? Date.parse(row.expires_at) : null,
        keys: { p256dh: row.p256dh, auth: row.auth_secret },
      });
      await subscriber.pushTextMessage(payload, { urgency: "normal", ttl: 3600, topic: `moss${reminder.id.replaceAll("-", "").slice(0, 24)}` });
      delivered += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "push_failed";
      errors.push(message.slice(0, 120));
      if (message.includes("410") || message.includes("404")) expiredIds.push(row.id);
    }
  }
  if (expiredIds.length) {
    const { error } = await admin.from("moss_push_subscriptions").delete()
      .in("id", [...new Set(expiredIds)])
      .eq("user_id", reminder.user_id);
    if (error) console.error("Could not remove expired Moss push subscriptions.", error);
  }

  const deliveredAt = new Date().toISOString();
  const { error: historyUpdateError } = await admin.from("moss_notification_history")
    .update({
      status: delivered > 0 ? "delivered" : "failed",
      delivered_at: delivered > 0 ? deliveredAt : null,
      error_code: delivered > 0 ? null : (errors[0] || "push_failed").slice(0, 120),
    })
    .eq("id", historyId)
    .eq("user_id", reminder.user_id);
  if (historyUpdateError) throw historyUpdateError;
  if (delivered > 0) await updateReminder(admin, reminder, deliveredAt);
  return delivered > 0 ? "delivered" : "failed";
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
  if (!cronSecret || request.headers.get("x-moss-cron-secret") !== cronSecret) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }
  if (!supabaseUrl || !serviceRoleKey || !vapidKeysJson || !vapidSubject) {
    console.error("Moss push delivery secrets are incomplete.");
    return jsonResponse({ error: "Push delivery is not configured." }, 503);
  }

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: reminders, error } = await admin.rpc("claim_due_moss_reminders", { p_limit: 100 });
    if (error) throw error;
    const vapidKeys = await importVapidKeys(JSON.parse(vapidKeysJson));
    const server = await ApplicationServer.new({ contactInformation: vapidSubject, vapidKeys });
    const counts = { delivered: 0, failed: 0, skipped: 0, duplicate: 0, quiet: 0 };
    for (const reminder of (reminders || []) as DueReminder[]) {
      const result = await deliver(admin, server, reminder);
      if (result in counts) counts[result as keyof typeof counts] += 1;
    }
    return jsonResponse({ processed: (reminders || []).length, counts });
  } catch (error) {
    console.error("Moss reminder delivery failed.", error);
    return jsonResponse({ error: "Moss reminders could not be delivered." }, 500);
  }
});
