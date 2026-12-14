import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  DEFAULT_GOAL,
  DEFAULT_HEADING,
  DEFAULT_START,
  getDefaultParams
} from '../../js/core/constants.js';
import {
  computeBlockedGrid,
  computeSafetyRadius,
  createPresetWall,
  gridSizeForCell,
  snapPoint
} from '../../js/core/grid.js';
import { findPath } from '../../js/core/astar.js';
import { analyzeTrajectory } from '../../js/core/kinematics.js';
import { assertTransportContract } from '../../js/hardware/transportInterface.js';
import {
  DEFAULT_EMQX_CONFIG,
  assertNoWildcardTopic,
  buildMissionTransferFrames,
  buildMqttTopics,
  buildWssUrl,
  createCommandEnvelope,
  getPublishOptionsForTopic,
  parseMqttAck,
  parseMqttStatus,
  parseMqttTelemetry,
  validateIncomingCommand
} from '../../js/hardware/mqttProtocol.js';
import { MockMqttTransport, MqttWirelessTransport } from '../../js/hardware/mqttTransport.js';
import { HardwareSerialClient } from '../../js/hardware/serialTransport.js';
import { createDefaultHardwareConfig, exportHardwareConfigJson } from '../../js/hardware/configurationManager.js';
import { validateHardwareConfiguration } from '../../js/hardware/compatibilityValidator.js';
import { generateMultiMcuFirmware } from '../../js/hardware/firmwareGenerator.js';
import { buildProjectRecord } from '../../js/data/projectSchema.js';

function getBaselinePlan() {
  const params = getDefaultParams();
  const cell = 2;
  const N = gridSizeForCell(cell);
  const wall = createPresetWall(cell);
  const blocked = computeBlockedGrid(wall, N, cell, computeSafetyRadius(params.rw, params.rl, params.mg));
  const start = snapPoint(DEFAULT_START, cell, N);
  const goal = snapPoint(DEFAULT_GOAL, cell, N);
  const search = findPath({ N, cell, blocked, start, goal, startHeading: DEFAULT_HEADING, turnPenalty: params.tp });
  return { planResult: analyzeTrajectory(search.cells, cell, DEFAULT_HEADING, params), params };
}

const results = [];
async function test(name, fn) {
  await fn();
  results.push({ name, status: 'PASS' });
}

await test('1. MQTT topic construction, WSS URL builder, and wildcard prohibition', () => {
  const t = buildMqttTopics('001');
  assert.equal(t.cmd, 'astar/robot/001/cmd');
  assert.equal(t.telemetry, 'astar/robot/001/telemetry');
  assert.equal(t.status, 'astar/robot/001/status');
  assert.equal(t.ack, 'astar/robot/001/ack');
  assert.equal(t.event, 'astar/robot/001/event');

  const custom = buildMqttTopics('esp32-lab_2');
  assert.equal(custom.cmd, 'astar/robot/esp32-lab_2/cmd');

  assert.throws(() => buildMqttTopics('#'));
  assert.throws(() => buildMqttTopics('001/+'));
  assert.throws(() => assertNoWildcardTopic('astar/robot/#'));
  assert.throws(() => assertNoWildcardTopic('astar/robot/+/cmd'));

  assert.equal(
    buildWssUrl(),
    'wss://y0a61260.ala.asia-southeast1.emqxsl.com:8084/mqtt'
  );
});

await test('2. Command serialization, QoS rules, and no-retain enforcement on /cmd', () => {
  const env = createCommandEnvelope({ cmd: 'arm', seq: 1, ttlMs: 4000, issuedAt: 1000000 });
  assert.equal(env.v, '1.0');
  assert.equal(env.cmd, 'ARM');
  assert.equal(env.seq, 1);
  assert.equal(env.ttlMs, 4000);
  assert.ok(env.cmdId.startsWith('cmd-1-'));

  assert.throws(() => createCommandEnvelope({ cmd: 'FLY_AWAY', seq: 1 }));
  assert.throws(() => createCommandEnvelope({ cmd: 'ARM', seq: 0 }));
  assert.throws(() => createCommandEnvelope({ cmd: 'MISSION_BEGIN', seq: 1, args: {} }));

  const cmdOpts = getPublishOptionsForTopic('cmd');
  assert.equal(cmdOpts.qos, 1);
  assert.equal(cmdOpts.retain, false);

  const ackOpts = getPublishOptionsForTopic('ack');
  assert.equal(ackOpts.qos, 1);
  assert.equal(ackOpts.retain, false);

  const statusOpts = getPublishOptionsForTopic('status');
  assert.equal(statusOpts.retain, true);
});

