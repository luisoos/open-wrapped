import * as React from 'react';
import { cn } from './utils';

/* ------------------------------------------------------------------ */
/* ResizablePanelGroup                                                */
/* ------------------------------------------------------------------ */

interface ResizablePanelGroupProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

const ResizablePanelGroup = React.forwardRef<
  HTMLDivElement,
  ResizablePanelGroupProps
>(({ className, children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn('relative overflow-hidden', className)}
      {...props}
    >
      {children}
    </div>
  );
});
ResizablePanelGroup.displayName = 'ResizablePanelGroup';

/* ------------------------------------------------------------------ */
/* ResizablePanel                                                     */
/* ------------------------------------------------------------------ */

interface ResizablePanelProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

const ResizablePanel = React.forwardRef<
  HTMLDivElement,
  ResizablePanelProps
>(({ className, children, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn('relative min-w-0 overflow-hidden', className)}
      {...props}
    >
      {children}
    </div>
  );
});
ResizablePanel.displayName = 'ResizablePanel';

/* ------------------------------------------------------------------ */
/* ResizableHandle                                                    */
/* ------------------------------------------------------------------ */

interface ResizableHandleProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  onResizeStart?: () => void;
  onResizeMove?: (deltaX: number) => void;
  onResizeEnd?: () => void;
}

const ResizableHandle = React.forwardRef<
  HTMLDivElement,
  ResizableHandleProps
>(
  (
    {
      className,
      children,
      onResizeStart,
      onResizeMove,
      onResizeEnd,
      ...props
    },
    ref,
  ) => {
    const isResizingRef = React.useRef(false);
    const startX = React.useRef(0);
    const elRef = React.useRef<HTMLDivElement>(null);
    const handleRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        elRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref],
    );

    const onPointerDown = React.useCallback(
      (event: React.PointerEvent) => {
        event.preventDefault();
        event.stopPropagation();
        const el = elRef.current;
        if (!el) return;
        el.setPointerCapture(event.pointerId);
        isResizingRef.current = true;
        startX.current = event.clientX;
        onResizeStart?.();
      },
      [onResizeStart],
    );

    const onPointerMove = React.useCallback(
      (event: PointerEvent) => {
        if (!isResizingRef.current) return;
        event.preventDefault();
        onResizeMove?.(event.clientX - startX.current);
      },
      [onResizeMove],
    );

    const onPointerUp = React.useCallback(
      (event: PointerEvent) => {
        if (!isResizingRef.current) return;
        const el = elRef.current;
        if (el) el.releasePointerCapture(event.pointerId);
        isResizingRef.current = false;
        onResizeEnd?.();
      },
      [onResizeEnd],
    );

    React.useEffect(() => {
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
      return () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      };
    }, [onPointerMove, onPointerUp]);

    return (
      <div
        ref={handleRef}
        data-capture-hide="true"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize panel"
        onPointerDown={onPointerDown}
        className={cn(
          'absolute inset-y-0 z-20 cursor-ew-resize select-none touch-none w-1.5 transition-all duration-200',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);
ResizableHandle.displayName = 'ResizableHandle';

export { ResizablePanelGroup, ResizablePanel, ResizableHandle };
