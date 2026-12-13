import assert from 'node:assert/strict';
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
import {
  getBoardById,
  listBoards,
  registerBoardProfile
} from '../../js/hardware/boardRegistry.js';
import {
  getComponentById,
  listComponents,
  registerComponent
} from '../../js/hardware/componentRegistry.js';
import { validateHardwareConfiguration } from '../../js/hardware/compatibilityValidator.js';
import {
  createDefaultHardwareConfig,
  exportHardwareConfigJson,
  parseHardwareConfigJson,
  setPinInConfig,
  switchBoardInConfig
} from '../../js/hardware/configurationManager.js';
import { generateMultiMcuFirmware } from '../../js/hardware/firmwareGenerator.js';
import { encodeCommand, parseProtocolLine } from '../../js/hardware/telemetryParser.js';
import { HardwareSerialClient } from '../../js/hardware/serialTransport.js';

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

await test('1. Board profile loading (Arduino Nano + 5 ESP32 variants + extensibility)', () => {
  const nano = getBoardById('arduino-nano-atmega328p');
  assert.equal(nano.mcu, 'ATmega328P');
  assert.equal(nano.memory.sramBytes, 2048);
  assert.equal(nano.fqbn, 'arduino:avr:nano:cpu=atmega328');

  const espBoards = listBoards('esp32');
  assert.equal(espBoards.length, 5);
  assert.equal(getBoardById('esp32-s2-devkit').peripherals.ble, false);
  assert.equal(getBoardById('esp32-c6-devkit').peripherals.zigbeeThread, true);

  registerBoardProfile({
    id: 'test-rp2040-pico',
    name: 'Raspberry Pi Pico (Extension Test)',
    family: 'rp2040',
    mcu: 'RP2040',
    memory: { flashBytes: 2097152, sramBytes: 262144 },
    peripherals: { uartCount: 2, i2cCount: 2, spiCount: 2, maxHardwareInterrupts: 26 },
    pins: { digital: [], pwm: [], externalInterrupt: [], reservedSerial: [], i2c: {} }
  });
  assert.ok(getBoardById('test-rp2040-pico'));
});

await test('2. Component registry loading & modular extension', () => {
  assert.ok(listComponents('motor_driver').length >= 2);
  assert.ok(getComponentById('imu-mpu6050').driverStatus === 'implemented');
  assert.ok(getComponentById('comm-wifi-esp32').driverStatus === 'extension_interface');
  registerComponent({
    id: 'test-custom-imu',
    name: 'Test Custom IMU',
    category: 'imu',
    supportedFamilies: ['esp32'],
    driverStatus: 'extension_interface',
    pinRequirements: [],
    peripheralRequirements: ['i2c:1'],
    libraries: []
  });
  assert.ok(getComponentById('test-custom-imu'));
});

await test('3. Valid MCU-component combinations (Nano AVR + all 5 ESP32 variants)', () => {
  for (const id of ['arduino-nano-atmega328p', 'esp32-devkit', 'esp32-s2-devkit', 'esp32-s3-devkit', 'esp32-c3-devkit', 'esp32-c6-devkit']) {
    const cfg = createDefaultHardwareConfig(id);
    const val = validateHardwareConfiguration(cfg, { waypointCount: 5 });
    assert.equal(val.canGenerateFirmware, true, `${id} should be valid (got blockers: ${JSON.stringify(val.blockers)})`);
    assert.notEqual(val.status, 'BLOCKED');
  }
});

await test('4. Invalid MCU-component combinations blocked (Wi-Fi on Nano, BLE on ESP32-S2, extension drivers)', () => {
  const nanoWifi = createDefaultHardwareConfig('arduino-nano-atmega328p');
  nanoWifi.components.communication = 'comm-wifi-esp32';
  const v1 = validateHardwareConfiguration(nanoWifi, { waypointCount: 5 });
  assert.equal(v1.status, 'BLOCKED');
  assert.ok(v1.blockers.some((b) => b.code === 'MCU_COMPONENT_INCOMPATIBLE'));
  assert.ok(v1.blockers.some((b) => b.code === 'PERIPHERAL_UNAVAILABLE'));

  const s2Ble = createDefaultHardwareConfig('esp32-s2-devkit');
  s2Ble.components.communication = 'comm-ble-esp32';
  const v2 = validateHardwareConfiguration(s2Ble, { waypointCount: 5 });
  assert.equal(v2.status, 'BLOCKED');
  assert.ok(v2.blockers.some((b) => b.code === 'PERIPHERAL_UNAVAILABLE'));
});

