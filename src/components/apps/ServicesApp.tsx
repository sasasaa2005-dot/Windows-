import React, { useState } from 'react';
import { Play, Square } from 'lucide-react';
import { setServiceStartup, setServiceStatus } from '../../sim/actions';
import { StartupType, VmState } from '../../sim/types';

interface ServicesAppProps {
  vmState: VmState;
  onStateChange: (nextState: VmState, meta?: { isError?: boolean }) => void;
}

export const ServicesApp: React.FC<ServicesAppProps> = ({ vmState, onStateChange }) => {
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const handleStatus = (name: string, target: 'running' | 'stopped') => {
    const res = setServiceStatus(vmState, name, target);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  const handleStartup = (name: string, startup: StartupType) => {
    const res = setServiceStartup(vmState, name, startup);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <div className="border-b border-slate-200 bg-white px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">Локальные службы (services.msc)</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Управляйте состоянием фоновых служб Windows и политикой их запуска при старте системы.
        </p>
      </div>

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

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600">
            <tr>
              <th className="border-b border-slate-200 px-4 py-2">Служба</th>
              <th className="border-b border-slate-200 px-3 py-2">Состояние</th>
              <th className="border-b border-slate-200 px-3 py-2">Тип запуска</th>
              <th className="border-b border-slate-200 px-4 py-2 text-right">Управление</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {vmState.services.map((svc) => (
              <tr key={svc.name} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{svc.displayName}</span>
                    <span className="font-mono text-[11px] text-slate-500">({svc.name})</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">{svc.description}</p>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <span
                    className={`font-medium ${
                      svc.status === 'running' ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {svc.status === 'running' ? '● Выполняется' : '○ Остановлена'}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <select
                    aria-label={`Тип запуска службы ${svc.name}`}
                    value={svc.startup}
                    onChange={(e) => handleStartup(svc.name, e.target.value as StartupType)}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="auto">Автоматически</option>
                    <option value="manual">Вручную</option>
                    <option value="disabled">Отключена</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {svc.status === 'running' ? (
                    <button
                      type="button"
                      onClick={() => handleStatus(svc.name, 'stopped')}
                      aria-label={`Остановить службу ${svc.name}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                    >
                      <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                      Остановить
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStatus(svc.name, 'running')}
                      aria-label={`Запустить службу ${svc.name}`}
                      className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-sky-700 cursor-pointer"
                    >
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      Запустить
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
