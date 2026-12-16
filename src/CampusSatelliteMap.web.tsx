import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CAMPUS_BOUNDS,
  HOME_BEARING,
  HOME_CENTER,
  HOME_PITCH,
  HOME_ZOOM,
  MAX_ZOOM_2D,
  MAX_ZOOM_3D,
  MIN_ZOOM,
  TERRAIN_TILE_URL,
  buildSatelliteStyle,
} from './campusMapConfig';

export interface CampusSatelliteMapActions {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: () => void;
  locateMe: () => void;
  toggle3D: () => void;
}

export interface CampusSatelliteMapProps {
  /** Override the container style (default: fills its parent). */
  style?: React.CSSProperties;
  /** Called once with the MapLibre instance after it loads (e.g. to add app markers). */
  onMapReady?: (map: maplibregl.Map) => void;
  /** Override satellite tiles for local tests. */
  tileUrl?: string;
  /** Override terrain tiles for local tests. */
  terrainTileUrl?: string;
  /** Hide built-in controls when the surrounding app provides its own controls. */
  showControls?: boolean;
  /** Expose the map actions to the containing application UI. */
  onActionsReady?: (actions: CampusSatelliteMapActions) => void;
  /** Publicly published, verified campus places shown as lime pins. */
  placePins?: Array<{ id: string; name: string; longitude: number; latitude: number }>;
  /** Current contributor's private proposal pins; never shown to other users. */
  privatePlacePins?: Array<{ id: string; name: string; longitude: number; latitude: number }>;
  /** Draft pin shown while the current user is selecting a proposed place location. */
  draftPin?: { longitude: number; latitude: number } | null;
  /** When true, a background map click selects a proposed-place pin. */
  mapClickEnabled?: boolean;
  onMapClick?: (longitude: number, latitude: number) => void;
  onPlacePinClick?: (id: string) => void;
}

const panel: React.CSSProperties = {
  background: 'rgba(255,255,255,.96)',
  borderRadius: 15,
  boxShadow: '0 5px 22px rgba(0,0,0,.24)',
  overflow: 'hidden',
  border: '1px solid rgba(0,0,0,.08)',
  backdropFilter: 'blur(14px)',
};
const btn: React.CSSProperties = {
  minWidth: 50,
  minHeight: 50,
  border: 0,
  background: 'transparent',
  color: '#26323d',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 7,
  padding: '0 11px',
  fontSize: 13,
  fontWeight: 650,
  touchAction: 'manipulation',
  WebkitTapHighlightColor: 'transparent',
};
const Svg = ({ children }: { children: React.ReactNode }) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    {children}
  </svg>
);

const MOBILE_MIN_ZOOM = 13;
const MOBILE_CAMPUS_PADDING = { top: 88, right: 24, bottom: 252, left: 24 };

function isMobileMapViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;
}

function minimumZoomForViewport(): number {
  return isMobileMapViewport() ? MOBILE_MIN_ZOOM : MIN_ZOOM;
}

function fitMobileCampus(map: maplibregl.Map, duration = 0): void {
  // First fit the complete campus without the strict desktop boundary.
  map.setMaxBounds(null);

  // After fitting, allow a small amount of mobile panning around the
  // visible home area, while preventing unrestricted travel across the map.
  map.once('moveend', () => {
    const visible = map.getBounds();
    const longitudeBuffer = (visible.getEast() - visible.getWest()) * 0.12;
    const latitudeBuffer = (visible.getNorth() - visible.getSouth()) * 0.12;

    map.setMaxBounds([
      [visible.getWest() - longitudeBuffer, visible.getSouth() - latitudeBuffer],
      [visible.getEast() + longitudeBuffer, visible.getNorth() + latitudeBuffer],
    ]);
  });

  map.fitBounds(CAMPUS_BOUNDS, {
    padding: MOBILE_CAMPUS_PADDING,
    maxZoom: HOME_ZOOM,
    duration,
    essential: true,
  });
}

function cameraPitchForZoom(zoom: number): number {
  const t = Math.max(0, Math.min(1, (zoom - HOME_ZOOM) / (MAX_ZOOM_3D - HOME_ZOOM)));
  const eased = t * t * (3 - 2 * t);
  return HOME_PITCH * (1 - eased);
}

