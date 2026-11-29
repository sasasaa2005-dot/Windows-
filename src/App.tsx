import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Monitor,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MissionPanel } from './components/MissionPanel';
import { CheatSheetModal, MissionCompleteModal, PauseModal } from './components/Overlays';
import { APP_CATALOG, Taskbar, renderAppIcon } from './components/Taskbar';
import { TitleScreen } from './components/TitleScreen';
import { VmWindow } from './components/VmWindow';
import { CmdApp } from './components/apps/CmdApp';
import { EventViewerApp } from './components/apps/EventViewerApp';
import { ExplorerApp } from './components/apps/ExplorerApp';
import { NetworkFirewallApp } from './components/apps/NetworkFirewallApp';
import { ServicesApp } from './components/apps/ServicesApp';
import { TaskManagerApp } from './components/apps/TaskManagerApp';
import { UsersApp } from './components/apps/UsersApp';
import {
  MISSIONS,
  SANDBOX_MISSION,
  calculateMissionScore,
  evaluateMission,
} from './sim/missions';
import { soundEngine } from './sim/sound';
import {
  AppId,
  GamePhase,
  MissionCompletionRecord,
  MissionDefinition,
  VmState,
  WindowState,
} from './sim/types';

const WALLPAPER_URL = '/src/assets/images/win_desktop_wallpaper_1795983069898.jpg';

function createInitialWindows(): Record<AppId, WindowState> {
  return {
    cmd: {
      id: 'cmd',
      title: 'Командная строка (Администратор) — cmd.exe',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 120,
      y: 24,
      width: 760,
      height: 540,
    },
    taskmgr: {
      id: 'taskmgr',
      title: 'Диспетчер задач — taskmgr.exe',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 128,
      y: 20,
      width: 780,
      height: 600,
    },
    services: {
      id: 'services',
      title: 'Службы — services.msc',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 132,
      y: 22,
      width: 780,
      height: 590,
    },
    network: {
      id: 'network',
      title: 'Сеть и Брандмауэр — ncpa.cpl / wf.msc',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 124,
      y: 20,
      width: 780,
      height: 610,
    },
    users: {
      id: 'users',
      title: 'Локальные пользователи и группы — lusrmgr.msc',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 128,
      y: 22,
      width: 760,
      height: 580,
    },
    explorer: {
      id: 'explorer',
      title: 'Проводник и Права NTFS — explorer.exe',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 120,
      y: 20,
      width: 800,
      height: 590,
    },
    eventvwr: {
      id: 'eventvwr',
      title: 'Просмотр событий — eventvwr.msc',
      isOpen: false,
      isMinimized: false,
      isMaximized: false,
      zIndex: 10,
      x: 134,
      y: 26,
      width: 760,
      height: 540,
    },
  };
}

