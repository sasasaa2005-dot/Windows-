import {
  NtfsPermission,
  StartupType,
  VmEventLog,
  VmFirewallRule,
  VmNetworkConfig,
  VmState,
} from './types';

function formatLogTime(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function appendLog(
  state: VmState,
  level: VmEventLog['level'],
  source: string,
  eventId: number,
  message: string
): VmState {
  const entry: VmEventLog = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: formatLogTime(),
    level,
    source,
    eventId,
    message,
  };
  return {
    ...state,
    logs: [entry, ...state.logs].slice(0, 50),
  };
}

export function calculateCpuUsage(state: VmState): number {
  const sum = state.processes.reduce((acc, p) => acc + p.cpu, 0);
  return Math.min(100, Math.max(2, Math.round(sum)));
}

export function calculateRamUsage(state: VmState): { usedMb: number; totalMb: number; percent: number } {
  const totalMb = 8192;
  const usedMb = Math.min(
    totalMb - 128,
    state.processes.reduce((acc, p) => acc + p.ramMb, 480)
  );
  return {
    usedMb,
    totalMb,
    percent: Math.round((usedMb / totalMb) * 100),
  };
}

export function isValidIpv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

export function isCorporateSubnetIp(ip: string): boolean {
  if (!isValidIpv4(ip)) return false;
  const parts = ip.trim().split('.').map(Number);
  return parts[0] === 192 && parts[1] === 168 && parts[2] === 10 && parts[3] >= 2 && parts[3] <= 254 && parts[3] !== 53;
}

export function isGatewayReachable(state: VmState): boolean {
  const { ip, mask, gateway } = state.network;
  return (
    isCorporateSubnetIp(ip) &&
    mask.trim() === '255.255.255.0' &&
    gateway.trim() === '192.168.10.1'
  );
}

export function isDnsOperational(state: VmState): boolean {
  const dnsSvc = state.services.find((s) => s.name.toLowerCase() === 'dnscache');
  const dnsSvcUp = !dnsSvc || dnsSvc.status === 'running';
  return isGatewayReachable(state) && state.network.dns.trim() === '192.168.10.53' && dnsSvcUp;
}

export function getHostsFileContent(state: VmState): string {
  const hosts = state.files.find(
    (f) => f.path.toLowerCase() === 'c:\\windows\\system32\\drivers\\etc\\hosts'
  );
  return hosts?.content ?? '';
}

export function resolveHostAddress(state: VmState, host: string): { ip: string | null; reason?: string } {
  const target = host.trim().toLowerCase();
  if (!target) return { ip: null, reason: 'Не указан узел' };

  if (target === 'localhost' || target === '127.0.0.1') {
    return { ip: '127.0.0.1' };
  }

  if (isValidIpv4(target)) {
    if (target === state.network.ip.trim()) {
      return { ip: target };
    }
    if (isGatewayReachable(state)) {
      return { ip: target };
    }
    return { ip: null, reason: 'Заданный узел недоступен (проверьте IP, маску и шлюз)' };
  }

  // Check hosts file overrides first (real Windows DNS resolution order!)
  const hostsContent = getHostsFileContent(state);
  const lines = hostsContent.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;
    const tokens = line.split(/\s+/);
    if (tokens.length >= 2 && isValidIpv4(tokens[0])) {
      const names = tokens.slice(1).map((n) => n.toLowerCase());
      if (names.includes(target)) {
        return { ip: tokens[0] };
      }
    }
  }

  if (!isGatewayReachable(state)) {
    return { ip: null, reason: 'При проверке связи не удалось обнаружить узел (нет маршрута до шлюза)' };
  }

  if (!isDnsOperational(state)) {
    return { ip: null, reason: 'DNS-сервер не отвечает (проверьте адрес DNS 192.168.10.53 и службу Dnscache)' };
  }

  const corpRecords: Record<string, string> = {
    'portal.corp.local': '192.168.10.20',
    'bank.corp.local': '192.168.10.45',
    'dc01.corp.local': '192.168.10.53',
    'files.corp.local': '192.168.10.15',
    'print.corp.local': '192.168.10.30',
  };

  if (corpRecords[target]) {
    return { ip: corpRecords[target] };
  }

  return { ip: null, reason: `Не удалось разрешить имя узла ${host}` };
}

