import { mapOffsetOf, photoFrameFromForm } from "@/features/poster/domain/posterLayout";
import { textPartsFromForm } from "@/features/poster/domain/textLayout";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { LuMaximize2 } from "react-icons/lu";
import { usePosterContext } from "./PosterContext";
import AdUnit from "@/shared/ui/AdUnit";
import { AD_SLOT_SIDEBAR, ADS_SIDEBAR_ENABLED } from "@/core/config";
import { useMapSync } from "@/features/map/application/useMapSync";
import MapPreview from "@/features/map/ui/MapPreview";
import MarkerOverlay from "@/features/markers/ui/MarkerOverlay";
import RouteOverlay from "@/features/routes/ui/RouteOverlay";
import RouteEndpointsOverlay from "@/features/routes/ui/RouteEndpointsOverlay";
import GradientFades from "./GradientFades";
import { effectiveFades, getPosterLayout } from "@/features/poster/domain/posterLayout";
import PhotoBackdrop from "./PhotoBackdrop";
import TwinMapLayer from "./TwinMapLayer";
import VennLayer from "./VennLayer";
import { vennTextFromForm } from "@/features/poster/application/vennText";
import { twinTextFromForm } from "@/features/poster/application/twinText";
import { activityFromForm } from "@/features/poster/domain/activityPoster";
import { messageLookFromForm } from "@/features/poster/domain/messageStyle";
import SkyPreview from "@/features/sky/ui/SkyPreview";
import { isSkyPoster } from "@/features/sky/application/skyOptions";
import { skyDetailsLabel } from "@/features/sky/application/useSkyPoster";
import { formatCoordinates } from "@/shared/geo/posterBounds";
import PosterTextOverlay from "./PosterTextOverlay";
import SettingsInfo from "./SettingsInfo";
import MapPrimaryControls from "./MapPrimaryControls";
import {
  PlusIcon,
  MinusIcon,
  RotateIcon,
  RotateLeftIcon,
  RotateRightIcon,
} from "@/shared/ui/Icons";
import {
  MAP_BUTTON_ZOOM_DURATION_MS,
  MAP_BUTTON_ZOOM_STEP,
} from "@/features/map/infrastructure";
import {
  DEFAULT_POSTER_WIDTH_CM,
  DEFAULT_POSTER_HEIGHT_CM,
  DEFAULT_DISTANCE_METERS,
  DEFAULT_LAT,
  DEFAULT_LON,
  DEFAULT_CITY,
  DEFAULT_COUNTRY,
} from "@/core/config";
import { useLanguage } from "@/shared/i18n/LanguageContext";
import { ensureFont, reverseGeocodeCoordinates } from "@/core/services";
import {
  createCustomLayoutOption,
  formatLayoutDimensions,
  getLayoutOption,
} from "@/features/layout/infrastructure/layoutRepository";

const COUNTRY_VIEW_ZOOM_LEVEL = 10;
const CONTINENT_VIEW_ZOOM_LEVEL = 6;
const DEFAULT_LOCATION_LABEL =
  "Casablanca, Maroc";

interface PreviewPanelProps {
  /** Replaces the "current settings" card in the desktop side column. */
  sidePanel?: ReactNode;
  /** Extra content rendered under the poster (e.g. view toggles). */
  belowPoster?: ReactNode;
  /** Phones: shows a button that opens the poster full screen. */
  onExpand?: () => void;
}

