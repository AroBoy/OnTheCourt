import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const avatarFilePattern = /^[a-z0-9]+-\d+\.(webp|png|jpe?g)$/i;
const contentTypes = new Map([
  ["webp", "image/webp"],
  ["png", "image/png"],
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"]
]);

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ fileName: string }> }
) {
  const { fileName } = await params;

  if (!avatarFilePattern.test(fileName)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const extension = path.extname(fileName).slice(1).toLowerCase();
  const avatarPath = path.join(process.cwd(), "public", "uploads", "avatars", fileName);

  try {
    const file = await readFile(avatarPath);

    return new NextResponse(file, {
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Type": contentTypes.get(extension) ?? "application/octet-stream"
      }
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
