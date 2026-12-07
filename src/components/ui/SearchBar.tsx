import React from 'react';
import { Icon } from './Icon';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  placeholder?: string;
  readOnly?: boolean;
  autoFocus?: boolean;
}

export function SearchBar({ value, onChange, onFocus, placeholder = 'Search buildings, offices...', readOnly = false, autoFocus = false }: SearchBarProps) {
  return (
    <label className="arid-search-bar">
      <Icon name="search" size={21} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        onFocus={onFocus}
        placeholder={placeholder}
        readOnly={readOnly}
        autoFocus={autoFocus}
        aria-label="Search campus places"
      />
    </label>
  );
}
