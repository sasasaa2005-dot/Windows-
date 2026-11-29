import React, { useEffect, useState } from 'react';
import { Globe, Plus, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  addFirewallRule,
  getNetworkStatusSummary,
  setFirewallEnabled,
  updateFirewallRuleAction,
  updateNetworkConfig,
} from '../../sim/actions';
import { VmState } from '../../sim/types';

interface NetworkFirewallAppProps {
  vmState: VmState;
  onStateChange: (nextState: VmState, meta?: { isError?: boolean }) => void;
}

export const NetworkFirewallApp: React.FC<NetworkFirewallAppProps> = ({
  vmState,
  onStateChange,
}) => {
  const [tab, setTab] = useState<'adapter' | 'firewall'>('adapter');
  const [ip, setIp] = useState(vmState.network.ip);
  const [mask, setMask] = useState(vmState.network.mask);
  const [gateway, setGateway] = useState(vmState.network.gateway);
  const [dns, setDns] = useState(vmState.network.dns);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const [newRuleName, setNewRuleName] = useState('');
  const [newRulePort, setNewRulePort] = useState('');
  const [newRuleAction, setNewRuleAction] = useState<'allow' | 'block'>('allow');

  // Sync form fields when network changes from CLI or VM reset
  useEffect(() => {
    setIp(vmState.network.ip);
    setMask(vmState.network.mask);
    setGateway(vmState.network.gateway);
    setDns(vmState.network.dns);
  }, [vmState.network]);

  const netStatus = getNetworkStatusSummary(vmState);

  const handleSaveNetwork = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateNetworkConfig(vmState, {
      dhcp: false,
      ip: ip.trim(),
      mask: mask.trim(),
      gateway: gateway.trim(),
      dns: dns.trim(),
    });
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
  };

  const handleToggleFirewall = () => {
    const next = setFirewallEnabled(vmState, !vmState.firewallEnabled);
    setFeedback({
      text: !vmState.firewallEnabled
        ? 'Брандмауэр Защитника Windows включён.'
        : 'Брандмауэр Защитника Windows отключён.',
      isError: false,
    });
    onStateChange(next);
  };

  const handleRuleAction = (ruleId: string, action: 'allow' | 'block') => {
    const next = updateFirewallRuleAction(vmState, ruleId, action);
    setFeedback({ text: 'Правило брандмауэра обновлено.', isError: false });
    onStateChange(next);
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addFirewallRule(vmState, {
      name: newRuleName,
      direction: 'inbound',
      protocol: 'TCP',
      port: Number(newRulePort),
      action: newRuleAction,
      enabled: true,
      description: 'Пользовательское входящее правило.',
    });
    setFeedback({ text: res.message, isError: !res.ok });
    onStateChange(res.state, { isError: !res.ok });
    if (res.ok) {
      setNewRuleName('');
      setNewRulePort('');
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      {/* Segmented Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setTab('adapter');
              setFeedback(null);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'adapter'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Сетевой адаптер (TCP/IP)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('firewall');
              setFeedback(null);
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'firewall'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Брандмауэр Windows
          </button>
        </div>

        <span className="hidden sm:inline font-mono text-[11px] text-slate-500">
          {vmState.network.adapterName} · {vmState.network.mac}
        </span>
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

      <div className="min-h-0 flex-1 overflow-auto p-4">
        {tab === 'adapter' ? (
          <div className="space-y-4">
            {/* Connection Status Banner */}
            <div
              className={`rounded-lg border p-3.5 ${
                netStatus.status === 'connected'
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : netStatus.status === 'limited'
                    ? 'border-amber-200 bg-amber-50/70'
                    : 'border-rose-200 bg-rose-50/70'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{netStatus.label}</span>
              </div>
              <p className="mt-1 text-xs text-slate-700">{netStatus.detail}</p>
            </div>

            {/* IPv4 Config Form */}
            <form
              onSubmit={handleSaveNetwork}
              className="space-y-3.5 rounded-lg border border-slate-200 bg-white p-4"
            >
              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  Свойства протокола Интернета версии 4 (TCP/IPv4)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Корпоративная подсеть: 192.168.10.0/24 · Шлюз: 192.168.10.1 · DNS: 192.168.10.53
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="net-ip" className="block text-xs font-medium text-slate-700">
                    IPv4-адрес
                  </label>
                  <input
                    id="net-ip"
                    type="text"
                    value={ip}
                    onChange={(e) => setIp(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="net-mask" className="block text-xs font-medium text-slate-700">
                    Маска подсети
                  </label>
                  <input
                    id="net-mask"
                    type="text"
                    value={mask}
                    onChange={(e) => setMask(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="net-gw" className="block text-xs font-medium text-slate-700">
                    Основной шлюз
                  </label>
                  <input
                    id="net-gw"
                    type="text"
                    value={gateway}
                    onChange={(e) => setGateway(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="net-dns" className="block text-xs font-medium text-slate-700">
                    Предпочитаемый DNS-сервер
                  </label>
                  <input
                    id="net-dns"
                    type="text"
                    value={dns}
                    onChange={(e) => setDns(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="rounded-md bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 cursor-pointer"
                >
                  Применить настройки
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Master Firewall Toggle */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 ${
                vmState.firewallEnabled
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-rose-200 bg-rose-50/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {vmState.firewallEnabled ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-rose-700 shrink-0" aria-hidden="true" />
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Брандмауэр Защитника Windows:{' '}
                    {vmState.firewallEnabled ? 'Включён' : 'Отключён'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {vmState.firewallEnabled
                      ? 'Входящие подключения фильтруются согласно правилам ниже.'
                      : 'Внимание: защита сети отключена! Включите брандмауэр.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleFirewall}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  vmState.firewallEnabled
                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {vmState.firewallEnabled ? 'Отключить брандмауэр' : 'Включить брандмауэр'}
              </button>
            </div>

            {/* Inbound Rules Table */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-100 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="border-b border-slate-200 px-3.5 py-2">Правило</th>
                    <th className="border-b border-slate-200 px-3 py-2">Порт</th>
                    <th className="border-b border-slate-200 px-3 py-2">Действие</th>
                    <th className="border-b border-slate-200 px-3.5 py-2 text-right">Изменить</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {vmState.firewallRules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5">
                        <p className="font-medium text-slate-900">{rule.name}</p>
                        <p className="text-[11px] text-slate-500">{rule.description}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {rule.protocol} {rule.port}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            rule.action === 'allow' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {rule.action === 'allow' ? '● Разрешить' : '× Блокировать'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRuleAction(rule.id, 'allow')}
                            aria-label={`Разрешить порт ${rule.port}`}
                            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              rule.action === 'allow'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            Разрешить
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRuleAction(rule.id, 'block')}
                            aria-label={`Блокировать порт ${rule.port}`}
                            className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                              rule.action === 'block'
                                ? 'bg-rose-600 text-white'
                                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            Блокировать
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add Custom Port Rule */}
            <form
              onSubmit={handleAddRule}
              className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-white p-3"
            >
              <div className="min-w-[140px] flex-1">
                <label htmlFor="fw-rule-name" className="block text-[11px] font-medium text-slate-600">
                  Новое входящее правило
                </label>
                <input
                  id="fw-rule-name"
                  type="text"
                  value={newRuleName}
                  onChange={(e) => setNewRuleName(e.target.value)}
                  placeholder="Например, API сервис"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="w-24">
                <label htmlFor="fw-rule-port" className="block text-[11px] font-medium text-slate-600">
                  TCP Порт
                </label>
                <input
                  id="fw-rule-port"
                  type="number"
                  min={1}
                  max={65535}
                  value={newRulePort}
                  onChange={(e) => setNewRulePort(e.target.value)}
                  placeholder="8080"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1 font-mono text-xs focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="w-32">
                <label htmlFor="fw-rule-action" className="block text-[11px] font-medium text-slate-600">
                  Действие
                </label>
                <select
                  id="fw-rule-action"
                  value={newRuleAction}
                  onChange={(e) => setNewRuleAction(e.target.value as 'allow' | 'block')}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs focus:border-sky-500 focus:outline-none"
                >
                  <option value="allow">Разрешить</option>
                  <option value="block">Блокировать</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Добавить
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
