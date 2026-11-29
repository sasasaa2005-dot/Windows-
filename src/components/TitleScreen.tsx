import React, { useEffect } from 'react';
import { Play, Terminal } from 'lucide-react';
import { MISSIONS } from '../sim/missions';

interface TitleScreenProps {
  completedMissionIds: string[];
  onStartCampaign: () => void;
  onStartSandbox: () => void;
}

const BACKDROP_URL = '/src/assets/images/vm_title_backdrop_1795983067763.jpg';

export const TitleScreen: React.FC<TitleScreenProps> = ({
  completedMissionIds,
  onStartCampaign,
  onStartSandbox,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartCampaign();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStartCampaign]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a1019] text-slate-100 select-none">
      {/* Generated Key-Art Backdrop with calm negative space on left */}
      <img
        src={BACKDROP_URL}
        alt="Серверная рабочая станция системного администратора"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#080d16]/95 via-[#080d16]/75 to-[#080d16]/25"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#080d16]/85 via-transparent to-[#080d16]/35"
      />

      {/* Asymmetric Left Title Lockup anchored in negative space */}
      <div className="relative z-10 flex h-full flex-col justify-between px-8 py-10 sm:px-14 lg:px-20">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <span className="font-mono text-sky-400">WS-CORP-01</span>
          <span aria-hidden="true">·</span>
          <span>Учебная виртуальная машина Windows</span>
        </div>

        <div className="max-w-xl space-y-7">
          {/* Custom Inline SVG Emblem + Title Lockup */}
          <div className="flex items-center gap-4">
            <svg
              viewBox="0 0 56 56"
              className="h-14 w-14 shrink-0"
              aria-hidden="true"
            >
              <rect
                x="3"
                y="3"
                width="50"
                height="50"
                rx="10"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <rect x="12" y="12" width="14" height="14" rx="2" fill="#38bdf8" />
              <rect x="30" y="12" width="14" height="14" rx="2" fill="#0284c7" />
              <rect x="12" y="30" width="14" height="14" rx="2" fill="#0284c7" />
              <rect
                x="30"
                y="30"
                width="14"
                height="14"
                rx="2"
                fill="none"
                stroke="#7dd3fc"
                strokeWidth="2"
              />
            </svg>
            <div>
              <h1
                className="text-4xl font-bold tracking-tight text-white sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                WinLab VM
              </h1>
              <p className="mt-1 text-base text-slate-300">
                Тренажёр системного администрирования Windows
              </p>
            </div>
          </div>

          <p className="max-w-lg text-[15px] leading-relaxed text-slate-300">
            Решайте реальные инциденты внутри интерактивной виртуальной машины: управляйте
            процессами, службами, сетью TCP/IP, пользователями, правами NTFS, брандмауэром и
            командной строкой.
          </p>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-300 tabular-nums">
            <span>{MISSIONS.length} практических миссий</span>
            <span aria-hidden="true">·</span>
            <span>7 системных утилит и CMD</span>
            {completedMissionIds.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300">
                  Пройдено: {completedMissionIds.length} / {MISSIONS.length}
                </span>
              </>
            )}
          </div>

          {/* Menu Actions (<= 3 actions) */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStartCampaign}
              className="inline-flex items-center gap-2.5 rounded-lg bg-sky-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {completedMissionIds.length > 0 ? 'Продолжить обучение' : 'Начать обучение'}
            </button>
            <button
              type="button"
              onClick={onStartSandbox}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-600/80 bg-slate-900/70 px-5 py-3 text-sm font-medium text-slate-100 transition-colors hover:border-slate-400 hover:bg-slate-800/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Terminal className="h-4 w-4 text-sky-400" aria-hidden="true" />
              Свободная ВМ
            </button>
          </div>
        </div>

        {/* Flat, borderless bottom control hint */}
        <p className="text-xs text-slate-400">
          Enter или Пробел — запустить ВМ · Esc или P — пауза · Графические утилиты и CMD синхронизированы в реальном времени
        </p>
      </div>
    </main>
  );
};
