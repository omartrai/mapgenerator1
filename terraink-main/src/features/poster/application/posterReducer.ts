import type { SearchResult } from "@/features/location/domain/types";
import type {
  MarkerDefaults,
  MarkerIconDefinition,
  MarkerItem,
} from "@/features/markers/domain/types";
import {
  MAX_MARKER_SIZE,
  MIN_MARKER_SIZE,
} from "@/features/markers/domain/constants";
import { createDefaultMarkerSettings } from "@/features/markers/infrastructure/helpers";
import { featuredMarkerIcons } from "@/features/markers/infrastructure/iconRegistry";
import { clamp } from "@/shared/geo/math";
import type { Route, RouteDefaults } from "@/features/routes/domain/types";
import {
  MAX_ROUTE_OPACITY,
  MAX_ROUTE_STROKE_WIDTH,
  MIN_ROUTE_OPACITY,
  MIN_ROUTE_STROKE_WIDTH,
} from "@/features/routes/domain/constants";

/* ────── Form state ────── */

export interface PosterForm {
  location: string;
  latitude: string;
  longitude: string;
  distance: string;
  width: string;
  height: string;
  theme: string;
  layout: string;
  displayCity: string;
  displayCountry: string;
  displayContinent: string;
  fontFamily: string;
  showPosterText: boolean;
  /** Text layout (classic, border, label, band, fade); missing = classic. */
  posterLayout?: string;
  /** Map cut-out: none, circle, heart or star; missing = none. */
  mapShape?: string;
  /** Sport layout: date/distance line and four stats (value + label). */
  activitySubtitle?: string;
  activityStat1?: string;
  activityStat1Label?: string;
  activityStat2?: string;
  activityStat2Label?: string;
  activityStat3?: string;
  activityStat3Label?: string;
  activityStat4?: string;
  activityStat4Label?: string;
  /** Sport designs: runner name, bib number and the big figure (year, km or time). */
  sportName?: string;
  sportBib?: string;
  sportBig?: string;
  /** Archive and elevation designs: the race date as printed. */
  sportDate?: string;
  /** Trail poster: contour lines and hill shading under the route. */
  showContours?: boolean;
  /** Per-line switches inside the poster text (all on by default). */
  showCity?: boolean;
  showDivider?: boolean;
  showCountry?: boolean;
  showCoordinates?: boolean;
  showMessage?: boolean;
  /** "map" (default) or "sky": a star chart of the night sky over the place. */
  posterKind?: string;
  /** Night-sky poster: local date and time at the place, "YYYY-MM-DDTHH:mm". */
  skyTime?: string;
  skyLines?: boolean;
  skyGrid?: boolean;
  skyMilkyWay?: boolean;
  /** Night-sky chart outline: circle, heart, star or square. */
  skyShape?: string;
  /** Baby night sky: birth length (cm) and weight (g), as typed. */
  babyLength?: string;
  babyWeight?: string;
  /** Personal message look: size s|m|l|xl, font id, style id (missing = original). */
  messageSize?: string;
  messageFont?: string;
  messageStyle?: string;
  /** Message centre moved by the customer (0–1 of the poster, as text); empty = layout spot. */
  messageX?: string;
  messageY?: string;
  /** Personal message printed under the coordinates; empty hides it. */
  customMessage: string;
  includeCredits: boolean;
  includeLandcover: boolean;
  includeBuildings: boolean;
  includeWater: boolean;
  includeParks: boolean;
  includeAeroway: boolean;
  includeRail: boolean;
  includeRoads: boolean;
  includeRoadPath: boolean;
  includeRoadMinorLow: boolean;
  includeRoadOutline: boolean;
  showMarkers: boolean;
  /** Last ready-made style picked (see usePosterStyles); informational only. */
  posterStyle?: string;
  /** Customer photo for the photo layout, as a downscaled JPEG data URL. */
  photo?: string;
  /** Print the photo in black and white. */
  photoMono?: boolean;
  /** Framing of the photo in its heart (see PhotoFrame), as typed numbers. */
  photoZoom?: string;
  photoX?: string;
  photoY?: string;
  /** Two-cities poster: the second place (name as printed, country, centre). */
  twinCity?: string;
  twinCountry?: string;
  twinLat?: string;
  twinLon?: string;
  /** Zoom of the second map (each half of the heart zooms on its own). */
  twinZoom?: string;
  /** Two-cities poster: the red heart pins on both places (on unless false). */
  twinPins?: boolean;
  /** Where & when poster: the names printed under the title (e.g. "Emma & James"). */
  vennNames?: string;
  showRoutes: boolean;
}

