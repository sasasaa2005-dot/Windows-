import {
  addFirewallRule,
  appendLog,
  createUser,
  isValidIpv4,
  killProcess,
  resolveHostAddress,
  setFirewallEnabled,
  setServiceStartup,
  setServiceStatus,
  setUserEnabled,
  setUserGroupMembership,
  updateFirewallRuleAction,
  updateNetworkConfig,
  updateNodePermission,
} from './actions';
import { CommandResult, NtfsPermission, StartupType, VmState } from './types';

function normalizePath(inputPath: string, cwd: string): string {
  let clean = inputPath.trim().replace(/\//g, '\\').replace(/^"|"$/g, '');
  if (!clean || clean === '.') return cwd;
  if (clean === '\\' || clean.toLowerCase() === 'c:' || clean.toLowerCase() === 'c:\\') {
    return 'C:\\';
  }
  if (clean === '..') {
    if (cwd === 'C:\\') return 'C:\\';
    const parts = cwd.split('\\').filter(Boolean);
    parts.pop();
    return parts.length <= 1 ? 'C:\\' : parts.join('\\');
  }
  if (/^[a-zA-Z]:\\/.test(clean)) {
    return clean.endsWith('\\') && clean.length > 3 ? clean.slice(0, -1) : clean;
  }
  const base = cwd.endsWith('\\') ? cwd.slice(0, -1) : cwd;
  return `${base}\\${clean}`;
}

export function executeCommand(state: VmState, rawInput: string, cwd: string): CommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { nextState: state, outputLines: [], nextCwd: cwd, mutated: false };
  }

  const historyState: VmState = {
    ...state,
    commandHistory: [...state.commandHistory, trimmed].slice(-50),
  };

  const parts = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g)?.map((t) => t.replace(/^"|"$/g, '')) ?? [];
  const cmd = parts[0]?.toLowerCase() ?? '';
  const args = parts.slice(1);

  if (cmd === 'cls' || cmd === 'clear') {
    return { nextState: historyState, outputLines: [], nextCwd: cwd, clearScreen: true, mutated: false };
  }

  if (cmd === 'help') {
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: [
        'Доступные команды WinLab CMD:',
        '  whoami, hostname, ver, systeminfo      — сведения о системе и пользователе',
        '  dir, cd <путь>, type <файл>            — навигация и чтение файлов',
        '  tasklist                               — список запущенных процессов',
        '  taskkill /IM <имя> /F | /PID <id> /F   — завершение процесса',
        '  sc query | sc start <имя> | sc stop <имя>',
        '  sc config <имя> start= auto|manual|disabled — управление службами',
        '  ipconfig [/all | /flushdns]            — конфигурация сети TCP/IP',
        '  ping <узел>                            — проверка сетевой связности',
        '  netsh interface ip set address Ethernet0 static <IP> <Маска> <Шлюз>',
        '  netsh interface ip set dns Ethernet0 static <DNS>',
        '  netsh advfirewall set allprofiles state on|off',
        '  netsh advfirewall firewall set rule port=<N> action=allow|block',
        '  net user [<имя> /add | /active:yes|no] — управление пользователями',
        '  net localgroup Administrators <имя> /add|/delete',
        '  icacls <путь> [/remove <имя> | /grant <имя>:F|M|R]',
        '  sfc /scannow                           — проверка целостности файлов ОС',
        '  cls                                    — очистить экран терминала',
      ],
    };
  }

  if (cmd === 'whoami') {
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: [`${state.hostname.toLowerCase()}\\${state.currentUser}`],
    };
  }

  if (cmd === 'hostname') {
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: [state.hostname],
    };
  }

  if (cmd === 'ver') {
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: ['', `Microsoft Windows [Версия 10.0.22631.4317] — ${state.osVersion}`, ''],
    };
  }

  if (cmd === 'systeminfo') {
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: [
        `Имя узла:                     ${state.hostname}`,
        `Название ОС:                  ${state.osVersion}`,
        `Текущий пользователь:         ${state.currentUser}`,
        `Сетевой адаптер:              ${state.network.adapterName} (${state.network.ip})`,
        `Брандмауэр Windows:           ${state.firewallEnabled ? 'Включён' : 'Отключён'}`,
        `Активных процессов:           ${state.processes.length}`,
      ],
    };
  }

  if (cmd === 'dir' || cmd === 'ls') {
    const targetDir = args[0] ? normalizePath(args[0], cwd) : cwd;
    const exists = state.files.find(
      (f) => f.path.toLowerCase() === targetDir.toLowerCase() && f.type === 'dir'
    );
    if (!exists) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [`Каталог "${targetDir}" не найден.`],
      };
    }
    const children = state.files.filter(
      (f) => f.parent?.toLowerCase() === exists.path.toLowerCase()
    );
    const lines = [
      ` Содержимое папки ${exists.path}`,
      '',
      ...children.map((c) => {
        const marker = c.type === 'dir' ? '<DIR>     ' : '          ';
        return `${c.modifiedAt}   ${marker} ${c.name}`;
      }),
      `               Файлов и папок: ${children.length}`,
    ];
    return { nextState: historyState, nextCwd: cwd, mutated: false, outputLines: lines };
  }

  if (cmd === 'cd') {
    if (!args[0]) {
      return { nextState: historyState, nextCwd: cwd, mutated: false, outputLines: [cwd] };
    }
    const target = normalizePath(args.join(' '), cwd);
    const dir = state.files.find(
      (f) => f.path.toLowerCase() === target.toLowerCase() && f.type === 'dir'
    );
    if (!dir) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: ['Системе не удаётся найти указанный путь.'],
      };
    }
    return { nextState: historyState, nextCwd: dir.path, mutated: false, outputLines: [] };
  }

  if (cmd === 'type' || cmd === 'cat') {
    if (!args[0]) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: ['Ошибка синтаксиса. Пример: type C:\\Windows\\System32\\drivers\\etc\\hosts'],
      };
    }
    const target = normalizePath(args[0], cwd);
    const file = state.files.find(
      (f) => f.path.toLowerCase() === target.toLowerCase() && f.type === 'file'
    );
    if (!file) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [`Не удаётся найти файл: ${target}`],
      };
    }
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: (file.content ?? '').split(/\r?\n/),
    };
  }

  if (cmd === 'tasklist') {
    const header = [
      'Имя образа                     PID  Пользователь   ЦП %   Память',
      '========================= ========  ============  =====  =========',
    ];
    const rows = state.processes.map((p) => {
      const nameCol = p.name.padEnd(25, ' ');
      const pidCol = String(p.pid).padStart(8, ' ');
      const userCol = p.user.padEnd(12, ' ');
      const cpuCol = `${p.cpu}%`.padStart(5, ' ');
      const ramCol = `${p.ramMb} MB`.padStart(9, ' ');
      return `${nameCol} ${pidCol}  ${userCol}  ${cpuCol}  ${ramCol}`;
    });
    return { nextState: historyState, nextCwd: cwd, mutated: false, outputLines: [...header, ...rows] };
  }

  if (cmd === 'taskkill') {
    const imIdx = args.findIndex((a) => a.toLowerCase() === '/im');
    const pidIdx = args.findIndex((a) => a.toLowerCase() === '/pid');
    if (imIdx !== -1 && args[imIdx + 1]) {
      const res = killProcess(historyState, { name: args[imIdx + 1] });
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [res.message],
      };
    }
    if (pidIdx !== -1 && args[pidIdx + 1]) {
      const pid = Number(args[pidIdx + 1]);
      if (Number.isNaN(pid)) {
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          isError: true,
          outputLines: ['Неверный формат PID.'],
        };
      }
      const res = killProcess(historyState, { pid });
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [res.message],
      };
    }
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      isError: true,
      outputLines: ['Использование: taskkill /IM <имя_процесса> /F  или  taskkill /PID <номер> /F'],
    };
  }

  if (cmd === 'sc') {
    const sub = args[0]?.toLowerCase();
    if (sub === 'query') {
      const targetName = args[1];
      const list = targetName
        ? state.services.filter((s) => s.name.toLowerCase() === targetName.toLowerCase())
        : state.services;
      if (list.length === 0) {
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          isError: true,
          outputLines: [`Служба "${targetName}" не найдена.`],
        };
      }
      const lines = list.flatMap((s) => [
        `SERVICE_NAME: ${s.name}`,
        `  DISPLAY_NAME : ${s.displayName}`,
        `  STATE        : ${s.status === 'running' ? '4  RUNNING' : '1  STOPPED'}`,
        `  START_TYPE   : ${s.startup.toUpperCase()}`,
        '',
      ]);
      return { nextState: historyState, nextCwd: cwd, mutated: false, outputLines: lines };
    }
    if (sub === 'start' && args[1]) {
      const res = setServiceStatus(historyState, args[1], 'running');
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [res.message],
      };
    }
    if (sub === 'stop' && args[1]) {
      const res = setServiceStatus(historyState, args[1], 'stopped');
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [res.message],
      };
    }
    if (sub === 'config' && args[1]) {
      const joined = args.slice(2).join(' ');
      const match = joined.match(/start=\s*(auto|manual|disabled)/i);
      if (!match) {
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          isError: true,
          outputLines: ['Синтаксис: sc config <Служба> start= auto|manual|disabled'],
        };
      }
      const startup = match[1].toLowerCase() as StartupType;
      const res = setServiceStartup(historyState, args[1], startup);
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [res.message],
      };
    }
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      isError: true,
      outputLines: [
        'Использование sc:',
        '  sc query [имя_службы]',
        '  sc start <имя_службы>',
        '  sc stop <имя_службы>',
        '  sc config <имя_службы> start= auto|manual|disabled',
      ],
    };
  }

  if (cmd === 'ipconfig') {
    const flag = args[0]?.toLowerCase();
    if (flag === '/flushdns') {
      const next = appendLog(
        { ...historyState, dnsFlushed: true },
        'Сведения',
        'DNS-Client',
        1008,
        'Кэш сопоставителя DNS успешно очищен.'
      );
      return {
        nextState: next,
        nextCwd: cwd,
        mutated: true,
        outputLines: ['Настройка протокола IP для Windows', '', 'Кэш сопоставителя DNS успешно очищен.'],
      };
    }
    const baseLines = [
      'Настройка протокола IP для Windows',
      '',
      `Адаптер Ethernet ${state.network.adapterName}:`,
      `   DHCP включён . . . . . . . . . . . : ${state.network.dhcp ? 'Да' : 'Нет'}`,
      `   IPv4-адрес . . . . . . . . . . . . : ${state.network.ip}`,
      `   Маска подсети  . . . . . . . . . . : ${state.network.mask}`,
      `   Основной шлюз  . . . . . . . . . . : ${state.network.gateway}`,
    ];
    if (flag === '/all') {
      baseLines.push(
        `   Физический адрес (MAC) . . . . . . : ${state.network.mac}`,
        `   DNS-серверы  . . . . . . . . . . . : ${state.network.dns}`
      );
    }
    return { nextState: historyState, nextCwd: cwd, mutated: false, outputLines: baseLines };
  }

  if (cmd === 'ping') {
    const target = args[0];
    if (!target) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: ['Использование: ping <IP-адрес или доменное имя>'],
      };
    }
    const resolved = resolveHostAddress(state, target);
    if (!resolved.ip) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [resolved.reason ?? `Узел ${target} недоступен.`],
      };
    }

    const hostKey = target.toLowerCase();
    const updatedPings = historyState.successfulPings.includes(hostKey)
      ? historyState.successfulPings
      : [...historyState.successfulPings, hostKey];

    const next = appendLog(
      { ...historyState, successfulPings: updatedPings },
      'Сведения',
      'ICMP-Ping',
      1001,
      `Успешная проверка связи с ${target} [${resolved.ip}].`
    );

    return {
      nextState: next,
      nextCwd: cwd,
      mutated: true,
      outputLines: [
        `Обмен пакетами с ${target} [${resolved.ip}] с 32 байтами данных:`,
        `Ответ от ${resolved.ip}: число байт=32 время=1мс TTL=128`,
        `Ответ от ${resolved.ip}: число байт=32 время=2мс TTL=128`,
        `Ответ от ${resolved.ip}: число байт=32 время=1мс TTL=128`,
        `Ответ от ${resolved.ip}: число байт=32 время=1мс TTL=128`,
        '',
        `Статистика Ping для ${resolved.ip}:`,
        '    Пакетов: отправлено = 4, получено = 4, потеряно = 0 (0% потерь)',
      ],
    };
  }

  if (cmd === 'netsh') {
    const lowerArgs = args.map((a) => a.toLowerCase());
    // netsh interface ip set address <iface> static <ip> <mask> <gw>
    if (
      lowerArgs[0] === 'interface' &&
      (lowerArgs[1] === 'ip' || lowerArgs[1] === 'ipv4') &&
      lowerArgs[2] === 'set' &&
      lowerArgs[3] === 'address'
    ) {
      const staticIdx = lowerArgs.indexOf('static');
      if (staticIdx !== -1 && args[staticIdx + 1] && args[staticIdx + 2] && args[staticIdx + 3]) {
        const res = updateNetworkConfig(historyState, {
          dhcp: false,
          ip: args[staticIdx + 1],
          mask: args[staticIdx + 2],
          gateway: args[staticIdx + 3],
        });
        return {
          nextState: res.state,
          nextCwd: cwd,
          mutated: res.ok,
          isError: !res.ok,
          outputLines: [res.message],
        };
      }
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [
          'Синтаксис: netsh interface ip set address Ethernet0 static <IP> <Маска> <Шлюз>',
        ],
      };
    }

    // netsh interface ip set dns <iface> static <dns>
    if (
      lowerArgs[0] === 'interface' &&
      (lowerArgs[1] === 'ip' || lowerArgs[1] === 'ipv4') &&
      lowerArgs[2] === 'set' &&
      lowerArgs[3] === 'dns'
    ) {
      const staticIdx = lowerArgs.indexOf('static');
      const dnsIp = staticIdx !== -1 ? args[staticIdx + 1] : args[args.length - 1];
      if (dnsIp && isValidIpv4(dnsIp)) {
        const res = updateNetworkConfig(historyState, { dns: dnsIp });
        return {
          nextState: res.state,
          nextCwd: cwd,
          mutated: res.ok,
          isError: !res.ok,
          outputLines: [res.message],
        };
      }
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: ['Синтаксис: netsh interface ip set dns Ethernet0 static 192.168.10.53'],
      };
    }

    // netsh advfirewall set allprofiles state on|off
    if (lowerArgs[0] === 'advfirewall' && lowerArgs[1] === 'set') {
      const stateWord = lowerArgs[lowerArgs.length - 1];
      if (stateWord === 'on' || stateWord === 'off') {
        const next = setFirewallEnabled(historyState, stateWord === 'on');
        return {
          nextState: next,
          nextCwd: cwd,
          mutated: true,
          outputLines: ['ОК.', `Брандмауэр Windows: ${stateWord === 'on' ? 'Включён' : 'Отключён'}.`],
        };
      }
    }

    // netsh advfirewall firewall set|add rule port=445 action=block
    if (lowerArgs[0] === 'advfirewall' && lowerArgs[1] === 'firewall') {
      const joined = args.join(' ');
      const portMatch = joined.match(/(?:local)?port=(\d+)/i);
      const actionMatch = joined.match(/action=(allow|block)/i);
      const nameMatch = joined.match(/name=([^\s]+)/i);

      if (portMatch && actionMatch) {
        const port = Number(portMatch[1]);
        const action = actionMatch[1].toLowerCase() as 'allow' | 'block';
        const existing = historyState.firewallRules.find(
          (r) => r.port === port && r.direction === 'inbound'
        );
        if (existing) {
          const next = updateFirewallRuleAction(historyState, existing.id, action);
          return {
            nextState: next,
            nextCwd: cwd,
            mutated: true,
            outputLines: [
              'ОК.',
              `Правило для порта TCP/${port}: действие изменено на ${action === 'allow' ? 'Разрешить' : 'Блокировать'}.`,
            ],
          };
        }
        const res = addFirewallRule(historyState, {
          name: nameMatch?.[1] || `Правило TCP ${port}`,
          direction: 'inbound',
          protocol: 'TCP',
          port,
          action,
          enabled: true,
          description: 'Создано через утилиту netsh advfirewall.',
        });
        return {
          nextState: res.state,
          nextCwd: cwd,
          mutated: res.ok,
          isError: !res.ok,
          outputLines: [res.message],
        };
      }
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [
          'Синтаксис: netsh advfirewall firewall set rule port=<Порт> action=allow|block',
        ],
      };
    }

    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      isError: true,
      outputLines: ['Неизвестная подкоманда netsh. Введите help для справки.'],
    };
  }

  if (cmd === 'net') {
    const sub = args[0]?.toLowerCase();
    if (sub === 'user') {
      if (args.length === 1) {
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          outputLines: [
            `Учётные записи пользователей для \\\\${state.hostname}`,
            '--------------------------------------------------',
            ...state.users.map(
              (u) =>
                `${u.username.padEnd(18, ' ')} [${u.enabled ? 'Включена ' : 'Отключена'}]  Группы: ${u.groups.join(', ')}`
            ),
            'Команда выполнена успешно.',
          ],
        };
      }
      const username = args[1];
      const rest = args.slice(2).map((r) => r.toLowerCase());
      if (rest.includes('/add')) {
        const res = createUser(historyState, username);
        return {
          nextState: res.state,
          nextCwd: cwd,
          mutated: res.ok,
          isError: !res.ok,
          outputLines: [res.message],
        };
      }
      const activeFlag = rest.find((r) => r.startsWith('/active:'));
      if (activeFlag) {
        const val = activeFlag.split(':')[1];
        if (val === 'yes' || val === 'no') {
          const res = setUserEnabled(historyState, username, val === 'yes');
          return {
            nextState: res.state,
            nextCwd: cwd,
            mutated: res.ok,
            isError: !res.ok,
            outputLines: [res.message],
          };
        }
      }
      const found = state.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (found) {
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          outputLines: [
            `Имя пользователя:     ${found.username}`,
            `Полное имя:           ${found.fullName}`,
            `Учётная запись акт.:  ${found.enabled ? 'Да' : 'Нет'}`,
            `Локальные группы:     ${found.groups.join(', ')}`,
          ],
        };
      }
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [`Пользователь "${username}" не найден. Для создания используйте: net user ${username} /add`],
      };
    }

    if (sub === 'localgroup') {
      if (args.length === 1) {
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          outputLines: ['*Administrators', '*Users', '*Remote Desktop Users'],
        };
      }
      const groupName = args[1];
      if (args.length === 2) {
        const members = state.users
          .filter((u) => u.groups.some((g) => g.toLowerCase() === groupName.toLowerCase()))
          .map((u) => u.username);
        return {
          nextState: historyState,
          nextCwd: cwd,
          mutated: false,
          outputLines: [`Члены группы ${groupName}:`, '-----------------------', ...members],
        };
      }
      const username = args[2];
      const flag = args[3]?.toLowerCase();
      if (flag === '/add' || flag === '/delete') {
        const res = setUserGroupMembership(historyState, username, groupName, flag === '/add');
        return {
          nextState: res.state,
          nextCwd: cwd,
          mutated: res.ok,
          isError: !res.ok,
          outputLines: [res.message],
        };
      }
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: ['Синтаксис: net localgroup Administrators <имя> /add|/delete'],
      };
    }
  }

  if (cmd === 'icacls') {
    if (!args[0]) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: ['Синтаксис: icacls <путь> [/remove <пользователь> | /grant <пользователь>:F|M|R]'],
      };
    }
    const targetPath = normalizePath(args[0], cwd);
    const node = state.files.find((f) => f.path.toLowerCase() === targetPath.toLowerCase());
    if (!node) {
      return {
        nextState: historyState,
        nextCwd: cwd,
        mutated: false,
        isError: true,
        outputLines: [`Не удаётся найти указанный путь: ${targetPath}`],
      };
    }

    const removeIdx = args.findIndex((a) => a.toLowerCase() === '/remove');
    if (removeIdx !== -1 && args[removeIdx + 1]) {
      const principal = args[removeIdx + 1];
      const res = updateNodePermission(historyState, node.path, principal, 'None');
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [`Обработан файл/папка: ${node.path}`, res.message],
      };
    }

    const grantIdx = args.findIndex((a) => a.toLowerCase() === '/grant');
    if (grantIdx !== -1 && args[grantIdx + 1]) {
      const [principal, permCode] = args[grantIdx + 1].split(':');
      const code = (permCode ?? 'R').toUpperCase();
      const perm: NtfsPermission =
        code.includes('F') ? 'FullControl' : code.includes('M') ? 'Modify' : 'Read';
      const res = updateNodePermission(historyState, node.path, principal, perm);
      return {
        nextState: res.state,
        nextCwd: cwd,
        mutated: res.ok,
        isError: !res.ok,
        outputLines: [`Обработан файл/папка: ${node.path}`, res.message],
      };
    }

    const entries = Object.entries(node.permissions ?? {});
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      outputLines: [
        node.path,
        ...entries.map(([principal, perm]) => `  ${principal}:(${perm})`),
        'Успешно обработано объектов: 1',
      ],
    };
  }

  if (cmd === 'sfc') {
    if (args[0]?.toLowerCase() === '/scannow') {
      const next = appendLog(
        { ...historyState, sfcScanned: true },
        'Сведения',
        'Windows-Resource-Protection',
        100,
        'Проверка целостности системных файлов (sfc /scannow) завершена успешно.'
      );
      return {
        nextState: next,
        nextCwd: cwd,
        mutated: true,
        outputLines: [
          'Начато сканирование системы. Этот процесс займёт некоторое время.',
          'Начало стадии проверки при сканировании системы.',
          'Проверка 100% завершена.',
          '',
          'Защита ресурсов Windows обнаружила и успешно восстановила повреждённые системные файлы.',
        ],
      };
    }
    return {
      nextState: historyState,
      nextCwd: cwd,
      mutated: false,
      isError: true,
      outputLines: ['Использование: sfc /scannow'],
    };
  }

  return {
    nextState: historyState,
    nextCwd: cwd,
    mutated: false,
    isError: true,
    outputLines: [
      `"${parts[0]}" не является внутренней или внешней командой.`,
      'Введите help, чтобы увидеть список доступных команд администрирования.',
    ],
  };
}
