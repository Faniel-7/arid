import React from 'react';
import { Icon, type IconName } from '../ui/Icon';
import type { CampusPlace } from '../../types/place';

function getIcon(place: CampusPlace): IconName {
  if (place.category === 'office') return 'briefcase';
  if (place.category === 'facility') return 'grid';
  if (place.category === 'department') return 'building';
  if (place.category === 'service') return 'users';
  return place.id.includes('library') ? 'library' : 'building-2';
}

interface PlaceCardProps {
  place: CampusPlace;
  selected?: boolean;
  onClick: (place: CampusPlace) => void;
  onRemove?: (place: CampusPlace) => void;
}

export function PlaceCard({ place, selected = false, onClick, onRemove }: PlaceCardProps) {
  const card = (
    <button
      type="button"
      className={`arid-place-card${selected ? ' is-selected' : ''}`}
      onClick={() => onClick(place)}
    >
      <span className="arid-place-card__icon"><Icon name={getIcon(place)} size={23} /></span>
      <span className="arid-place-card__copy">
        <strong>{place.name}</strong>
        <small>{place.subtitle}</small>
      </span>
      <Icon name="chevron-right" size={20} className="arid-place-card__chevron" />
    </button>
  );

  if (!onRemove) return card;

  return (
    <div className="arid-place-card-row">
      {card}
      <button
        type="button"
        className="arid-place-card__remove"
        onClick={() => onRemove(place)}
        aria-label={`Remove ${place.name} from saved places`}
        title="Remove saved place"
      >
        <Icon name="bookmark-minus" size={19} />
      </button>
    </div>
  );
}