/* ────── App-level state ────── */

export interface PosterState {
  form: PosterForm;
  customColors: Record<string, string>;
  markers: MarkerItem[];
  customMarkerIcons: MarkerIconDefinition[];
  markerDefaults: MarkerDefaults;
  isMarkerEditorActive: boolean;
  activeMarkerId: string | null;
  routes: Route[];
  routeDefaults: RouteDefaults;
  error: string;
  isExporting: boolean;
  isLocationFocused: boolean;
  selectedLocation: SearchResult | null;
  userLocation: SearchResult | null;
  displayNameOverrides: {
    city: boolean;
    country: boolean;
  };
  /** Map rotation to apply once the map is ready (set when a saved design loads). */
  pendingBearing: number | null;
}

/** Everything needed to restore a saved poster design into the editor. */
export interface LoadDesignPayload {
  form: Partial<PosterForm>;
  customColors: Record<string, string>;
  markers: MarkerItem[];
  routes: Route[];
  customMarkerIcons: MarkerIconDefinition[];
  bearing: number;
}

/* ────── Actions ────── */

export type PosterAction =
  | { type: "SET_FIELD"; name: string; value: string | boolean }
  | { type: "LOAD_DESIGN"; design: LoadDesignPayload }
  | { type: "CLEAR_PENDING_BEARING" }
  | {
      type: "SET_FORM_FIELDS";
      fields: Partial<PosterForm>;
      resetDisplayNameOverrides?: boolean;
    }
  | { type: "SET_THEME"; themeId: string }
  | { type: "SET_LAYOUT"; layoutId: string; widthCm: string; heightCm: string }
  | { type: "SET_COLOR"; key: string; value: string }
  | { type: "RESET_COLORS" }
  | { type: "SELECT_LOCATION"; location: SearchResult }
  | { type: "SET_USER_LOCATION"; location: SearchResult | null }
  | { type: "CLEAR_LOCATION" }
  | { type: "SET_LOCATION_FOCUSED"; focused: boolean }
  | { type: "SET_ERROR"; error: string }
  | { type: "SET_EXPORT_STATUS"; exporting: boolean; error?: string }
  | { type: "SET_MARKER_EDITOR_ACTIVE"; active: boolean }
  | { type: "SET_ACTIVE_MARKER"; markerId: string | null }
  | { type: "ADD_MARKER"; marker: MarkerItem }
  | { type: "UPDATE_MARKER"; markerId: string; changes: Partial<MarkerItem> }
  | { type: "REMOVE_MARKER"; markerId: string }
  | { type: "CLEAR_MARKERS" }
  | { type: "ADD_CUSTOM_MARKER_ICON"; icon: MarkerIconDefinition }
  | { type: "SET_CUSTOM_MARKER_ICONS"; icons: MarkerIconDefinition[] }
  | { type: "REMOVE_CUSTOM_MARKER_ICON"; iconId: string }
  | { type: "CLEAR_CUSTOM_MARKER_ICONS" }
  | {
      type: "SET_MARKER_DEFAULTS";
      defaults: Partial<MarkerDefaults>;
      applyToMarkers?: boolean;
    }
  | { type: "RESET_MARKER_DEFAULTS" }
  | { type: "ADD_ROUTE"; route: Route }
  | { type: "UPDATE_ROUTE"; routeId: string; changes: Partial<Route> }
  | { type: "REMOVE_ROUTE"; routeId: string }
  | { type: "REPLACE_ROUTES"; routes: Route[] }
  | { type: "CLEAR_ROUTES" }
  | {
      type: "SET_ROUTE_DEFAULTS";
      defaults: Partial<RouteDefaults>;
      applyToRoutes?: boolean;
    };

/* ────── Reducer ────── */

