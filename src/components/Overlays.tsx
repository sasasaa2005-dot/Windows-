import React from 'react';
import { Award, CheckCircle2, Play, RotateCcw, Terminal, X } from 'lucide-react';
import { MISSIONS, getAdminRank } from '../sim/missions';
import { MissionCompletionRecord, MissionDefinition } from '../sim/types';

interface PauseModalProps {
  missionTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onExitTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  missionTitle,
  onResume,
  onRestart,
  onExitTitle,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Пауза"
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a12]/80 p-4"
  >
    <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#101827] p-6 text-slate-100 shadow-2xl">
      <h2 className="text-xl font-bold text-white">Виртуальная машина на паузе</h2>
      <p className="mt-1 text-sm text-slate-400">Текущая миссия: {missionTitle}</p>

      <div className="mt-6 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          Продолжить
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Сбросить снимок миссии
        </button>
        <button
          type="button"
          onClick={onExitTitle}
          className="inline-flex w-full items-center justify-center rounded-lg border border-slate-800 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white cursor-pointer"
        >
          Вернуться на главный экран
        </button>
      </div>
    </div>
  </div>
);

interface MissionCompleteModalProps {
  mission: MissionDefinition;
  record: MissionCompletionRecord;
  hasNextMission: boolean;
  isCampaignComplete: boolean;
  totalScore: number;
  completedCount: number;
  onNextMission: () => void;
  onReplayAll: () => void;
  onStayInVm: () => void;
}

export const MissionCompleteModal: React.FC<MissionCompleteModalProps> = ({
  mission,
  record,
  hasNextMission,
  isCampaignComplete,
  totalScore,
  completedCount,
  onNextMission,
  onReplayAll,
  onStayInVm,
}) => {
  const rank = getAdminRank(completedCount);
  const mins = Math.floor(record.timeSeconds / 60);
  const secs = record.timeSeconds % 60;
  const formattedTime = `${mins}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isCampaignComplete ? 'Курс завершён' : 'Инцидент устранён'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a12]/80 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#101827] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            {isCampaignComplete ? (
              <Award className="h-6 w-6" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-xs text-emerald-400">
              {mission.ticketId} · Заявка закрыта
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-white">
              {isCampaignComplete
                ? 'Все 6 миссий успешно пройдены!'
                : `Миссия «${mission.title}» выполнена`}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {isCampaignComplete
                ? `Поздравляем! Присвоено звание «${rank}». Вы освоили базовое администрирование Windows.`
                : 'Все проверки виртуальной машины прошли успешно. Система вернулась в штатный режим.'}
            </p>
          </div>
        </div>

        {/* 3 Mastery Stat Tiles (tabular numerals) */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
            <p className="text-[11px] text-slate-400">Очки миссии</p>
            <p className="mt-1 font-mono text-xl font-bold text-sky-400 tabular-nums">
              +{record.score}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
            <p className="text-[11px] text-slate-400">Время решения</p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {formattedTime}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
            <p className="text-[11px] text-slate-400">Прогресс</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              {completedCount}/{MISSIONS.length}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
          <span>Общий счёт: {totalScore}</span>
          <span aria-hidden="true">·</span>
          <span>Подсказок использовано: {record.hintsUsed}</span>
          {record.usedCli && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">Бонус за работу в CMD (+75)</span>
            </>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onStayInVm}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer"
          >
            Остаться в ВМ
          </button>
          {hasNextMission ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextMission}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
            >
              Следующая миссия
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onReplayAll}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
            >
              Пройти курс заново
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface CheatSheetModalProps {
  onClose: () => void;
}

const CHEAT_SECTIONS = [
  {
    title: 'Процессы и диагностика',
    items: [
      ['tasklist', 'Показать все запущенные процессы и их PID'],
      ['taskkill /IM имя.exe /F', 'Принудительно завершить процесс по имени'],
      ['taskkill /PID 4892 /F', 'Завершить процесс по идентификатору PID'],
      ['sfc /scannow', 'Проверка и восстановление целостности системных файлов'],
    ],
  },
  {
    title: 'Службы Windows',
    items: [
      ['sc query [имя]', 'Показать состояние служб (RUNNING / STOPPED)'],
      ['sc config Spooler start= auto', 'Установить тип запуска: auto, manual или disabled'],
      ['sc start Spooler', 'Запустить указанную службу'],
      ['sc stop RemoteRegistry', 'Остановить указанную службу'],
    ],
  },
  {
    title: 'Сеть TCP/IP и Брандмауэр',
    items: [
      ['ipconfig /all', 'Показать IP, маску, шлюз, MAC и DNS-серверы'],
      ['ping portal.corp.local', 'Проверить сетевую доступность и разрешение DNS'],
      ['netsh interface ip set address Ethernet0 static <IP> <Маска> <Шлюз>', 'Задать статический IP'],
      ['netsh interface ip set dns Ethernet0 static 192.168.10.53', 'Задать адрес DNS-сервера'],
      ['netsh advfirewall set allprofiles state on', 'Включить Брандмауэр Windows'],
      ['netsh advfirewall firewall set rule port=445 action=block', 'Заблокировать или разрешить порт'],
    ],
  },
  {
    title: 'Пользователи и права NTFS',
    items: [
      ['net user', 'Список локальных учётных записей'],
      ['net user <имя> /add', 'Создать нового локального пользователя'],
      ['net user Guest /active:no', 'Отключить учётную запись (yes — включить)'],
      ['net localgroup Administrators <имя> /delete', 'Исключить пользователя из администраторов'],
      ['icacls C:\\Share\\Finance /remove Everyone', 'Удалить права группы Everyone к папке'],
    ],
  },
];

export const CheatSheetModal: React.FC<CheatSheetModalProps> = ({ onClose }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Справочник команд Windows"
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a12]/80 p-4"
  >
    <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#101827] text-slate-100 shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Terminal className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h2 className="text-base font-bold text-white">Справочник команд администрирования Windows</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть справочник команд"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5 overflow-y-auto p-5">
        {CHEAT_SECTIONS.map((sec) => (
          <div key={sec.title}>
            <h3 className="mb-2 text-xs font-semibold text-sky-400">{sec.title}</h3>
            <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-900/70">
              {sec.items.map(([cmd, desc]) => (
                <div
                  key={cmd}
                  className="flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <code className="font-mono text-xs text-emerald-300">{cmd}</code>
                  <span className="text-xs text-slate-400">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);
