import React, { useRef } from 'react';
import { Icon, type IconName } from './Icon';

interface BottomSheetProps {
  children: React.ReactNode;
  className?: string;
  expanded?: boolean;
  onHandleClick?: () => void;
  onDrag?: (direction: 'up' | 'down') => void;
  label?: string;
  handleIcon?: IconName;
}

/** Reusable draggable sheet handle shared by Explore, Search and Details. */
export function BottomSheet({
  children,
  className = '',
  expanded = false,
  onHandleClick,
  onDrag,
  label = 'Expand panel',
  handleIcon,
}: BottomSheetProps) {
  const startY = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const movedEnough = useRef(false);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    startY.current = event.clientY;
    suppressClick.current = false;
    movedEnough.current = false;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional on older browsers. */ }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (startY.current === null) return;
    if (Math.abs(startY.current - event.clientY) >= 8) movedEnough.current = true;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (startY.current === null) return;
    const delta = startY.current - event.clientY;
    startY.current = null;
    if (Math.abs(delta) >= 26) {
      suppressClick.current = true;
      onDrag?.(delta > 0 ? 'up' : 'down');
    } else if (movedEnough.current) {
      suppressClick.current = true;
    }
    movedEnough.current = false;
  };

  const handleClick = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    onHandleClick?.();
  };

  return (
    <section className={`arid-bottom-sheet${expanded ? ' is-expanded' : ''} ${className}`.trim()} aria-label="Campus information panel">
      <button
        className="arid-bottom-sheet__handle"
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { startY.current = null; movedEnough.current = false; }}
        onClick={handleClick}
        aria-label={label}
        aria-expanded={expanded}
      >
        {handleIcon ? <Icon name={handleIcon} size={24} className="arid-bottom-sheet__handle-icon" /> : <span />}
      </button>
      {children}
    </section>
  );
}