/** Points route start/finish markers that use a removed icon back to the defaults. */
function resetRouteEndpointIcons(state: PosterState, removed: Set<string>): Route[] {
  return state.routes.map((route) => {
    const start = removed.has(route.startMarker.iconId);
    const finish = removed.has(route.finishMarker.iconId);
    if (!start && !finish) return route;
    return {
      ...route,
      startMarker: start
        ? { ...route.startMarker, iconId: state.routeDefaults.startIconId }
        : route.startMarker,
      finishMarker: finish
        ? { ...route.finishMarker, iconId: state.routeDefaults.finishIconId }
        : route.finishMarker,
    };
  });
}

/**
 * Pins that were on the poster follow when a new place is chosen, keeping
 * their position relative to the centre (e.g. a template's heart, even after
 * it was dragged). Pins far outside the old view stay where they are.
 */
function movePinnedMarkers(state: PosterState, lat: number, lon: number): MarkerItem[] {
  const oldLat = Number(state.form.latitude);
  const oldLon = Number(state.form.longitude);
  if (!Number.isFinite(oldLat) || !Number.isFinite(oldLon)) return state.markers;
  // Half the poster width in metres, as degrees, with a margin.
  const reachDeg = ((Number(state.form.distance) || 4000) * 1.5) / 111_320;
  const lonScale = Math.cos((oldLat * Math.PI) / 180) || 1;
  return state.markers.map((marker) => {
    const dLat = marker.lat - oldLat;
    const dLon = marker.lon - oldLon;
    if (Math.abs(dLat) > reachDeg || Math.abs(dLon * lonScale) > reachDeg) return marker;
    return { ...marker, lat: lat + dLat, lon: lon + dLon };
  });
}

