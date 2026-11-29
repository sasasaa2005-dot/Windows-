import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { createUser, setUserEnabled, setUserGroupMembership } from '../../sim/actions';
import { VmState } from '../../sim/types';

interface UsersAppProps {
  vmState: VmState;
  onStateChange: (nextState: VmState, meta?: { isError?: boolean }) => void;
}

export const UsersApp: React.FC<UsersAppProps> = ({ vmState, onStateChange }) => {
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createUser(vmState, newUsername, newFullName);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
    if (res.ok) {
      setNewUsername('');
      setNewFullName('');
    }
  };

  const handleToggleEnabled = (username: string, enabled: boolean) => {
    const res = setUserEnabled(vmState, username, enabled);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  const handleToggleGroup = (username: string, group: string, currentlyIn: boolean) => {
    const res = setUserGroupMembership(vmState, username, group, !currentlyIn);
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <div className="border-b border-slate-200 bg-white px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Локальные пользователи и группы (lusrmgr.msc)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Создавайте учётные записи, отключайте неиспользуемые аккаунты и настраивайте членство в группах.
        </p>
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleCreate}
        className="flex flex-wrap items-end gap-2.5 border-b border-slate-200 bg-slate-100/70 px-4 py-3"
      >
        <div className="min-w-[160px] flex-1">
          <label htmlFor="new-user-login" className="block text-[11px] font-medium text-slate-600">
            Логин (латиницей)
          </label>
          <input
            id="new-user-login"
            type="text"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="например, dmitry.volkov"
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div className="min-w-[160px] flex-1">
          <label htmlFor="new-user-fullname" className="block text-[11px] font-medium text-slate-600">
            Полное имя (необязательно)
          </label>
          <input
            id="new-user-fullname"
            type="text"
            value={newFullName}
            onChange={(e) => setNewFullName(e.target.value)}
            placeholder="Дмитрий Волков"
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Создать
        </button>
      </form>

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

      {/* Users Table */}
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600">
            <tr>
              <th className="border-b border-slate-200 px-4 py-2">Пользователь</th>
              <th className="border-b border-slate-200 px-3 py-2">Статус</th>
              <th className="border-b border-slate-200 px-3 py-2">Группы доступа</th>
              <th className="border-b border-slate-200 px-4 py-2 text-right">Действие</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {vmState.users.map((user) => {
              const isAdmin = user.groups.includes('Administrators');
              const isRdp = user.groups.includes('Remote Desktop Users');
              return (
                <tr key={user.username} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <p className="font-mono font-semibold text-slate-900">{user.username}</p>
                    <p className="text-[11px] text-slate-500">{user.fullName}</p>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        user.enabled ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {user.enabled ? '● Активна' : '○ Отключена'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isAdmin}
                          onChange={() =>
                            handleToggleGroup(user.username, 'Administrators', isAdmin)
                          }
                          aria-label={`Группа Administrators для ${user.username}`}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                        />
                        <span className={isAdmin ? 'font-semibold text-amber-700' : ''}>
                          Administrators
                        </span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isRdp}
                          onChange={() =>
                            handleToggleGroup(user.username, 'Remote Desktop Users', isRdp)
                          }
                          aria-label={`Группа Remote Desktop Users для ${user.username}`}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                        />
                        <span>RDP Users</span>
                      </label>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(user.username, !user.enabled)}
                      aria-label={
                        user.enabled
                          ? `Отключить пользователя ${user.username}`
                          : `Включить пользователя ${user.username}`
                      }
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        user.enabled
                          ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          : 'bg-sky-600 text-white hover:bg-sky-700'
                      }`}
                    >
                      {user.enabled ? 'Отключить' : 'Включить'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
