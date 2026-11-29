import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCpuUsage,
  killProcess,
  setServiceStartup,
  setServiceStatus,
  updateFileContent,
  updateNetworkConfig,
} from './actions';
import { executeCommand } from './cli';
import {
  MISSIONS,
  calculateMissionScore,
  evaluateMission,
  getAdminRank,
} from './missions';

test('all 6 missions start incomplete', () => {
  for (const mission of MISSIONS) {
    const state = mission.createInitialState();
    const evalRes = evaluateMission(state, mission);
    assert.equal(evalRes.allCompleted, false, `Mission ${mission.id} should not start completed`);
    assert.ok(evalRes.totalCount >= 2, `Mission ${mission.id} should have >= 2 objectives`);
  }
});

test('Mission 1 (CPU overload) solves via GUI killProcess and rejects critical process kill', () => {
  const mission = MISSIONS[0];
  const initial = mission.createInitialState();
  assert.ok(calculateCpuUsage(initial) > 85);

  const criticalAttempt = killProcess(initial, { name: 'System' });
  assert.equal(criticalAttempt.ok, false);

  const killed = killProcess(initial, { name: 'miner_svc.exe' });
  assert.equal(killed.ok, true);
  assert.ok(calculateCpuUsage(killed.state) < 35);
  assert.equal(evaluateMission(killed.state, mission).allCompleted, true);
});

test('Mission 2 (Services) solves via CLI sc commands and prevents starting disabled service', () => {
  const mission = MISSIONS[1];
  let state = mission.createInitialState();

  const failStart = setServiceStatus(state, 'Spooler', 'running');
  assert.equal(failStart.ok, false);

  state = executeCommand(state, 'sc config Spooler start= auto', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'sc start Spooler', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'sc stop RemoteRegistry', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'sc config RemoteRegistry start= disabled', 'C:\\Users\\Admin').nextState;

  assert.equal(evaluateMission(state, mission).allCompleted, true);

  // Also test GUI helpers directly
  const guiState = setServiceStartup(mission.createInitialState(), 'Spooler', 'auto').state;
  const guiStarted = setServiceStatus(guiState, 'Spooler', 'running');
  assert.equal(guiStarted.ok, true);
});

test('Mission 3 (Network & DNS) rejects invalid subnet ping and passes after fixing TCP/IP + ping', () => {
  const mission = MISSIONS[2];
  let state = mission.createInitialState();

  const failedPing = executeCommand(state, 'ping portal.corp.local', 'C:\\Users\\Admin');
  assert.equal(failedPing.isError, true);

  const badIp = updateNetworkConfig(state, { ip: '999.1.1.1' });
  assert.equal(badIp.ok, false);

  state = updateNetworkConfig(state, {
    dhcp: false,
    ip: '192.168.10.24',
    mask: '255.255.255.0',
    gateway: '192.168.10.1',
    dns: '192.168.10.53',
  }).state;

  const okPing = executeCommand(state, 'ping portal.corp.local', 'C:\\Users\\Admin');
  assert.equal(okPing.isError, undefined);
  assert.equal(evaluateMission(okPing.nextState, mission).allCompleted, true);
});

test('Mission 4 (Users & Groups) solves via net user and net localgroup commands', () => {
  const mission = MISSIONS[3];
  let state = mission.createInitialState();

  state = executeCommand(state, 'net user dmitry.volkov /add', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'net user Guest /active:no', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'net localgroup Administrators ivan.petrov /delete', 'C:\\Users\\Admin').nextState;

  assert.equal(evaluateMission(state, mission).allCompleted, true);
});

test('Mission 5 (NTFS & hosts) solves via icacls and hosts edit', () => {
  const mission = MISSIONS[4];
  let state = mission.createInitialState();

  state = executeCommand(state, 'icacls C:\\Share\\Finance /remove Everyone', 'C:\\Users\\Admin').nextState;
  state = updateFileContent(
    state,
    'C:\\Windows\\System32\\drivers\\etc\\hosts',
    '# Clean hosts\n127.0.0.1       localhost\n'
  ).state;

  assert.equal(evaluateMission(state, mission).allCompleted, true);
});

test('Mission 6 (Perimeter Security) solves end-to-end via CLI', () => {
  const mission = MISSIONS[5];
  let state = mission.createInitialState();

  state = executeCommand(state, 'taskkill /IM net_beacon.exe /F', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'netsh advfirewall set allprofiles state on', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'netsh advfirewall firewall set rule port=445 action=block', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'netsh advfirewall firewall set rule port=443 action=allow', 'C:\\Users\\Admin').nextState;
  state = executeCommand(state, 'sfc /scannow', 'C:\\Users\\Admin').nextState;

  assert.equal(evaluateMission(state, mission).allCompleted, true);
});

test('scoring and admin rank progression calculate deterministically', () => {
  const scoreNoHintsCli = calculateMissionScore({
    difficulty: 'Средний',
    hintsUsed: 0,
    usedCli: true,
    timeSeconds: 60,
  });
  const scoreWithHints = calculateMissionScore({
    difficulty: 'Средний',
    hintsUsed: 2,
    usedCli: false,
    timeSeconds: 200,
  });
  assert.equal(scoreNoHintsCli, 425);
  assert.equal(scoreWithHints, 220);

  assert.equal(getAdminRank(0), 'Стажёр HelpDesk');
  assert.equal(getAdminRank(2), 'Младший администратор');
  assert.equal(getAdminRank(4), 'Системный администратор');
  assert.equal(getAdminRank(6), 'Ведущий системный инженер');
});
