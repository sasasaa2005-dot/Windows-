import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Lightbulb,
  RotateCcw,
  Terminal,
} from 'lucide-react';
import { MISSIONS, SANDBOX_MISSION, evaluateMission, getAdminRank } from '../sim/missions';
import { AppId, MissionDefinition, VmState } from '../sim/types';
import { APP_CATALOG } from './Taskbar';

interface MissionPanelProps {
  mission: MissionDefinition;
  vmState: VmState;
  completedMissionIds: string[];
  totalScore: number;
  revealedHints: { gui: boolean; cli: boolean };
  onRevealHint: (kind: 'gui' | 'cli') => void;
  onSelectMission: (missionId: string) => void;
  onResetMission: () => void;
  onLaunchApp: (appId: AppId) => void;
  onOpenCheatSheet: () => void;
}

export const MissionPanel: React.FC<MissionPanelProps> = ({
  mission,
  vmState,
  completedMissionIds,
  totalScore,
  revealedHints,
  onRevealHint,
  onSelectMission,
  onResetMission,
  onLaunchApp,
  onOpenCheatSheet,
}) => {
  const evaluation = evaluateMission(vmState, mission);
  const rank = getAdminRank(completedMissionIds.length);

  return (
    <aside
      aria-label="Панель заявок и обучения"
      className="flex h-full flex-col border-l border-slate-800 bg-[#0e1522] text-slate-100"
    >
      {/* Admin Profile & Mission Switcher */}
      <div className="border-b border-slate-800 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
          <span>{rank}</span>
          <span className="font-mono font-semibold text-sky-300 tabular-nums">
            {totalScore} очков
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <label htmlFor="mission-select" className="sr-only">
            Выбор учебной миссии
          </label>
          <select
            id="mission-select"
            value={mission.id}
            onChange={(e) => onSelectMission(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-sky-500 focus:outline-none"
          >
            {MISSIONS.map((m) => {
              const done = completedMissionIds.includes(m.id);
              return (
                <option key={m.id} value={m.id}>
                  {done ? '✓ ' : ''}
                  {m.number}. {m.title}
                </option>
              );
            })}
            <option value={SANDBOX_MISSION.id}>Свободная лаборатория ВМ</option>
          </select>

          <button
            type="button"
            onClick={onResetMission}
            title="Сбросить снимок ВМ"
            aria-label="Сбросить текущую миссию и снимок ВМ"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Ticket & Learning Body */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Ticket Metadata (clean unboxed text with separators) */}
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
            <span className="font-mono text-sky-400">{mission.ticketId}</span>
            <span aria-hidden="true">·</span>
            <span>{mission.category}</span>
            <span aria-hidden="true">·</span>
            <span>{mission.difficulty}</span>
          </div>
          <h2 className="mt-1.5 text-base font-semibold leading-snug text-white">
            {mission.number > 0 ? `${mission.number}. ${mission.title}` : mission.title}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{mission.reporter}</p>
        </div>

        {/* Incident Symptom & Task */}
        <div className="space-y-2.5 rounded-lg border border-slate-800 bg-[#131c2e] p-3.5">
          <p className="text-xs font-medium text-amber-300">Симптом инцидента</p>
          <p className="text-xs leading-relaxed text-slate-200">{mission.symptom}</p>
          <hr className="border-slate-800" />
          <p className="text-xs leading-relaxed text-slate-300">{mission.brief}</p>
        </div>

        {/* Recommended Tools */}
        <div>
          <p className="mb-2 text-[11px] font-medium text-slate-400">Рекомендуемые утилиты</p>
          <div className="flex flex-wrap gap-1.5">
            {mission.recommendedApps.map((appId) => {
              const info = APP_CATALOG.find((a) => a.id === appId);
              if (!info) return null;
              return (
                <button
                  key={appId}
                  type="button"
                  onClick={() => onLaunchApp(appId)}
                  className="rounded-md border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition-colors hover:border-sky-500/60 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Открыть {info.shortTitle}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Objectives Checklist */}
        {!mission.isSandbox && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Задачи проверки</span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {evaluation.completedCount} / {evaluation.totalCount}
              </span>
            </div>

            <ul className="space-y-2" data-testid="objectives-list">
              {evaluation.results.map((obj) => (
                <li
                  key={obj.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs leading-snug transition-colors ${
                    obj.done
                      ? 'border-emerald-800/70 bg-emerald-950/35 text-emerald-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-300'
                  }`}
                >
                  {obj.done ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <span>{obj.label}</span>
                    <span className="sr-only">{obj.done ? ' — выполнено' : ' — не выполнено'}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Progressive Hints (GUI & CLI) */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <p className="text-xs font-semibold text-white">Подсказки администратора</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onRevealHint('gui')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Lightbulb className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              {revealedHints.gui ? 'Подсказка GUI открыта' : 'Через интерфейс (GUI)'}
            </button>
            <button
              type="button"
              onClick={() => onRevealHint('cli')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Terminal className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              {revealedHints.cli ? 'Подсказка CMD открыта' : 'Через консоль (CMD)'}
            </button>
          </div>

          {revealedHints.gui && (
            <div className="rounded-lg border border-amber-800/60 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-100">
              <p className="mb-1 font-semibold text-amber-300">Способ через GUI</p>
              <p>{mission.guiHint}</p>
            </div>
          )}

          {revealedHints.cli && (
            <div className="rounded-lg border border-sky-800/60 bg-sky-950/30 p-3 text-xs leading-relaxed text-sky-100">
              <p className="mb-1 font-semibold text-sky-300">Способ через CMD</p>
              <p className="font-mono text-[11px] leading-relaxed">{mission.cliHint}</p>
            </div>
          )}
        </div>

        {/* Concept Note */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <BookOpen className="h-3.5 w-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{mission.conceptTitle}</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{mission.conceptNote}</p>
        </div>
      </div>

      {/* Bottom Action: Command Cheat Sheet */}
      <div className="border-t border-slate-800 px-4 py-3">
        <button
          type="button"
          onClick={onOpenCheatSheet}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/60 hover:bg-slate-800 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          Справочник команд Windows
        </button>
      </div>
    </aside>
  );
};