await test('5. Pin conflict detection (duplicate pin)', () => {
  let cfg = createDefaultHardwareConfig('arduino-nano-atmega328p');
  cfg = setPinInConfig(cfg, 'motorLeftIn1', 'D2'); // conflicts with encLeft D2
  const val = validateHardwareConfiguration(cfg, { waypointCount: 5 });
  assert.equal(val.status, 'BLOCKED');
  assert.ok(val.blockers.some((b) => b.code === 'PIN_CONFLICT'));
});

await test('6. Peripheral & pin capability restrictions (input-only, analog-only, non-PWM, non-INT, fixed I2C)', () => {
  // Nano A6 analog-only as digital_out
  let nanoA6 = createDefaultHardwareConfig('arduino-nano-atmega328p');
  nanoA6 = setPinInConfig(nanoA6, 'usTrig', 'A6');
  assert.ok(validateHardwareConfiguration(nanoA6).blockers.some((b) => b.code === 'PIN_INPUT_ONLY'));

  // Nano D4 non-PWM as motor PWM
  let nanoNoPwm = createDefaultHardwareConfig('arduino-nano-atmega328p');
  nanoNoPwm = setPinInConfig(nanoNoPwm, 'motorLeftPwm', 'D4');
  assert.ok(validateHardwareConfiguration(nanoNoPwm).blockers.some((b) => b.code === 'PIN_NO_PWM'));

  // Nano D7 non-interrupt as encoder
  let nanoNoInt = createDefaultHardwareConfig('arduino-nano-atmega328p');
  nanoNoInt = setPinInConfig(nanoNoInt, 'encLeft', 'D7');
  assert.ok(validateHardwareConfiguration(nanoNoInt).blockers.some((b) => b.code === 'PIN_NO_INTERRUPT'));

  // Nano fixed I2C mismatch
  let nanoBadI2c = createDefaultHardwareConfig('arduino-nano-atmega328p');
  nanoBadI2c = setPinInConfig(nanoBadI2c, 'imuSda', 'A2');
  assert.ok(validateHardwareConfiguration(nanoBadI2c).blockers.some((b) => b.code === 'PIN_I2C_FIXED'));

  // ESP32 GPIO34 input-only as output
  let espInOnly = createDefaultHardwareConfig('esp32-devkit');
  espInOnly = setPinInConfig(espInOnly, 'motorLeftIn1', 'GPIO34');
  assert.ok(validateHardwareConfiguration(espInOnly).blockers.some((b) => b.code === 'PIN_INPUT_ONLY'));
});

await test('7. Voltage compatibility warnings (5V Nano + 3.3V MPU6050, 3.3V ESP32 + 5V Ultrasonic)', () => {
  const vNano = validateHardwareConfiguration(createDefaultHardwareConfig('arduino-nano-atmega328p'));
  assert.ok(vNano.warnings.some((w) => w.code === 'VOLTAGE_LEVEL_SHIFT_5V'));

  const vEsp = validateHardwareConfiguration(createDefaultHardwareConfig('esp32-devkit'));
  assert.ok(vEsp.warnings.some((w) => w.code === 'VOLTAGE_LEVEL_SHIFT_3V3'));
});

await test('8. Libraries & SRAM resource limit validation', () => {
  const cfg = createDefaultHardwareConfig('arduino-nano-atmega328p');
  const valOk = validateHardwareConfiguration(cfg, { waypointCount: 5 });
  assert.ok(valOk.libraries.some((l) => l.name.includes('Wire')));
  assert.equal(valOk.resourceEstimate.source, 'estimated_from_board_profile');

  // Extreme waypoint count exceeding 85% of 2048 B SRAM on Nano -> BLOCKED
  const valOverflow = validateHardwareConfiguration(cfg, { waypointCount: 200 });
  assert.equal(valOverflow.status, 'BLOCKED');
  assert.ok(valOverflow.blockers.some((b) => b.code === 'SRAM_LIMIT_EXCEEDED'));
});

await test('9. Hardware config JSON export & import roundtrip', () => {
  const cfg = switchBoardInConfig(createDefaultHardwareConfig('arduino-nano-atmega328p'), 'esp32-s3-devkit');
  const json = exportHardwareConfigJson(cfg, getDefaultParams());
  const parsed = parseHardwareConfigJson(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.config.boardId, 'esp32-s3-devkit');
});

