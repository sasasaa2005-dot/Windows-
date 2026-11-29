import React, { useState } from 'react';
import { VmEventLog, VmState } from '../../sim/types';

interface EventViewerAppProps {
  vmState: VmState;
}

export const EventViewerApp: React.FC<EventViewerAppProps> = ({ vmState }) => {
  const [filter, setFilter] = useState<'all' | VmEventLog['level']>('all');

  const filteredLogs =
    filter === 'all' ? vmState.logs : vmState.logs.filter((l) => l.level === filter);

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Просмотр событий (eventvwr.msc)</h2>
          <p className="text-[11px] text-slate-500">
            Журналы Windows · Система и Безопасность · Записей: {filteredLogs.length}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          {(['all', 'Ошибка', 'Предупреждение', 'Сведения'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setFilter(lvl)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === lvl
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lvl === 'all' ? 'Все' : lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600">
            <tr>
              <th className="border-b border-slate-200 px-3.5 py-2">Уровень</th>
              <th className="border-b border-slate-200 px-3 py-2">Время</th>
              <th className="border-b border-slate-200 px-3 py-2">Источник · ID</th>
              <th className="border-b border-slate-200 px-3.5 py-2">Описание</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {filteredLogs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50">
                <td className="px-3.5 py-2.5 whitespace-nowrap font-medium">
                  <span
                    className={
                      log.level === 'Ошибка'
                        ? 'text-rose-700'
                        : log.level === 'Предупреждение'
                          ? 'text-amber-700'
                          : 'text-sky-700'
                    }
                  >
                    {log.level === 'Ошибка'
                      ? '× Ошибка'
                      : log.level === 'Предупреждение'
                        ? '▲ Предупр.'
                        : '● Сведения'}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                  {log.time}
                </td>
                <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                  {log.source} · {log.eventId}
                </td>
                <td className="px-3.5 py-2.5 text-slate-800">{log.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
