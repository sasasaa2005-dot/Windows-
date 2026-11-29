import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cog,
  FileText,
  FolderOpen,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { calculateCpuUsage, getNetworkStatusSummary } from '../sim/actions';
import { AppId, VmState, WindowState } from '../sim/types';

interface TaskbarProps {
  vmState: VmState;
  windows: Record<AppId, WindowState>;
  activeWindowId: AppId | null;
  startMenuOpen: boolean;
  onToggleStartMenu: () => void;
  onLaunchApp: (appId: AppId) => void;
  onResetVm: () => void;
}

export const APP_CATALOG: {
  id: AppId;
  shortTitle: string;
  fullTitle: string;
  subtitle: string;
}[] = [
  {
    id: 'cmd',
    shortTitle: 'CMD',
    fullTitle: 'Командная строка',
    subtitle: 'cmd.exe · CLI-утилиты',
  },
  {
    id: 'taskmgr',
    shortTitle: 'Процессы',
    fullTitle: 'Диспетчер задач',
    subtitle: 'taskmgr.exe · ЦП и ОЗУ',
  },
  {
    id: 'services',
    shortTitle: 'Службы',
    fullTitle: 'Службы Windows',
    subtitle: 'services.msc · автозапуск',
  },
  {
    id: 'network',
    shortTitle: 'Сеть и FW',
    fullTitle: 'Сеть и Брандмауэр',
    subtitle: 'ncpa.cpl · wf.msc',
  },
  {
    id: 'users',
    shortTitle: 'Юзеры',
    fullTitle: 'Пользователи и группы',
    subtitle: 'lusrmgr.msc · доступ',
  },
  {
    id: 'explorer',
    shortTitle: 'Проводник',
    fullTitle: 'Проводник и NTFS',
    subtitle: 'explorer.exe · hosts · ACL',
  },
  {
    id: 'eventvwr',
    shortTitle: 'Журнал',
    fullTitle: 'Просмотр событий',
    subtitle: 'eventvwr.msc · логи ОС',
  },
];

export function renderAppIcon(appId: AppId, className = 'h-4 w-4') {
  switch (appId) {
    case 'cmd':
      return <Terminal className={`${className} text-sky-400`} aria-hidden="true" />;
    case 'taskmgr':
      return <Activity className={`${className} text-emerald-500`} aria-hidden="true" />;
    case 'services':
      return <Cog className={`${className} text-amber-500`} aria-hidden="true" />;
    case 'network':
      return <Network className={`${className} text-sky-500`} aria-hidden="true" />;
    case 'users':
      return <Users className={`${className} text-indigo-500`} aria-hidden="true" />;
    case 'explorer':
      return <FolderOpen className={`${className} text-amber-400`} aria-hidden="true" />;
    case 'eventvwr':
      return <FileText className={`${className} text-rose-500`} aria-hidden="true" />;
  }
}

