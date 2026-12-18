"use client";

import type { DiaryWeather } from "@/lib/types/garden";

export const WEATHER_LABEL: Record<DiaryWeather, string> = {
  sunny: "맑음",
  cloudy: "흐림",
  rainy: "비",
  snowy: "눈",
  foggy: "안개",
};

export function WeatherHeaderIcon({ weather }: { weather: DiaryWeather }) {
  if (weather === "sunny") {
    return (
      <svg
        width="40"
        height="32"
        viewBox="0 0 40 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-zinc-900"
        aria-hidden="true"
      >
        <circle cx="20" cy="16" r="6" fill="#ffffff" />
        <path d="M20 4v3M20 25v3M8 16h3M29 16h3M11.5 7.5l2.2 2.2M26.3 22.3l2.2 2.2M28.5 7.5l-2.2 2.2M13.7 22.3l-2.2 2.2" />
      </svg>
    );
  }

  return (
    <svg
      width="42"
      height="32"
      viewBox="0 0 44 34"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-zinc-900"
      aria-hidden="true"
    >
      <path
        d="M11 22h19a5 5 0 0 0 .5-9.96A7 7 0 0 0 17 9.5a5.5 5.5 0 0 0-6 12.5Z"
        fill="#ffffff"
      />
      {weather === "rainy" && (
        <g strokeWidth="1.4">
          <path d="M13 26l-1.5 3M18 26l-1.5 3M23 26l-1.5 3M28 26l-1.5 3" />
        </g>
      )}
      {weather === "snowy" && (
        <g strokeWidth="1.4">
          <circle cx="14" cy="27" r="1" />
          <circle cx="21" cy="28" r="1" />
          <circle cx="28" cy="26.5" r="1" />
        </g>
      )}
      {weather === "foggy" && (
        <g strokeWidth="1.3" strokeDasharray="3 2">
          <path d="M10 26h20" />
          <path d="M13 29.5h15" />
        </g>
      )}
    </svg>
  );
}

export function SkyWeatherLayer({ weather }: { weather: DiaryWeather }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 h-36 overflow-hidden opacity-45 z-0"
      aria-hidden="true"
    >
      {weather === "sunny" && (
        <svg viewBox="0 0 800 140" className="w-full h-full" fill="none" stroke="#3f3f46">
          <circle cx="710" cy="46" r="16" strokeWidth="1.6" fill="#fbfaf7" />
        </svg>
      )}

      {(weather === "cloudy" || weather === "rainy" || weather === "snowy") && (
        <svg viewBox="0 0 800 140" className="w-full h-full" fill="none" stroke="#3f3f46">
          <g className="animate-cloud-drift" strokeWidth="1.4" strokeLinecap="round">
            <path
              d="M110 54h52a10 10 0 0 0 1-19.9A14 14 0 0 0 135 28a11 11 0 0 0-25 26Z"
              fill="#fbfaf7"
            />
            <path
              d="M520 46h58a11 11 0 0 0 1-21.9A15 15 0 0 0 548 16a12 12 0 0 0-28 30Z"
              fill="#fbfaf7"
            />
          </g>

          {weather === "rainy" && (
            <g strokeWidth="1.2" strokeLinecap="round" className="animate-rain-fall">
              <path d="M122 64l-4 14M140 66l-4 14M158 63l-4 14" />
              <path d="M532 56l-4 14M552 58l-4 14M572 55l-4 14" />
            </g>
          )}

          {weather === "snowy" && (
            <g strokeWidth="1.2" className="animate-snow-fall">
              <circle cx="125" cy="68" r="2" />
              <circle cx="148" cy="74" r="1.5" />
              <circle cx="330" cy="40" r="2" />
              <circle cx="535" cy="62" r="2" />
              <circle cx="562" cy="70" r="1.5" />
            </g>
          )}
        </svg>
      )}

      {weather === "foggy" && (
        <svg viewBox="0 0 800 140" className="w-full h-full" fill="none" stroke="#52525b">
          <g className="animate-fog-drift" strokeWidth="1.4" strokeLinecap="round" strokeDasharray="8 6">
            <path d="M40 42 Q220 34 400 42 T760 40" />
            <path d="M20 72 Q200 64 390 72 T780 70" />
            <path d="M60 102 Q240 94 420 102 T740 100" />
          </g>
        </svg>
      )}
    </div>
  );
}