export function getNetworkStatusSummary(state: VmState): {
  status: 'connected' | 'limited' | 'disconnected';
  label: string;
  detail: string;
} {
  if (!isGatewayReachable(state)) {
    return {
      status: 'disconnected',
      label: 'Нет доступа к сети',
      detail: 'IP-адрес, маска подсети или основной шлюз не соответствуют корпоративной сети 192.168.10.0/24.',
    };
  }
  if (!isDnsOperational(state)) {
    return {
      status: 'limited',
      label: 'Ограниченный доступ (DNS)',
      detail: 'Шлюз доступен, но разрешение имён не работает. Проверьте предпочитаемый DNS (192.168.10.53).',
    };
  }
  return {
    status: 'connected',
    label: 'Подключено · corp.local',
    detail: 'Сетевой адаптер Ethernet0 работает штатно. Шлюз и DNS доступны.',
  };
}

export function killProcess(
  state: VmState,
  selector: { pid?: number; name?: string }
): { state: VmState; ok: boolean; message: string } {
  const proc = state.processes.find((p) => {
    if (selector.pid !== undefined) return p.pid === selector.pid;
    if (selector.name !== undefined) return p.name.toLowerCase() === selector.name.toLowerCase();
    return false;
  });

  if (!proc) {
    return {
      state,
      ok: false,
      message: 'Процесс не найден.',
    };
  }

  if (proc.critical) {
    return {
      state: appendLog(
        state,
        'Предупреждение',
        'Kernel-Process',
        4689,
        `Отказано в завершении системного процесса ${proc.name} (PID ${proc.pid}).`
      ),
      ok: false,
      message: `Отказано в доступе: ${proc.name} является критическим процессом Windows.`,
    };
  }

  const next = appendLog(
    {
      ...state,
      processes: state.processes.filter((p) => p.pid !== proc.pid),
    },
    'Сведения',
    'TaskManager',
    4689,
    `Процесс ${proc.name} (PID ${proc.pid}) успешно завершён администратором.`
  );

  return {
    state: next,
    ok: true,
    message: `Успешно: процесс "${proc.name}" с идентификатором ${proc.pid} завершён.`,
  };
}

export function setServiceStatus(
  state: VmState,
  serviceName: string,
  targetStatus: 'running' | 'stopped'
): { state: VmState; ok: boolean; message: string } {
  const svc = state.services.find((s) => s.name.toLowerCase() === serviceName.toLowerCase());
  if (!svc) {
    return { state, ok: false, message: `Служба "${serviceName}" не найдена.` };
  }

  if (targetStatus === 'running' && svc.startup === 'disabled') {
    return {
      state: appendLog(
        state,
        'Ошибка',
        'Service Control Manager',
        7000,
        `Не удалось запустить службу ${svc.name}: тип запуска установлен как «Отключена».`
      ),
      ok: false,
      message: `Невозможно запустить службу "${svc.displayName}", так как она отключена. Сначала измените тип запуска на «Автоматически» или «Вручную».`,
    };
  }

  if (svc.status === targetStatus) {
    return {
      state,
      ok: true,
      message: `Служба "${svc.displayName}" уже находится в состоянии «${targetStatus === 'running' ? 'Выполняется' : 'Остановлена'}».`,
    };
  }

  const services = state.services.map((s) =>
    s.name.toLowerCase() === svc.name.toLowerCase() ? { ...s, status: targetStatus } : s
  );

  // Sync MpsSvc with firewallEnabled for realism
  let firewallEnabled = state.firewallEnabled;
  if (svc.name.toLowerCase() === 'mpssvc') {
    firewallEnabled = targetStatus === 'running';
  }

  const next = appendLog(
    { ...state, services, firewallEnabled },
    'Сведения',
    'Service Control Manager',
    7036,
    `Служба «${svc.displayName}» (${svc.name}) перешла в состояние «${targetStatus === 'running' ? 'Выполняется' : 'Остановлена'}».`
  );

  return {
    state: next,
    ok: true,
    message: `Служба "${svc.name}" ${targetStatus === 'running' ? 'запущена' : 'остановлена'}.`,
  };
}