await test('3. Incoming command validation: malformed, sequence, duplicate, expired, missing args', () => {
  const now = 2000000;
  const seen = new Set(['cmd-dup']);

  assert.equal(validateIncomingCommand('{bad json', { nowMs: now }).code, 'MALFORMED_JSON');
  assert.equal(
    validateIncomingCommand(JSON.stringify({ v: '9.9', cmdId: 'c1', cmd: 'PING', seq: 1, issuedAt: now, ttlMs: 5000 }), { nowMs: now }).code,
    'UNSUPPORTED_VERSION'
  );
  assert.equal(
    validateIncomingCommand(JSON.stringify({ v: '1.0', cmdId: 'cmd-dup', cmd: 'PING', seq: 2, issuedAt: now, ttlMs: 5000 }), { nowMs: now, lastSeq: 1, seenCmdIds: seen }).code,
    'DUPLICATE_COMMAND'
  );
  assert.equal(
    validateIncomingCommand(JSON.stringify({ v: '1.0', cmdId: 'c2', cmd: 'PING', seq: 3, issuedAt: now, ttlMs: 5000 }), { nowMs: now, lastSeq: 3, seenCmdIds: seen }).code,
    'INVALID_SEQUENCE'
  );
  assert.equal(
    validateIncomingCommand(JSON.stringify({ v: '1.0', cmdId: 'c3', cmd: 'PING', seq: 4, issuedAt: now - 6000, ttlMs: 5000 }), { nowMs: now, lastSeq: 3, seenCmdIds: seen }).code,
    'EXPIRED_COMMAND'
  );
  assert.equal(
    validateIncomingCommand(JSON.stringify({ v: '1.0', cmdId: 'c4', cmd: 'MISSION_COMMIT', seq: 5, issuedAt: now, ttlMs: 5000, args: {} }), { nowMs: now, lastSeq: 3, seenCmdIds: seen }).code,
    'MISSING_ARGUMENTS'
  );

  const valid = validateIncomingCommand(
    JSON.stringify({ v: '1.0', cmdId: 'c5', cmd: 'PING', seq: 5, issuedAt: now - 100, ttlMs: 5000, args: {} }),
    { nowMs: now, lastSeq: 3, seenCmdIds: seen }
  );
  assert.equal(valid.ok, true);
});

await test('4. Telemetry parsing, ACK parsing, and stale retained status detection', () => {
  const tel = parseMqttTelemetry(JSON.stringify({
    v: '1.0', tMs: 500, mcu: 'ESP32', board: 'esp32-devkit', fwVersion: '4.1.0-MQTT',
    xCm: 109.0, yCm: 15.0, yawDeg: 180.0, frontCm: 42.3, lPwm: 0, rPwm: 0,
    encLeftTicks: 120, encRightTicks: 118, imuOk: true, navState: 'DISARMED', armed: false, fault: 'NONE'
  }));
  assert.equal(tel.ok, true);
  assert.equal(tel.telemetry.dataSource, 'mqtt_hardware');
  assert.equal(tel.telemetry.encLeftTicks, 120);

  const ack = parseMqttAck(JSON.stringify({ v: '1.0', cmdId: 'cmd-1-aa', cmd: 'PING', ok: true, code: 'PONG' }));
  assert.equal(ack.ok, true);
  assert.equal(ack.ack.cmdId, 'cmd-1-aa');

  const now = 1_750_000_000_000;
  const freshStatus = parseMqttStatus(JSON.stringify({ v: '1.0', online: true, state: 'online', ts: now - 2000 }), { nowMs: now });
  assert.equal(freshStatus.status.stale, false);

  const staleStatus = parseMqttStatus(JSON.stringify({ v: '1.0', online: true, state: 'online', ts: now - 30000 }), { nowMs: now });
  assert.equal(staleStatus.status.stale, true);
});