export const Taskbar: React.FC<TaskbarProps> = ({
  vmState,
  windows,
  activeWindowId,
  startMenuOpen,
  onToggleStartMenu,
  onLaunchApp,
  onResetVm,
}) => {
  const cpu = calculateCpuUsage(vmState);
  const net = getNetworkStatusSummary(vmState);
  const [timeStr, setTimeStr] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setTimeStr(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative z-40 shrink-0">
      {/* Start Menu Popover */}
      {startMenuOpen && (
        <div
          role="dialog"
          aria-label="Меню Пуск"
          className="absolute bottom-12 left-2 z-50 w-80 rounded-xl border border-slate-700/90 bg-[#111827]/95 p-4 text-slate-100 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div>
              <p className="text-sm font-semibold text-white">{vmState.hostname}</p>
              <p className="text-xs text-slate-400">
                {vmState.currentUser} · Администратор
              </p>
            </div>
            <button
              type="button"
              onClick={onResetVm}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Сброс ВМ
            </button>
          </div>

          <p className="mb-2 text-xs font-medium text-slate-400">Инструменты администрирования</p>
          <div className="grid grid-cols-1 gap-1">
            {APP_CATALOG.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => onLaunchApp(app.id)}
                className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-800/90">
                  {renderAppIcon(app.id, 'h-4 w-4')}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-100">
                    {app.fullTitle}
                  </span>
                  <span className="block truncate text-[11px] text-slate-400">{app.subtitle}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Windows Taskbar Strip */}
      <div className="flex h-11 items-center justify-between border-t border-slate-700/80 bg-[#0d1422]/95 px-2.5 text-slate-100">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={onToggleStartMenu}
            aria-expanded={startMenuOpen}
            aria-label="Открыть меню Пуск"
            className={`flex h-8 items-center gap-2 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              startMenuOpen
                ? 'bg-sky-500/25 text-sky-300'
                : 'text-slate-100 hover:bg-slate-800'
            }`}
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden="true">
              <rect x="1" y="1" width="6" height="6" rx="1" fill="#38bdf8" />
              <rect x="9" y="1" width="6" height="6" rx="1" fill="#0ea5e9" />
              <rect x="1" y="9" width="6" height="6" rx="1" fill="#0ea5e9" />
              <rect x="9" y="9" width="6" height="6" rx="1" fill="#7dd3fc" />
            </svg>
            Пуск
          </button>

          <span className="mx-1 h-5 w-px bg-slate-700/80 shrink-0" aria-hidden="true" />

          {/* Pinned & Running Apps */}
          {APP_CATALOG.map((app) => {
            const win = windows[app.id];
            const isActive = activeWindowId === app.id && win.isOpen && !win.isMinimized;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onLaunchApp(app.id)}
                aria-label={`Панель задач: ${app.fullTitle}`}
                className={`relative h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  win.isOpen ? 'flex' : 'hidden sm:flex'
                } ${
                  isActive
                    ? 'bg-slate-700/90 text-white'
                    : win.isOpen
                      ? 'bg-slate-800/70 text-slate-200 hover:bg-slate-700/60'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                {renderAppIcon(app.id, 'h-3.5 w-3.5')}
                <span className="hidden xl:inline">{app.shortTitle}</span>
                {win.isOpen && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0.5 left-1/2 h-0.5 -translate-x-1/2 rounded-full ${
                      isActive ? 'w-4 bg-sky-400' : 'w-2 bg-slate-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* System Tray */}
        <div className="flex items-center gap-3 pl-2 text-xs text-slate-300 shrink-0 tabular-nums">
          <button
            type="button"
            onClick={() => onLaunchApp('taskmgr')}
            aria-label={`Загрузка процессора ${cpu} процентов`}
            className={`hidden sm:inline-flex items-center gap-1 rounded px-1.5 py-1 transition-colors hover:bg-slate-800 cursor-pointer ${
              cpu >= 75 ? 'text-rose-400 font-semibold' : 'text-slate-300'
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            ЦП {cpu}%
          </button>

          <button
            type="button"
            onClick={() => onLaunchApp('network')}
            aria-label={`Сеть: ${net.label}`}
            className={`inline-flex items-center gap-1 rounded px-1.5 py-1 transition-colors hover:bg-slate-800 cursor-pointer ${
              net.status === 'connected' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {net.status === 'connected' ? (
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onLaunchApp('network')}
            aria-label={
              vmState.firewallEnabled ? 'Брандмауэр включён' : 'Брандмауэр отключён'
            }
            className={`inline-flex items-center rounded px-1 py-1 transition-colors hover:bg-slate-800 cursor-pointer ${
              vmState.firewallEnabled ? 'text-sky-400' : 'text-rose-400'
            }`}
          >
            {vmState.firewallEnabled ? (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <span className="font-mono text-[11px] text-slate-300">{timeStr}</span>
        </div>
      </div>
    </div>
  );
};