export function setServiceStartup(
  state: VmState,
  serviceName: string,
  startup: StartupType
): { state: VmState; ok: boolean; message: string } {
  const svc = state.services.find((s) => s.name.toLowerCase() === serviceName.toLowerCase());
  if (!svc) {
    return { state, ok: false, message: `Служба "${serviceName}" не найдена.` };
  }

  const services = state.services.map((s) =>
    s.name.toLowerCase() === svc.name.toLowerCase() ? { ...s, startup } : s
  );

  const startupLabel =
    startup === 'auto' ? 'Автоматически' : startup === 'manual' ? 'Вручную' : 'Отключена';

  const next = appendLog(
    { ...state, services },
    'Сведения',
    'Service Control Manager',
    7040,
    `Тип запуска службы «${svc.displayName}» (${svc.name}) изменён на «${startupLabel}».`
  );

  return {
    state: next,
    ok: true,
    message: `Тип запуска службы "${svc.name}" изменён на «${startupLabel}».`,
  };
}

export function createUser(
  state: VmState,
  username: string,
  fullName?: string
): { state: VmState; ok: boolean; message: string } {
  const cleanName = username.trim();
  if (!/^[a-zA-Z0-9._-]{2,24}$/.test(cleanName)) {
    return {
      state,
      ok: false,
      message: 'Имя пользователя должно содержать от 2 до 24 латинских символов, цифр или . _ -',
    };
  }
  if (state.users.some((u) => u.username.toLowerCase() === cleanName.toLowerCase())) {
    return {
      state,
      ok: false,
      message: `Учётная запись "${cleanName}" уже существует.`,
    };
  }

  const nextUser = {
    username: cleanName,
    fullName: fullName?.trim() || cleanName,
    enabled: true,
    groups: ['Users'],
    passwordLastSet: 'Сегодня',
  };

  const next = appendLog(
    { ...state, users: [...state.users, nextUser] },
    'Сведения',
    'Security-Auditing',
    4720,
    `Создана локальная учётная запись пользователя ${cleanName}.`
  );

  return {
    state: next,
    ok: true,
    message: `Пользователь "${cleanName}" успешно создан и добавлен в группу Users.`,
  };
}

export function setUserEnabled(
  state: VmState,
  username: string,
  enabled: boolean
): { state: VmState; ok: boolean; message: string } {
  const user = state.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (!user) {
    return { state, ok: false, message: `Пользователь "${username}" не найден.` };
  }
  if (user.username.toLowerCase() === 'admin' && !enabled) {
    return { state, ok: false, message: 'Нельзя отключить текущую активную учётную запись Admin.' };
  }

  const users = state.users.map((u) =>
    u.username.toLowerCase() === user.username.toLowerCase() ? { ...u, enabled } : u
  );

  const next = appendLog(
    { ...state, users },
    'Сведения',
    'Security-Auditing',
    enabled ? 4722 : 4725,
    `Учётная запись ${user.username} ${enabled ? 'включена' : 'отключена'}.`
  );

  return {
    state: next,
    ok: true,
    message: `Учётная запись "${user.username}" ${enabled ? 'включена' : 'отключена'}.`,
  };
}

