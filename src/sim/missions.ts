import {
  calculateCpuUsage,
  getHostsFileContent,
  isDnsOperational,
  isGatewayReachable,
} from './actions';
import { MissionDefinition, VmState } from './types';

function createBaseVmState(): VmState {
  return {
    hostname: 'WS-CORP-01',
    osVersion: 'Windows 11 Pro Enterprise Lab (Build 22631)',
    currentUser: 'Admin',
    uptimeSeconds: 14820,
    processes: [
      {
        pid: 4,
        name: 'System',
        description: 'Ядро операционной системы Windows',
        user: 'SYSTEM',
        cpu: 2,
        ramMb: 120,
        status: 'Выполняется',
        critical: true,
      },
      {
        pid: 512,
        name: 'svchost.exe',
        description: 'Хост-процесс служб Windows',
        user: 'SYSTEM',
        cpu: 4,
        ramMb: 340,
        status: 'Выполняется',
        critical: true,
      },
      {
        pid: 1084,
        name: 'explorer.exe',
        description: 'Проводник Windows',
        user: 'Admin',
        cpu: 3,
        ramMb: 280,
        status: 'Выполняется',
        critical: true,
      },
      {
        pid: 1620,
        name: 'MsMpEng.exe',
        description: 'Служба антивирусной защиты Windows',
        user: 'SYSTEM',
        cpu: 4,
        ramMb: 410,
        status: 'Выполняется',
        critical: true,
      },
      {
        pid: 2240,
        name: 'sqlwriter.exe',
        description: 'Служба архивации корпоративной БД',
        user: 'SYSTEM',
        cpu: 2,
        ramMb: 190,
        status: 'Выполняется',
      },
      {
        pid: 3112,
        name: 'chrome.exe',
        description: 'Корпоративный браузер',
        user: 'Admin',
        cpu: 5,
        ramMb: 520,
        status: 'Выполняется',
      },
    ],
    services: [
      {
        name: 'Spooler',
        displayName: 'Диспетчер печати',
        description: 'Управляет локальной и сетевой очередью печати документов.',
        status: 'running',
        startup: 'auto',
      },
      {
        name: 'Dnscache',
        displayName: 'DNS-клиент',
        description: 'Кэширует и разрешает доменные имена DNS для компьютера.',
        status: 'running',
        startup: 'auto',
        essential: true,
      },
      {
        name: 'MpsSvc',
        displayName: 'Брандмауэр Защитника Windows',
        description: 'Фильтрует входящий и исходящий сетевой трафик по правилам безопасности.',
        status: 'running',
        startup: 'auto',
      },
      {
        name: 'W32Time',
        displayName: 'Служба времени Windows',
        description: 'Синхронизирует дату и время с корпоративным контроллером домена.',
        status: 'running',
        startup: 'auto',
      },
      {
        name: 'LanmanServer',
        displayName: 'Сервер (SMB)',
        description: 'Поддерживает общий доступ к файлам и принтерам по сети.',
        status: 'running',
        startup: 'auto',
      },
      {
        name: 'RemoteRegistry',
        displayName: 'Удалённый реестр',
        description: 'Позволяет удалённым пользователям изменять параметры системного реестра.',
        status: 'stopped',
        startup: 'disabled',
      },
      {
        name: 'WinRM',
        displayName: 'Удалённое управление Windows (WinRM)',
        description: 'Реализует протокол WS-Management для удалённого администрирования.',
        status: 'running',
        startup: 'manual',
      },
    ],
    users: [
      {
        username: 'Admin',
        fullName: 'Системный администратор',
        enabled: true,
        groups: ['Administrators', 'Users'],
        builtin: true,
        passwordLastSet: '12 дней назад',
      },
      {
        username: 'Guest',
        fullName: 'Гостевая учётная запись',
        enabled: false,
        groups: ['Users'],
        builtin: true,
        passwordLastSet: 'Не задан',
      },
      {
        username: 'ivan.petrov',
        fullName: 'Иван Петров (Бухгалтерия)',
        enabled: true,
        groups: ['Users'],
        passwordLastSet: '25 дней назад',
      },
      {
        username: 'elena.smirnova',
        fullName: 'Елена Смирнова (Финансы)',
        enabled: true,
        groups: ['Users', 'Remote Desktop Users'],
        passwordLastSet: '8 дней назад',
      },
      {
        username: 'svc_backup',
        fullName: 'Сервисная учётная запись резервирования',
        enabled: true,
        groups: ['Users'],
        passwordLastSet: '40 дней назад',
      },
    ],
    network: {
      adapterName: 'Ethernet0',
      dhcp: false,
      ip: '192.168.10.24',
      mask: '255.255.255.0',
      gateway: '192.168.10.1',
      dns: '192.168.10.53',
      mac: '00-15-5D-0A-42-1F',
    },
    firewallEnabled: true,
    firewallRules: [
      {
        id: 'fw-http',
        name: 'Веб-сервер (HTTP)',
        direction: 'inbound',
        protocol: 'TCP',
        port: 80,
        action: 'allow',
        enabled: true,
        description: 'Входящий HTTP-трафик корпоративного портала.',
      },
      {
        id: 'fw-https',
        name: 'Защищённый веб (HTTPS)',
        direction: 'inbound',
        protocol: 'TCP',
        port: 443,
        action: 'allow',
        enabled: true,
        description: 'Защищённое TLS-подключение к внутреннему веб-сервису.',
      },
      {
        id: 'fw-rdp',
        name: 'Удалённый рабочий стол (RDP)',
        direction: 'inbound',
        protocol: 'TCP',
        port: 3389,
        action: 'allow',
        enabled: true,
        description: 'Доступ администраторов по протоколу RDP.',
      },
      {
        id: 'fw-smb',
        name: 'Общий доступ файлов (SMB)',
        direction: 'inbound',
        protocol: 'TCP',
        port: 445,
        action: 'block',
        enabled: true,
        description: 'Внешний доступ к порту SMB 445 (рекомендуется блокировать на периметре).',
      },
      {
        id: 'fw-ssh',
        name: 'OpenSSH Сервер',
        direction: 'inbound',
        protocol: 'TCP',
        port: 22,
        action: 'block',
        enabled: true,
        description: 'Удалённая консоль SSH.',
      },
    ],
    files: [
      {
        path: 'C:\\',
        name: 'Локальный диск (C:)',
        type: 'dir',
        parent: null,
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:00:00',
      },
      {
        path: 'C:\\Users',
        name: 'Users',
        type: 'dir',
        parent: 'C:\\',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:00:00',
      },
      {
        path: 'C:\\Users\\Admin',
        name: 'Admin',
        type: 'dir',
        parent: 'C:\\Users',
        permissions: { Administrators: 'FullControl' },
        modifiedAt: '08:15:00',
      },
      {
        path: 'C:\\Users\\Admin\\readme.txt',
        name: 'readme.txt',
        type: 'file',
        parent: 'C:\\Users\\Admin',
        editable: true,
        content:
          'Памятка системного администратора WS-CORP-01\nКорпоративная подсеть: 192.168.10.0/24\nОсновной шлюз: 192.168.10.1\nКорпоративный DNS: 192.168.10.53\nВнутренние серверы: portal.corp.local, bank.corp.local, dc01.corp.local',
        modifiedAt: '08:15:00',
      },
      {
        path: 'C:\\Share',
        name: 'Share',
        type: 'dir',
        parent: 'C:\\',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:30:00',
      },
      {
        path: 'C:\\Share\\Finance',
        name: 'Finance',
        type: 'dir',
        parent: 'C:\\Share',
        permissions: {
          Administrators: 'FullControl',
          'elena.smirnova': 'Modify',
        },
        modifiedAt: '09:10:00',
      },
      {
        path: 'C:\\Share\\Finance\\payroll_2026.csv',
        name: 'payroll_2026.csv',
        type: 'file',
        parent: 'C:\\Share\\Finance',
        editable: false,
        content: 'employee,department,status\nelena.smirnova,Finance,Approved\nivan.petrov,Accounting,Approved',
        modifiedAt: '09:10:00',
      },
      {
        path: 'C:\\Logs',
        name: 'Logs',
        type: 'dir',
        parent: 'C:\\',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '09:45:00',
      },
      {
        path: 'C:\\Logs\\system_audit.log',
        name: 'system_audit.log',
        type: 'file',
        parent: 'C:\\Logs',
        editable: false,
        content:
          '[09:00:12] INFO  Boot completed on WS-CORP-01\n[09:02:40] INFO  Network adapter Ethernet0 initialized\n[09:14:05] INFO  Daily audit check scheduled',
        modifiedAt: '09:45:00',
      },
      {
        path: 'C:\\Windows',
        name: 'Windows',
        type: 'dir',
        parent: 'C:\\',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:00:00',
      },
      {
        path: 'C:\\Windows\\System32',
        name: 'System32',
        type: 'dir',
        parent: 'C:\\Windows',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:00:00',
      },
      {
        path: 'C:\\Windows\\System32\\drivers',
        name: 'drivers',
        type: 'dir',
        parent: 'C:\\Windows\\System32',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:00:00',
      },
      {
        path: 'C:\\Windows\\System32\\drivers\\etc',
        name: 'etc',
        type: 'dir',
        parent: 'C:\\Windows\\System32\\drivers',
        permissions: { Administrators: 'FullControl', Users: 'Read' },
        modifiedAt: '08:00:00',
      },
      {
        path: 'C:\\Windows\\System32\\drivers\\etc\\hosts',
        name: 'hosts',
        type: 'file',
        parent: 'C:\\Windows\\System32\\drivers\\etc',
        editable: true,
        content:
          '# Локальный файл сопоставления имён Windows\n# Формат: <IP-адрес> <Имя хоста>\n127.0.0.1       localhost\n',
        modifiedAt: '08:00:00',
      },
    ],
    logs: [
      {
        id: 'evt-init-1',
        time: '09:00:12',
        level: 'Сведения',
        source: 'Kernel-General',
        eventId: 12,
        message: 'Операционная система запущена на виртуальной машине WS-CORP-01.',
      },
    ],
    commandHistory: [],
    successfulPings: [],
    sfcScanned: false,
    dnsFlushed: false,
    rebootCount: 0,
  };
}