function accuracyPolygon(point: [number, number], radiusMeters: number) {
  const earthRadius = 6378137;
  const [lng, lat] = point;
  const lat1 = lat * Math.PI / 180;
  const lon1 = lng * Math.PI / 180;
  const angular = Math.max(1, radiusMeters) / earthRadius;
  const ring: [number, number][] = [];
  for (let i = 0; i <= 64; i += 1) {
    const bearing = i * 2 * Math.PI / 64;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing));
    const lon2 = lon1 + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1), Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2));
    ring.push([lon2 * 180 / Math.PI, lat2 * 180 / Math.PI]);
  }
  return {
    type: 'Feature' as const,
    properties: { kind: 'accuracy' },
    geometry: { type: 'Polygon' as const, coordinates: [ring] },
  };
}

/** Use map-native GeoJSON layers rather than a DOM marker. These layers are
 * rendered with the map surface, so the user dot and accuracy ring stay aligned
 * with the terrain in 3D instead of floating at sea-level altitude.
 */
function drawAccuracyArea(map: maplibregl.Map, point: [number, number], accuracyMeters: number) {
  const data = {
    type: 'FeatureCollection' as const,
    features: [
      accuracyPolygon(point, accuracyMeters),
      {
        type: 'Feature' as const,
        properties: { kind: 'position' },
        geometry: { type: 'Point' as const, coordinates: point },
      },
    ],
  };
  const existing = map.getSource('user-location') as maplibregl.GeoJSONSource | undefined;
  if (existing) {
    existing.setData(data);
    return;
  }
  map.addSource('user-location', { type: 'geojson', data });
  map.addLayer({
    id: 'user-accuracy-fill', type: 'fill', source: 'user-location',
    filter: ['==', ['get', 'kind'], 'accuracy'],
    paint: { 'fill-color': '#2878e5', 'fill-opacity': 0.14 },
  });
  map.addLayer({
    id: 'user-accuracy-outline', type: 'line', source: 'user-location',
    filter: ['==', ['get', 'kind'], 'accuracy'],
    paint: { 'line-color': '#2878e5', 'line-width': 1.5, 'line-opacity': 0.8 },
  });
  map.addLayer({
    id: 'user-location-dot', type: 'circle', source: 'user-location',
    filter: ['==', ['get', 'kind'], 'position'],
    paint: {
      'circle-radius': 8,
      'circle-color': '#2878e5',
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 3,
      'circle-opacity': 1,
    },
  });
}

/** A manually placed pin is intentionally shown without a GPS accuracy ring. */
function drawManualPoint(map: maplibregl.Map, point: [number, number]) {
  const data = {
    type: 'FeatureCollection' as const,
    features: [{
      type: 'Feature' as const,
      properties: { kind: 'position' },
      geometry: { type: 'Point' as const, coordinates: point },
    }],
  };
  if (map.getLayer('user-accuracy-outline')) map.removeLayer('user-accuracy-outline');
  if (map.getLayer('user-accuracy-fill')) map.removeLayer('user-accuracy-fill');
  const existing = map.getSource('user-location') as maplibregl.GeoJSONSource | undefined;
  if (existing) existing.setData(data);
  else map.addSource('user-location', { type: 'geojson', data });
  if (!map.getLayer('user-location-dot')) {
    map.addLayer({
      id: 'user-location-dot', type: 'circle', source: 'user-location',
      filter: ['==', ['get', 'kind'], 'position'],
      paint: {
        'circle-radius': 8,
        'circle-color': '#2878e5',
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 3,
        'circle-opacity': 1,
      },
    });
  }
}

