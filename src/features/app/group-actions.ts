"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireGroupMembership } from "@/domain/authorization/membership";
import { setActiveGroupId } from "@/features/app/active-group";
import { requireUser } from "@/lib/auth/session";

const switchGroupSchema = z.object({
  groupId: z.string().min(1)
});

export async function switchGroupAction(formData: FormData) {
  const user = await requireUser();
  const parsed = switchGroupSchema.parse(Object.fromEntries(formData));

  await requireGroupMembership(user.id, parsed.groupId);
  await setActiveGroupId(parsed.groupId);

  redirect("/app");
}