await test('5. Mock MQTT transport: lifecycle, ACK, duplicate/expired rejection, E-STOP, mission transfer, safe disconnect', async () => {
  const events = [];
  const mock = new MockMqttTransport({ onEvent: (e) => events.push(e) });
  assertTransportContract(mock, 'MockMqttTransport');

  await mock.connect({ robotId: '001', telemetryIntervalMs: 0 });
  assert.equal(mock.connectionState().connected, true);
  assert.equal(mock.device.armed, false);

  // GO before ARM must be rejected
  const goFail = await mock.sendCommand('GO');
  assert.equal(goFail.ok, false);
  assert.equal(goFail.ack.code, 'NOT_ARMED');

  // PING returns correlated ACK
  const ping = await mock.sendCommand('PING');
  assert.equal(ping.ok, true);
  assert.equal(ping.ack.cmdId, ping.cmdId);
  assert.equal(ping.ack.code, 'PONG');

  // Duplicate cmdId rejected
  const dup = await mock.sendCommand('PING', {}, { cmdId: ping.cmdId });
  assert.equal(dup.ok, false);
  assert.equal(dup.ack.code, 'DUPLICATE_COMMAND');

  // Expired command rejected
  const exp = await mock.sendCommand('PING', {}, { issuedAt: Date.now() - 10000, ttlMs: 1000 });
  assert.equal(exp.ok, false);
  assert.equal(exp.ack.code, 'EXPIRED_COMMAND');

  // Chunked A* mission transfer
  const { planResult } = getBaselinePlan();
  const msn = await mock.transferMission({ waypoints: planResult.wp, startPose: { x: 109, y: 15, yawDeg: 180 } });
  assert.equal(msn.ok, true);
  assert.equal(mock.device.activeMission.waypoints.length, planResult.wp.length - 1);

  // ARM -> MANUAL WASD drive -> GO -> attempt overwriting active mission without authorization must fail
  assert.equal((await mock.sendCommand('ARM')).ok, true);
  const manualFwd = await mock.sendCommand('MANUAL', { lPwm: 180, rPwm: 180, durationMs: 800 });
  assert.equal(manualFwd.ok, true);
  assert.equal(mock.device.lPwm, 180);
  assert.equal(mock.device.rPwm, 180);
  assert.equal((await mock.sendCommand('GO')).ok, true);
  const overwriteBlocked = await mock.transferMission({ waypoints: planResult.wp, startPose: { x: 109, y: 15, yawDeg: 180 } });
  assert.equal(overwriteBlocked.ok, false);

  // E-STOP immediately halts motors & latches fault
  const estop = await mock.sendCommand('E-STOP');
  assert.equal(estop.ok, true);
  assert.equal(mock.device.armed, false);
  assert.equal(mock.device.lPwm, 0);
  assert.equal(mock.device.rPwm, 0);
  assert.equal(mock.device.fault, 'ESTOP');

  // Safe disconnect
  await mock.disconnect();
  assert.equal(mock.connectionState().connected, false);
});

await test('6. MqttWirelessTransport lifecycle, exponential backoff reconnect, and credential leak prevention', async () => {
  const SECRET_PW = 'SUPER_SECRET_TEST_PW_98765';
  const events = [];
  const publishedCalls = [];
  const subscribedTopics = [];
  let connectCount = 0;

  // Fake MQTT.js module for deterministic unit testing without live broker
  const fakeMqttLoader = async () => ({
    connect: (_url, _opts) => {
      connectCount += 1;
      const emitter = new EventEmitter();
      emitter.subscribe = (topic, _opts, cb) => {
        subscribedTopics.push(topic);
        cb(null);
      };
      emitter.publish = (topic, payload, opts, cb) => {
        publishedCalls.push({ topic, payload, opts });
        cb(null);
      };
      emitter.end = () => {};
      queueMicrotask(() => emitter.emit('connect'));
      return emitter;
    }
  });

  // Polyfill WebSocket presence for Node test environment
  const prevWs = globalThis.WebSocket;
  globalThis.WebSocket = function FakeWS() {};
  try {
    const transport = new MqttWirelessTransport({
      mqttLoader: fakeMqttLoader,
      onEvent: (e) => events.push(e)
    });
    assertTransportContract(transport, 'MqttWirelessTransport');

    const res = await transport.connect({
      host: DEFAULT_EMQX_CONFIG.host,
      port: DEFAULT_EMQX_CONFIG.wsPort,
      path: DEFAULT_EMQX_CONFIG.wsPath,
      robotId: '001',
      username: DEFAULT_EMQX_CONFIG.webUsername,
      password: SECRET_PW
    });
    assert.equal(res.ok, true);
    assert.equal(connectCount, 1);

    // Must subscribe to the 4 explicit topics, never '#'
    assert.deepEqual(subscribedTopics, [
      'astar/robot/001/telemetry',
      'astar/robot/001/status',
      'astar/robot/001/ack',
      'astar/robot/001/event'
    ]);
    // Initial publish must ONLY be ID (never ARM or GO) and retain=false
    assert.equal(publishedCalls.length, 1);
    assert.equal(JSON.parse(publishedCalls[0].payload).cmd, 'ID');
    assert.equal(publishedCalls[0].opts.retain, false);

    // Simulate unexpected close -> schedules exponential backoff reconnect
    transport.client.emit('close');
    const reconnEvt = events.find((e) => e.type === 'reconnect');
    assert.ok(reconnEvt, 'Expected reconnect event on unexpected close');
    assert.equal(reconnEvt.attempts, 1);
    assert.equal(reconnEvt.delayMs, 1000);

    // Verify password NEVER leaks into connectionState, events, or config/project JSON
    const stateJson = JSON.stringify(transport.connectionState());
    const eventsJson = JSON.stringify(events);
    assert.equal(stateJson.includes(SECRET_PW), false);
    assert.equal(eventsJson.includes(SECRET_PW), false);

    const hwWithAccidentalSecret = {
      ...createDefaultHardwareConfig('esp32-devkit'),
      mqttPassword: SECRET_PW
    };
    const exportedHwJson = exportHardwareConfigJson(hwWithAccidentalSecret, getDefaultParams());
    assert.equal(exportedHwJson.includes(SECRET_PW), false);

    const proj = buildProjectRecord({
      name: 'MQTT Security Check',
      hardwareConfig: createDefaultHardwareConfig('esp32-devkit')
    });
    assert.equal(JSON.stringify(proj).includes(SECRET_PW), false);

    await transport.disconnect({ clearCredentials: true });
    assert.equal(transport.connectionState().connected, false);
  } finally {
    if (prevWs === undefined) delete globalThis.WebSocket;
    else globalThis.WebSocket = prevWs;
  }
});

