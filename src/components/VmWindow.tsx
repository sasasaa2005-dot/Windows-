import React, { useRef } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { WindowState } from '../sim/types';

interface VmWindowProps {
  win: WindowState;
  isActive: boolean;
  icon: React.ReactNode;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onMove: (x: number, y: number) => void;
  children: React.ReactNode;
}

export const VmWindow: React.FC<VmWindowProps> = ({
  win,
  isActive,
  icon,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onMove,
  children,
}) => {
  const dragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  if (!win.isOpen || win.isMinimized) return null;

  const handlePointerDownTitle = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    onFocus();
    if (win.isMaximized) return;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: win.x,
      originY: win.y,
    };

    const handleMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const nx = Math.max(0, dragRef.current.originX + (ev.clientX - dragRef.current.startX));
      const ny = Math.max(0, dragRef.current.originY + (ev.clientY - dragRef.current.startY));
      onMove(nx, ny);
    };

    const handleUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const style: React.CSSProperties = win.isMaximized
    ? {
        left: 0,
        top: 0,
        width: '100%',
        height: '100%',
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        maxWidth: 'calc(100% - 12px)',
        maxHeight: 'calc(100% - 12px)',
        zIndex: win.zIndex,
      };

  const isTerminal = win.id === 'cmd';

  return (
    <section
      aria-label={win.title}
      onMouseDown={onFocus}
      style={style}
      className={`absolute flex flex-col overflow-hidden border transition-shadow max-md:!left-0 max-md:!top-0 max-md:!h-full max-md:!w-full max-md:!max-h-none max-md:!max-w-none max-md:rounded-none ${
        win.isMaximized ? 'rounded-none' : 'rounded-lg'
      } ${
        isTerminal
          ? 'border-slate-700 bg-[#0c1118] text-slate-100'
          : 'border-slate-300/90 bg-[#f8fafc] text-slate-900'
      } ${
        isActive
          ? 'shadow-[0_18px_45px_rgba(2,6,23,0.48)] ring-1 ring-sky-500/40'
          : 'shadow-[0_10px_28px_rgba(2,6,23,0.3)] opacity-95'
      }`}
    >
      {/* Windows Title Bar */}
      <div
        onPointerDown={handlePointerDownTitle}
        className={`flex h-9 shrink-0 items-center justify-between border-b px-3 select-none ${
          isTerminal
            ? 'border-slate-800 bg-[#141b26] text-slate-100'
            : isActive
              ? 'border-slate-200 bg-white text-slate-900'
              : 'border-slate-200 bg-slate-100 text-slate-600'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs font-semibold">
          <span className="shrink-0">{icon}</span>
          <span className="truncate">{win.title}</span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onMinimize}
            aria-label={`Свернуть окно «${win.title}»`}
            className={`flex h-7 w-8 items-center justify-center rounded transition-colors cursor-pointer ${
              isTerminal
                ? 'text-slate-300 hover:bg-slate-700/70'
                : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleMaximize}
            aria-label={
              win.isMaximized
                ? `Восстановить размер окна «${win.title}»`
                : `Развернуть окно «${win.title}»`
            }
            className={`flex h-7 w-8 items-center justify-center rounded transition-colors cursor-pointer ${
              isTerminal
                ? 'text-slate-300 hover:bg-slate-700/70'
                : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            {win.isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Закрыть окно «${win.title}»`}
            className="flex h-7 w-8 items-center justify-center rounded text-slate-500 transition-colors hover:bg-red-600 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </section>
  );
};
