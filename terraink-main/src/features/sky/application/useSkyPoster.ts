import { useCallback } from "react";
import { DEFAULT_FORM, usePosterContext } from "@/features/poster/ui/PosterContext";
import { usePosterStyles } from "@/features/poster/application/usePosterStyles";
import { parseLocalDateTime } from "@/features/sky/domain/astronomy";
import { defaultSkyTime, isSkyPoster } from "./skyOptions";
import { useActivityPoster } from "@/features/routes/application/useActivityPoster";
import { isSportLayout, isTrailLayout } from "@/features/poster/domain/posterLayout";
import { toSkyShape, type SkyShape } from "@/features/sky/domain/chart";

/** Chart shapes that come with their own text layout and colours. */
const SHAPE_LOOKS: Partial<Record<SkyShape, { layout: string; theme: string; showCountry: boolean }>> = {
  // Baby sky: name in script, birth details, navy and gold on white.
  baby: { layout: "nursery", theme: "starry_navy", showCountry: false },
  // Watercolour: names in script, place and moment underneath, navy on white.
  watercolor: { layout: "starlit", theme: "watercolor_navy", showCountry: true },
};

/** "12 novembre 2026" in the site language, from "YYYY-MM-DDTHH:mm". */
export function formatSkyDate(value: string, language: string): string {
  const parts = parseLocalDateTime(value);
  if (!parts) return "";
  const locale = language === "ar" ? "ar-MA" : language === "fr" ? "fr-FR" : "en-GB";
  return new Date(Date.UTC(parts.y, parts.m - 1, parts.d, 12)).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Coordinates line of a sky poster: "12 juin 2021 · 23:30 · 31.6295° N / 7.9811° W". */
export function skyCoordsLabel(skyTime: string, coordinates: string, language: string): string {
  const date = formatSkyDate(skyTime, language);
  const clock = skyTime.split("T")[1]?.slice(0, 5) ?? "";
  return [date, clock, coordinates].filter(Boolean).join("  ·  ");
}

export type PosterKind = "map" | "sky" | "sport" | "trail";

/**
 * The look of a fresh poster (colours aside, which come from the default
 * theme): layout, shape, fonts, which texts and layers show, sky options.
 * The place, the size and what the customer typed are not part of it.
 */
const DEFAULT_LOOK = {
  fontFamily: DEFAULT_FORM.fontFamily,
  posterLayout: DEFAULT_FORM.posterLayout,
  mapShape: DEFAULT_FORM.mapShape,
  posterStyle: "classic",
  showPosterText: DEFAULT_FORM.showPosterText,
  messageSize: DEFAULT_FORM.messageSize,
  messageFont: DEFAULT_FORM.messageFont,
  messageStyle: DEFAULT_FORM.messageStyle,
  showCity: DEFAULT_FORM.showCity,
  showDivider: DEFAULT_FORM.showDivider,
  showCountry: DEFAULT_FORM.showCountry,
  showCoordinates: DEFAULT_FORM.showCoordinates,
  showMessage: DEFAULT_FORM.showMessage,
  includeLandcover: DEFAULT_FORM.includeLandcover,
  includeBuildings: DEFAULT_FORM.includeBuildings,
  includeWater: DEFAULT_FORM.includeWater,
  includeParks: DEFAULT_FORM.includeParks,
  includeAeroway: DEFAULT_FORM.includeAeroway,
  includeRail: DEFAULT_FORM.includeRail,
  includeRoads: DEFAULT_FORM.includeRoads,
  includeRoadPath: DEFAULT_FORM.includeRoadPath,
  includeRoadMinorLow: DEFAULT_FORM.includeRoadMinorLow,
  includeRoadOutline: DEFAULT_FORM.includeRoadOutline,
  showMarkers: DEFAULT_FORM.showMarkers,
  // City map and sky posters don't show a sport/trail route (GPX) left from before.
  showRoutes: false,
  showContours: false,
  skyLines: DEFAULT_FORM.skyLines,
  skyGrid: DEFAULT_FORM.skyGrid,
  skyMilkyWay: DEFAULT_FORM.skyMilkyWay,
  skyShape: DEFAULT_FORM.skyShape,
};

const BORN: Record<string, string> = { en: "Born", fr: "Né(e) le", ar: "وُلد في" };

/**
 * Details line under a sky poster's title. A baby sky reads
 * "Né(e) le 19 février 2015 | 51 cm | 3400 g"; other skies show
 * the date, time and coordinates.
 */
export function skyDetailsLabel(
  form: { skyTime?: string; skyShape?: string; babyLength?: string; babyWeight?: string },
  coordinates: string,
  language: string,
): string {
  if (form.skyShape !== "baby") return skyCoordsLabel(form.skyTime ?? "", coordinates, language);
  const date = formatSkyDate(form.skyTime ?? "", language);
  const length = form.babyLength?.trim();
  const weight = form.babyWeight?.trim();
  return [
    date ? `${BORN[language] ?? BORN.en} ${date}` : "",
    length ? `${length} cm` : "",
    weight ? `${weight} g` : "",
  ]
    .filter(Boolean)
    .join("  |  ")
    .toUpperCase();
}

/** Switches between a map, night-sky, sport or trail poster and sets the sky's moment. */
export function useSkyPoster() {
  const { state, dispatch } = usePosterContext();
  const { form } = state;
  const { applyDesign } = useActivityPoster();
  const { leavePhoto } = usePosterStyles();
  const set = useCallback(
    (name: string, value: string | boolean) => dispatch({ type: "SET_FIELD", name, value }),
    [dispatch],
  );

  const isSky = isSkyPoster(form);
  const kind: PosterKind = isSky
    ? "sky"
    : isSportLayout(form.posterLayout)
      ? "sport"
      : isTrailLayout(form.posterLayout)
        ? "trail"
        : "map";

  // Each poster type starts from its own default look, whatever the
  // previous type was dressed in (heart, two cities, baby sky, trail…).
  const setKind = useCallback(
    (next: PosterKind) => {
      if (next === kind) return;
      // Drop what a ready style added: its red heart pin and preset message.
      leavePhoto();
      if (next === "sport") return applyDesign("race");
      if (next === "trail") return applyDesign("topo");
      dispatch({ type: "SET_THEME", themeId: DEFAULT_FORM.theme });
      dispatch({
        type: "SET_FORM_FIELDS",
        fields: {
          ...DEFAULT_LOOK,
          posterKind: next === "sky" ? "sky" : "map",
          ...(next === "sky" && !form.skyTime ? { skyTime: defaultSkyTime() } : {}),
        },
      });
    },
    [applyDesign, dispatch, form.skyTime, kind, leavePhoto],
  );

  const setTime = useCallback((time: string) => set("skyTime", time), [set]);

  /** Sets the chart outline, with the layout and colours some shapes bring. */
  const chooseShape = useCallback(
    (shape: SkyShape) => {
      const active = toSkyShape(form.skyShape);
      set("skyShape", shape);
      const look = SHAPE_LOOKS[shape];
      if (look && shape !== active) {
        set("posterLayout", look.layout);
        set("showCountry", look.showCountry);
        dispatch({ type: "SET_THEME", themeId: look.theme });
      } else if (!look && SHAPE_LOOKS[active]) {
        set("posterLayout", "classic");
        set("showCountry", true);
      }
    },
    [dispatch, form.skyShape, set],
  );

  return { isSky, kind, form, setKind, setTime, set, chooseShape };
}