function getMissionById(id: string): MissionDefinition {
  if (id === SANDBOX_MISSION.id) return SANDBOX_MISSION;
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [phase, setPhase] = useState<GamePhase>(autostart ? 'playing' : 'title');
  const [missionId, setMissionId] = useState<string>(MISSIONS[0].id);
  const [vmState, setVmState] = useState<VmState>(() => MISSIONS[0].createInitialState());
  const [windows, setWindows] = useState<Record<AppId, WindowState>>(createInitialWindows);
  const [activeWindowId, setActiveWindowId] = useState<AppId | null>(null);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mobilePane, setMobilePane] = useState<'vm' | 'mission'>('vm');

  const [revealedHints, setRevealedHints] = useState<{ gui: boolean; cli: boolean }>({
    gui: false,
    cli: false,
  });
  const [usedCliInMission, setUsedCliInMission] = useState(false);
  const [missionStartTime, setMissionStartTime] = useState<number>(() => Date.now());
  const [completions, setCompletions] = useState<Record<string, MissionCompletionRecord>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = window.localStorage.getItem('winlab_vm_completions');
      return saved ? (JSON.parse(saved) as Record<string, MissionCompletionRecord>) : {};
    } catch {
      return {};
    }
  });
  const [activeCompletionModal, setActiveCompletionModal] =
    useState<MissionCompletionRecord | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('winlab_vm_completions', JSON.stringify(completions));
    } catch {
      // Ignore storage quota or sandbox restrictions
    }
  }, [completions]);

  const zCounterRef = useRef(20);
  const prevDoneObjectivesRef = useRef(0);
  const completedThisRunRef = useRef(false);

  const currentMission = useMemo(() => getMissionById(missionId), [missionId]);
  const completedMissionIds = useMemo(() => Object.keys(completions), [completions]);
  const totalScore = useMemo(
    () => Object.values(completions).reduce((acc, c) => acc + c.score, 0),
    [completions]
  );

  // Mirror game phase to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  // Global keyboard shortcuts (Escape / P for pause)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title') return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        if (cheatSheetOpen) {
          setCheatSheetOpen(false);
          return;
        }
        if (startMenuOpen) {
          setStartMenuOpen(false);
          return;
        }
        if (phase === 'playing' && !activeCompletionModal) {
          setPhase('paused');
        } else if (phase === 'paused') {
          setPhase('playing');
        }
      } else if ((e.key === 'p' || e.key === 'P') && !isTyping && !cheatSheetOpen) {
        if (phase === 'playing' && !activeCompletionModal) {
          setPhase('paused');
        } else if (phase === 'paused') {
          setPhase('playing');
        }
      } else if ((e.key === 'm' || e.key === 'M') && !isTyping) {
        setMuted((prev) => {
          const next = !prev;
          soundEngine.setMuted(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, cheatSheetOpen, startMenuOpen, activeCompletionModal]);

  const loadMission = useCallback((id: string) => {
    const m = getMissionById(id);
    setMissionId(m.id);
    setVmState(m.createInitialState());
    setWindows(createInitialWindows());
    setActiveWindowId(null);
    setStartMenuOpen(false);
    setRevealedHints({ gui: false, cli: false });
    setUsedCliInMission(false);
    setMissionStartTime(Date.now());
    setActiveCompletionModal(null);
    prevDoneObjectivesRef.current = 0;
    completedThisRunRef.current = false;
  }, []);

  const handleStartCampaign = useCallback(() => {
    soundEngine.playWindowOpen();
    const firstIncomplete = MISSIONS.find((m) => !completions[m.id]) ?? MISSIONS[0];
    loadMission(firstIncomplete.id);
    setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [completions, loadMission]);

  const handleStartSandbox = useCallback(() => {
    soundEngine.playWindowOpen();
    loadMission(SANDBOX_MISSION.id);
    setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [loadMission]);

  const focusWindow = useCallback((appId: AppId) => {
    zCounterRef.current += 1;
    const nextZ = zCounterRef.current;
    setWindows((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], zIndex: nextZ, isMinimized: false, isOpen: true },
    }));
    setActiveWindowId(appId);
    setStartMenuOpen(false);
  }, []);

  const launchApp = useCallback(
    (appId: AppId) => {
      soundEngine.playWindowOpen();
      setMobilePane('vm');
      focusWindow(appId);
    },
    [focusWindow]
  );

  const closeWindow = useCallback((appId: AppId) => {
    soundEngine.playClick();
    setWindows((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], isOpen: false, isMinimized: false, isMaximized: false },
    }));
    setActiveWindowId((curr) => (curr === appId ? null : curr));
  }, []);

  const minimizeWindow = useCallback((appId: AppId) => {
    soundEngine.playClick();
    setWindows((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], isMinimized: true },
    }));
    setActiveWindowId((curr) => (curr === appId ? null : curr));
  }, []);

  const toggleMaximizeWindow = useCallback((appId: AppId) => {
    soundEngine.playClick();
    setWindows((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], isMaximized: !prev[appId].isMaximized },
    }));
    focusWindow(appId);
  }, [focusWindow]);

  const moveWindow = useCallback((appId: AppId, x: number, y: number) => {
    setWindows((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], x, y },
    }));
  }, []);

  const handleVmStateChange = useCallback(
    (nextState: VmState, meta?: { usedCli?: boolean; isError?: boolean }) => {
      setVmState(nextState);
      if (meta?.usedCli) {
        setUsedCliInMission(true);
      }
      if (meta?.isError) {
        soundEngine.playError();
        return;
      }

      if (currentMission.isSandbox) {
        soundEngine.playClick();
        return;
      }

      const evalRes = evaluateMission(nextState, currentMission);
      if (evalRes.completedCount > prevDoneObjectivesRef.current && !evalRes.allCompleted) {
        soundEngine.playObjectiveDone();
      } else if (!evalRes.allCompleted) {
        soundEngine.playClick();
      }
      prevDoneObjectivesRef.current = evalRes.completedCount;

      if (evalRes.allCompleted && !completedThisRunRef.current) {
        completedThisRunRef.current = true;
        soundEngine.playMissionComplete();

        const elapsedSec = Math.max(1, Math.round((Date.now() - missionStartTime) / 1000));
        const hintsUsed = (revealedHints.gui ? 1 : 0) + (revealedHints.cli ? 1 : 0);
        const usedCliNow = usedCliInMission || Boolean(meta?.usedCli);
        const score = calculateMissionScore({
          difficulty: currentMission.difficulty,
          hintsUsed,
          usedCli: usedCliNow,
          timeSeconds: elapsedSec,
        });

        const record: MissionCompletionRecord = {
          missionId: currentMission.id,
          score,
          timeSeconds: elapsedSec,
          hintsUsed,
          usedCli: usedCliNow,
        };

        setCompletions((prev) => {
          const updated = {
            ...prev,
            [currentMission.id]:
              prev[currentMission.id] && prev[currentMission.id].score >= score
                ? prev[currentMission.id]
                : record,
          };
          if (Object.keys(updated).length >= MISSIONS.length) {
            setPhase('gameover');
          }
          return updated;
        });

        setActiveCompletionModal(record);
      }
    },
    [currentMission, missionStartTime, revealedHints, usedCliInMission]
  );

  const handleRevealHint = (kind: 'gui' | 'cli') => {
    soundEngine.playClick();
    setRevealedHints((prev) => ({ ...prev, [kind]: true }));
  };

  const handleNextMission = () => {
    const idx = MISSIONS.findIndex((m) => m.id === currentMission.id);
    const nextMission = MISSIONS[idx + 1] ?? MISSIONS[0];
    setPhase('playing');
    loadMission(nextMission.id);
  };

  const handleReplayAll = () => {
    setCompletions({});
    setPhase('playing');
    loadMission(MISSIONS[0].id);
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  };

  if (phase === 'title') {
    return (
      <TitleScreen
        completedMissionIds={completedMissionIds}
        onStartCampaign={handleStartCampaign}
        onStartSandbox={handleStartSandbox}
      />
    );
  }

  const currentIdx = MISSIONS.findIndex((m) => m.id === currentMission.id);
  const hasNextMission = currentIdx >= 0 && currentIdx < MISSIONS.length - 1;
  const isCampaignComplete = completedMissionIds.length >= MISSIONS.length;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0a101b] text-slate-100">
      {/* Compact VM Hypervisor Host Frame Bar (Game Shell Chrome, NOT a website nav bar) */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-4 border-b border-slate-800 bg-[#0d1422] px-3.5 text-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="4" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <rect x="6" y="6" width="5" height="5" rx="1" fill="#38bdf8" />
            <rect x="13" y="6" width="5" height="5" rx="1" fill="#0284c7" />
            <rect x="6" y="13" width="5" height="5" rx="1" fill="#0284c7" />
            <rect x="13" y="13" width="5" height="5" rx="1" fill="none" stroke="#7dd3fc" strokeWidth="1.2" />
          </svg>
          <span className="font-semibold text-white whitespace-nowrap shrink-0">WinLab VM</span>
          <span className="hidden sm:inline text-slate-500" aria-hidden="true">·</span>
          <span className="hidden sm:inline truncate font-mono text-slate-300">
            {vmState.hostname} ({vmState.network.ip})
          </span>
        </div>

        {/* Mobile View Switcher (VM Desktop vs Mission Panel) */}
        <div className="flex items-center gap-1 rounded-md bg-slate-900 p-0.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane('vm')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              mobilePane === 'vm' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            <Monitor className="h-3 w-3" aria-hidden="true" />
            ВМ
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('mission')}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              mobilePane === 'mission' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            <ClipboardList className="h-3 w-3" aria-hidden="true" />
            Заявка
          </button>
        </div>

        {/* Utility Controls: Mute [M], Reset Snapshot, Pause [P] */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleMute();
            }}
            aria-label={muted ? 'Включить звук' : 'Выключить звук'}
            title={muted ? 'Включить звук (M)' : 'Выключить звук (M)'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-700/80 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              soundEngine.playClick();
              loadMission(currentMission.id);
            }}
            aria-label="Сбросить снимок виртуальной машины"
            title="Сбросить снимок ВМ"
            className="flex h-8 items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 text-slate-200 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Сброс ВМ</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setPhase('paused');
            }}
            aria-label="Поставить на паузу"
            title="Пауза (P / Esc)"
            className="flex h-8 items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 text-slate-200 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Пауза</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Windows VM Desktop (left ~72%) + Service Desk Panel (right ~28%) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Virtual Machine Screen */}
        <main
          aria-label="Рабочий стол виртуальной машины Windows"
          className={`relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0c1424] ${
            mobilePane === 'mission' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Desktop Surface with Wallpaper + Shortcuts + Active Windows */}
          <div
            className="relative min-h-0 flex-1 overflow-hidden"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && startMenuOpen) {
                setStartMenuOpen(false);
              }
            }}
          >
            <img
              src={WALLPAPER_URL}
              alt="Обои рабочего стола Windows"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-slate-950/20"
            />

            {/* Desktop Shortcut Icons on Calm Left Region */}
            <div className="relative z-10 grid w-fit grid-cols-2 gap-1.5 p-3 md:grid-cols-1">
              {APP_CATALOG.map((app) => {
                const isRecommended = currentMission.recommendedApps.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => launchApp(app.id)}
                    aria-label={`Открыть ${app.fullTitle}`}
                    className={`group flex w-24 flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 cursor-pointer ${
                      isRecommended
                        ? 'bg-slate-900/55 ring-1 ring-sky-400/45 hover:bg-slate-900/75'
                        : 'bg-slate-900/30 hover:bg-slate-900/65'
                    }`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f172a]/90 shadow-md transition-transform group-hover:scale-105">
                      {renderAppIcon(app.id, 'h-5 w-5')}
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                      {app.fullTitle}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Open Windows Layer */}
            <VmWindow
              win={windows.cmd}
              isActive={activeWindowId === 'cmd'}
              icon={renderAppIcon('cmd', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('cmd')}
              onClose={() => closeWindow('cmd')}
              onMinimize={() => minimizeWindow('cmd')}
              onToggleMaximize={() => toggleMaximizeWindow('cmd')}
              onMove={(x, y) => moveWindow('cmd', x, y)}
            >
              <CmdApp vmState={vmState} onStateChange={handleVmStateChange} />
            </VmWindow>

            <VmWindow
              win={windows.taskmgr}
              isActive={activeWindowId === 'taskmgr'}
              icon={renderAppIcon('taskmgr', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('taskmgr')}
              onClose={() => closeWindow('taskmgr')}
              onMinimize={() => minimizeWindow('taskmgr')}
              onToggleMaximize={() => toggleMaximizeWindow('taskmgr')}
              onMove={(x, y) => moveWindow('taskmgr', x, y)}
            >
              <TaskManagerApp vmState={vmState} onStateChange={handleVmStateChange} />
            </VmWindow>

            <VmWindow
              win={windows.services}
              isActive={activeWindowId === 'services'}
              icon={renderAppIcon('services', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('services')}
              onClose={() => closeWindow('services')}
              onMinimize={() => minimizeWindow('services')}
              onToggleMaximize={() => toggleMaximizeWindow('services')}
              onMove={(x, y) => moveWindow('services', x, y)}
            >
              <ServicesApp vmState={vmState} onStateChange={handleVmStateChange} />
            </VmWindow>

            <VmWindow
              win={windows.network}
              isActive={activeWindowId === 'network'}
              icon={renderAppIcon('network', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('network')}
              onClose={() => closeWindow('network')}
              onMinimize={() => minimizeWindow('network')}
              onToggleMaximize={() => toggleMaximizeWindow('network')}
              onMove={(x, y) => moveWindow('network', x, y)}
            >
              <NetworkFirewallApp vmState={vmState} onStateChange={handleVmStateChange} />
            </VmWindow>

            <VmWindow
              win={windows.users}
              isActive={activeWindowId === 'users'}
              icon={renderAppIcon('users', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('users')}
              onClose={() => closeWindow('users')}
              onMinimize={() => minimizeWindow('users')}
              onToggleMaximize={() => toggleMaximizeWindow('users')}
              onMove={(x, y) => moveWindow('users', x, y)}
            >
              <UsersApp vmState={vmState} onStateChange={handleVmStateChange} />
            </VmWindow>

            <VmWindow
              win={windows.explorer}
              isActive={activeWindowId === 'explorer'}
              icon={renderAppIcon('explorer', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('explorer')}
              onClose={() => closeWindow('explorer')}
              onMinimize={() => minimizeWindow('explorer')}
              onToggleMaximize={() => toggleMaximizeWindow('explorer')}
              onMove={(x, y) => moveWindow('explorer', x, y)}
            >
              <ExplorerApp vmState={vmState} onStateChange={handleVmStateChange} />
            </VmWindow>

            <VmWindow
              win={windows.eventvwr}
              isActive={activeWindowId === 'eventvwr'}
              icon={renderAppIcon('eventvwr', 'h-3.5 w-3.5')}
              onFocus={() => focusWindow('eventvwr')}
              onClose={() => closeWindow('eventvwr')}
              onMinimize={() => minimizeWindow('eventvwr')}
              onToggleMaximize={() => toggleMaximizeWindow('eventvwr')}
              onMove={(x, y) => moveWindow('eventvwr', x, y)}
            >
              <EventViewerApp vmState={vmState} />
            </VmWindow>
          </div>

          {/* Windows Taskbar */}
          <Taskbar
            vmState={vmState}
            windows={windows}
            activeWindowId={activeWindowId}
            startMenuOpen={startMenuOpen}
            onToggleStartMenu={() => {
              soundEngine.playClick();
              setStartMenuOpen((o) => !o);
            }}
            onLaunchApp={launchApp}
            onResetVm={() => {
              soundEngine.playClick();
              loadMission(currentMission.id);
            }}
          />
        </main>

        {/* Right Guided Learning / Service Desk Deck */}
        <div
          className={`h-full w-full shrink-0 lg:block lg:w-[370px] xl:w-[390px] ${
            mobilePane === 'mission' ? 'block' : 'hidden'
          }`}
        >
          <MissionPanel
            mission={currentMission}
            vmState={vmState}
            completedMissionIds={completedMissionIds}
            totalScore={totalScore}
            revealedHints={revealedHints}
            onRevealHint={handleRevealHint}
            onSelectMission={(id) => {
              soundEngine.playClick();
              setPhase('playing');
              loadMission(id);
            }}
            onResetMission={() => {
              soundEngine.playClick();
              loadMission(currentMission.id);
            }}
            onLaunchApp={launchApp}
            onOpenCheatSheet={() => {
              soundEngine.playClick();
              setCheatSheetOpen(true);
            }}
          />
        </div>
      </div>

      {/* Overlays */}
      {phase === 'paused' && (
        <PauseModal
          missionTitle={currentMission.title}
          onResume={() => setPhase('playing')}
          onRestart={() => {
            setPhase('playing');
            loadMission(currentMission.id);
          }}
          onExitTitle={() => {
            setActiveCompletionModal(null);
            setPhase('title');
          }}
        />
      )}

      {activeCompletionModal && (
        <MissionCompleteModal
          mission={currentMission}
          record={activeCompletionModal}
          hasNextMission={hasNextMission}
          isCampaignComplete={isCampaignComplete}
          totalScore={totalScore}
          completedCount={completedMissionIds.length}
          onNextMission={handleNextMission}
          onReplayAll={handleReplayAll}
          onStayInVm={() => {
            setActiveCompletionModal(null);
            setPhase('playing');
          }}
        />
      )}

      {cheatSheetOpen && <CheatSheetModal onClose={() => setCheatSheetOpen(false)} />}
    </div>
  );
}