await test('7. ESP32-only MQTT compatibility, AVR blocking, and TLS CA firmware generation', () => {
  const { planResult, params } = getBaselinePlan();

  // Arduino Nano + MQTT must be BLOCKED
  const nanoMqtt = createDefaultHardwareConfig('arduino-nano-atmega328p');
  nanoMqtt.components.communication = 'comm-mqtt-esp32';
  const nanoVal = validateHardwareConfiguration(nanoMqtt, { waypointCount: 5 });
  assert.equal(nanoVal.status, 'BLOCKED');
  assert.equal(nanoVal.canGenerateFirmware, false);
  assert.ok(nanoVal.blockers.some((b) => b.code === 'MCU_COMPONENT_INCOMPATIBLE'));

  // ESP32 + MQTT must be valid and generate TLS-verified firmware (NO setInsecure)
  const espMqtt = createDefaultHardwareConfig('esp32-devkit');
  espMqtt.components.communication = 'comm-mqtt-esp32';
  const espGen = generateMultiMcuFirmware({
    hwConfig: espMqtt,
    planResult,
    params,
    startHeading: DEFAULT_HEADING
  });
  assert.equal(espGen.ok, true);
  assert.equal(espGen.transport, 'mqtt_tls');
  assert.ok(espGen.code.includes('#include <WiFiClientSecure.h>'));
  assert.ok(espGen.code.includes('#include <PubSubClient.h>'));
  assert.ok(espGen.code.includes('setCACert(ASTAR_EMQX_CA_CERT)'));
  assert.ok(espGen.code.includes('nowMs >= gLastHostMs'), 'Must guard uint32 underflow on host timeout');
  assert.ok(!espGen.code.includes('setInsecure('), 'Production firmware must NEVER call setInsecure()');

  // Serial transport still conforms to common transport contract
  const serial = new HardwareSerialClient();
  assertTransportContract(serial, 'HardwareSerialClient');
});

await test('8. Mission chunking validation (bounds & checksum)', () => {
  const empty = buildMissionTransferFrames({ waypoints: [[0, 0]] });
  assert.equal(empty.ok, false);

  const tooMany = Array.from({ length: 60 }, (_, i) => [i, i]);
  assert.equal(buildMissionTransferFrames({ waypoints: tooMany }).ok, false);

  const wps = Array.from({ length: 14 }, (_, i) => [10 + i * 5, 20]);
  const built = buildMissionTransferFrames({ waypoints: wps, startPose: { x: 10, y: 20, yawDeg: 0 } });
  assert.equal(built.ok, true);
  assert.equal(built.totalWaypoints, 13);
  assert.equal(built.totalChunks, 3); // 6 + 6 + 1
  assert.equal(built.frames.length, 5); // BEGIN + 3 CHUNKS + COMMIT
});

console.log(`ALL ${results.length} MQTT WIRELESS & PROTOCOL TESTS PASSED:`);
for (const r of results) {
  console.log(`  [PASS] ${r.name}`);
}