export function posterReducer(
  state: PosterState,
  action: PosterAction,
): PosterState {
  switch (action.type) {
    case "LOAD_DESIGN": {
      const { design } = action;
      const knownIconIds = new Set(state.customMarkerIcons.map((icon) => icon.id));
      return {
        ...state,
        form: { ...state.form, ...design.form },
        customColors: { ...design.customColors },
        markers: [...design.markers],
        routes: [...design.routes],
        customMarkerIcons: [
          ...state.customMarkerIcons,
          ...design.customMarkerIcons.filter((icon) => !knownIconIds.has(icon.id)),
        ],
        selectedLocation: null,
        isMarkerEditorActive: false,
        activeMarkerId: null,
        error: "",
        // Keep the saved poster text exactly as designed: stop the reverse
        // geocoder from replacing it when the coordinates change.
        displayNameOverrides: { city: true, country: true },
        pendingBearing: Number.isFinite(design.bearing) ? design.bearing : 0,
      };
    }

    case "CLEAR_PENDING_BEARING":
      return { ...state, pendingBearing: null };

    case "SET_FIELD": {
      const nextForm = { ...state.form, [action.name]: action.value };
      const nextDisplayNameOverrides = { ...state.displayNameOverrides };

      if (action.name === "location" && typeof action.value === "string") {
        nextDisplayNameOverrides.city = false;
        nextDisplayNameOverrides.country = false;
      }

      if (action.name === "latitude" || action.name === "longitude") {
        nextDisplayNameOverrides.city = false;
        nextDisplayNameOverrides.country = false;
      }

      if (action.name === "displayCity") {
        nextDisplayNameOverrides.city = true;
      }

      if (action.name === "displayCountry") {
        nextDisplayNameOverrides.country = true;
      }

      return {
        ...state,
        form: nextForm,
        displayNameOverrides: nextDisplayNameOverrides,
        // Clear selected location when location/lat/lon field changes
        ...(["location", "latitude", "longitude"].includes(action.name)
          ? { selectedLocation: null }
          : {}),
      };
    }

    case "SET_FORM_FIELDS":
      return {
        ...state,
        form: { ...state.form, ...action.fields },
        displayNameOverrides: action.resetDisplayNameOverrides
          ? { city: false, country: false }
          : state.displayNameOverrides,
      };

    case "SET_THEME":
      return {
        ...state,
        form: { ...state.form, theme: action.themeId },
        customColors: {},
      };

    case "SET_LAYOUT":
      return {
        ...state,
        form: {
          ...state.form,
          layout: action.layoutId,
          width: action.widthCm,
          height: action.heightCm,
        },
      };

    case "SET_COLOR":
      return {
        ...state,
        customColors: { ...state.customColors, [action.key]: action.value },
      };

    case "RESET_COLORS":
      return { ...state, customColors: {} };

    case "SELECT_LOCATION":
      return {
        ...state,
        // A pin left on the old place (e.g. a template's heart) follows to the new one.
        markers: movePinnedMarkers(state, action.location.lat, action.location.lon),
        selectedLocation: action.location,
        isLocationFocused: false,
        displayNameOverrides: { city: false, country: false },
        form: {
          ...state.form,
          location: action.location.label,
          latitude: action.location.lat.toFixed(6),
          longitude: action.location.lon.toFixed(6),
          displayCity: action.location.city,
          displayCountry: action.location.country,
          displayContinent: action.location.continent || "",
        },
      };

    case "SET_USER_LOCATION":
      return {
        ...state,
        userLocation: action.location,
      };

    case "CLEAR_LOCATION":
      return {
        ...state,
        selectedLocation: null,
        displayNameOverrides: { city: false, country: false },
        form: {
          ...state.form,
          location: "",
          displayCity: "",
          displayCountry: "",
          displayContinent: "",
        },
      };

    case "SET_LOCATION_FOCUSED":
      return { ...state, isLocationFocused: action.focused };

    case "SET_ERROR":
      return { ...state, error: action.error };

    case "SET_EXPORT_STATUS":
      return {
        ...state,
        isExporting: action.exporting,
        error: action.exporting ? "" : (action.error ?? state.error),
      };

    case "SET_MARKER_EDITOR_ACTIVE":
      return {
        ...state,
        isMarkerEditorActive: action.active,
        activeMarkerId: action.active ? state.activeMarkerId : null,
      };

    case "SET_ACTIVE_MARKER":
      return {
        ...state,
        activeMarkerId: action.markerId,
      };

    case "ADD_MARKER":
      return {
        ...state,
        markers: [...state.markers, action.marker],
      };

    case "UPDATE_MARKER":
      return {
        ...state,
        markers: state.markers.map((marker) =>
          marker.id === action.markerId
            ? {
                ...marker,
                ...action.changes,
                id: marker.id,
                size:
                  typeof action.changes.size === "number"
                    ? clamp(action.changes.size, MIN_MARKER_SIZE, MAX_MARKER_SIZE)
                    : marker.size,
              }
            : marker,
        ),
      };

    case "REMOVE_MARKER":
      return {
        ...state,
        markers: state.markers.filter((marker) => marker.id !== action.markerId),
        activeMarkerId:
          state.activeMarkerId === action.markerId ? null : state.activeMarkerId,
      };

    case "CLEAR_MARKERS":
      return {
        ...state,
        markers: [],
        activeMarkerId: null,
        isMarkerEditorActive: false,
      };

    case "ADD_CUSTOM_MARKER_ICON":
      return {
        ...state,
        customMarkerIcons: [...state.customMarkerIcons, action.icon],
      };

    case "SET_CUSTOM_MARKER_ICONS":
      return {
        ...state,
        customMarkerIcons: action.icons,
      };

    case "REMOVE_CUSTOM_MARKER_ICON": {
      const fallbackIconId = featuredMarkerIcons[0]?.id ?? state.markers[0]?.iconId ?? "pin";
      return {
        ...state,
        customMarkerIcons: state.customMarkerIcons.filter(
          (icon) => icon.id !== action.iconId,
        ),
        markers: state.markers.map((marker) =>
          marker.iconId === action.iconId
            ? { ...marker, iconId: fallbackIconId }
            : marker,
        ),        routes: resetRouteEndpointIcons(state, new Set([action.iconId])),
      };
    }

    case "CLEAR_CUSTOM_MARKER_ICONS": {
      const fallbackIconId = featuredMarkerIcons[0]?.id ?? state.markers[0]?.iconId ?? "pin";
      const customIconIdSet = new Set(state.customMarkerIcons.map((icon) => icon.id));
      return {
        ...state,
        customMarkerIcons: [],
        markers: state.markers.map((marker) =>
          customIconIdSet.has(marker.iconId)
            ? { ...marker, iconId: fallbackIconId }
            : marker,
        ),
        routes: resetRouteEndpointIcons(state, customIconIdSet),
      };
    }

    case "SET_MARKER_DEFAULTS": {
      const hasSizeUpdate =
        typeof action.defaults.size === "number" &&
        Number.isFinite(action.defaults.size);
      const hasColorUpdate =
        typeof action.defaults.color === "string" &&
        action.defaults.color.trim().length > 0;
      const nextDefaults = {
        ...state.markerDefaults,
        ...(hasSizeUpdate
          ? {
              size: clamp(
                Number(action.defaults.size),
                MIN_MARKER_SIZE,
                MAX_MARKER_SIZE,
              ),
            }
          : {}),
        ...(hasColorUpdate ? { color: String(action.defaults.color) } : {}),
      };

      return {
        ...state,
        markerDefaults: nextDefaults,
        markers: action.applyToMarkers
          ? state.markers.map((marker) => ({
              ...marker,
              ...(hasSizeUpdate ? { size: nextDefaults.size } : {}),
              ...(hasColorUpdate ? { color: nextDefaults.color } : {}),
            }))
          : state.markers,
      };
    }

    case "RESET_MARKER_DEFAULTS": {
      const defaults = createDefaultMarkerSettings();
      return {
        ...state,
        markerDefaults: defaults,
        markers: state.markers.map((marker) => ({
          ...marker,
          size: defaults.size,
          color: defaults.color,
        })),
      };
    }

    case "ADD_ROUTE":
      // A newly added route is meant to be seen, even if routes were hidden.
      return {
        ...state,
        form: { ...state.form, showRoutes: true },
        routes: [...state.routes, action.route],
      };

    case "UPDATE_ROUTE":
      return {
        ...state,
        routes: state.routes.map((route) =>
          route.id === action.routeId
            ? {
                ...route,
                ...action.changes,
                id: route.id,
                segments: route.segments,
                strokeWidth:
                  typeof action.changes.strokeWidth === "number"
                    ? clamp(
                        action.changes.strokeWidth,
                        MIN_ROUTE_STROKE_WIDTH,
                        MAX_ROUTE_STROKE_WIDTH,
                      )
                    : route.strokeWidth,
                opacity:
                  typeof action.changes.opacity === "number"
                    ? clamp(
                        action.changes.opacity,
                        MIN_ROUTE_OPACITY,
                        MAX_ROUTE_OPACITY,
                      )
                    : route.opacity,
              }
            : route,
        ),
      };

    case "REMOVE_ROUTE":
      return {
        ...state,
        routes: state.routes.filter((route) => route.id !== action.routeId),
      };

    case "REPLACE_ROUTES":
      return { ...state, routes: action.routes };

    case "CLEAR_ROUTES":
      return { ...state, routes: [] };

    case "SET_ROUTE_DEFAULTS": {
      const { defaults: partial } = action;
      const nextDefaults: RouteDefaults = {
        color: partial.color ?? state.routeDefaults.color,
        strokeWidth:
          typeof partial.strokeWidth === "number"
            ? clamp(
                partial.strokeWidth,
                MIN_ROUTE_STROKE_WIDTH,
                MAX_ROUTE_STROKE_WIDTH,
              )
            : state.routeDefaults.strokeWidth,
        opacity:
          typeof partial.opacity === "number"
            ? clamp(partial.opacity, MIN_ROUTE_OPACITY, MAX_ROUTE_OPACITY)
            : state.routeDefaults.opacity,
        lineStyle: partial.lineStyle ?? state.routeDefaults.lineStyle,
        startIconId: partial.startIconId ?? state.routeDefaults.startIconId,
        finishIconId: partial.finishIconId ?? state.routeDefaults.finishIconId,
      };

      return {
        ...state,
        routeDefaults: nextDefaults,
        routes: action.applyToRoutes
          ? state.routes.map((route) => ({
              ...route,
              color: nextDefaults.color,
              strokeWidth: nextDefaults.strokeWidth,
              opacity: nextDefaults.opacity,
              lineStyle: nextDefaults.lineStyle,
            }))
          : state.routes,
      };
    }

    default:
      return state;
  }
}
