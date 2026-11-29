export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type AppId =
  | 'cmd'
  | 'taskmgr'
  | 'services'
  | 'users'
  | 'network'
  | 'explorer'
  | 'eventvwr';

export type StartupType = 'auto' | 'manual' | 'disabled';

export interface VmProcess {
  pid: number;
  name: string;
  description: string;
  user: string;
  cpu: number; // base percentage 0-100
  ramMb: number;
  status: 'Выполняется' | 'Приостановлен';
  critical?: boolean;
  suspicious?: boolean;
}

export interface VmService {
  name: string; // e.g. Spooler
  displayName: string; // e.g. Диспетчер печати
  description: string;
  status: 'running' | 'stopped';
  startup: StartupType;
  essential?: boolean;
}

export interface VmUser {
  username: string;
  fullName: string;
  enabled: boolean;
  groups: string[]; // e.g. 'Administrators', 'Users', 'Remote Desktop Users'
  builtin?: boolean;
  passwordLastSet: string;
}

export interface VmNetworkConfig {
  adapterName: string;
  dhcp: boolean;
  ip: string;
  mask: string;
  gateway: string;
  dns: string;
  mac: string;
}

export interface VmFirewallRule {
  id: string;
  name: string;
  direction: 'inbound' | 'outbound';
  protocol: 'TCP' | 'UDP';
  port: number;
  action: 'allow' | 'block';
  enabled: boolean;
  description: string;
}

export type NtfsPermission = 'FullControl' | 'Modify' | 'Read' | 'None';

export interface VmFileNode {
  path: string; // e.g. 'C:\\Share\\Finance'
  name: string;
  type: 'dir' | 'file';
  parent: string | null;
  content?: string;
  editable?: boolean;
  permissions?: Record<string, NtfsPermission>; // principal -> permission
  modifiedAt: string;
}

export interface VmEventLog {
  id: string;
  time: string;
  level: 'Ошибка' | 'Предупреждение' | 'Сведения';
  source: string;
  eventId: number;
  message: string;
}

export interface VmState {
  hostname: string;
  osVersion: string;
  currentUser: string;
  uptimeSeconds: number;
  processes: VmProcess[];
  services: VmService[];
  users: VmUser[];
  network: VmNetworkConfig;
  firewallEnabled: boolean;
  firewallRules: VmFirewallRule[];
  files: VmFileNode[];
  logs: VmEventLog[];
  commandHistory: string[];
  successfulPings: string[];
  sfcScanned: boolean;
  dnsFlushed: boolean;
  rebootCount: number;
}

export interface MissionObjective {
  id: string;
  label: string;
  check: (state: VmState) => boolean;
}

export interface MissionDefinition {
  id: string;
  number: number; // 1..6, 0 for sandbox
  isSandbox?: boolean;
  title: string;
  category: string;
  difficulty: 'Базовый' | 'Средний' | 'Продвинутый' | 'Свободный';
  ticketId: string;
  reporter: string;
  symptom: string;
  brief: string;
  recommendedApps: AppId[];
  conceptTitle: string;
  conceptNote: string;
  guiHint: string;
  cliHint: string;
  createInitialState: () => VmState;
  objectives: MissionObjective[];
}

export interface WindowState {
  id: AppId;
  title: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CommandResult {
  nextState: VmState;
  outputLines: string[];
  nextCwd: string;
  clearScreen?: boolean;
  mutated: boolean;
  isError?: boolean;
}

export interface MissionCompletionRecord {
  missionId: string;
  score: number;
  timeSeconds: number;
  hintsUsed: number;
  usedCli: boolean;
}
