import React from 'react';
import { Icon, type IconName } from './Icon';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  size?: number;
  tone?: 'light' | 'green' | 'transparent';
}

export function IconButton({ icon, label, size = 24, tone = 'light', className = '', ...props }: IconButtonProps) {
  return (
    <button
      {...props}
      type={props.type ?? 'button'}
      className={`arid-icon-button arid-icon-button--${tone} ${className}`.trim()}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