await test('10. Multi-MCU firmware generation (Nano AVR PROGMEM, ESP32 LEDC, and BLOCKED refusal)', () => {
  const { planResult, params } = getBaselinePlan();

  const nanoGen = generateMultiMcuFirmware({
    hwConfig: createDefaultHardwareConfig('arduino-nano-atmega328p'),
    planResult,
    params,
    startHeading: DEFAULT_HEADING
  });
  assert.equal(nanoGen.ok, true);
  assert.ok(nanoGen.code.includes('PROGMEM'));
  assert.ok(nanoGen.code.includes('analogWrite'));
  assert.ok(!nanoGen.code.includes('ledcAttach'));

  const espGen = generateMultiMcuFirmware({
    hwConfig: createDefaultHardwareConfig('esp32-devkit'),
    planResult,
    params,
    startHeading: DEFAULT_HEADING
  });
  assert.equal(espGen.ok, true);
  assert.ok(espGen.code.includes('ledcAttach'));
  assert.ok(espGen.code.includes('IRAM_ATTR'));

  // Blocked config must NOT emit ready-to-use firmware
  const badCfg = createDefaultHardwareConfig('arduino-nano-atmega328p');
  badCfg.components.communication = 'comm-wifi-esp32';
  const blockedGen = generateMultiMcuFirmware({
    hwConfig: badCfg,
    planResult,
    params,
    startHeading: DEFAULT_HEADING
  });
  assert.equal(blockedGen.ok, false);
  assert.equal(blockedGen.blocked, true);
  assert.equal(blockedGen.code, null);
});

await test('11. Serial protocol v1 parsing & command encoding', () => {
  assert.equal(encodeCommand('arm'), 'ARM\n');
  assert.throws(() => encodeCommand('INVALID_CMD'));

  const id = parseProtocolLine('V1,ID,4.0.0,ATmega328P,arduino-nano-atmega328p');
  assert.equal(id.type, 'id');
  assert.equal(id.mcu, 'ATmega328P');

  const tel = parseProtocolLine('V1,TEL,1200,109.0,15.0,180.0,45.2,140,140,3,1,0');
  assert.equal(tel.type, 'telemetry');
  assert.equal(tel.navState, 'MOVING');
  assert.equal(tel.armed, true);
  assert.equal(tel.fault, 'NONE');

  const err = parseProtocolLine('V1,ERR,2,NOT_ARMED');
  assert.equal(err.type, 'error');
  assert.equal(err.code, 2);

  const bad = parseProtocolLine('V1,TEL,abc,bad');
  assert.equal(bad.type, 'malformed');
});

await test('12. Mock transport: Safe-boot disarmed, ARM/GO, E-STOP, and communication timeout', async () => {
  const events = [];
  const client = new HardwareSerialClient({
    timeoutMs: 600,
    onEvent: (e) => events.push(e)
  });

  client.connectMock({ boardId: 'arduino-nano-atmega328p', mcu: 'ATmega328P' });
  // On connect, motors must be disarmed; GO without ARM must return ERR
  await client.sendCommand('GO');
  assert.ok(events.some((e) => e.type === 'rx' && e.parsed.type === 'error' && e.parsed.code === 2));

  // Explicit ARM -> GO -> STOP (Emergency Stop)
  await client.sendCommand('ARM');
  await client.sendCommand('GO');
  await client.sendCommand('STOP');
  const stopTel = events.filter((e) => e.type === 'rx' && e.parsed.type === 'telemetry').pop();
  assert.equal(stopTel.parsed.armed, false);
  assert.equal(stopTel.parsed.lPwm, 0);
  assert.equal(stopTel.parsed.rPwm, 0);
  assert.equal(stopTel.parsed.fault, 'ESTOP');

  // Communication timeout detection
  client.simulateMockTimeout(true);
  await new Promise((r) => setTimeout(r, 1150));
  assert.ok(events.some((e) => e.type === 'timeout'), 'timeout event emitted');

  await client.disconnect();
  assert.equal(client.connected, false);
});

console.log(`ALL ${results.length} PHASE 4 HARDWARE & PROTOCOL TESTS PASSED:`);
for (const r of results) {
  console.log(`  [PASS] ${r.name}`);
}
