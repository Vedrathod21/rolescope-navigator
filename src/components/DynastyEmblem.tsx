import React from "react";

interface DynastyEmblemProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * Original Cloud Dynasty geometric celestial emblem:
 * Concentric sovereign meridian rings, infinite horizon arc,
 * and a four-point dynasty star rendered in Cloud Silver & Dynasty Gold.
 */
export function DynastyEmblem({
  size = 36,
  animated = true,
  className = "",
}: DynastyEmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Outer sovereign orbital ring */}
      <g className={animated ? "cd-orbit" : undefined}>
        <circle
          cx="32"
          cy="32"
          r="27"
          stroke="#AAB7C8"
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="6 4"
        />
        <circle cx="32" cy="5" r="1.6" fill="#C8A96B" />
        <circle cx="59" cy="32" r="1.2" fill="#D9E0E8" fillOpacity="0.8" />
      </g>

      {/* Inner platinum ring */}
      <circle
        cx="32"
        cy="32"
        r="19"
        stroke="#D9E0E8"
        strokeOpacity="0.72"
        strokeWidth="1.2"
      />

      {/* Sovereign horizon diamond */}
      <path
        d="M32 13L46 32L32 51L18 32L32 13Z"
        stroke="#C8A96B"
        strokeWidth="1.25"
        strokeLinejoin="round"
        fill="#315D91"
        fillOpacity="0.16"
      />

      {/* Infinity meridian cross-star */}
      <path
        d="M32 21L34.4 29.6L43 32L34.4 34.4L32 43L29.6 34.4L21 32L29.6 29.6L32 21Z"
        fill="#F4F3EF"
      />
      <circle cx="32" cy="32" r="2.1" fill="#C8A96B" />
    </svg>
  );
}
