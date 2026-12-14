import type { StyleSpecification } from 'maplibre-gl';

/** [longitude, latitude] */
export type LngLat = [number, number];

// Centre retained from the original Endayesus / Arid campus map.
export const MEKELLE_CITY_CENTER: LngLat = [39.4753, 13.4967];
export const ENDAYESUS_CAMPUS: LngLat = [39.48389, 13.47628];
export const HOME_CENTER: LngLat = ENDAYESUS_CAMPUS;

/**
 * Approximate campus navigation envelope matched to the supplied reference:
 * south edge near the asphalt road, north edge near the end of Endayesus.
 * This is a camera/panning limit, not a surveyed cadastral boundary.
 */
export const CAMPUS_BOUNDS: [[number, number], [number, number]] = [
  [39.4770, 13.4708], // south-west [west, south]
  [39.4910, 13.4816], // north-east [east, north]
];

/** Phone-first opening view: campus stays framed without starting too close. */
export const HOME_ZOOM = 16.65;
export const MIN_ZOOM = 15.5;

/** Esri's World Imagery tile source provides native tiles through level 19. */
export const SOURCE_MAX_TILE_LEVEL = 19;
/** Both modes now use the same imagery ceiling to avoid a softer 3D-only layer. */
export const SOURCE_MAX_TILE_LEVEL_3D = SOURCE_MAX_TILE_LEVEL;
/**
 * Allow one controlled overzoom level beyond native imagery. This is a camera
 * scale for close inspection, not a claim of extra image detail.
 */
export const MAX_ZOOM_2D = 20;
export const MAX_ZOOM_3D = 20;
export const MAX_ZOOM = MAX_ZOOM_2D;

/** Camera starts with a natural tilted perspective and flattens near close-up. */
export const HOME_PITCH = 44;
export const HOME_BEARING = -7;
export const TERRAIN_EXAGGERATION = 1.0;

/** Optional ArcGIS API key. Empty uses the public Esri World Imagery endpoint. */
export const ESRI_API_KEY = '';
const IMAGE_TILE_URL = ESRI_API_KEY
  ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${ESRI_API_KEY}`
  : 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/** Public global bare-earth terrain tiles (Terrarium encoding). */
export const TERRAIN_TILE_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const ATTRIBUTION =
  'Imagery: <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community';

export const TERRAIN_ATTRIBUTION =
  'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">AWS Terrain Tiles / Mapzen</a> (see data-source credits)';

export function buildSatelliteStyle(
  tileUrl: string = IMAGE_TILE_URL,
  terrainTileUrl: string = TERRAIN_TILE_URL,
): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      // Both modes use the same level-19 imagery. The 3D layer must not have
      // a lower detail ceiling than 2D, or it looks visibly softer when toggled.
      'imagery-3d': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        minzoom: 0,
        maxzoom: SOURCE_MAX_TILE_LEVEL_3D,
        attribution: ATTRIBUTION,
      },
      // 2D uses the same native level-19 detail ceiling as the 3D layer.
      'imagery-2d': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        minzoom: 0,
        maxzoom: SOURCE_MAX_TILE_LEVEL,
        attribution: ATTRIBUTION,
      },
      'terrain-dem': {
        type: 'raster-dem',
        tiles: [terrainTileUrl],
        tileSize: 256,
        minzoom: 0,
        maxzoom: 15,
        encoding: 'terrarium',
        attribution: TERRAIN_ATTRIBUTION,
      },
    },
    layers: [
      {
        id: 'satellite-2d',
        type: 'raster',
        source: 'imagery-2d',
        layout: { visibility: 'visible' },
        paint: {
          'raster-fade-duration': 0,
          'raster-resampling': 'linear',
          'raster-opacity': 1,
          'raster-contrast': 0.06,
          'raster-saturation': 0.04,
        },
      },
      {
        id: 'satellite-3d',
        type: 'raster',
        source: 'imagery-3d',
        layout: { visibility: 'none' },
        paint: {
          'raster-fade-duration': 0,
          'raster-resampling': 'linear',
          'raster-opacity': 1,
          'raster-contrast': 0.06,
          'raster-saturation': 0.04,
        },
      },
    ],
  };
}
