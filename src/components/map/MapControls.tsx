import React, { useState } from 'react';
import { IconButton } from '../ui/IconButton';
import { Icon } from '../ui/Icon';
import type { CampusSatelliteMapActions } from '../../CampusSatelliteMap.web';

interface MapControlsProps {
  actions: CampusSatelliteMapActions | null;
  hidden?: boolean;
  showPlacePins?: boolean;
  onTogglePlacePins?: () => void;
}

export function MapControls({ actions, hidden = false, showPlacePins = true, onTogglePlacePins }: MapControlsProps) {
  const [is3D, setIs3D] = useState(false);
  const toggle3D = () => {
    actions?.toggle3D();
    setIs3D((current) => !current);
  };

  return (
    <div className={`arid-map-controls${hidden ? ' is-hidden' : ''}`} aria-label="Map controls" aria-hidden={hidden}>
      <button type="button" className="arid-map-mode-control" onClick={toggle3D} aria-label={is3D ? 'Switch to 2D view' : 'Switch to 3D view'}>
        {is3D ? '2D' : '3D'}
      </button>
      <button type="button" className="arid-map-pins-control" onClick={onTogglePlacePins} aria-pressed={showPlacePins} aria-label={showPlacePins ? 'Hide public place pins on this map' : 'Show public place pins on this map'} title={showPlacePins ? 'Hide public place pins on this map' : 'Show public place pins on this map'}>
        <Icon name="pin" size={17}/>
        <span>{showPlacePins ? 'Pins on' : 'Pins off'}</span>
      </button>
      <IconButton icon="locate" size={24} label="Find my location" onClick={() => actions?.locateMe()} />
      <div className="arid-map-controls__zoom">
        <IconButton icon="plus" label="Zoom in" onClick={() => actions?.zoomIn()} />
        <span />
        <IconButton icon="minus" label="Zoom out" onClick={() => actions?.zoomOut()} />
      </div>
      <IconButton icon="compass" size={24} label="Return to campus" onClick={() => { actions?.recenter(); setIs3D(false); }} />
    </div>
  );
}
