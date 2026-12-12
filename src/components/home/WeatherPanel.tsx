"use client";

import { useSyncExternalStore } from "react";
import { useAtlasTime } from "@/lib/atlas/useAtlasTime";
import {
  sunPosition,
  climateEstimate,
  forecastEstimate,
  PHASE_LABEL,
  dayCharacter,
} from "@/lib/atlas/sky";
import { useEnvironment } from "@/lib/environment";
import { useMountedSafe } from "@/lib/useMountedSafe";

const subscribeAlways = () => () => {};
const getClientLocale = () => Intl.DateTimeFormat().resolvedOptions().locale;
const getServerLocale = () => "en-US";

/**
 * WeatherPanel — the reference's top-right glass forecast.
 *
 * DATA HONESTY: WithIn has no weather API. The panel shows what an
 * on-device climate ESTIMATE can truthfully say — the seasonal band for
 * temperate latitudes (labeled as an estimate), the real sky phase, and
 * the next four days' plausible ranges. Never presented as a live reading.
 */
export default function WeatherPanel() {
  const now = useAtlasTime();
  const locale = useSyncExternalStore(subscribeAlways, getClientLocale, getServerLocale);
  const { weather } = useEnvironment();
  // Clock-derived text only resolves after mount so the static HTML and the
  // hydration render agree (WeatherPanel sits on statically prerendered pages).
  const mounted = useMountedSafe();

  const sun = sunPosition(now);
  const climate = climateEstimate(now);
  const forecast = forecastEstimate(now);
  const clouds = dayCharacter(now);

  // Live weather from the environment watch takes precedence.
  const hasLiveWeather = weather !== null && weather.tempC !== null;
  const currentC = hasLiveWeather ? weather.tempC : Math.round(climate.lowC + (climate.highC - climate.lowC) * climate.daytime01);

  const condition = hasLiveWeather
    ? weather.label
    : sun.phase === "night"
      ? "Clear night"
      : clouds > 0.66
        ? "Partly cloudy"
        : clouds > 0.33
          ? "Soft clouds"
          : "Clear sky";

  const glyph = hasLiveWeather
    ? (() => {
        switch (weather.state) {
          case "clear":
            return sun.phase === "night" ? "🌙" : "☀️";
          case "cloudy":
            return "⛅";
          case "rain":
            return "🌧";
          case "storm":
            return "⛈";
          case "snow":
            return "❄";
        }
      })()
    : sun.phase === "night"
      ? "🌙"
      : "☀️";

  // Real weekday names for the next four days — never a fixed label list.
  const weekday = (offsetDays: number) =>
    new Date(now.getTime() + offsetDays * 86400000).toLocaleDateString(locale, {
      weekday: "short",
    });

  return (
    <aside
      aria-label="Weather"
      className="relative overflow-hidden rounded-[26px] border border-[var(--ely-border-subtle)] bg-[linear-gradient(180deg,rgba(246,240,229,0.05),rgba(246,240,229,0.02))] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.18)] backdrop-blur-md"
    >
      {/* The sky's live tint passes through the glass */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-60"
        style={{
          background:
            sun.phase === "night"
              ? "linear-gradient(180deg, rgba(70,75,130,0.5), rgba(110,115,180,0.3))"
              : sun.phase === "golden" || sun.phase === "dawn" || sun.phase === "dusk"
                ? "linear-gradient(180deg, rgba(250,215,170,0.5), rgba(255,235,210,0.25))"
                : "linear-gradient(180deg, rgba(180,215,250,0.55), rgba(220,235,252,0.3))",
        }}
      />

      <div className="relative">
        {/* Current conditions */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            {/* The sun/cloud glyph — its color follows the real phase */}
            <span
              aria-hidden
              className="flex h-11 w-11 items-center justify-center rounded-full text-2xl"
              style={{
                background:
                  sun.phase === "night"
                    ? "radial-gradient(circle, rgba(220,225,255,0.9), rgba(150,160,220,0.4))"
                    : "radial-gradient(circle, rgba(255,240,200,0.95), rgba(255,210,140,0.5))",
                boxShadow: "0 3px 12px rgba(255,220,160,0.35), inset 0 1px 0 rgba(255,255,255,0.6)",
              }}
            >
              {mounted ? glyph : "·"}
            </span>
            <div>
              <p className="font-display text-[26px] font-medium leading-none text-[var(--ely-text-primary)]">
                {mounted ? `${currentC}°C` : "—"}
              </p>
              <p className="mt-1 text-[11.5px] font-medium text-[var(--ely-text-primary)]-soft">
                {mounted ? condition : "Reading the sky"}
              </p>
            </div>
          </div>
        </div>

        {/* Location — named only when a real fix exists */}
        <p className="mt-3 flex items-center gap-1.5 text-[12px] font-medium text-[var(--ely-text-primary)]-soft">
          <span aria-hidden>📍</span>
          {hasLiveWeather ? "Your location" : "Temperate estimate"}
        </p>

        {/* The 4-day estimate strip */}
        <div className="mt-4 grid grid-cols-4 gap-2 border-t border-[var(--ely-border-subtle)] pt-3.5">
          {forecast.slice(0, 4).map((day, index) => (
            <div key={index} className="text-center">
              <p className="text-[10.5px] font-semibold text-[var(--ely-text-primary)]-soft">
                {mounted ? weekday(index + 1) : "···"}
              </p>
              <p aria-hidden className="mt-1 text-base">
                {clouds > 0.5 ? "⛅" : "☀️"}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-[var(--ely-text-primary)]">
                {mounted ? `${day.highC}°` : "—"}
              </p>
              <p className="text-[10px] tabular-nums text-[var(--ely-text-muted)]">
                {mounted ? `${day.lowC}°` : "—"}
              </p>
            </div>
          ))}
        </div>

        {/* The honesty line — labels the source so nothing is misrepresented */}
        <p className="mt-3.5 text-[9.5px] leading-relaxed text-[var(--ely-text-muted)]">
          {!mounted
            ? "Climate estimate — not a live forecast."
            : hasLiveWeather
              ? "Live weather · Open-Meteo"
              : `${PHASE_LABEL[sun.phase]} · ${climate.label.toLowerCase()} climate estimate — not a live forecast.`}
        </p>
      </div>
    </aside>
  );
}
