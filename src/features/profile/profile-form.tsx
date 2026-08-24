"use client";

import { type FormEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { nbaTeamThemes, resolveFavoriteTeamName } from "@/domain/teams/nba-team-themes";

const maxAvatarSize = 8 * 1024 * 1024;
const cropSize = 224;
const outputSize = 512;
const allowedAvatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const positions = ["PG", "SG", "SF", "PF", "C"] as const;

type ImageSize = {
  width: number;
  height: number;
};

type Point = {
  x: number;
  y: number;
};

export function ProfileForm({
  displayName,
  jerseyNumber,
  heightCm,
  age,
  city,
  preferredPosition,
  favoritePlayer,
  favoriteTeam
}: {
  displayName: string;
  jerseyNumber: number | null;
  heightCm: number | null;
  age: number | null;
  city: string | null;
  preferredPosition: string | null;
  favoritePlayer: string | null;
  favoriteTeam: string | null;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ pointer: Point; offset: Point } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState<ImageSize | null>(null);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const selectedFavoriteTeam = resolveFavoriteTeamName(favoriteTeam);
  const hasCustomFavoriteTeam =
    selectedFavoriteTeam !== "" && !nbaTeamThemes.some((team) => team.name === selectedFavoriteTeam);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function clampOffset(nextOffset: Point, nextZoom = zoom, nextSize = imageSize) {
    if (!nextSize) {
      return nextOffset;
    }

    const baseScale = Math.max(cropSize / nextSize.width, cropSize / nextSize.height);
    const displayWidth = nextSize.width * baseScale * nextZoom;
    const displayHeight = nextSize.height * baseScale * nextZoom;
    const maxX = Math.max(0, (displayWidth - cropSize) / 2);
    const maxY = Math.max(0, (displayHeight - cropSize) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, nextOffset.x)),
      y: Math.min(maxY, Math.max(-maxY, nextOffset.y))
    };
  }

  async function createCroppedAvatarBlob() {
    const image = imageRef.current;

    if (!image || !imageSize) {
      return null;
    }

    const canvas = document.createElement("canvas");
    canvas.width = outputSize;
    canvas.height = outputSize;
    const context = canvas.getContext("2d");

    if (!context) {
      return null;
    }

    const scale = Math.max(outputSize / imageSize.width, outputSize / imageSize.height) * zoom;
    const drawWidth = imageSize.width * scale;
    const drawHeight = imageSize.height * scale;
    const offsetScale = outputSize / cropSize;
    const drawX = (outputSize - drawWidth) / 2 + offset.x * offsetScale;
    const drawY = (outputSize - drawHeight) / 2 + offset.y * offsetScale;

    context.drawImage(image, drawX, drawY, drawWidth, drawHeight);

    return new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/webp", 0.9);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (fileError) {
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      const formData = new FormData(event.currentTarget);
      formData.delete("avatar");

      if (previewUrl) {
        const croppedAvatar = await createCroppedAvatarBlob();

        if (!croppedAvatar) {
          setFormError("Nie udalo sie przygotowac zdjecia.");
          return;
        }

        formData.set("avatar", croppedAvatar, "avatar.webp");
      }

      const response = await fetch("/api/profile", {
        method: "POST",
        headers: {
          Accept: "application/json"
        },
        body: formData
      });

      if (!response.ok) {
        setFormError(await readProfileSaveError(response));
        return;
      }

      const body = await response.json().catch(() => null);
      const redirectTo =
        body && typeof body.redirectTo === "string" ? body.redirectTo : "/app/profile";

      window.location.assign(redirectTo);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? `Nie udalo sie zapisac profilu: ${error.message}`
          : "Nie udalo sie zapisac profilu."
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <label className="block">
        <span className="text-sm text-slate-300">Zdjecie profilowe</span>
        <input
          name="avatar"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];

            if (previewUrl) {
              URL.revokeObjectURL(previewUrl);
            }

            setPreviewUrl(null);
            setSelectedFileName(null);
            setImageSize(null);
            setOffset({ x: 0, y: 0 });
            setZoom(1);

            if (!file) {
              setFileError(null);
              return;
            }

            if (!allowedAvatarTypes.has(file.type)) {
              event.currentTarget.value = "";
              setFileError("Zdjecie musi byc w formacie JPG, PNG albo WEBP.");
              return;
            }

            if (file.size > maxAvatarSize) {
              event.currentTarget.value = "";
              setFileError("Zdjecie moze miec maksymalnie 8 MB.");
              return;
            }

            setFileError(null);
            setSelectedFileName(file.name);
            setPreviewUrl(URL.createObjectURL(file));
          }}
          className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-sm text-white file:mr-3 file:rounded-md file:border-0 file:bg-[var(--team-accent)] file:px-3 file:py-2 file:font-bold file:text-[var(--team-accent-text)]"
        />
        {fileError ? <span className="mt-2 block text-sm text-red-200">{fileError}</span> : null}
      </label>

      {previewUrl ? (
        <div className="rounded-md border border-white/10 bg-black/25 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase text-slate-400">Kadrowanie</p>
            <p className="truncate text-xs text-slate-500">{selectedFileName}</p>
          </div>
          <div
            role="application"
            onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              dragStartRef.current = {
                pointer: { x: event.clientX, y: event.clientY },
                offset
              };
            }}
            onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
              const dragStart = dragStartRef.current;

              if (!dragStart) {
                return;
              }

              setOffset(
                clampOffset({
                  x: dragStart.offset.x + event.clientX - dragStart.pointer.x,
                  y: dragStart.offset.y + event.clientY - dragStart.pointer.y
                })
              );
            }}
            onPointerUp={() => {
              dragStartRef.current = null;
            }}
            onPointerCancel={() => {
              dragStartRef.current = null;
            }}
            className="mx-auto mt-4 grid size-56 touch-none place-items-center overflow-hidden rounded-full border-4 border-amber-300 bg-black/50 shadow-xl"
          >
            <img
              ref={imageRef}
              src={previewUrl}
              alt=""
              onLoad={(event) => {
                const nextSize = {
                  width: event.currentTarget.naturalWidth,
                  height: event.currentTarget.naturalHeight
                };
                setImageSize(nextSize);
                setOffset(clampOffset({ x: 0, y: 0 }, zoom, nextSize));
              }}
              className="h-full w-full max-w-none select-none object-cover"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                transformOrigin: "center"
              }}
              draggable={false}
            />
          </div>
          <label className="mt-4 block">
            <span className="text-xs font-bold uppercase text-slate-400">Zoom</span>
            <input
              type="range"
              min="1"
              max="2.6"
              step="0.05"
              value={zoom}
              onChange={(event) => {
                const nextZoom = Number(event.currentTarget.value);
                setZoom(nextZoom);
                setOffset((current) => clampOffset(current, nextZoom));
              }}
              className="mt-2 w-full accent-[var(--team-accent)]"
            />
          </label>
        </div>
      ) : null}

      <label className="block">
        <span className="text-sm text-slate-300">Nazwa na karcie</span>
        <input
          name="displayName"
          defaultValue={displayName}
          required
          className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
        />
      </label>

      <div className="grid grid-cols-[1fr_112px] gap-3">
        <label className="block">
          <span className="text-sm text-slate-300">Numer</span>
          <input
            name="jerseyNumber"
            type="number"
            min="0"
            max="999"
            defaultValue={jerseyNumber ?? ""}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Pozycja</span>
          <select
            name="preferredPosition"
            defaultValue={preferredPosition ?? ""}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
          >
            <option value="">--</option>
            {positions.map((position) => (
              <option key={position} value={position}>
                {position}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-sm text-slate-300">Wzrost</span>
          <input
            name="heightCm"
            type="number"
            min="120"
            max="230"
            defaultValue={heightCm ?? ""}
            placeholder="cm"
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Wiek</span>
          <input
            name="age"
            type="number"
            min="12"
            max="90"
            defaultValue={age ?? ""}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-sm text-slate-300">Miasto</span>
        <input
          name="city"
          defaultValue={city ?? ""}
          placeholder="np. Marklowice"
          className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
        />
      </label>

      <label className="block">
        <span className="text-sm text-slate-300">Ulubiony zawodnik / idol</span>
        <input
          name="favoritePlayer"
          defaultValue={favoritePlayer ?? ""}
          placeholder="np. Steve Nash"
          className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
        />
      </label>

      <label className="block">
        <span className="text-sm text-slate-300">Ulubiony zespol</span>
        <select
          name="favoriteTeam"
          defaultValue={selectedFavoriteTeam}
          className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-[var(--team-accent)]"
        >
          <option value="">--</option>
          {hasCustomFavoriteTeam ? <option value={selectedFavoriteTeam}>{selectedFavoriteTeam}</option> : null}
          {nbaTeamThemes.map((team) => (
            <option key={team.code} value={team.name}>
              {team.name}
            </option>
          ))}
        </select>
      </label>

      {formError ? <div className="rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">{formError}</div> : null}

      <button
        disabled={fileError != null || isSaving}
        className="w-full rounded-md bg-[var(--team-accent)] px-4 py-3 font-bold text-[var(--team-accent-text)] disabled:opacity-50"
      >
        {isSaving ? "Zapisywanie..." : "Zapisz profil"}
      </button>
    </form>
  );
}

async function readProfileSaveError(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const body = await response.json().catch(() => null);

    if (body && typeof body.error === "string") {
      return body.error;
    }
  }

  return "Nie udalo sie zapisac profilu. Sprawdz logi aplikacji na serwerze.";
}