export const MISSIONS: MissionDefinition[] = [
  {
    id: 'mission-1-cpu',
    number: 1,
    title: 'Перегрузка процессора',
    category: 'Процессы и ресурсы',
    difficulty: 'Базовый',
    ticketId: 'INC-101',
    reporter: 'Ольга Морозова · Отдел продаж',
    symptom: 'Рабочая станция сильно тормозит, вентилятор на максимуме, загрузка CPU держится около 97%.',
    brief:
      'Найдите аномальный процесс, потребляющий почти все ресурсы процессора, и принудительно завершите его через Диспетчер задач или командную строку.',
    recommendedApps: ['taskmgr', 'cmd'],
    conceptTitle: 'Управление процессами в Windows',
    conceptNote:
      'Каждый запущенный процесс имеет уникальный идентификатор PID и потребляет процессорное время и ОЗУ. Критические процессы ядра (System, svchost.exe) завершать нельзя, а сторонние зависшие или вредоносные процессы останавливают через Диспетчер задач или утилиту taskkill.',
    guiHint:
      'Откройте «Диспетчер задач» на рабочем столе, найдите процесс с наибольшей нагрузкой CPU (miner_svc.exe) и нажмите «Завершить задачу».',
    cliHint:
      'В «Командной строке» выполните tasklist, найдите PID процесса miner_svc.exe, затем выполните: taskkill /IM miner_svc.exe /F',
    createInitialState: () => {
      const base = createBaseVmState();
      base.processes.push({
        pid: 4892,
        name: 'miner_svc.exe',
        description: 'Неизвестный фоновый модуль вычислений (высокая нагрузка)',
        user: 'Admin',
        cpu: 77,
        ramMb: 1420,
        status: 'Выполняется',
        suspicious: true,
      });
      base.logs.unshift(
        {
          id: 'evt-m1-1',
          time: '10:12:04',
          level: 'Предупреждение',
          source: 'Resource-Exhaustion-Detector',
          eventId: 2004,
          message: 'Процесс miner_svc.exe (PID 4892) потребляет более 75% ресурсов процессора.',
        },
        {
          id: 'evt-m1-2',
          time: '10:11:48',
          level: 'Ошибка',
          source: 'Kernel-Processor-Power',
          eventId: 37,
          message: 'Зафиксирована критическая нагрузка ЦП на WS-CORP-01.',
        }
      );
      return base;
    },
    objectives: [
      {
        id: 'm1-kill-miner',
        label: 'Завершить аномальный процесс miner_svc.exe',
        check: (state) => !state.processes.some((p) => p.name.toLowerCase() === 'miner_svc.exe'),
      },
      {
        id: 'm1-cpu-normal',
        label: 'Снизить общую загрузку CPU ниже 35%',
        check: (state) => calculateCpuUsage(state) < 35,
      },
    ],
  },
  {
    id: 'mission-2-services',
    number: 2,
    title: 'Отказ печати и аудит служб',
    category: 'Системные службы',
    difficulty: 'Базовый',
    ticketId: 'INC-104',
    reporter: 'Иван Петров · Бухгалтерия',
    symptom: 'Документы не отправляются на принтер, а служба безопасности просит отключить «Удалённый реестр».',
    brief:
      'Восстановите работу службы «Диспетчер печати» (Spooler), установив автозапуск, и отключите небезопасную службу RemoteRegistry.',
    recommendedApps: ['services', 'cmd'],
    conceptTitle: 'Службы Windows (services.msc и sc)',
    conceptNote:
      'Службы работают в фоновом режиме без интерфейса. Если тип запуска службы установлен в «Отключена» (disabled), её невозможно запустить до смены режима на «Автоматически» (auto) или «Вручную» (manual). Ненужные удалённые службы отключают для снижения поверхности атаки.',
    guiHint:
      'Откройте «Службы». Для «Диспетчер печати» выберите тип запуска «Автоматически» и нажмите «Запустить». Для «Удалённый реестр» нажмите «Остановить» и выберите «Отключена».',
    cliHint:
      'Выполните по очереди: sc config Spooler start= auto, sc start Spooler, sc stop RemoteRegistry, sc config RemoteRegistry start= disabled',
    createInitialState: () => {
      const base = createBaseVmState();
      base.services = base.services.map((s) => {
        if (s.name === 'Spooler') {
          return { ...s, status: 'stopped', startup: 'disabled' };
        }
        if (s.name === 'RemoteRegistry') {
          return { ...s, status: 'running', startup: 'auto' };
        }
        return s;
      });
      base.logs.unshift(
        {
          id: 'evt-m2-1',
          time: '10:28:19',
          level: 'Ошибка',
          source: 'PrintService',
          eventId: 372,
          message: 'Не удалось выполнить печать документа: служба Spooler остановлена и отключена.',
        },
        {
          id: 'evt-m2-2',
          time: '10:25:01',
          level: 'Предупреждение',
          source: 'Security-Compliance',
          eventId: 5061,
          message: 'Обнаружена активная служба RemoteRegistry (нарушение политики безопасности).',
        }
      );
      return base;
    },
    objectives: [
      {
        id: 'm2-spooler-auto',
        label: 'Установить для службы Spooler тип запуска «Автоматически»',
        check: (state) => state.services.find((s) => s.name === 'Spooler')?.startup === 'auto',
      },
      {
        id: 'm2-spooler-run',
        label: 'Запустить службу Spooler («Выполняется»)',
        check: (state) => state.services.find((s) => s.name === 'Spooler')?.status === 'running',
      },
      {
        id: 'm2-remreg-stop',
        label: 'Остановить и отключить службу RemoteRegistry',
        check: (state) => {
          const s = state.services.find((svc) => svc.name === 'RemoteRegistry');
          return s?.status === 'stopped' && s?.startup === 'disabled';
        },
      },
    ],
  },
  {
    id: 'mission-3-network',
    number: 3,
    title: 'Сетевая изоляция узла',
    category: 'Сеть TCP/IP и DNS',
    difficulty: 'Средний',
    ticketId: 'INC-208',
    reporter: 'Сергей Козлов · Инженер сети',
    symptom: 'После ручной перенастройки станция потеряла связь со шлюзом 192.168.10.1 и порталом portal.corp.local.',
    brief:
      'Настройте сетевой адаптер Ethernet0 для корпоративной подсети 192.168.10.0/24 (шлюз 192.168.10.1, DNS 192.168.10.53) и проверьте связь командой ping portal.corp.local.',
    recommendedApps: ['network', 'cmd'],
    conceptTitle: 'Адресация IPv4, маска, шлюз и DNS',
    conceptNote:
      'Чтобы узел видел корпоративную сеть, его IP-адрес должен принадлежать той же подсети, что и шлюз (192.168.10.x с маской 255.255.255.0). DNS-сервер преобразует доменные имена вроде portal.corp.local в IP-адреса. Утилиты ipconfig и ping — главные инструменты первичной диагностики.',
    guiHint:
      'Откройте «Сеть и Брандмауэр» -> вкладка «Сетевой адаптер». Укажите IP 192.168.10.24, маску 255.255.255.0, шлюз 192.168.10.1, DNS 192.168.10.53 и нажмите «Применить». Затем выполните ping portal.corp.local в командной строке.',
    cliHint:
      'В командной строке выполните: netsh interface ip set address Ethernet0 static 192.168.10.24 255.255.255.0 192.168.10.1 затем netsh interface ip set dns Ethernet0 static 192.168.10.53 и ping portal.corp.local',
    createInitialState: () => {
      const base = createBaseVmState();
      base.network = {
        ...base.network,
        dhcp: false,
        ip: '192.168.99.42',
        mask: '255.255.255.0',
        gateway: '192.168.99.1',
        dns: '8.8.4.4',
      };
      base.logs.unshift(
        {
          id: 'evt-m3-1',
          time: '11:05:11',
          level: 'Ошибка',
          source: 'DNS Client Events',
          eventId: 1014,
          message: 'Истекло время ожидания разрешения имени portal.corp.local (недоступен DNS 8.8.4.4).',
        },
        {
          id: 'evt-m3-2',
          time: '11:04:50',
          level: 'Предупреждение',
          source: 'Tcpip',
          eventId: 4202,
          message: 'Шлюз 192.168.99.1 не отвечает. Проверьте параметры подсети 192.168.10.0/24.',
        }
      );
      return base;
    },
    objectives: [
      {
        id: 'm3-subnet-ok',
        label: 'Настроить IP из сети 192.168.10.x, маску 255.255.255.0 и шлюз 192.168.10.1',
        check: (state) => isGatewayReachable(state),
      },
      {
        id: 'm3-dns-ok',
        label: 'Указать корпоративный DNS-сервер 192.168.10.53',
        check: (state) => isDnsOperational(state),
      },
      {
        id: 'm3-ping-portal',
        label: 'Проверить связность командой ping portal.corp.local в CMD',
        check: (state) => state.successfulPings.includes('portal.corp.local'),
      },
    ],
  },
  {
    id: 'mission-4-users',
    number: 4,
    title: 'Принцип наименьших привилегий',
    category: 'Учётные записи и группы',
    difficulty: 'Средний',
    ticketId: 'INC-215',
    reporter: 'Мария Соколова · Отдел ИБ',
    symptom: 'Аудит выявил избыточные права у бухгалтера, включённую учётную запись Guest и отсутствие аккаунта для нового инженера.',
    brief:
      'Создайте учётную запись dmitry.volkov, отключите гостевую запись Guest и исключите ivan.petrov из группы Administrators.',
    recommendedApps: ['users', 'cmd'],
    conceptTitle: 'Локальные пользователи и группы Windows',
    conceptNote:
      'Принцип наименьших привилегий требует, чтобы обычные сотрудники работали в группе Users, а не Administrators. Встроенная учётная запись Guest всегда должна быть отключена в корпоративной среде.',
    guiHint:
      'Откройте «Пользователи». В форме создания добавьте dmitry.volkov. Для Guest нажмите «Отключить». Для ivan.petrov снимите отметку группы Administrators.',
    cliHint:
      'Выполните: net user dmitry.volkov /add затем net user Guest /active:no и net localgroup Administrators ivan.petrov /delete',
    createInitialState: () => {
      const base = createBaseVmState();
      base.users = base.users.map((u) => {
        if (u.username === 'Guest') return { ...u, enabled: true };
        if (u.username === 'ivan.petrov') return { ...u, groups: ['Users', 'Administrators'] };
        return u;
      });
      base.logs.unshift(
        {
          id: 'evt-m4-1',
          time: '11:42:10',
          level: 'Предупреждение',
          source: 'Security-Auditing',
          eventId: 4722,
          message: 'Обнаружена активная гостевая учётная запись Guest.',
        },
        {
          id: 'evt-m4-2',
          time: '11:41:02',
          level: 'Предупреждение',
          source: 'Security-Auditing',
          eventId: 4732,
          message: 'Учётная запись ivan.petrov состоит в привилегированной группе Administrators.',
        }
      );
      return base;
    },
    objectives: [
      {
        id: 'm4-create-dmitry',
        label: 'Создать локального пользователя dmitry.volkov',
        check: (state) =>
          state.users.some((u) => u.username.toLowerCase() === 'dmitry.volkov' && u.enabled),
      },
      {
        id: 'm4-disable-guest',
        label: 'Отключить учётную запись Guest',
        check: (state) => {
          const guest = state.users.find((u) => u.username.toLowerCase() === 'guest');
          return Boolean(guest && !guest.enabled);
        },
      },
      {
        id: 'm4-demote-ivan',
        label: 'Удалить ivan.petrov из группы Administrators',
        check: (state) => {
          const ivan = state.users.find((u) => u.username.toLowerCase() === 'ivan.petrov');
          return Boolean(ivan && !ivan.groups.includes('Administrators'));
        },
      },
    ],
  },
  {
    id: 'mission-5-ntfs-hosts',
    number: 5,
    title: 'Права NTFS и подмена hosts',
    category: 'Файловая система и ACL',
    difficulty: 'Продвинутый',
    ticketId: 'INC-302',
    reporter: 'Елена Смирнова · Финансовый отдел',
    symptom: 'Финансовая папка открыта всем сотрудникам, а внутренний сервис bank.corp.local перестал открываться (уводит на 127.0.0.1).',
    brief:
      'Удалите группу Everyone из прав доступа NTFS папки C:\\Share\\Finance (сохранив доступ для elena.smirnova и Administrators) и удалите вредоносную строку для bank.corp.local из файла C:\\Windows\\System32\\drivers\\etc\\hosts.',
    recommendedApps: ['explorer', 'cmd'],
    conceptTitle: 'Списки контроля доступа (NTFS ACL) и файл hosts',
    conceptNote:
      'NTFS позволяет задавать точные права доступа (Чтение, Изменение, Полный доступ) для каждого пользователя и группы. Файл hosts имеет более высокий приоритет, чем DNS-сервер, поэтому его часто проверяют при проблемах с доступом к доменам.',
    guiHint:
      'Откройте «Проводник». В папке C:\\Share выберите Finance -> вкладка «Права NTFS» -> удалите право у Everyone. Затем перейдите в C:\\Windows\\System32\\drivers\\etc, откройте hosts, удалите строку с bank.corp.local и нажмите «Сохранить».',
    cliHint:
      'Удалите права: icacls C:\\Share\\Finance /remove Everyone. Посмотрите hosts: type C:\\Windows\\System32\\drivers\\etc\\hosts, затем отредактируйте файл в Проводнике (Блокноте).',
    createInitialState: () => {
      const base = createBaseVmState();
      base.files = base.files.map((f) => {
        if (f.path === 'C:\\Share\\Finance') {
          return {
            ...f,
            permissions: {
              Administrators: 'FullControl',
              'elena.smirnova': 'Modify',
              Everyone: 'FullControl',
            },
          };
        }
        if (f.path === 'C:\\Windows\\System32\\drivers\\etc\\hosts') {
          return {
            ...f,
            content:
              '# Локальный файл сопоставления имён Windows\n127.0.0.1       localhost\n127.0.0.1       bank.corp.local\n',
          };
        }
        return f;
      });
      base.logs.unshift(
        {
          id: 'evt-m5-1',
          time: '12:18:44',
          level: 'Ошибка',
          source: 'FileServer-Audit',
          eventId: 4670,
          message: 'Критическая уязвимость ACL: группа Everyone имеет FullControl на C:\\Share\\Finance.',
        },
        {
          id: 'evt-m5-2',
          time: '12:19:15',
          level: 'Предупреждение',
          source: 'DNS-Resolver',
          eventId: 1018,
          message: 'Имя bank.corp.local переопределено в локальном файле hosts на 127.0.0.1.',
        }
      );
      return base;
    },
    objectives: [
      {
        id: 'm5-remove-everyone',
        label: 'Убрать доступ группы Everyone к папке C:\\Share\\Finance',
        check: (state) => {
          const dir = state.files.find((f) => f.path === 'C:\\Share\\Finance');
          return Boolean(dir?.permissions && !dir.permissions['Everyone']);
        },
      },
      {
        id: 'm5-keep-elena',
        label: 'Сохранить доступ к C:\\Share\\Finance для elena.smirnova и Administrators',
        check: (state) => {
          const dir = state.files.find((f) => f.path === 'C:\\Share\\Finance');
          return Boolean(
            dir?.permissions?.['elena.smirnova'] && dir?.permissions?.['Administrators']
          );
        },
      },
      {
        id: 'm5-clean-hosts',
        label: 'Удалить перенаправление bank.corp.local из файла hosts',
        check: (state) => {
          const content = getHostsFileContent(state);
          const activeLines = content
            .split(/\r?\n/)
            .map((l) => l.split('#')[0].trim().toLowerCase())
            .filter(Boolean);
          return !activeLines.some((l) => l.includes('bank.corp.local'));
        },
      },
    ],
  },
  {
    id: 'mission-6-perimeter',
    number: 6,
    title: 'Комплексная защита периметра',
    category: 'Итоговый экзамен',
    difficulty: 'Продвинутый',
    ticketId: 'INC-400',
    reporter: 'SOC · Центр реагирования на инциденты',
    symptom: 'На сервере отключён Брандмауэр, открыт порт SMB 445, заблокирован HTTPS 443 и активен подозрительный процесс net_beacon.exe.',
    brief:
      'Устраните комплексный инцидент: завершите net_beacon.exe, включите Брандмауэр Windows, заблокируйте порт 445, разрешите порт 443 и проверьте целостность системных файлов командой sfc /scannow.',
    recommendedApps: ['taskmgr', 'network', 'cmd'],
    conceptTitle: 'Эшелонированная защита сервера Windows',
    conceptNote:
      'При реагировании на инцидент администратор действует системно: останавливает вредоносный процесс, восстанавливает сетевой экран (брандмауэр), закрывает уязвимые порты (SMB 445), открывает только нужные сервисные порты (HTTPS 443) и проверяет целостность системных файлов (sfc /scannow).',
    guiHint:
      '1) В Диспетчере задач завершите net_beacon.exe. 2) В «Сеть и Брандмауэр» -> «Брандмауэр» включите защиту, для порта 445 выберите «Блокировать», для порта 443 — «Разрешить». 3) В Командной строке выполните sfc /scannow.',
    cliHint:
      'Выполните: taskkill /IM net_beacon.exe /F, netsh advfirewall set allprofiles state on, netsh advfirewall firewall set rule port=445 action=block, netsh advfirewall firewall set rule port=443 action=allow, sfc /scannow',
    createInitialState: () => {
      const base = createBaseVmState();
      base.firewallEnabled = false;
      base.services = base.services.map((s) =>
        s.name === 'MpsSvc' ? { ...s, status: 'stopped' } : s
      );
      base.firewallRules = base.firewallRules.map((r) => {
        if (r.port === 445) return { ...r, action: 'allow', enabled: true };
        if (r.port === 443) return { ...r, action: 'block', enabled: true };
        return r;
      });
      base.processes.push({
        pid: 6044,
        name: 'net_beacon.exe',
        description: 'Подозрительная сетевая активность (внешние подключения)',
        user: 'SYSTEM',
        cpu: 24,
        ramMb: 310,
        status: 'Выполняется',
        suspicious: true,
      });
      base.logs.unshift(
        {
          id: 'evt-m6-1',
          time: '13:02:11',
          level: 'Ошибка',
          source: 'Windows Firewall',
          eventId: 2003,
          message: 'Брандмауэр Защитника Windows был отключён.',
        },
        {
          id: 'evt-m6-2',
          time: '13:02:18',
          level: 'Ошибка',
          source: 'Security-Monitor',
          eventId: 5156,
          message: 'Обнаружен подозрительный процесс net_beacon.exe (PID 6044) и открытый порт TCP/445.',
        }
      );
      return base;
    },
    objectives: [
      {
        id: 'm6-kill-beacon',
        label: 'Завершить подозрительный процесс net_beacon.exe',
        check: (state) => !state.processes.some((p) => p.name.toLowerCase() === 'net_beacon.exe'),
      },
      {
        id: 'm6-fw-on',
        label: 'Включить Брандмауэр Защитника Windows',
        check: (state) => state.firewallEnabled,
      },
      {
        id: 'm6-block-445',
        label: 'Заблокировать входящий порт TCP 445 (SMB)',
        check: (state) =>
          state.firewallRules.some(
            (r) => r.port === 445 && r.direction === 'inbound' && r.action === 'block' && r.enabled
          ),
      },
      {
        id: 'm6-allow-443',
        label: 'Разрешить входящий порт TCP 443 (HTTPS)',
        check: (state) =>
          state.firewallRules.some(
            (r) => r.port === 443 && r.direction === 'inbound' && r.action === 'allow' && r.enabled
          ),
      },
      {
        id: 'm6-sfc',
        label: 'Выполнить проверку целостности командой sfc /scannow',
        check: (state) => state.sfcScanned,
      },
    ],
  },
];

