"use client";

import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { IPA_CHARTS, type IpaAccent, type IpaAudioManifest } from "@/lib/ipa/chart";

let manifestPromise: Promise<IpaAudioManifest | null> | null = null;

// One request is shared by every card; a failed one is retried next time.
function loadManifest() {
  manifestPromise ??= fetch("/api/ipa-chart/audio/manifest")
    .then((response) => response.ok ? response.json() as Promise<IpaAudioManifest> : null)
    .catch(() => null)
    .then((manifest) => { if (!manifest) manifestPromise = null; return manifest; });
  return manifestPromise;
}

// The speech service and the IPA chart write a few sounds differently.
function plainSymbol(symbol: string) {
  return symbol.replace(/[ˈˌː.\/]/g, "").replace(/ɹ/g, "r").replace(/ɫ/g, "l").replace(/g/g, "ɡ");
}

function soundUrl(manifest: IpaAudioManifest, accent: IpaAccent, phoneme: string) {
  const wanted = plainSymbol(accent === "us" && phoneme === "ɒ" ? "ɑ" : phoneme);
  const sound = IPA_CHARTS[accent].find((item) => plainSymbol(item.symbol) === wanted);
  return sound ? manifest[accent]?.[sound.id]?.sound?.src ?? null : null;
}

/** Tap-to-hear buttons for a feedback card: the target sound, and the different sound that was heard. */
export function PhonemeSoundButtons({ expected, spoken, locale }: { expected: string; spoken?: string; locale?: string }) {
  const [manifest, setManifest] = useState<IpaAudioManifest | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadManifest().then((value) => { if (!cancelled) setManifest(value); });
    return () => { cancelled = true; };
  }, []);
  if (!manifest) return null;

  const accent: IpaAccent = locale === "en-GB" ? "uk" : "us";
  const sounds = [
    { label: "Correct", symbol: expected },
    ...(spoken && spoken !== expected ? [{ label: "Heard", symbol: spoken }] : []),
  ].flatMap((item) => {
    const src = soundUrl(manifest, accent, item.symbol);
    return src ? [{ ...item, src }] : [];
  });
  if (!sounds.length) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {sounds.map((sound) => (
        <button key={sound.label} type="button" onClick={() => { void new Audio(sound.src).play().catch(() => undefined); }} aria-label={`Play the ${sound.label.toLowerCase()} sound ${sound.symbol}`} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
          <Volume2 size={14} /> {sound.label}
        </button>
      ))}
    </div>
  );
}
