import { cookies } from "next/headers";

const ACTIVE_GROUP_COOKIE = "otc_active_group";

export async function getActiveGroupId() {
  const cookieStore = await cookies();
  return cookieStore.get(ACTIVE_GROUP_COOKIE)?.value ?? null;
}

export async function setActiveGroupId(groupId: string) {
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_GROUP_COOKIE, groupId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.SESSION_COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 365
  });
}