export default function PreviewPanel({ sidePanel, belowPoster, onExpand }: PreviewPanelProps = {}) {
  const { t, language } = useLanguage();
  const { state, dispatch, effectiveTheme, mapStyle, mapRef } =
    usePosterContext();
  const sky = isSkyPoster(state.form);
  const posterAspect =
    (Number(state.form.width) || DEFAULT_POSTER_WIDTH_CM) / (Number(state.form.height) || DEFAULT_POSTER_HEIGHT_CM);
  const mapOffset = mapOffsetOf(getPosterLayout(state.form.posterLayout), posterAspect);
  const handleMessageMove = useCallback(
    (x: number, y: number) => {
      dispatch({ type: "SET_FIELD", name: "messageX", value: x.toFixed(4) });
      dispatch({ type: "SET_FIELD", name: "messageY", value: y.toFixed(4) });
    },
    [dispatch],
  );
  const {
    form,
    selectedLocation,
    userLocation,
    isMarkerEditorActive,
    activeMarkerId,
  } = state;
  const hasVisibleMarkers = form.showMarkers && state.markers.length > 0;
  const {
    mapCenter,
    mapZoom,
    mapMinZoom,
    mapMaxZoom,
    handleMove,
    handleMoveEnd,
    setContainerWidth,
    overzoomScale,
  } = useMapSync(state, dispatch, mapRef);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const ghostCanvasRef = useRef<HTMLCanvasElement | null>(null);
  // The map is editable (pan/zoom) from the start; users can still lock it.
  const [isEditing, setIsEditing] = useState(true);
  const [mapBearing, setMapBearing] = useState(0);
  const [isRotationEnabled, setIsRotationEnabled] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia(
      "(max-width: 768px), (hover: none) and (pointer: coarse)",
    );
    const syncViewport = () => setIsMobileViewport(mediaQuery.matches);
    syncViewport();
    mediaQuery.addEventListener("change", syncViewport);

    return () => {
      mediaQuery.removeEventListener("change", syncViewport);
    };
  }, []);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width);
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [setContainerWidth]);

  useEffect(() => {
    const family = form.fontFamily.trim();
    if (!family) return;

    void ensureFont(family).catch(() => {
      // Ignore font loading failures; fallback stack remains in place.
    });
  }, [form.fontFamily]);

  // Restore the rotation of a saved design once the map instance exists.
  useEffect(() => {
    const bearing = state.pendingBearing;
    if (bearing === null) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const apply = () => {
      const map = mapRef.current;
      if (!map) {
        timer = setTimeout(apply, 120);
        return;
      }
      map.setBearing(bearing);
      setMapBearing(bearing);
      dispatch({ type: "CLEAR_PENDING_BEARING" });
    };
    apply();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [state.pendingBearing, mapRef, dispatch]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncBearing = () => {
      setMapBearing(map.getBearing());
    };

    map.on("rotate", syncBearing);
    return () => {
      map.off("rotate", syncBearing);
    };
  }, [mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncGhostCanvas = () => {
      const ghost = ghostCanvasRef.current;
      if (!ghost) return;
      const src = map.getCanvas();
      if (!src) return;

      if (ghost.width !== src.width || ghost.height !== src.height) {
        ghost.width = src.width;
        ghost.height = src.height;
      }

      const ctx = ghost.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(src, 0, 0);
    };

    map.on("render", syncGhostCanvas);
    return () => {
      map.off("render", syncGhostCanvas);
    };
  }, [mapRef]);

  useEffect(() => {
    // Markers take over the pointer while their editor is open; the map
    // becomes editable again as soon as it closes.
    setIsEditing(!isMarkerEditorActive);
    if (isMarkerEditorActive) setIsRotationEnabled(false);
  }, [isMarkerEditorActive]);

  const widthCm = Number(form.width) || DEFAULT_POSTER_WIDTH_CM;
  const heightCm = Number(form.height) || DEFAULT_POSTER_HEIGHT_CM;
  const aspect = widthCm / heightCm;
  const formLat = Number(form.latitude) || 0;
  const formLon = Number(form.longitude) || 0;
  const layoutOption =
    getLayoutOption(form.layout) ?? createCustomLayoutOption(widthCm, heightCm);
  const posterSizeLabel = formatLayoutDimensions(layoutOption);
  const layoutLabel = `${layoutOption.name} (${formatLayoutDimensions(layoutOption)})`;
  const infoLocationLabel =
    [form.displayCity, form.displayCountry].filter(Boolean).join(", ") ||
    form.location ||
    DEFAULT_LOCATION_LABEL;
  const infoLayoutLabel = layoutOption.name;
  const markerCount = state.markers.length;
  const markersLabel = `${markerCount} marker${markerCount === 1 ? "" : "s"}`;
  const coordinatesLabel = `${formLat.toFixed(4)}, ${formLon.toFixed(4)}`;
  const isCityCountryView = mapZoom >= COUNTRY_VIEW_ZOOM_LEVEL;
  const isCountryContinentView =
    mapZoom >= CONTINENT_VIEW_ZOOM_LEVEL && mapZoom < COUNTRY_VIEW_ZOOM_LEVEL;
  const cityLabel = isCityCountryView
    ? form.displayCity || form.location || "Casablanca"
    : isCountryContinentView
      ? form.displayCountry || "Maroc"
      : form.displayContinent || "Earth";
  const countryLabel = isCityCountryView
    ? form.displayCountry || "Maroc"
    : isCountryContinentView
      ? form.displayContinent || "Africa"
      : "Earth";

  // Two cities: both names, countries and coordinates (the city line, whatever the zoom).
  const twinText = sky
    ? null
    : twinTextFromForm(form, form.displayCity || form.location || "Casablanca", form.displayCountry || "Maroc");
  // Where & when: names on the title line, the place under the map.
  const vennText = sky
    ? null
    : vennTextFromForm(form, form.displayCity || form.location || "Casablanca", form.displayCountry || "Maroc", language);

  const handleStartEditing = useCallback(() => {
    setIsEditing(true);
    const map = mapRef.current;
    if (map) {
      setMapBearing(map.getBearing());
    }
  }, [mapRef]);

  const handleFinishEditing = useCallback(() => {
    setIsEditing(false);
    setIsRotationEnabled(false);
  }, []);

  const handleToggleRotation = useCallback(() => {
    setIsRotationEnabled((prev) => !prev);
  }, []);

  const handleZoomIn = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const nextZoom = Math.min(map.getZoom() + MAP_BUTTON_ZOOM_STEP, mapMaxZoom);
    if (Math.abs(nextZoom - map.getZoom()) < 0.0001) return;

    map.zoomTo(nextZoom, { duration: MAP_BUTTON_ZOOM_DURATION_MS });
  }, [mapRef, mapMaxZoom]);

  const handleZoomOut = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const nextZoom = Math.max(map.getZoom() - MAP_BUTTON_ZOOM_STEP, mapMinZoom);
    if (Math.abs(nextZoom - map.getZoom()) < 0.0001) return;

    map.zoomTo(nextZoom, { duration: MAP_BUTTON_ZOOM_DURATION_MS });
  }, [mapRef, mapMinZoom]);

  const handleZoomSliderChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const map = mapRef.current;
      if (!map) return;
      const nextZoom = Number(event.target.value);
      if (!Number.isFinite(nextZoom)) return;
      map.zoomTo(nextZoom, { duration: MAP_BUTTON_ZOOM_DURATION_MS });
    },
    [mapRef],
  );

  const handleRotationSliderChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const map = mapRef.current;
      if (!map) return;
      const nextBearing = Number(event.target.value);
      if (!Number.isFinite(nextBearing)) return;
      setMapBearing(nextBearing);
      map.rotateTo(nextBearing, { duration: MAP_BUTTON_ZOOM_DURATION_MS });
    },
    [mapRef],
  );

  const handleRotateBy = useCallback(
    (deltaDeg: number) => {
      const map = mapRef.current;
      if (!map) return;
      const current = map.getBearing();
      const nextBearing = Math.max(-180, Math.min(180, current + deltaDeg));
      setMapBearing(nextBearing);
      map.rotateTo(nextBearing, { duration: MAP_BUTTON_ZOOM_DURATION_MS });
    },
    [mapRef],
  );

  const handleRecenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const target = selectedLocation ||
      userLocation || {
        id: "fallback:hanover",
        label: DEFAULT_LOCATION_LABEL,
        city: DEFAULT_CITY,
        country: DEFAULT_COUNTRY,
        continent: "Africa",
        lat: DEFAULT_LAT,
        lon: DEFAULT_LON,
      };
    const applyTarget = (
      city: string,
      country: string,
      continent: string,
      label: string,
      includeCoordinates = true,
    ) => {
      dispatch({
        type: "SET_FORM_FIELDS",
        resetDisplayNameOverrides: true,
        fields: {
          ...(includeCoordinates
            ? {
                location: label,
                latitude: target.lat.toFixed(6),
                longitude: target.lon.toFixed(6),
                distance: String(DEFAULT_DISTANCE_METERS),
              }
            : { location: label }),
          displayCity: city,
          displayCountry: country,
          displayContinent: continent,
        },
      });
    };

    const city = String(target.city ?? "").trim();
    const country = String(target.country ?? "").trim();
    const continent = String(target.continent ?? "").trim();
    const label = String(target.label ?? "").trim() || DEFAULT_LOCATION_LABEL;
    map.stop();
    map.jumpTo({
      bearing: 0,
      pitch: 0,
    });
    setMapBearing(0);

    if (city && country) {
      // All display names known — single dispatch with coordinates + correct names.
      applyTarget(city, country, continent || "Africa", label, true);
      return;
    }

    // Coordinates known but names aren't — set coordinates with fallback names
    // immediately, then overwrite names once reverse-geocoding resolves.
    applyTarget(DEFAULT_CITY, DEFAULT_COUNTRY, "Africa", label, true);

    void reverseGeocodeCoordinates(target.lat, target.lon)
      .then((resolved) => {
        dispatch({ type: "SET_USER_LOCATION", location: resolved });
        dispatch({
          type: "SET_FORM_FIELDS",
          resetDisplayNameOverrides: true,
          fields: {
            displayCity: String(resolved.city ?? "").trim() || DEFAULT_CITY,
            displayCountry:
              String(resolved.country ?? "").trim() || DEFAULT_COUNTRY,
            displayContinent:
              String(resolved.continent ?? "").trim() || "Africa",
          },
        });
      })
      .catch(() => {
        // fallback names already applied above — nothing more to do.
      });
  }, [mapRef, selectedLocation, userLocation, dispatch]);

  const handleMarkerPositionChange = useCallback(
    (markerId: string, lat: number, lon: number) => {
      dispatch({
        type: "UPDATE_MARKER",
        markerId,
        changes: { lat, lon },
      });
    },
    [dispatch],
  );

  const handleMarkerActiveChange = useCallback(
    (markerId: string | null) => {
      dispatch({ type: "SET_ACTIVE_MARKER", markerId });
    },
    [dispatch],
  );

  const handleMarkerSizeChange = useCallback(
    (markerId: string, size: number) => {
      dispatch({
        type: "UPDATE_MARKER",
        markerId,
        changes: { size },
      });
    },
    [dispatch],
  );

  return (
    <section className="preview-panel" data-od-id="poster-preview-workspace">
      <div className="poster-viewport">
        {/* Desktop ghost layer: canvas clone of the main map at reduced opacity */}
        <div className="poster-ghost-layer" aria-hidden="true">
          <canvas
            ref={ghostCanvasRef}
            className="poster-ghost-canvas"
          />
        </div>
        <div className="desktop-layout-label" aria-hidden="true">
          {layoutLabel}
        </div>
        <div
          ref={frameRef}
          className="poster-frame"
          data-map-offset={mapOffset && !sky ? "" : undefined}
          style={
            {
              "--poster-aspect": `${aspect}`,
              "--poster-bg": effectiveTheme.ui.bg,
              ...(mapOffset && !sky
                ? {
                    "--map-dx": `${(mapOffset.x * 100).toFixed(3)}%`,
                    "--map-dy": `${(mapOffset.y * 100).toFixed(3)}%`,
                    // Keep the moved layers inside the poster's edges (2px more, so a
                    // sub-pixel seam never shows a row of map above the paper).
                    "--map-clip": `inset(${[-mapOffset.y, mapOffset.x, mapOffset.y, -mapOffset.x]
                      .map((v) => `calc(${(Math.max(0, v) * 100).toFixed(3)}% + 2px)`)
                      .join(" ")})`,
                  }
                : {}),
            } as CSSProperties
          }
        >
          <MapPreview
            style={mapStyle}
            center={mapCenter}
            zoom={mapZoom}
            mapRef={mapRef}
            interactive={isEditing && !isMarkerEditorActive}
            allowRotation={isEditing && isRotationEnabled}
            minZoom={mapMinZoom}
            maxZoom={mapMaxZoom}
            overzoomScale={overzoomScale}
            onMove={handleMove}
            onMoveEnd={handleMoveEnd}
          />
          {!sky && getPosterLayout(form.posterLayout).twin ? (
            <TwinMapLayer
              layout={getPosterLayout(form.posterLayout)}
              zoom={mapZoom}
              minZoom={mapMinZoom}
              maxZoom={mapMaxZoom}
              overzoomScale={overzoomScale}
              interactive={isEditing && !isMarkerEditorActive}
            />
          ) : null}
          {sky ? <SkyPreview /> : null}
          {form.showMarkers && !sky ? (
            <GradientFades color={effectiveTheme.ui.bg} fades={effectiveFades(getPosterLayout(form.posterLayout), form.mapShape)} />
          ) : null}
          {!sky && getPosterLayout(form.posterLayout).photoBackdrop ? <PhotoBackdrop /> : null}
          <RouteOverlay
            routes={sky ? [] : state.routes}
            mapRef={mapRef}
            visible={form.showRoutes}
            overzoomScale={overzoomScale}
          />
          <RouteEndpointsOverlay
            routes={sky ? [] : state.routes}
            customIcons={state.customMarkerIcons}
            mapRef={mapRef}
            visible={form.showRoutes}
            overzoomScale={overzoomScale}
          />
          {hasVisibleMarkers && !sky ? (
            <MarkerOverlay
              markers={state.markers}
              customIcons={state.customMarkerIcons}
              mapRef={mapRef}
              isMarkerEditMode={isMarkerEditorActive}
              dragAnywhere={!sky}
              activeMarkerId={activeMarkerId}
              onActiveMarkerChange={handleMarkerActiveChange}
              onMarkerPositionChange={handleMarkerPositionChange}
              onMarkerSizeChange={handleMarkerSizeChange}
              onMarkerRemove={(markerId) => dispatch({ type: "REMOVE_MARKER", markerId })}
              removeLabel={t("markers.remove")}
              overzoomScale={overzoomScale}
            />
          ) : null}
          <PosterTextOverlay
            city={vennText?.city ?? twinText?.city ?? cityLabel}
            country={vennText?.country ?? twinText?.country ?? countryLabel}
            lat={formLat}
            lon={formLon}
            fontFamily={form.fontFamily}
            textColor={effectiveTheme.ui.text}
            landColor={effectiveTheme.map.land}
            paperColor={effectiveTheme.ui.bg}
            layout={form.posterLayout}
            mapShape={sky ? "none" : form.mapShape}
            activity={activityFromForm(form as unknown as Record<string, unknown>, state.routes)}
            showPosterText={form.showPosterText}
            message={form.customMessage}
            messageLook={messageLookFromForm(form)}
            starChart={sky}
            photo={form.photo}
            photoMono={form.photoMono !== false}
            photoFrame={photoFrameFromForm(form)}
            coordsLabel={sky ? skyDetailsLabel(form, formatCoordinates(formLat, formLon), language) : twinText?.coords}
            mapCredit={!sky}
            onMessageMove={handleMessageMove}
            moveHint={t("style.msg.dragHint")}
            textParts={textPartsFromForm(form)}
            includeCredits={form.includeCredits && !sky}
            showOverlay={form.showMarkers}
          />
          {!sky && getPosterLayout(form.posterLayout).venn ? (
            <VennLayer layout={getPosterLayout(form.posterLayout)} />
          ) : null}

          <div className="map-controls" aria-label={t("map.controls")}>
            {!isEditing ? (
              <>
                <div className="map-control-group">
                  <MapPrimaryControls
                    isMapEditing={false}
                    isMarkerEditorActive={isMarkerEditorActive}
                    recenterHint={t("map.recenterHint")}
                    unlockHint={t("map.lockedHint")}
                    onRecenter={handleRecenter}
                    onStartEditing={handleStartEditing}
                    onFinishEditing={handleFinishEditing}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="map-control-group">
                  <MapPrimaryControls
                    isMapEditing
                    isMarkerEditorActive={isMarkerEditorActive}
                    recenterHint={t("map.recenterHint")}
                    unlockHint={t("map.lockedHint")}
                    onRecenter={handleRecenter}
                    onStartEditing={handleStartEditing}
                    onFinishEditing={handleFinishEditing}
                  />
                  {isMobileViewport ? (
                    <button
                      type="button"
                      className={`map-control-btn${isRotationEnabled ? " is-active" : ""}`}
                      onClick={handleToggleRotation}
                      title={t(isRotationEnabled ? "map.rotationOff" : "map.rotationOn")}
                    >
                      <RotateIcon />
                      <span>
                        {t(isRotationEnabled ? "map.rotationOff" : "map.rotationOn")}
                      </span>
                    </button>
                  ) : null}
                </div>
                {!isMobileViewport ? (
                  <div className="map-control-group">
                    <button
                      type="button"
                      className={`map-control-btn${isRotationEnabled ? " is-active" : ""}`}
                      onClick={handleToggleRotation}
                      title={t(isRotationEnabled ? "map.rotationOff" : "map.rotationOn")}
                    >
                      <RotateIcon />
                      <span>
                        {t(isRotationEnabled ? "map.rotationOff" : "map.rotationOn")}
                      </span>
                    </button>
                  </div>
                ) : null}
                {!isMobileViewport ? (
                  <div className="map-control-group map-control-slider-row">
                    <button
                      type="button"
                      className="map-control-btn"
                      onClick={handleZoomOut}
                      title={t("map.zoomOut")}
                    >
                      <MinusIcon />
                    </button>
                    <input
                      className="map-control-slider"
                      type="range"
                      min={mapMinZoom}
                      max={mapMaxZoom}
                      step={0.1}
                      value={mapZoom}
                      onChange={handleZoomSliderChange}
                      aria-label={t("map.zoomLevel")}
                    />
                    <button
                      type="button"
                      className="map-control-btn"
                      onClick={handleZoomIn}
                      title={t("map.zoomIn")}
                    >
                      <PlusIcon />
                    </button>
                  </div>
                ) : null}
                {!isMobileViewport && isRotationEnabled ? (
                  <div className="map-control-group map-control-slider-row">
                    <button
                      type="button"
                      className="map-control-btn"
                      onClick={() => handleRotateBy(-15)}
                      title={t("map.rotateLeft")}
                    >
                      <RotateLeftIcon />
                    </button>
                    <input
                      className="map-control-slider"
                      type="range"
                      min={-180}
                      max={180}
                      step={15}
                      value={Math.round(mapBearing / 15) * 15}
                      onChange={handleRotationSliderChange}
                      aria-label={t("map.rotation")}
                    />
                    <button
                      type="button"
                      className="map-control-btn"
                      onClick={() => handleRotateBy(15)}
                      title={t("map.rotateRight")}
                    >
                      <RotateRightIcon />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
        {onExpand ? (
          <button
            type="button"
            className="poster-expand-btn"
            onClick={onExpand}
            aria-label={t("mobile.viewPoster")}
          >
            <LuMaximize2 aria-hidden="true" />
            <span>{t("mobile.viewPoster")}</span>
          </button>
        ) : null}
      </div>

      {belowPoster}

      <div className="desktop-right-panel">
        {sidePanel ?? <SettingsInfo
          location={infoLocationLabel}
          theme={effectiveTheme.name}
          layout={infoLayoutLabel}
          posterSize={posterSizeLabel}
          markers={markersLabel}
          coordinates={coordinatesLabel}
        />}
        <AdUnit
          slot={AD_SLOT_SIDEBAR}
          enabled={ADS_SIDEBAR_ENABLED}
          className="sidebar-ad-slot"
        />
      </div>
    </section>
  );
}
