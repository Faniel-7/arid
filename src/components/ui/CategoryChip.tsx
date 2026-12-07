import React from 'react';
import { Icon, type IconName } from './Icon';
import type { PlaceFilter } from '../../types/place';

interface CategoryChipProps {
  value: PlaceFilter;
  selected: boolean;
  onClick: (value: PlaceFilter) => void;
  label?: string;
  icon?: IconName;
}

export function CategoryChip({ value, selected, onClick, label, icon }: CategoryChipProps) {
  return (
    <button
      type="button"
      className={`arid-category-chip${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onClick(value)}
    >
      {icon && <Icon name={icon} size={21} />}
      {label ?? value}
    </button>
  );
}
