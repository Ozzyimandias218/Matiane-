import React, { useEffect, useRef, useState } from 'react';

// Shared module-level timestamp for tooltip skip delay:
// If another tooltip was open < 300ms ago, the next one opens immediately with 0ms delay.
let lastTooltipClosedAt = 0;

interface PixelTooltipProps {
  content: string;
  children: React.ReactElement;
  position?: 'top' | 'bottom';
  align?: 'center' | 'right';
}

export const PixelTooltip: React.FC<PixelTooltipProps> = ({
  content,
  children,
  position = 'bottom',
  align = 'center',
}) => {
  const [open, setOpen] = useState(false);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const touchHoldTimerRef = useRef<number | null>(null);
  const isTouchRef = useRef(false);

  const clearAllTimers = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (touchHoldTimerRef.current !== null) {
      window.clearTimeout(touchHoldTimerRef.current);
      touchHoldTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  const showNow = () => {
    clearAllTimers();
    setOpen(true);
  };

  const hideWithDelay = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (!open) return;
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
      lastTooltipClosedAt = Date.now();
    }, 100);
  };

  const handlePointerEnter = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') {
      isTouchRef.current = true;
      return;
    }
    isTouchRef.current = false;
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    const elapsedSinceLast = Date.now() - lastTooltipClosedAt;
    const delay = elapsedSinceLast < 300 ? 0 : 500;
    if (delay === 0) {
      showNow();
    } else {
      openTimerRef.current = window.setTimeout(showNow, delay);
    }
  };

  const handlePointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    hideWithDelay();
  };

  const handleTouchStart = () => {
    isTouchRef.current = true;
    clearAllTimers();
    touchHoldTimerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, 400);
  };

  const handleTouchEnd = () => {
    if (touchHoldTimerRef.current !== null) {
      window.clearTimeout(touchHoldTimerRef.current);
      touchHoldTimerRef.current = null;
    }
    if (open) {
      closeTimerRef.current = window.setTimeout(() => {
        setOpen(false);
        lastTooltipClosedAt = Date.now();
      }, 100);
    }
  };

  const alignClass = align === 'right' ? 'right-0' : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className="relative inline-flex items-center min-w-0 max-w-full"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          className={`pointer-events-none absolute ${alignClass} z-50 px-2.5 py-1 bg-[#17112b] border-2 border-[#0c0916] text-[11px] font-semibold text-[#f8f1e2] whitespace-nowrap shadow-[0_2px_0_#0c0916] ${
            position === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {content}
        </span>
      )}
    </span>
  );
};
