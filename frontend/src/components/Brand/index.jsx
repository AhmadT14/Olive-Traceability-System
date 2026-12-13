import { useId } from "react";
import { Box } from "@mui/material";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { NAMES, OLIVE } from "./logo";

// The drawing's box is even around the middle of the olive's body (y = 77), so
// the name lines up with whatever stands next to the logo.
const TOP = 12;
const HEIGHT = 130;
// Where the olive and its leaf end on the side without the name.
const EDGE = { en: 13, ar: 122 };

function Olive({ id }) {
  const { rx, ry, inset } = OLIVE;
  return (
    <>
      <defs>
        <clipPath id={`${id}-inside`}>
          <ellipse rx={rx - inset} ry={ry - inset} />
        </clipPath>
        <mask
          id={`${id}-ridges`}
          maskUnits="userSpaceOnUse"
          x="-50"
          y="-60"
          width="100"
          height="120"
        >
          <ellipse rx={rx} ry={ry} fill="#fff" />
          <g
            clipPath={`url(#${id}-inside)`}
            fill="none"
            stroke="#000"
            strokeWidth={OLIVE.width}
            strokeLinecap="round"
          >
            {OLIVE.ridges.map((ridge) => (
              <path key={ridge.d} d={ridge.d} strokeDasharray={ridge.dash} />
            ))}
          </g>
        </mask>
      </defs>
      <g transform={OLIVE.body}>
        <ellipse
          rx={rx}
          ry={ry}
          fill="currentColor"
          mask={`url(#${id}-ridges)`}
        />
      </g>
      <path
        d={OLIVE.stem}
        fill="none"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path d={OLIVE.leaf} fill="var(--brand-leaf)" />
    </>
  );
}

// The logo with the site's name in the page's language, linked to `to` (null
// for no link). `ink` draws all of it in the color of the text around it.
// `shrink` drops the second word on the smallest phones, where the buttons next
// to it need the room.
export default function Brand({
  to = "/",
  height = 48,
  ink = false,
  shrink = false,
}) {
  const { t, i18n } = useTranslation();
  const id = `brand${useId().replace(/\W/g, "")}`;
  const lang = i18n.dir() === "rtl" ? "ar" : "en";
  const name = NAMES[lang];
  const scale = height / HEIGHT;
  const link = to ? { component: Link, to } : { component: "span" };
  return (
    <Box
      {...link}
      sx={(theme) => {
        const dark = theme.palette.mode === "dark";
        const { accent, inkText } = theme.palette.ui;
        return {
          display: "inline-flex",
          flexShrink: 0,
          textDecoration: "none",
          color: ink ? "inherit" : dark ? inkText : "primary.dark",
          "--brand-leaf": ink ? "currentColor" : accent,
          // The gold of the leaf is too light for letters on a light page.
          "--brand-second": ink ? "currentColor" : dark ? accent : "#a9831a",
        };
      }}
    >
      <Box
        component="svg"
        role="img"
        aria-label={`${t("brandName")} ${t("brandSuffix")}`}
        viewBox={`${name.left} ${TOP} ${name.width} ${HEIGHT}`}
        // Cut from the far end of the name when there is less room.
        preserveAspectRatio={
          lang === "ar" ? "xMaxYMid slice" : "xMinYMid slice"
        }
        sx={{
          display: "block",
          height,
          width: name.width * scale,
          ...(shrink && {
            "@media (max-width: 374px)": {
              width: Math.ceil((Math.abs(name.cut - EDGE[lang]) + 2) * scale),
            },
          }),
        }}
      >
        <Olive id={id} />
        <path d={name.first} fill="currentColor" />
        <path d={name.second} fill="var(--brand-second)" />
      </Box>
    </Box>
  );
}
