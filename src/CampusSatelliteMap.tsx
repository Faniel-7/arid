// Native fallback so shared imports type-check. Metro uses the .web.tsx file on web.
import React from 'react';
import { Text, View } from 'react-native';

export interface CampusSatelliteMapProps { style?: unknown; onMapReady?: (map: unknown) => void; tileUrl?: string }

export default function CampusSatelliteMap(_: CampusSatelliteMapProps) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>CampusSatelliteMap is web-only (MapLibre GL JS).</Text>
    </View>
  );
}