export default function CampusSatelliteMap({
  style,
  onMapReady,
  tileUrl,
  terrainTileUrl = TERRAIN_TILE_URL,
  showControls = true,
  onActionsReady,
  placePins = [],
  privatePlacePins = [],
  draftPin = null,
  mapClickEnabled = false,
  onMapClick,
  onPlacePinClick,
}: CampusSatelliteMapProps) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const zoomTargetRef = useRef<number | null>(null);
  const terrainFailedRef = useRef(false);
  const is3DRef = useRef(false);
  const locationWatchRef = useRef<number | null>(null);
  const locationTimerRef = useRef<number | null>(null);
  const manualModeRef = useRef(false);
  const readyCb = useRef(onMapReady);
  const actionsCb = useRef(onActionsReady);
  const placePinsRef = useRef(placePins);
  const privatePlacePinsRef = useRef(privatePlacePins);
  const draftPinRef = useRef(draftPin);
  const mapClickEnabledRef = useRef(mapClickEnabled);
  const mapClickCb = useRef(onMapClick);
  const placePinClickCb = useRef(onPlacePinClick);
  const actionHandlersRef = useRef<CampusSatelliteMapActions>({
    zoomIn: () => undefined,
    zoomOut: () => undefined,
    recenter: () => undefined,
    locateMe: () => undefined,
    toggle3D: () => undefined,
  });
  // Keep one stable object for the surrounding UI. Its handlers always call
  // the latest closures, so zoom limits and 2D/3D state cannot become stale.
  const actionsRef = useRef<CampusSatelliteMapActions>({
    zoomIn: () => actionHandlersRef.current.zoomIn(),
    zoomOut: () => actionHandlersRef.current.zoomOut(),
    recenter: () => actionHandlersRef.current.recenter(),
    locateMe: () => actionHandlersRef.current.locateMe(),
    toggle3D: () => actionHandlersRef.current.toggle3D(),
  });
  const [is3D, setIs3D] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [canSetManualLocation, setCanSetManualLocation] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [message, setMessage] = useState('');
  readyCb.current = onMapReady;
  actionsCb.current = onActionsReady;
  placePinsRef.current = placePins;
  privatePlacePinsRef.current = privatePlacePins;
  draftPinRef.current = draftPin;
  mapClickEnabledRef.current = mapClickEnabled;
  mapClickCb.current = onMapClick;
  placePinClickCb.current = onPlacePinClick;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const toCollection = (items: Array<{ id: string; name: string; longitude: number; latitude: number }>) => ({
      type: 'FeatureCollection' as const,
      features: items.filter((item) => Number.isFinite(item.longitude) && Number.isFinite(item.latitude))
        .map((item) => ({ type: 'Feature' as const, properties: { id: item.id, name: item.name }, geometry: { type: 'Point' as const, coordinates: [item.longitude, item.latitude] } })),
    });
    const publicSource = map.getSource('campus-place-pins') as maplibregl.GeoJSONSource | undefined;
    const privateSource = map.getSource('campus-private-pins') as maplibregl.GeoJSONSource | undefined;
    const draftSource = map.getSource('campus-draft-pin') as maplibregl.GeoJSONSource | undefined;
    publicSource?.setData(toCollection(placePins));
    privateSource?.setData(toCollection(privatePlacePins));
    draftSource?.setData({ type: 'FeatureCollection', features: draftPin ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [draftPin.longitude, draftPin.latitude] } }] : [] });
    host.current && (host.current.style.cursor = mapClickEnabled ? 'crosshair' : '');
  }, [placePins, privatePlacePins, draftPin, mapClickEnabled]);

  useEffect(() => {
    if (!host.current) return;

    // MapLibre GL JS v6 ships its worker as a separate ES module. Bundlers
    // move the main library into the application bundle, so point MapLibre
    // at the matching worker and shared chunk copied beside the app entry.
    maplibregl.setWorkerUrl(new URL('/maplibre-gl-worker.mjs', window.location.origin).toString());

    const map = new maplibregl.Map({
      container: host.current,
      style: buildSatelliteStyle(tileUrl, terrainTileUrl),
      center: HOME_CENTER,
      zoom: HOME_ZOOM,
      minZoom: minimumZoomForViewport(),
      maxZoom: MAX_ZOOM_2D,
      maxBounds: CAMPUS_BOUNDS,
      pitch: 0,
      bearing: 0,
      maxPitch: 60,
      renderWorldCopies: false,
      attributionControl: false,
      pitchWithRotate: true,
      dragRotate: true,
      scrollZoom: true,
      fadeDuration: 0,
    });

    // Keep rapid zoom-button clicks synchronized with the final zoom target.
    zoomTargetRef.current = map.getZoom();
    map.on('zoomend', () => {
      zoomTargetRef.current = map.getZoom();
    });

    // Natural mobile gestures: one finger pans; two fingers pinch, rotate and tilt.
    map.touchZoomRotate.enableRotation();
    map.touchPitch.enable();
    // MapLibre's default wheel zoom follows the cursor; tune only its speed.
    map.scrollZoom.setWheelZoomRate(1 / 600);
    map.scrollZoom.setZoomRate(1 / 80);
    // Keep the 3D camera useful at wide views, but flatten it progressively
    // as users zoom close so roofs and roads become legible from overhead.
    map.on('zoom', () => {
      if (!is3DRef.current) return;
      const targetPitch = cameraPitchForZoom(map.getZoom());
      if (Math.abs(map.getPitch() - targetPitch) > 0.35) map.setPitch(targetPitch);
    });
    // Keep imagery credits permanently visible beside the map scale.
    map.addControl(new maplibregl.AttributionControl({ compact: false }), 'bottom-left');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');
    mapRef.current = map;
    terrainFailedRef.current = false;
    manualModeRef.current = false;
    map.on('click', (event) => {
      if (manualModeRef.current) {
        manualModeRef.current = false;
        setManualMode(false);
        setCanSetManualLocation(false);
        map.getCanvas().style.cursor = '';
        const point: [number, number] = [event.lngLat.lng, event.lngLat.lat];
        drawManualPoint(map, point);
        map.setMaxBounds(null);
        const maxZoom = map.getMaxZoom() ?? MAX_ZOOM_3D;
        map.flyTo({ center: point, zoom: Math.min(17.5, maxZoom), pitch: map.getPitch(), bearing: map.getBearing(), duration: 900, essential: true });
        setMessage('Manual pin placed where you tapped. This is not a GPS reading.');
        return;
      }
      const hitLayers = ['campus-place-pin-hit', 'campus-private-pin-hit'].filter((layerId) => Boolean(map.getLayer(layerId)));
      const hit = hitLayers.length ? map.queryRenderedFeatures(event.point, { layers: hitLayers })[0] : undefined;
      const hitId = hit?.properties?.id;
      if (typeof hitId === 'string' && hitId) {
        placePinClickCb.current?.(hitId);
        return;
      }
      if (mapClickEnabledRef.current) {
        mapClickCb.current?.(event.lngLat.lng, event.lngLat.lat);
      }
    });

    map.on('mousemove', (event) => {
      const hitLayers = ['campus-place-pin-hit', 'campus-private-pin-hit'].filter((layerId) => Boolean(map.getLayer(layerId)));
      const hit = hitLayers.length ? map.queryRenderedFeatures(event.point, { layers: hitLayers }).length > 0 : false;
      map.getCanvas().style.cursor = mapClickEnabledRef.current ? 'crosshair' : hit ? 'pointer' : '';
    });

    map.once('load', () => {
      // Keep the default basemap flat. The optional 3D button changes camera
      // pitch only; incomplete DEM tiles previously created large warped gaps.
      map.setLayoutProperty('satellite-2d', 'visibility', 'visible');
      map.setLayoutProperty('satellite-3d', 'visibility', 'none');
      const featureCollection = (items: Array<{ id: string; name: string; longitude: number; latitude: number }>) => ({
        type: 'FeatureCollection' as const,
        features: items.filter((item) => Number.isFinite(item.longitude) && Number.isFinite(item.latitude))
          .map((item) => ({ type: 'Feature' as const, properties: { id: item.id, name: item.name }, geometry: { type: 'Point' as const, coordinates: [item.longitude, item.latitude] } })),
      });
      map.addSource('campus-place-pins', { type: 'geojson', data: featureCollection(placePinsRef.current) });
      map.addLayer({ id: 'campus-place-pin-hit', type: 'circle', source: 'campus-place-pins', paint: { 'circle-radius': 17, 'circle-color': '#32CD32', 'circle-opacity': 0.01 } });
      map.addLayer({ id: 'campus-place-pin', type: 'circle', source: 'campus-place-pins', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 5, 19, 9], 'circle-color': '#32CD32', 'circle-stroke-color': '#00000E', 'circle-stroke-width': 2.5 } });
      map.addLayer({ id: 'campus-place-pin-label', type: 'symbol', source: 'campus-place-pins', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-offset': [0, 1.35], 'text-anchor': 'top', 'text-max-width': 14 }, paint: { 'text-color': '#E1EBC8', 'text-halo-color': '#00000E', 'text-halo-width': 1.5 } });
      map.addSource('campus-private-pins', { type: 'geojson', data: featureCollection(privatePlacePinsRef.current) });
      map.addLayer({ id: 'campus-private-pin-hit', type: 'circle', source: 'campus-private-pins', paint: { 'circle-radius': 17, 'circle-color': '#E1EBC8', 'circle-opacity': 0.01 } });
      map.addLayer({ id: 'campus-private-pin', type: 'circle', source: 'campus-private-pins', paint: { 'circle-radius': 8, 'circle-color': '#E1EBC8', 'circle-stroke-color': '#32CD32', 'circle-stroke-width': 3 } });
      map.addSource('campus-draft-pin', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'campus-draft-pin-halo', type: 'circle', source: 'campus-draft-pin', paint: { 'circle-radius': 18, 'circle-color': '#32CD32', 'circle-opacity': 0.25 } });
      map.addLayer({ id: 'campus-draft-pin-dot', type: 'circle', source: 'campus-draft-pin', paint: { 'circle-radius': 8, 'circle-color': '#32CD32', 'circle-stroke-color': '#00000E', 'circle-stroke-width': 3 } });
      const draft = draftPinRef.current;
      if (draft) (map.getSource('campus-draft-pin') as maplibregl.GeoJSONSource).setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [draft.longitude, draft.latitude] } }] });
      readyCb.current?.(map);
      actionsCb.current?.(actionsRef.current);
      map.resize();
      if (isMobileMapViewport()) {
        fitMobileCampus(map);
        zoomTargetRef.current = map.getZoom();
      }
    });

    let imageryWarningShown = false;
    let terrainWarningShown = false;
    map.on('error', (event) => {
      const sourceId = (event as typeof event & { sourceId?: string }).sourceId;
      if ((sourceId === 'imagery-2d' || sourceId === 'imagery-3d') && !imageryWarningShown) {
        imageryWarningShown = true;
        setMessage('Satellite imagery could not load. Check your connection or Esri tile availability.');
      } else if (sourceId === 'terrain-dem' && !terrainWarningShown) {
        terrainWarningShown = true;
        terrainFailedRef.current = true;
        // Keep the tilted 3D camera but remove a broken elevation mesh so DEM
        // gaps cannot appear as large blank patches over the satellite photo.
        map.setTerrain(null);
        setMessage('Elevation tiles are incomplete here. The 3D camera stays tilted, but terrain relief is temporarily disabled to avoid blank patches.');
      }
    });

    let wasMobileViewport = isMobileMapViewport();
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
        map.resize();
        const isMobile = isMobileMapViewport();
        if (isMobile !== wasMobileViewport) {
          wasMobileViewport = isMobile;
          map.setMinZoom(isMobile ? MOBILE_MIN_ZOOM : MIN_ZOOM);
          if (isMobile && !is3DRef.current && map.isStyleLoaded()) {
            fitMobileCampus(map, 250);
          } else if (!isMobile) {
            // Restore the original strict campus boundary when returning
            // from the mobile viewport to desktop.
            map.setMaxBounds(CAMPUS_BOUNDS);
          }
        }
      })
      : null;
    if (resizeObserver && host.current) resizeObserver.observe(host.current);
    return () => {
      resizeObserver?.disconnect();
      if (locationWatchRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatchRef.current);
      if (locationTimerRef.current !== null) window.clearTimeout(locationTimerRef.current);
      locationWatchRef.current = null;
      locationTimerRef.current = null;
      manualModeRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [tileUrl, terrainTileUrl]);

  const zoomBy = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    const currentTarget = zoomTargetRef.current ?? map.getZoom();
    const targetZoom = Math.min(
      is3D ? MAX_ZOOM_3D : MAX_ZOOM_2D,
      Math.max(map.getMinZoom() ?? minimumZoomForViewport(), currentTarget + delta)
    );
    map.easeTo({
      zoom: targetZoom,
      around: map.getCenter(),
      duration: 360,
      essential: true,
    });
    zoomTargetRef.current = targetZoom;
  }, [is3D]);

  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMaxBounds(CAMPUS_BOUNDS);
    map.setMinZoom(minimumZoomForViewport());
    map.setMaxZoom(MAX_ZOOM_2D);
    if (map.getLayer('user-location-dot')) map.removeLayer('user-location-dot');
    if (map.getLayer('user-accuracy-outline')) map.removeLayer('user-accuracy-outline');
    if (map.getLayer('user-accuracy-fill')) map.removeLayer('user-accuracy-fill');
    if (map.getSource('user-location')) map.removeSource('user-location');
    if (locationWatchRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatchRef.current);
    if (locationTimerRef.current !== null) window.clearTimeout(locationTimerRef.current);
    locationWatchRef.current = null;
    locationTimerRef.current = null;
    setLocationBusy(false);
    manualModeRef.current = false;
    setManualMode(false);
    setCanSetManualLocation(false);
    is3DRef.current = false;
    setIs3D(false);
    map.setLayoutProperty('satellite-2d', 'visibility', 'visible');
    map.setLayoutProperty('satellite-3d', 'visibility', 'none');
    map.setTerrain(null);
    if (isMobileMapViewport()) {
      fitMobileCampus(map, 850);
    } else {
      map.flyTo({
        center: HOME_CENTER,
        zoom: HOME_ZOOM,
        pitch: 0,
        bearing: 0,
        duration: 850,
        essential: true,
      });
    }
  }, []);

  const toggle3D = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const next = !is3D;
    is3DRef.current = next;
    setIs3D(next);
    map.setMaxZoom(next ? MAX_ZOOM_3D : MAX_ZOOM_2D);
    map.setLayoutProperty('satellite-3d', 'visibility', next ? 'visible' : 'none');
    map.setLayoutProperty('satellite-2d', 'visibility', next ? 'none' : 'visible');
    // Keep the base map flat in both modes; tilting the camera is enough for
    // a 3D perspective and avoids broken terrain meshes over this campus.
    map.setTerrain(null);
    map.easeTo({
      pitch: next ? cameraPitchForZoom(map.getZoom()) : 0,
      bearing: next ? HOME_BEARING : 0,
      duration: 700,
      essential: true,
    });
  }, [is3D]);

  const locateMe = useCallback(() => {
    const map = mapRef.current;
    if (!map || locationBusy) return;
    if (!navigator.geolocation) {
      setCanSetManualLocation(true);
      setMessage('Location is not supported by this browser. You can place a manual pin on the map instead.');
      return;
    }

    const FAST_FIX_METERS = 25;
    const ACCEPTABLE_FIX_METERS = 35;
    const REQUIRED_STABLE_FIXES = 3;
    const MINIMUM_STABLE_TIME_MS = 8000;
    const WAIT_FOR_GPS_MS = 35000;
    manualModeRef.current = false;
    setManualMode(false);
    setCanSetManualLocation(false);
    setLocationBusy(true);
    // Clear a previous location result before retrying so a failed request
    // cannot leave an old blue dot that looks like the current position.
    if (map.getLayer('user-location-dot')) map.removeLayer('user-location-dot');
    if (map.getLayer('user-accuracy-outline')) map.removeLayer('user-accuracy-outline');
    if (map.getLayer('user-accuracy-fill')) map.removeLayer('user-accuracy-fill');
    if (map.getSource('user-location')) map.removeSource('user-location');
    setMessage('Waiting for a precise device location. Keep the page open…');
    let lastStableCandidate: GeolocationPosition | null = null;
    let stableFixCount = 0;
    const startedAt = Date.now();
    let finished = false;
    const distanceMeters = (a: GeolocationPosition, b: GeolocationPosition) => {
      const radians = (value: number) => value * Math.PI / 180;
      const dLat = radians(b.coords.latitude - a.coords.latitude);
      const dLon = radians(b.coords.longitude - a.coords.longitude);
      const lat1 = radians(a.coords.latitude);
      const lat2 = radians(b.coords.latitude);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
      return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    };

    const cleanupWatch = () => {
      if (locationWatchRef.current !== null) navigator.geolocation.clearWatch(locationWatchRef.current);
      if (locationTimerRef.current !== null) window.clearTimeout(locationTimerRef.current);
      locationWatchRef.current = null;
      locationTimerRef.current = null;
    };
    const finish = (position: GeolocationPosition | null, errorCode?: number) => {
      if (finished) return;
      finished = true;
      cleanupWatch();
      setLocationBusy(false);

      if (!position) {
        setCanSetManualLocation(true);
        const messages: Record<number, string> = {
          1: 'Location permission was denied. Allow location access for this site in Chrome settings.',
          2: 'Your device could not determine a position. Turn on device location services and try again.',
          3: 'The device did not produce a stable, accurate GPS fix. A desktop may only know an approximate network location. Try a phone with precise location enabled, preferably outdoors.',
        };
        setMessage(messages[errorCode || 3] || 'Could not find your location. Please try again.');
        return;
      }

      const lat = Number(position.coords.latitude);
      const lng = Number(position.coords.longitude);
      const accuracy = Number(position.coords.accuracy);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || !Number.isFinite(accuracy) || accuracy <= 0) {
        setCanSetManualLocation(true);
        setMessage('The device returned invalid location coordinates. You can place a manual pin on the map instead.');
        return;
      }
      if (accuracy > ACCEPTABLE_FIX_METERS) {
        setCanSetManualLocation(true);
        setMessage(`Your device only reported an approximate position (±${Math.round(accuracy)} m). I did not place a misleading blue dot. Enable precise location/GPS on your phone and retry, or place a manual pin on the map.`);
        return;
      }

      setCanSetManualLocation(false);
      manualModeRef.current = false;
      setManualMode(false);
      setCanSetManualLocation(true); // The user can correct a browser fix that is still misplaced.
      const point: [number, number] = [lng, lat];
      drawAccuracyArea(map, point, accuracy);
      // Location may be outside the campus envelope; release the campus-only
      // camera constraint until the user taps Campus to return.
      map.setMaxBounds(null);
      const targetZoom = accuracy > 35 ? 17.25 : 18;
      map.flyTo({
        center: point,
        zoom: Math.min(targetZoom, is3D ? MAX_ZOOM_3D : MAX_ZOOM_2D),
        pitch: is3D ? cameraPitchForZoom(Math.min(targetZoom, is3D ? MAX_ZOOM_3D : MAX_ZOOM_2D)) : 0,
        bearing: is3D ? HOME_BEARING : 0,
        duration: 1200,
        essential: true,
      });
      setMessage(`Location found within approximately ±${Math.round(accuracy)} m. The blue dot is the device-reported position; the blue circle shows its uncertainty area.`);
    };

    try {
      locationWatchRef.current = navigator.geolocation.watchPosition((position) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 || !Number.isFinite(accuracy) || accuracy <= 0) return;
        if (accuracy <= ACCEPTABLE_FIX_METERS) {
          if (lastStableCandidate && distanceMeters(lastStableCandidate, position) <= Math.max(18, Math.min(35, accuracy + lastStableCandidate.coords.accuracy))) stableFixCount += 1;
          else stableFixCount = 1;
          lastStableCandidate = position;
          if (accuracy <= FAST_FIX_METERS && stableFixCount >= REQUIRED_STABLE_FIXES && Date.now() - startedAt >= MINIMUM_STABLE_TIME_MS) finish(position);
        } else {
          stableFixCount = 0;
          lastStableCandidate = null;
        }
      }, (error) => {
        if (error.code === 1) finish(null, error.code);
        // Other errors can be transient while the browser tries GPS/Wi-Fi.
        // Keep the timer running and use a valid earlier reading if one exists.
      }, { enableHighAccuracy: true, timeout: WAIT_FOR_GPS_MS, maximumAge: 0 });
      locationTimerRef.current = window.setTimeout(() => {
        const finalCandidate = lastStableCandidate;
        const recentStableFix = finalCandidate !== null && Date.now() - finalCandidate.timestamp <= 12000;
        if (recentStableFix && finalCandidate.coords.accuracy <= ACCEPTABLE_FIX_METERS && stableFixCount >= 2) finish(finalCandidate);
        else finish(null, 3);
      }, WAIT_FOR_GPS_MS);
    } catch {
      finish(null, 2);
    }
  }, [is3D, locationBusy]);

  // Keep the map's behavior in one place while allowing the app shell to
  // render controls that match the ARID design system.
  actionHandlersRef.current = {
    zoomIn: () => zoomBy(0.5),
    zoomOut: () => zoomBy(-0.5),
    recenter,
    locateMe,
    toggle3D,
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: 240, overflow: 'hidden', ...style }}>
      <div ref={host} style={{ position: 'absolute', inset: 0, touchAction: 'pan-x pan-y' }} />
      {message && (
        <div role="status" aria-live="polite" style={{ position: 'absolute', top: 'max(10px, env(safe-area-inset-top))', left: 10, right: 76, zIndex: 4, padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,.97)', boxShadow: '0 4px 18px rgba(0,0,0,.18)', color: '#26323d', fontSize: 12, lineHeight: 1.4 }}>
          {message}
          <button type="button" onClick={() => setMessage('')} aria-label="Dismiss message" style={{ float: 'right', minWidth: 24, minHeight: 24, padding: 0 }}>×</button>
          {canSetManualLocation && (
            <button
              type="button"
              onClick={() => {
                const next = !manualMode;
                manualModeRef.current = next;
                setManualMode(next);
                const map = mapRef.current;
                if (map) map.getCanvas().style.cursor = next ? 'crosshair' : '';
                setMessage(next ? 'Tap your actual position on the map to place a manual pin. This is not GPS.' : 'Manual pin placement cancelled.');
              }}
              style={{ display: 'block', marginTop: 8, minHeight: 34, padding: '0 12px', borderRadius: 8, border: 0, background: '#e8f1ff', color: '#1558a6', fontSize: 12, fontWeight: 650 }}
            >
              {manualMode ? 'Cancel manual pin' : 'Set location on map'}
            </button>
          )}
        </div>
      )}
      {showControls && <div style={{ position: 'absolute', right: 'max(10px, env(safe-area-inset-right))', bottom: 'max(18px, calc(env(safe-area-inset-bottom) + 14px))', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 9, zIndex: 3 }}>
        <div style={panel}>
          <button type="button" style={{ ...btn, minWidth: 58, color: '#1558a6' }} onClick={toggle3D} aria-label={is3D ? 'Switch to 2D view' : 'Switch to 3D view'} title={is3D ? 'Switch to 2D' : 'Switch to 3D'}>{is3D ? '2D' : '3D'}</button>
        </div>
        <div style={panel}>
          <button type="button" style={btn} onClick={locateMe} disabled={locationBusy} aria-label="Where am I?" title="Find my location">
            <Svg><circle cx="12" cy="12" r="3.5" /><circle cx="12" cy="12" r="8" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" /></Svg>
            <span style={{ fontSize: 12 }}>{locationBusy ? 'Locating…' : 'My location'}</span>
          </button>
        </div>
        <div style={panel}>
          <button type="button" style={btn} onClick={recenter} aria-label="Return to campus" title="Return to campus">
            <Svg><path d="M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5M9.5 21v-7h5v7" /></Svg>
            <span style={{ fontSize: 12 }}>Campus</span>
          </button>
        </div>
        <div style={panel}>
          <button type="button" style={btn} onClick={() => zoomBy(0.5)} aria-label="Zoom in" title="Zoom in"><Svg><path d="M12 5v14M5 12h14" /></Svg></button>
          <div style={{ height: 1, background: 'rgba(20,30,40,.12)', margin: '0 9px' }} />
          <button type="button" style={btn} onClick={() => zoomBy(-0.5)} aria-label="Zoom out" title="Zoom out"><Svg><path d="M5 12h14" /></Svg></button>
        </div>
      </div>}
    </div>
  );
}
