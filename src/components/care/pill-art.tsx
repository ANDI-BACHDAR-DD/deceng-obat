"use client";

import { useId } from "react";
import type { Colour, Medication } from "@/lib/care/types";

/** Light side, middle and shadow of each colour. */
const PAINT: Record<Colour, readonly [string, string, string]> = {
  white: ["#ffffff", "#e9eff1", "#a9b8be"],
  yellow: ["#fff3b0", "#f6cf4a", "#b98a10"],
  orange: ["#ffd9ab", "#f79a3b", "#b35a0c"],
  red: ["#ffb3b0", "#e2453f", "#8f1a1c"],
  pink: ["#ffdbe8", "#f48cb1", "#b5487a"],
  purple: ["#e3d3ff", "#9a6fe0", "#5a36a0"],
  blue: ["#cfe6ff", "#5a9eea", "#275a9c"],
  green: ["#ccf3d5", "#53b878", "#1f6f41"],
  brown: ["#ecd2b8", "#a8703f", "#653b17"],
  black: ["#7d868c", "#30383d", "#0b0f11"],
};
export const swatch = (colour: Colour): string => PAINT[colour][1];

type Look = Pick<Medication, "dosage_form" | "colour" | "second_colour">;

/** Drawn like the thing in the hand, so that people can compare it with what lies in the box. */
export function PillArt({ look, className, ...place }: { look: Look; className?: string; x?: number; y?: number; width?: number; height?: number }) {
  const id = useId();
  const [light, middle, dark] = PAINT[look.colour];
  const second = PAINT[look.second_colour ?? look.colour];
  const body = `${id}-a`;
  const other = `${id}-b`;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className} {...place}>
      <defs>
        <linearGradient id={body} x1="0.15" y1="0" x2="0.75" y2="1"><stop offset="0" stopColor={light} /><stop offset="0.45" stopColor={middle} /><stop offset="1" stopColor={dark} /></linearGradient>
        <linearGradient id={other} x1="0.15" y1="0" x2="0.75" y2="1"><stop offset="0" stopColor={second[0]} /><stop offset="0.45" stopColor={second[1]} /><stop offset="1" stopColor={second[2]} /></linearGradient>
      </defs>
      {look.dosage_form === "TABLET" ? (
        <>
          <ellipse cx="32" cy="38" rx="23" ry="17" fill={dark} />
          <ellipse cx="32" cy="33" rx="23" ry="17" fill={`url(#${body})`} />
          <ellipse cx="32" cy="32.5" rx="18.5" ry="13" fill="none" stroke="#fff" strokeOpacity="0.45" />
          <path d="M19 41.500 45 24" stroke={dark} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <path d="M19.500 42.700 45.500 25.200" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity="0.55" />
        </>
      ) : look.dosage_form === "CAPSULE" ? (
        <g transform="rotate(-38 32 32)">
          <path d="M32 20.500H16.500a11.500 11.500 0 0 0 0 23H32Z" fill={`url(#${body})`} />
          <path d="M31 19.500h16.500a12.500 12.500 0 0 1 0 25H31Z" fill={`url(#${other})`} />
          <rect x="12" y="24" width="17" height="3.400" rx="1.700" fill="#fff" opacity="0.6" />
          <rect x="34" y="23.300" width="15" height="3.400" rx="1.700" fill="#fff" opacity="0.42" />
        </g>
      ) : look.dosage_form === "SYRUP" ? (
        <g transform="rotate(-24 32 34)">
          <rect x="37" y="25.500" width="29" height="8" rx="4" fill="#dfe9ec" stroke="#9db0b7" />
          <path d="M-1 27h40a20 21 0 0 1-40 0Z" fill="#dfe9ec" stroke="#9db0b7" />
          <path d="M2.500 30h33a16.500 15.500 0 0 1-33 0Z" fill={`url(#${body})`} />
          <ellipse cx="19" cy="27" rx="20" ry="7" fill="#f7fbfc" stroke="#9db0b7" />
          <ellipse cx="19" cy="27.700" rx="17" ry="5.200" fill={middle} />
          <ellipse cx="13.500" cy="26.300" rx="6" ry="1.500" fill="#fff" opacity="0.7" />
        </g>
      ) : look.dosage_form === "DROPS" ? (
        <>
          <g transform="rotate(38 32 26)">
            <rect x="25" y="2" width="14" height="15" rx="6" fill="#46565e" />
            <rect x="22.500" y="15" width="19" height="5" rx="2.500" fill="#2d3a41" />
            <path d="M27 20h10v17l-3 7h-4l-3-7Z" fill="#dfe9ec" />
            <path d="M28.500 27h7v9.500l-2.500 6h-2l-2.500-6Z" fill={`url(#${body})`} />
          </g>
          <path d="M14 47c3.500 4.500 5.500 7 5.500 9.700a5.500 5.500 0 0 1-11 0C8.500 54 10.500 51.500 14 47Z" fill={`url(#${body})`} />
        </>
      ) : (
        <>
          <rect x="24" y="4" width="17" height="25" rx="5" fill="#dfe9ec" />
          <path d="M20 21h25a4 4 0 0 1 4 4v25a10 10 0 0 1-10 10H9a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4h11Z" fill={`url(#${body})`} />
          <rect x="24.500" y="26" width="4" height="17" rx="2" fill="#fff" opacity="0.45" />
          <rect x="5" y="45" width="7" height="15" rx="3" fill={dark} />
        </>
      )}
    </svg>
  );
}
