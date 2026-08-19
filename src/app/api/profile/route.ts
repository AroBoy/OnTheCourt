import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

export const runtime = "nodejs";

const profileSchema = z.object({
  displayName: z.string().min(2).max(80),
  jerseyNumber: z
    .union([z.literal(""), z.coerce.number().int().min(0).max(999)])
    .transform((value) => (value === "" ? null : value)),
  heightCm: z
    .union([z.literal(""), z.coerce.number().int().min(120).max(230)])
    .transform((value) => (value === "" ? null : value)),
  age: z
    .union([z.literal(""), z.coerce.number().int().min(12).max(90)])
    .transform((value) => (value === "" ? null : value)),
  city: z.string().max(80).optional(),
  preferredPosition: z.enum(["", "PG", "SG", "SF", "PF", "C"]).transform((value) => value || null),
  favoritePlayer: z.string().max(100).optional(),
  favoriteTeam: z.string().max(100).optional()
});

const maxAvatarSize = 8 * 1024 * 1024;
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function getProfileUrl(request: Request, params: Record<string, string>) {
  const url = new URL("/app/profile", request.url);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return url;
}

function shouldReturnJson(request: Request) {
  return request.headers.get("accept")?.includes("application/json") ?? false;
}

function profileSuccess(request: Request) {
  const redirectTo = getProfileUrl(request, {}).pathname;

  if (shouldReturnJson(request)) {
    return NextResponse.json({ ok: true, redirectTo });
  }

  return NextResponse.redirect(getProfileUrl(request, {}), 303);
}

function profileError(request: Request, error: string, status = 400) {
  if (shouldReturnJson(request)) {
    return NextResponse.json({ error }, { status });
  }

  return NextResponse.redirect(getProfileUrl(request, { edit: "1", error }), 303);
}

export async function POST(request: Request) {
  const { profile } = await requireCurrentPlayerContext();
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return profileError(
      request,
      "Nie udalo sie odczytac zdjecia. Sprobuj mniejszy plik JPG, PNG albo WEBP do 8 MB.",
      400
    );
  }

  const parsedResult = profileSchema.safeParse(Object.fromEntries(formData));

  if (!parsedResult.success) {
    return profileError(
      request,
      parsedResult.error.issues[0]?.message ?? "Niepoprawne dane profilu.",
      400
    );
  }

  const parsed = parsedResult.data;
  const avatarFile = formData.get("avatar");
  let avatarUrl = profile.avatarUrl;

  const displayNameTaken = await prisma.playerProfile.findFirst({
    where: {
      groupId: profile.groupId,
      displayName: parsed.displayName,
      id: {
        not: profile.id
      }
    },
    select: { id: true }
  });

  if (displayNameTaken) {
    return profileError(request, "Ta nazwa na karcie jest juz zajeta w tej grupie.", 409);
  }

  if (avatarFile instanceof File && avatarFile.size > 0) {
    if (!imageTypes.has(avatarFile.type)) {
      return profileError(request, "Zdjecie musi byc w formacie JPG, PNG albo WEBP.", 400);
    }

    if (avatarFile.size > maxAvatarSize) {
      return profileError(request, "Zdjecie moze miec maksymalnie 8 MB.", 413);
    }

    const bytes = Buffer.from(await avatarFile.arrayBuffer());
    const uploadDir = path.join(process.cwd(), "public", "uploads", "avatars");
    const fileName = `${profile.id}-${Date.now()}.webp`;
    let optimizedAvatar: Buffer;

    try {
      optimizedAvatar = await sharp(bytes)
        .rotate()
        .resize(512, 512, {
          fit: "cover",
          position: "attention"
        })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      return profileError(
        request,
        "Nie udalo sie przetworzyc zdjecia. Wybierz inny plik JPG, PNG albo WEBP.",
        400
      );
    }

    try {
      await mkdir(uploadDir, { recursive: true });
      await writeFile(path.join(uploadDir, fileName), optimizedAvatar);
    } catch (error) {
      console.error("Failed to save profile avatar", error);
      return profileError(
        request,
        "Nie udalo sie zapisac zdjecia na serwerze. Sprawdz konfiguracje katalogu uploadow.",
        500
      );
    }

    if (profile.avatarUrl?.startsWith("/uploads/avatars/")) {
      const previousAvatarPath = path.join(uploadDir, path.basename(profile.avatarUrl));
      await unlink(previousAvatarPath).catch(() => undefined);
    }

    avatarUrl = `/uploads/avatars/${fileName}`;
  }

  try {
    await prisma.playerProfile.update({
      where: { id: profile.id },
      data: {
        displayName: parsed.displayName,
        jerseyNumber: parsed.jerseyNumber,
        heightCm: parsed.heightCm,
        age: parsed.age,
        city: parsed.city?.trim() || null,
        preferredPosition: parsed.preferredPosition,
        favoritePlayer: parsed.favoritePlayer?.trim() || null,
        favoriteTeam: parsed.favoriteTeam?.trim() || null,
        avatarUrl
      }
    });
  } catch (error) {
    console.error("Failed to update player profile", error);
    return profileError(
      request,
      "Nie udalo sie zapisac profilu w bazie. Sprawdz migracje na serwerze.",
      500
    );
  }

  revalidatePath("/app/profile");
  revalidatePath("/app/players");
  revalidatePath(`/app/players/${profile.id}`);

  return profileSuccess(request);
}
