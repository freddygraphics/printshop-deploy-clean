"use client";

import { useId } from "react";

import { siInstagram, siTiktok, siFacebook, siYoutube } from "simple-icons";

import {
  Anton,
  Alfa_Slab_One,
  Permanent_Marker,
  Yellowtail,
  Stardos_Stencil,
  Bowlby_One_SC,
  Libre_Baskerville,
  Roboto_Condensed,
} from "next/font/google";

/* ======================================================
   GOOGLE FONTS
====================================================== */

const robotoCondensed = Roboto_Condensed({
  subsets: ["latin"],
  weight: ["700"],
});

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
});

const alfaSlab = Alfa_Slab_One({
  subsets: ["latin"],
  weight: "400",
});

const permanentMarker = Permanent_Marker({
  subsets: ["latin"],
  weight: "400",
});

const yellowtail = Yellowtail({
  subsets: ["latin"],
  weight: "400",
});

const stardosStencil = Stardos_Stencil({
  subsets: ["latin"],
  weight: ["700"],
});

const bowlbyOne = Bowlby_One_SC({
  subsets: ["latin"],
  weight: "400",
});

const libreBaskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
});

/* ======================================================
   FONT MAP
====================================================== */

export const FONT_MAP: Record<
  string,
  {
    className: string;
    family: string;
    weight: number;
  }
> = {
  "Arial Bold": {
    className: robotoCondensed.className,
    family: robotoCondensed.style.fontFamily,
    weight: 700,
  },

  Impact: {
    className: "",
    family: "Impact, sans-serif",
    weight: 400,
  },

  "Arial Black": {
    className: "",
    family: '"Arial Black", Arial, sans-serif',
    weight: 900,
  },

  "Helvetica Bold": {
    className: "",
    family: "Helvetica, Arial, sans-serif",
    weight: 700,
  },

  Block: {
    className: anton.className,
    family: anton.style.fontFamily,
    weight: 400,
  },

  Burnerd: {
    className: alfaSlab.className,
    family: alfaSlab.style.fontFamily,
    weight: 400,
  },

  Marker: {
    className: permanentMarker.className,
    family: permanentMarker.style.fontFamily,
    weight: 400,
  },

  Script: {
    className: yellowtail.className,
    family: yellowtail.style.fontFamily,
    weight: 400,
  },

  Stencil: {
    className: stardosStencil.className,
    family: stardosStencil.style.fontFamily,
    weight: 700,
  },

  Balloon: {
    className: bowlbyOne.className,
    family: bowlbyOne.style.fontFamily,
    weight: 400,
  },

  Britain: {
    className: libreBaskerville.className,
    family: libreBaskerville.style.fontFamily,
    weight: 700,
  },

  Times: {
    className: libreBaskerville.className,
    family: libreBaskerville.style.fontFamily,
    weight: 400,
  },

  "Vampire Wars": {
    className: "",
    family: '"Vampire Wars", sans-serif',
    weight: 400,
  },

  "American Captain": {
    className: "",
    family: '"American Captain", sans-serif',
    weight: 400,
  },

  Brunson: {
    className: "",
    family: '"Brunson", sans-serif',
    weight: 400,
  },

  Coolvetica: {
    className: "",
    family: '"Coolvetica", sans-serif',
    weight: 400,
  },

  "Dragon Slayer": {
    className: "",
    family: '"Dragon Slayer", sans-serif',
    weight: 400,
  },

  "Komika Axis": {
    className: "",
    family: '"Komika Axis", sans-serif',
    weight: 400,
  },
};

/* ======================================================
   SOCIAL NETWORKS
====================================================== */

export const networks = [
  { name: "None", icon: null },
  { name: "Instagram", icon: siInstagram },
  { name: "TikTok", icon: siTiktok },
  { name: "Facebook", icon: siFacebook },
  { name: "YouTube", icon: siYoutube },
] as const;

/* ======================================================
   ICON STYLES
====================================================== */

export const iconStyles = [
  { id: "plain", name: "Original" },
  { id: "square", name: "Square" },
  { id: "rounded", name: "Rounded" },
  { id: "circle", name: "Circle" },
] as const;

export type IconStyle = (typeof iconStyles)[number]["id"];

/* ======================================================
   NETWORK ICON COMPONENT
====================================================== */

export function NetworkIcon({
  network,
  style,
  color,
  size = 48,
}: {
  network: string;
  style: IconStyle;
  color: string;
  size?: number;
}) {
  const id = useId().replace(/:/g, "");

  const selected = networks.find((item) => item.name === network);

  if (!selected?.icon) return null;

  const path = selected.icon.path;

  const shape =
    style === "circle" ? (
      <circle cx="50" cy="50" r="50" />
    ) : (
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        rx={style === "rounded" ? 20 : 0}
      />
    );

  /* ORIGINAL ICON */

  if (style === "plain") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        aria-label={`${network} icon`}
      >
        <g transform="translate(5 5) scale(3.75)" fill={color}>
          <path d={path} />
        </g>
      </svg>
    );
  }

  /* SQUARE / ROUNDED / CIRCLE */

  const maskId = `vinyl-mask-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-label={`${network} ${style} icon`}
    >
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="100"
          height="100"
        >
          <rect width="100" height="100" fill="black" />

          <g fill="white">{shape}</g>

          <g transform="translate(17 17) scale(2.75)" fill="black">
            <path d={path} />
          </g>
        </mask>
      </defs>

      <g fill={color} mask={`url(#${maskId})`}>
        {shape}
      </g>
    </svg>
  );
}
