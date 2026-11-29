import React, { useState } from 'react';
import { AlertTriangle, Cpu, HardDrive, OctagonX } from 'lucide-react';
import { calculateCpuUsage, calculateRamUsage, killProcess } from '../../sim/actions';
import { VmState } from '../../sim/types';

interface TaskManagerAppProps {
  vmState: VmState;
  onStateChange: (nextState: VmState, meta?: { isError?: boolean }) => void;
}

export const TaskManagerApp: React.FC<TaskManagerAppProps> = ({ vmState, onStateChange }) => {
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const [sortBy, setSortBy] = useState<'cpu' | 'ram' | 'name'>('cpu');

  const cpu = calculateCpuUsage(vmState);
  const ram = calculateRamUsage(vmState);

  const sorted = [...vmState.processes].sort((a, b) => {
    if (sortBy === 'cpu') return b.cpu - a.cpu;
    if (sortBy === 'ram') return b.ramMb - a.ramMb;
    return a.name.localeCompare(b.name);
  });

  const handleKill = (pid: number) => {
    const res = killProcess(vmState, { pid });
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      {/* Live Resource Summary */}
      <div className="grid grid-cols-2 gap-3 border-b border-slate-200 bg-white p-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Cpu className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              Процессор (ЦП)
            </span>
            <span
              className={`font-mono text-sm font-semibold tabular-nums ${
                cpu >= 75 ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {cpu}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-300 ${
                cpu >= 75 ? 'bg-rose-600' : cpu >= 45 ? 'bg-amber-500' : 'bg-emerald-600'
              }`}
              style={{ width: `${cpu}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {cpu >= 75
              ? '▲ Критическая нагрузка — проверьте процессы'
              : '● Штатная загрузка процессора'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <HardDrive className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              Оперативная память
            </span>
            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {ram.percent}%
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${ram.percent}%` }}
            />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {ram.usedMb} МБ / {ram.totalMb} МБ · Процессов: {vmState.processes.length}
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between border-b px-4 py-2 text-xs ${
            feedback.isError
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-3 text-[11px] font-medium underline cursor-pointer"
          >
            Скрыть
          </button>
        </div>
      )}

      {/* Sort Controls */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
        <span className="font-medium text-slate-600">Активные процессы</span>
        <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5">
          {([
            ['cpu', 'По ЦП'],
            ['ram', 'По ОЗУ'],
            ['name', 'По имени'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSortBy(key)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                sortBy === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Processes Table */}
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600">
            <tr>
              <th className="border-b border-slate-200 px-4 py-2">Процесс</th>
              <th className="border-b border-slate-200 px-3 py-2">PID</th>
              <th className="border-b border-slate-200 px-3 py-2">Пользователь</th>
              <th className="border-b border-slate-200 px-3 py-2 text-right">ЦП</th>
              <th className="border-b border-slate-200 px-3 py-2 text-right">Память</th>
              <th className="border-b border-slate-200 px-4 py-2 text-right">Действие</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {sorted.map((proc) => (
              <tr
                key={proc.pid}
                className={`transition-colors hover:bg-slate-50 ${
                  proc.suspicious ? 'bg-rose-50/50' : ''
                }`}
              >
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1.5 font-mono font-medium text-slate-900">
                    {proc.suspicious && (
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0 text-rose-600"
                        aria-hidden="true"
                      />
                    )}
                    <span>{proc.name}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">{proc.description}</p>
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                  {proc.pid}
                </td>
                <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{proc.user}</td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                    proc.cpu >= 40 ? 'text-rose-600' : 'text-slate-800'
                  }`}
                >
                  {proc.cpu}%
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                  {proc.ramMb} МБ
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => handleKill(proc.pid)}
                    aria-label={`Завершить процесс ${proc.name}`}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      proc.critical
                        ? 'border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    <OctagonX className="h-3 w-3" aria-hidden="true" />
                    Завершить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
