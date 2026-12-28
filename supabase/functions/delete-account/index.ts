import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const allowedOrigin = Deno.env.get("BLOOMLIST_SITE_ORIGIN")!;

function response(body: unknown, status: number, origin: string | null) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  });
  if (origin && origin === allowedOrigin) headers.set("Access-Control-Allow-Origin", origin);
  return new Response(JSON.stringify(body), { status, headers });
}

async function removeMotivationVaultObjects(
  adminClient: ReturnType<typeof createClient>,
  userId: string,
): Promise<boolean> {
  const bucket = adminClient.storage.from("motivation-vault");
  const paths: string[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await bucket.list(userId, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) {
      console.error("Could not list private Motivation Vault objects for account deletion.", error);
      return false;
    }
    for (const item of data || []) {
      if (item.id !== null && !item.name.includes("/")) paths.push(`${userId}/${item.name}`);
    }
    if (!data || data.length < pageSize) break;
  }

  for (let index = 0; index < paths.length; index += 100) {
    const { error } = await bucket.remove(paths.slice(index, index + 100));
    if (error) {
      console.error("Could not remove private Motivation Vault objects for account deletion.", error);
      return false;
    }
  }
  return true;
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin");
  if (origin && origin !== allowedOrigin) return response({ error: "Origin not allowed." }, 403, origin);
  if (request.method === "OPTIONS") return response({}, 200, origin);
  if (request.method !== "POST") return response({ error: "Method not allowed." }, 405, origin);

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return response({ error: "Authentication required." }, 401, origin);

  const token = authorization.slice("Bearer ".length);
  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user) return response({ error: "Your session is invalid or expired." }, 401, origin);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("avatar_path")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError) return response({ error: "Could not load account data for deletion." }, 500, origin);

  const vaultRemoved = await removeMotivationVaultObjects(adminClient, userData.user.id);
  if (!vaultRemoved) {
    return response({ error: "Could not remove private Motivation Vault recordings. Account was not deleted." }, 500, origin);
  }

  if (profile?.avatar_path) {
    const ownedAvatarPath = new RegExp(
      `^${userData.user.id}/[a-f0-9-]+\\.(?:jpg|png|webp)$`,
      "i",
    );
    if (!ownedAvatarPath.test(profile.avatar_path)) {
      return response({ error: "The saved profile picture path is invalid. Account was not deleted." }, 400, origin);
    }
    const { error: avatarError } = await adminClient.storage
      .from("profile-avatars")
      .remove([profile.avatar_path]);
    if (avatarError) return response({ error: "Could not remove the profile picture. Account was not deleted." }, 500, origin);
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userData.user.id);
  if (deleteError) return response({ error: "Could not delete the account. Please try again." }, 500, origin);
  return response({ deleted: true }, 200, origin);
});