export const SANDBOX_MISSION: MissionDefinition = {
  id: 'sandbox',
  number: 0,
  isSandbox: true,
  title: 'Свободная лаборатория ВМ',
  category: 'Песочница',
  difficulty: 'Свободный',
  ticketId: 'LAB-FREE',
  reporter: 'Учебный стенд WS-CORP-01',
  symptom: 'Все службы и сеть работают в штатном режиме. Свободно тестируйте любые инструменты и команды.',
  brief:
    'Экспериментируйте с процессами, службами, сетью TCP/IP, пользователями, правами NTFS, брандмауэром и командной строкой без ограничений.',
  recommendedApps: ['cmd', 'taskmgr', 'services', 'users', 'network', 'explorer'],
  conceptTitle: 'Практика в безопасной среде',
  conceptNote:
    'Виртуальная машина позволяет без риска изучать администрирование Windows. В любой момент вы можете сбросить снимок (Snapshot) ВМ и вернуться к исходному состоянию.',
  guiHint: 'Открывайте любые системные утилиты на рабочем столе или через меню «Пуск».',
  cliHint: 'Введите help в Командной строке, чтобы увидеть полный список поддерживаемых команд Windows.',
  createInitialState: () => createBaseVmState(),
  objectives: [],
};

export function evaluateMission(
  state: VmState,
  mission: MissionDefinition
): {
  results: { id: string; label: string; done: boolean }[];
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
} {
  const results = mission.objectives.map((obj) => ({
    id: obj.id,
    label: obj.label,
    done: obj.check(state),
  }));
  const completedCount = results.filter((r) => r.done).length;
  const totalCount = results.length;
  return {
    results,
    completedCount,
    totalCount,
    allCompleted: totalCount > 0 && completedCount === totalCount,
  };
}

export function calculateMissionScore(params: {
  difficulty: MissionDefinition['difficulty'];
  hintsUsed: number;
  usedCli: boolean;
  timeSeconds: number;
}): number {
  const base =
    params.difficulty === 'Базовый'
      ? 200
      : params.difficulty === 'Средний'
        ? 300
        : params.difficulty === 'Продвинутый'
          ? 450
          : 0;
  if (base === 0) return 0;

  const cliBonus = params.usedCli ? 75 : 0;
  const speedBonus = params.timeSeconds <= 90 ? 50 : params.timeSeconds <= 180 ? 25 : 0;
  const hintPenalty = params.hintsUsed * 40;

  return Math.max(80, base + cliBonus + speedBonus - hintPenalty);
}

export function getAdminRank(completedMissionsCount: number): string {
  if (completedMissionsCount >= 6) return 'Ведущий системный инженер';
  if (completedMissionsCount >= 4) return 'Системный администратор';
  if (completedMissionsCount >= 2) return 'Младший администратор';
  return 'Стажёр HelpDesk';
}