export function setUserGroupMembership(
  state: VmState,
  username: string,
  groupName: string,
  member: boolean
): { state: VmState; ok: boolean; message: string } {
  const user = state.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (!user) {
    return { state, ok: false, message: `Пользователь "${username}" не найден.` };
  }
  if (
    user.username.toLowerCase() === 'admin' &&
    groupName.toLowerCase() === 'administrators' &&
    !member
  ) {
    return {
      state,
      ok: false,
      message: 'Нельзя удалить текущую учётную запись Admin из группы Administrators.',
    };
  }

  const canonicalGroup =
    groupName.toLowerCase() === 'administrators'
      ? 'Administrators'
      : groupName.toLowerCase() === 'remote desktop users'
        ? 'Remote Desktop Users'
        : 'Users';

  const users = state.users.map((u) => {
    if (u.username.toLowerCase() !== user.username.toLowerCase()) return u;
    const hasGroup = u.groups.includes(canonicalGroup);
    if (member && !hasGroup) {
      return { ...u, groups: [...u.groups, canonicalGroup] };
    }
    if (!member && hasGroup) {
      return { ...u, groups: u.groups.filter((g) => g !== canonicalGroup) };
    }
    return u;
  });

  const next = appendLog(
    { ...state, users },
    'Сведения',
    'Security-Auditing',
    member ? 4732 : 4733,
    `Пользователь ${user.username} ${member ? 'добавлен в группу' : 'исключён из группы'} ${canonicalGroup}.`
  );

  return {
    state: next,
    ok: true,
    message: `Изменено членство "${user.username}" в группе ${canonicalGroup}.`,
  };
}

export function updateNetworkConfig(
  state: VmState,
  patch: Partial<VmNetworkConfig>
): { state: VmState; ok: boolean; message: string } {
  const nextNet: VmNetworkConfig = { ...state.network, ...patch };
  if (!nextNet.dhcp) {
    if (!isValidIpv4(nextNet.ip)) {
      return { state, ok: false, message: 'Некорректный IPv4-адрес.' };
    }
    if (!isValidIpv4(nextNet.mask)) {
      return { state, ok: false, message: 'Некорректная маска подсети.' };
    }
    if (!isValidIpv4(nextNet.gateway)) {
      return { state, ok: false, message: 'Некорректный адрес основного шлюза.' };
    }
    if (!isValidIpv4(nextNet.dns)) {
      return { state, ok: false, message: 'Некорректный адрес DNS-сервера.' };
    }
  }

  const next = appendLog(
    { ...state, network: nextNet },
    'Сведения',
    'Tcpip',
    4201,
    `Обновлены параметры адаптера ${nextNet.adapterName}: IP ${nextNet.ip}, маска ${nextNet.mask}, шлюз ${nextNet.gateway}, DNS ${nextNet.dns}.`
  );

  return {
    state: next,
    ok: true,
    message: 'Параметры сетевого адаптера успешно применены.',
  };
}

export function setFirewallEnabled(state: VmState, enabled: boolean): VmState {
  const services = state.services.map((s) =>
    s.name.toLowerCase() === 'mpssvc'
      ? { ...s, status: enabled ? ('running' as const) : ('stopped' as const), startup: enabled ? ('auto' as const) : s.startup }
      : s
  );
  return appendLog(
    { ...state, firewallEnabled: enabled, services },
    enabled ? 'Сведения' : 'Предупреждение',
    'Windows Firewall',
    enabled ? 2004 : 2003,
    `Брандмауэр Защитника Windows ${enabled ? 'включён для всех профилей' : 'отключён'}.`
  );
}

export function updateFirewallRuleAction(
  state: VmState,
  ruleId: string,
  action: 'allow' | 'block'
): VmState {
  const rule = state.firewallRules.find((r) => r.id === ruleId);
  if (!rule) return state;

  const firewallRules = state.firewallRules.map((r) =>
    r.id === ruleId ? { ...r, action, enabled: true } : r
  );

  return appendLog(
    { ...state, firewallRules },
    'Сведения',
    'Windows Firewall',
    2005,
    `Правило «${rule.name}» (${rule.protocol} ${rule.port}): действие изменено на «${action === 'allow' ? 'Разрешить' : 'Блокировать'}».`
  );
}

