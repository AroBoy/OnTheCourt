"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { createSession, destroySession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

const loginIntroCookie = "otc_login_intro";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(255).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  inviteToken: z.string().optional()
});

const loginSchema = z.object({
  email: z.string().email().max(255).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
  inviteToken: z.string().optional()
});

export async function registerAction(formData: FormData) {
  const parsed = registerSchema.parse(Object.fromEntries(formData));

  const user = await prisma.user.create({
    data: {
      name: parsed.name,
      email: parsed.email,
      passwordHash: await hashPassword(parsed.password)
    }
  });

  await createSession(user.id);
  if (parsed.inviteToken) {
    redirect(`/join/${encodeURIComponent(parsed.inviteToken)}`);
  }
  redirect("/app/onboarding");
}

export async function loginAction(formData: FormData) {
  const parsed = loginSchema.parse(Object.fromEntries(formData));

  const user = await prisma.user.findUnique({
    where: { email: parsed.email }
  });

  if (!user || !(await verifyPassword(parsed.password, user.passwordHash))) {
    const inviteQuery = parsed.inviteToken ? `&inviteToken=${encodeURIComponent(parsed.inviteToken)}` : "";
    redirect(`/login?error=invalid-credentials${inviteQuery}`);
  }

  await createSession(user.id);
  await markLoginIntro();
  if (parsed.inviteToken) {
    redirect(`/join/${encodeURIComponent(parsed.inviteToken)}?intro=login`);
  }
  redirect("/app?intro=login");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

async function markLoginIntro() {
  const cookieStore = await cookies();

  cookieStore.set(loginIntroCookie, "1", {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.SESSION_COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60
  });
}
