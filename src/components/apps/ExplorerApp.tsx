import React, { useEffect, useState } from 'react';
import { ArrowUp, FileText, Folder, Lock, Save, Trash2 } from 'lucide-react';
import { updateFileContent, updateNodePermission } from '../../sim/actions';
import { NtfsPermission, VmState } from '../../sim/types';

interface ExplorerAppProps {
  vmState: VmState;
  onStateChange: (nextState: VmState, meta?: { isError?: boolean }) => void;
}

const QUICK_PATHS = [
  { label: 'Диск C:\\', path: 'C:\\' },
  { label: 'Share\\Finance', path: 'C:\\Share\\Finance' },
  { label: 'etc (hosts)', path: 'C:\\Windows\\System32\\drivers\\etc' },
  { label: 'Logs', path: 'C:\\Logs' },
];

export const ExplorerApp: React.FC<ExplorerAppProps> = ({ vmState, onStateChange }) => {
  const [currentDirPath, setCurrentDirPath] = useState('C:\\');
  const [selectedPath, setSelectedPath] = useState<string>('C:\\Share\\Finance');
  const [editorText, setEditorText] = useState('');
  const [newPrincipal, setNewPrincipal] = useState('elena.smirnova');
  const [newPerm, setNewPerm] = useState<NtfsPermission>('Read');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const currentDir = vmState.files.find(
    (f) => f.path.toLowerCase() === currentDirPath.toLowerCase()
  );
  const children = vmState.files.filter(
    (f) => f.parent?.toLowerCase() === currentDirPath.toLowerCase()
  );
  const selectedNode = vmState.files.find(
    (f) => f.path.toLowerCase() === selectedPath.toLowerCase()
  );

  useEffect(() => {
    if (selectedNode?.type === 'file') {
      setEditorText(selectedNode.content ?? '');
    }
  }, [selectedNode?.path, selectedNode?.content]);

  const handleGoUp = () => {
    if (currentDir?.parent) {
      setCurrentDirPath(currentDir.parent);
      setSelectedPath(currentDir.parent);
    }
  };

  const handleSaveFile = () => {
    if (!selectedNode || selectedNode.type !== 'file') return;
    const res = updateFileContent(vmState, selectedNode.path, editorText);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  const handleSetPermission = (principal: string, perm: NtfsPermission) => {
    if (!selectedNode) return;
    const res = updateNodePermission(vmState, selectedNode.path, principal, perm);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      {/* Address Bar & Quick Jumps */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleGoUp}
            disabled={!currentDir?.parent}
            aria-label="Перейти на уровень вверх"
            className="flex h-7 w-7 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="truncate rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800">
            {currentDirPath}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {QUICK_PATHS.map((qp) => (
            <button
              key={qp.path}
              type="button"
              onClick={() => {
                setCurrentDirPath(qp.path);
                setSelectedPath(qp.path);
                setFeedback(null);
              }}
              className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                currentDirPath === qp.path
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {qp.label}
            </button>
          ))}
        </div>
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

      {/* Split Pane: File List + Inspector/Editor */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-slate-200 md:grid-cols-12 md:divide-x md:divide-y-0">
        {/* Left: Directory Entries */}
        <div className="overflow-auto bg-white p-2.5 md:col-span-5">
          <div className="mb-2 flex items-center justify-between px-1.5 text-[11px] font-semibold text-slate-500">
            <span>Объекты в папке</span>
            <button
              type="button"
              onClick={() => setSelectedPath(currentDirPath)}
              className="text-sky-700 hover:underline cursor-pointer"
            >
              Права текущей папки
            </button>
          </div>
          <div className="space-y-1">
            {children.map((item) => {
              const isSelected = selectedNode?.path === item.path;
              return (
                <div
                  key={item.path}
                  className={`flex items-center justify-between rounded-md px-2 py-1.5 text-xs transition-colors ${
                    isSelected ? 'bg-sky-50 text-sky-950 ring-1 ring-sky-200' : 'hover:bg-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPath(item.path);
                      setFeedback(null);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    {item.type === 'dir' ? (
                      <Folder className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
                    )}
                    <span className="truncate font-medium">{item.name}</span>
                  </button>
                  {item.type === 'dir' && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentDirPath(item.path);
                        setSelectedPath(item.path);
                      }}
                      className="ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100 shrink-0 cursor-pointer"
                    >
                      Открыть
                    </button>
                  )}
                </div>
              );
            })}
            {children.length === 0 && (
              <p className="px-2 py-4 text-xs text-slate-400">Папка пуста.</p>
            )}
          </div>
        </div>

        {/* Right: File Notepad OR NTFS Permissions */}
        <div className="min-h-0 overflow-auto bg-slate-50 p-3.5 md:col-span-7">
          {selectedNode ? (
            selectedNode.type === 'file' ? (
              <div className="flex h-full flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-mono text-xs font-semibold text-slate-900">
                      Блокнот — {selectedNode.name}
                    </h3>
                    <p className="font-mono text-[11px] text-slate-500">{selectedNode.path}</p>
                  </div>
                  {selectedNode.editable && (
                    <button
                      type="button"
                      onClick={handleSaveFile}
                      className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      Сохранить
                    </button>
                  )}
                </div>

                <textarea
                  aria-label={`Содержимое файла ${selectedNode.name}`}
                  value={editorText}
                  onChange={(e) => setEditorText(e.target.value)}
                  readOnly={!selectedNode.editable}
                  rows={10}
                  className="min-h-[180px] flex-1 rounded-md border border-slate-300 bg-white p-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-sky-500 focus:outline-none read-only:bg-slate-100"
                />
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-sky-700 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900">
                      Безопасность · Права NTFS
                    </h3>
                    <p className="font-mono text-[11px] text-slate-500">{selectedNode.path}</p>
                  </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-slate-100 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="border-b border-slate-200 px-3 py-2">Пользователь / Группа</th>
                        <th className="border-b border-slate-200 px-3 py-2">Уровень прав</th>
                        <th className="border-b border-slate-200 px-3 py-2 text-right">Удалить</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {Object.entries(selectedNode.permissions ?? {}).map(([principal, perm]) => (
                        <tr key={principal}>
                          <td className="px-3 py-2 font-mono font-medium text-slate-900">
                            {principal}
                          </td>
                          <td className="px-3 py-2">
                            <select
                              aria-label={`Уровень прав для ${principal}`}
                              value={perm}
                              onChange={(e) =>
                                handleSetPermission(principal, e.target.value as NtfsPermission)
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="FullControl">Полный доступ (FullControl)</option>
                              <option value="Modify">Изменение (Modify)</option>
                              <option value="Read">Чтение (Read)</option>
                            </select>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleSetPermission(principal, 'None')}
                              aria-label={`Удалить права для ${principal}`}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              Удалить
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Add ACL Entry */}
                <div className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3">
                  <div className="min-w-[130px] flex-1">
                    <label
                      htmlFor="acl-principal"
                      className="block text-[11px] font-medium text-slate-600"
                    >
                      Добавить субъект
                    </label>
                    <select
                      id="acl-principal"
                      value={newPrincipal}
                      onChange={(e) => setNewPrincipal(e.target.value)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="Administrators">Administrators</option>
                      <option value="elena.smirnova">elena.smirnova</option>
                      <option value="ivan.petrov">ivan.petrov</option>
                      <option value="Users">Users</option>
                      <option value="Everyone">Everyone</option>
                    </select>
                  </div>
                  <div className="w-36">
                    <label htmlFor="acl-perm" className="block text-[11px] font-medium text-slate-600">
                      Права
                    </label>
                    <select
                      id="acl-perm"
                      value={newPerm}
                      onChange={(e) => setNewPerm(e.target.value as NtfsPermission)}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="FullControl">Полный доступ</option>
                      <option value="Modify">Изменение</option>
                      <option value="Read">Чтение</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSetPermission(newPrincipal, newPerm)}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    Назначить
                  </button>
                </div>
              </div>
            )
          ) : (
            <p className="text-xs text-slate-500">Выберите файл или папку слева.</p>
          )}
        </div>
      </div>
    </div>
  );
};