export function addFirewallRule(
  state: VmState,
  rule: Omit<VmFirewallRule, 'id'>
): { state: VmState; ok: boolean; message: string } {
  if (!rule.name.trim()) {
    return { state, ok: false, message: 'Введите название правила.' };
  }
  if (!Number.isInteger(rule.port) || rule.port < 1 || rule.port > 65535) {
    return { state, ok: false, message: 'Порт должен быть целым числом от 1 до 65535.' };
  }

  // If a rule already exists for same port & direction, update it cleanly
  const existing = state.firewallRules.find(
    (r) => r.port === rule.port && r.direction === rule.direction && r.protocol === rule.protocol
  );

  if (existing) {
    const updated = state.firewallRules.map((r) =>
      r.id === existing.id ? { ...r, name: rule.name.trim(), action: rule.action, enabled: true } : r
    );
    return {
      state: appendLog(
        { ...state, firewallRules: updated },
        'Сведения',
        'Windows Firewall',
        2005,
        `Обновлено правило для порта ${rule.protocol}/${rule.port}: ${rule.action === 'allow' ? 'Разрешить' : 'Блокировать'}.`
      ),
      ok: true,
      message: `Правило для порта ${rule.port} обновлено.`,
    };
  }

  const newRule: VmFirewallRule = {
    ...rule,
    id: `fw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: rule.name.trim(),
  };

  return {
    state: appendLog(
      { ...state, firewallRules: [...state.firewallRules, newRule] },
      'Сведения',
      'Windows Firewall',
      2004,
      `Добавлено правило брандмауэра «${newRule.name}» (${newRule.protocol} ${newRule.port} — ${newRule.action === 'allow' ? 'Разрешить' : 'Блокировать'}).`
    ),
    ok: true,
    message: `Правило «${newRule.name}» добавлено.`,
  };
}

export function updateFileContent(
  state: VmState,
  path: string,
  content: string
): { state: VmState; ok: boolean; message: string } {
  const file = state.files.find((f) => f.path.toLowerCase() === path.toLowerCase() && f.type === 'file');
  if (!file) {
    return { state, ok: false, message: `Файл ${path} не найден.` };
  }
  if (!file.editable) {
    return { state, ok: false, message: `Файл ${file.name} защищён от записи.` };
  }

  const files = state.files.map((f) =>
    f.path.toLowerCase() === file.path.toLowerCase()
      ? { ...f, content, modifiedAt: formatLogTime() }
      : f
  );

  return {
    state: appendLog(
      { ...state, files },
      'Сведения',
      'NTFS-FileSystem',
      4663,
      `Содержимое файла ${file.path} сохранено администратором.`
    ),
    ok: true,
    message: `Файл ${file.name} сохранён.`,
  };
}

export function updateNodePermission(
  state: VmState,
  path: string,
  principal: string,
  permission: NtfsPermission
): { state: VmState; ok: boolean; message: string } {
  const node = state.files.find((f) => f.path.toLowerCase() === path.toLowerCase());
  if (!node) {
    return { state, ok: false, message: `Объект ${path} не найден.` };
  }

  const currentPerms = { ...(node.permissions ?? {}) };
  if (permission === 'None') {
    delete currentPerms[principal];
  } else {
    currentPerms[principal] = permission;
  }

  const files = state.files.map((f) =>
    f.path.toLowerCase() === node.path.toLowerCase() ? { ...f, permissions: currentPerms } : f
  );

  return {
    state: appendLog(
      { ...state, files },
      'Сведения',
      'Security-Auditing',
      4670,
      `Обновлены права NTFS для ${node.path}: ${principal} -> ${permission === 'None' ? 'Удалён' : permission}.`
    ),
    ok: true,
    message: `Права доступа для ${principal} на ${node.path} обновлены.`,
  };
}
