import React from 'react';
import { Icon, type IconName } from './Icon';
import type { MainTab } from '../../types/place';

const items: { id: MainTab; label: string; icon: IconName }[] = [
  { id: 'map', label: 'Map', icon: 'pin' },
  { id: 'saved', label: 'Saved', icon: 'heart' },
  { id: 'directions', label: 'Directions', icon: 'navigation' },
  { id: 'more', label: 'More', icon: 'more' },
];

interface BottomNavigationProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
}

export function BottomNavigation({ activeTab, onChange }: BottomNavigationProps) {
  return (
    <nav className="arid-bottom-nav" aria-label="Main navigation">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`arid-bottom-nav__item${activeTab === item.id ? ' is-active' : ''}`}
          aria-current={activeTab === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <Icon name={item.icon} size={26} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
