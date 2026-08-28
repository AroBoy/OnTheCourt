"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Volume2, VolumeX, X } from "lucide-react";

const introVideoSrc = "/brand/otc-login-intro.mp4?v=1";
const introPosterSrc = "/brand/otc-login-intro-poster.jpg?v=1";
const loginIntroCookie = "otc_login_intro";

export function LoginIntroGate() {
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(searchParams.get("intro") === "login" || hasLoginIntroCookie());
  }, [searchParams]);

  return <LoginIntro active={active} />;
}

export function LoginIntro({ active }: { active: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (!active) {
      return;
    }

    setVisible(true);
    removeIntroParam();
    clearLoginIntroCookie();
  }, [active]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const video = videoRef.current;

    if (!video) {
      return;
    }

    video.muted = false;
    video.volume = 0.8;

    void video.play()
      .then(() => setMuted(false))
      .catch(() => {
        video.muted = true;
        setMuted(true);
        void video.play().catch(closeIntro);
      });
  }, [visible]);

  function closeIntro() {
    setVisible(false);
    setMuted(false);
    setVideoReady(false);
  }

  async function toggleSound() {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    const nextMuted = !muted;
    video.muted = nextMuted;
    video.volume = nextMuted ? 0 : 0.8;
    setMuted(nextMuted);
    await video.play().catch(() => undefined);
  }

  if (!visible) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-black">
      <img
        src={introPosterSrc}
        alt=""
        aria-hidden="true"
        className="absolute left-1/2 top-0 h-dvh w-full max-w-md -translate-x-1/2 object-cover"
      />
      <video
        ref={videoRef}
        src={introVideoSrc}
        poster={introPosterSrc}
        className={`absolute left-1/2 top-0 h-dvh w-full max-w-md -translate-x-1/2 object-cover transition-opacity duration-150 ${
          videoReady ? "opacity-100" : "opacity-0"
        }`}
        autoPlay
        muted={muted}
        playsInline
        preload="auto"
        disablePictureInPicture
        onLoadedData={() => setVideoReady(true)}
        onEnded={closeIntro}
        onError={closeIntro}
      />
      <div className="absolute right-4 top-4 flex gap-2">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? "Wlacz dzwiek intro" : "Wylacz dzwiek intro"}
          className="grid size-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
        >
          {muted ? <VolumeX size={18} strokeWidth={3} /> : <Volume2 size={18} strokeWidth={3} />}
        </button>
        <button
          type="button"
          onClick={closeIntro}
          aria-label="Pomin intro"
          className="grid size-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
        >
          <X size={18} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}

function removeIntroParam() {
  const url = new URL(window.location.href);

  if (url.searchParams.get("intro") !== "login") {
    return;
  }

  url.searchParams.delete("intro");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function clearLoginIntroCookie() {
  document.cookie = `${loginIntroCookie}=; Max-Age=0; path=/`;
}

function hasLoginIntroCookie() {
  return document.cookie
    .split(";")
    .some((cookie) => cookie.trim().startsWith(`${loginIntroCookie}=`));
}
