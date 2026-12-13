import { getBoardById, getFamilyById } from './boardRegistry.js';
import { validateHardwareConfiguration } from './compatibilityValidator.js';

/**
 * Multi-MCU Modular Firmware Generator (Phase 4).
 * Refuses to generate ready-to-use firmware when Compatibility Validator returns BLOCKED.
 * Emits layered HAL + Platform-Independent Robotics Core + Modular Drivers + Serial Protocol v1.
 */

function resolvePinMacro(board, pinName) {
  return board.pinToArduinoMacro?.[pinName] ?? '-1';
}

export function generateMultiMcuFirmware({ hwConfig, planResult, params, startHeading }) {
  const waypointCount = planResult ? Math.max(0, planResult.wp.length - 1) : 0;
  const validation = validateHardwareConfiguration(hwConfig, { waypointCount });

  if (!validation.canGenerateFirmware) {
    return {
      ok: false,
      blocked: true,
      validation,
      error: `Generasi firmware diblokir oleh Compatibility Validator (${validation.blockers.length} blocker). Perbaiki konflik hardware terlebih dahulu.`,
      code: null
    };
  }

  if (!planResult || planResult.wp.length <= 1) {
    return {
      ok: false,
      blocked: false,
      validation,
      error: 'Belum ada waypoint aktif (Start sama dengan Goal atau jalur belum tersedia).',
      code: null
    };
  }

  const board = getBoardById(hwConfig.boardId);
  const family = getFamilyById(board.family);
  const isAvr = board.family === 'avr';
  const driverMode = hwConfig.components.motorDriver === 'driver-generic-in1-in2'
    ? 'DRIVER_MODE_DUAL_PWM'
    : 'DRIVER_MODE_PWM_DIR';

  const wpEntries = planResult.wp
    .slice(1)
    .map((p) => `{${p[0].toFixed(1)}f, ${p[1].toFixed(1)}f}`)
    .join(', ');

  const startX = planResult.wp[0][0].toFixed(1);
  const startY = planResult.wp[0][1].toFixed(1);
  const startYaw = [0, 90, 180, -90][startHeading] ?? 0;
  const p = hwConfig.pins;
  const safety = hwConfig.safety || {};

  const halSection = isAvr
    ? `// --- PLATFORM ADAPTER: ARDUINO AVR (ATmega328P) ---
#include <avr/pgmspace.h>
#define HAL_ISR_ATTR
#define HAL_PROGMEM PROGMEM
namespace hal {
  inline void initPwmPin(uint8_t pin, uint32_t) { pinMode(pin, OUTPUT); analogWrite(pin, 0); }
  inline void writePwm(uint8_t pin, uint8_t d) { analogWrite(pin, d); }
  inline void initDigitalOut(uint8_t pin) { pinMode(pin, OUTPUT); digitalWrite(pin, LOW); }
  inline void initDigitalIn(uint8_t pin) { pinMode(pin, INPUT); }
  inline void writeDigital(uint8_t pin, bool h) { digitalWrite(pin, h ? HIGH : LOW); }
  inline void initI2C(int8_t, int8_t) { Wire.begin(); }
  inline void attachEncoderIsr(uint8_t pin, void (*isr)()) { pinMode(pin, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(pin), isr, RISING); }
  inline int32_t readAtomicInt32(volatile int32_t* ptr) { uint8_t s = SREG; cli(); int32_t v = *ptr; SREG = s; return v; }
  inline Waypoint2D readWaypoint(const Waypoint2D* tbl, uint8_t idx) { Waypoint2D w; w.xCm = pgm_read_float(&tbl[idx].xCm); w.yCm = pgm_read_float(&tbl[idx].yCm); return w; }
}`
    : `// --- PLATFORM ADAPTER: ESPRESSIF ARDUINO-ESP32 3.x (${board.mcu}) ---
#define HAL_ISR_ATTR IRAM_ATTR
#define HAL_PROGMEM
namespace hal {
  inline portMUX_TYPE gEncMux = portMUX_INITIALIZER_UNLOCKED;
  inline void initPwmPin(uint8_t pin, uint32_t freqHz) { ledcAttach(pin, freqHz, 8); ledcWrite(pin, 0); }
  inline void writePwm(uint8_t pin, uint8_t d) { ledcWrite(pin, d); }
  inline void initDigitalOut(uint8_t pin) { pinMode(pin, OUTPUT); digitalWrite(pin, LOW); }
  inline void initDigitalIn(uint8_t pin) { pinMode(pin, INPUT); }
  inline void writeDigital(uint8_t pin, bool h) { digitalWrite(pin, h ? HIGH : LOW); }
  inline void initI2C(int8_t sda, int8_t scl) { Wire.begin(sda, scl); }
  inline void attachEncoderIsr(uint8_t pin, void (*isr)()) { pinMode(pin, INPUT); attachInterrupt(digitalPinToInterrupt(pin), isr, RISING); }
  inline int32_t readAtomicInt32(volatile int32_t* ptr) { portENTER_CRITICAL(&gEncMux); int32_t v = *ptr; portEXIT_CRITICAL(&gEncMux); return v; }
  inline Waypoint2D readWaypoint(const Waypoint2D* tbl, uint8_t idx) { return tbl[idx]; }
}`;

  const code = `// ============================================================================
// A* ROBOT PLANNER — MULTI-MCU MODULAR FIRMWARE (Protocol v1.0)
// Target Board : ${board.name}
// Target MCU   : ${board.mcu} (${board.architecture})
// Framework    : ${board.framework} | FQBN: ${hwConfig.fqbn || board.fqbn}
// Validation   : ${validation.status} (Verification: ${hwConfig.verificationStatus})
// SAFETY       : Motors DISABLED on boot. Explicit ARM + GO command required.
// ============================================================================
#include <Arduino.h>
#include <Wire.h>
#include <math.h>
#include <string.h>

#define FW_VERSION "4.0.0"
#define TARGET_MCU "${board.mcu}"
#define TARGET_BOARD "${board.id}"

#define DRIVER_MODE_PWM_DIR 1
#define DRIVER_MODE_DUAL_PWM 2
#define ACTIVE_DRIVER_MODE ${driverMode}

// --- BOARD-SPECIFIC PIN CONFIGURATION (Verify before flashing!) ---
const uint8_t PIN_ENC_L   = ${resolvePinMacro(board, p.encLeft)};
const uint8_t PIN_ENC_R   = ${resolvePinMacro(board, p.encRight)};
const uint8_t PIN_ML_PWM  = ${driverMode === 'DRIVER_MODE_PWM_DIR' ? resolvePinMacro(board, p.motorLeftPwm) : '255'};
const uint8_t PIN_ML_IN1  = ${resolvePinMacro(board, p.motorLeftIn1)};
const uint8_t PIN_ML_IN2  = ${resolvePinMacro(board, p.motorLeftIn2)};
const uint8_t PIN_MR_PWM  = ${driverMode === 'DRIVER_MODE_PWM_DIR' ? resolvePinMacro(board, p.motorRightPwm) : '255'};
const uint8_t PIN_MR_IN1  = ${resolvePinMacro(board, p.motorRightIn1)};
const uint8_t PIN_MR_IN2  = ${resolvePinMacro(board, p.motorRightIn2)};
const uint8_t PIN_US_TRIG = ${resolvePinMacro(board, p.usTrig)};
const uint8_t PIN_US_ECHO = ${resolvePinMacro(board, p.usEcho)};
const int8_t  PIN_I2C_SDA = ${resolvePinMacro(board, p.imuSda)};
const int8_t  PIN_I2C_SCL = ${resolvePinMacro(board, p.imuScl)};

// --- PROVISIONAL ROBOT & SAFETY PARAMETERS ---
const float WHEEL_R_CM    = ${params.rr}f;
const float CM_PER_TICK   = (2.0f * 3.1415926f * WHEEL_R_CM) / ${params.ppr}.0f;
const float STOP_OBS_CM   = ${safety.obstacleStopCm ?? 10}.0f;
const int16_t MIN_PWM     = ${safety.minPwm ?? 90};
const int16_t MAX_PWM     = ${safety.maxPwm ?? 200};
const uint32_t COMM_TO_MS = ${safety.commTimeoutMs ?? 2500}UL;
const uint32_t BAUD_RATE  = ${safety.baudRate ?? 115200}UL;

// --- PLATFORM-INDEPENDENT ROBOTICS CORE TYPES ---
enum NavState : uint8_t { NAV_DISARMED=0, NAV_ARMED_IDLE=1, NAV_TURNING=2, NAV_MOVING=3, NAV_GOAL_REACHED=4, NAV_FAULT_STOP=5 };
enum SafetyFault : uint8_t { FAULT_NONE=0, FAULT_ESTOP=1, FAULT_COMM_TIMEOUT=2, FAULT_OBSTACLE=3, FAULT_IMU=4 };
struct Waypoint2D { float xCm; float yCm; };
struct MotorCommand { int16_t leftPwm; int16_t rightPwm; };

${halSection}

// --- WAYPOINTS FROM A* PLANNER (${waypointCount} waypoints) ---
const uint8_t N_WAYPOINTS = ${waypointCount};
const Waypoint2D WAYPOINTS[N_WAYPOINTS] HAL_PROGMEM = { ${wpEntries} };
const float START_X_CM = ${startX}f;
const float START_Y_CM = ${startY}f;
const float START_YAW_DEG = ${startYaw}.0f;

// --- ENCODER ISRs ---
volatile int32_t gTicksL = 0;
volatile int32_t gTicksR = 0;
void HAL_ISR_ATTR isrEncLeft()  { gTicksL++; }
void HAL_ISR_ATTR isrEncRight() { gTicksR++; }

// --- MODULAR MOTOR DRIVER ---
void driveChannel(uint8_t pwmPin, uint8_t in1, uint8_t in2, int16_t cmd) {
  if (cmd > 255) cmd = 255;
  if (cmd < -255) cmd = -255;
  uint8_t mag = (uint8_t)abs(cmd);
#if ACTIVE_DRIVER_MODE == DRIVER_MODE_PWM_DIR
  hal::writeDigital(in1, cmd > 0);
  hal::writeDigital(in2, cmd < 0);
  hal::writePwm(pwmPin, mag);
#else
  (void)pwmPin;
  hal::writePwm(in1, cmd > 0 ? mag : 0);
  hal::writePwm(in2, cmd < 0 ? mag : 0);
#endif
}

void setMotors(int16_t lCmd, int16_t rCmd) {
  driveChannel(PIN_ML_PWM, PIN_ML_IN1, PIN_ML_IN2, lCmd);
  driveChannel(PIN_MR_PWM, PIN_MR_IN1, PIN_MR_IN2, rCmd);
}

// --- MODULAR MPU6050 IMU DRIVER ---
float gGyroBias = 0.0f, gYawDeg = START_YAW_DEG;
uint32_t gLastImuUs = 0;
bool gImuOk = false;

bool readGyroZ(float& dps) {
  Wire.beginTransmission(0x68);
  Wire.write(0x47);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom((uint8_t)0x68, (uint8_t)2) < 2 || Wire.available() < 2) return false;
  int16_t raw = (int16_t)((Wire.read() << 8) | Wire.read());
  dps = (float)raw / 131.0f;
  return true;
}

bool initImu() {
  hal::initI2C(PIN_I2C_SDA, PIN_I2C_SCL);
  Wire.beginTransmission(0x68);
  Wire.write(0x6B);
  Wire.write(0x00);
  if (Wire.endTransmission() != 0) return false;
  float sum = 0.0f; uint16_t ok = 0;
  for (uint16_t i = 0; i < 150; i++) { float d = 0.0f; if (readGyroZ(d)) { sum += d; ok++; } delay(2); }
  if (ok < 80) return false;
  gGyroBias = sum / (float)ok;
  gLastImuUs = micros();
  gImuOk = true;
  return true;
}

void updateImu() {
  float dps = 0.0f;
  if (!readGyroZ(dps)) { gImuOk = false; return; }
  uint32_t now = micros();
  gYawDeg += (dps - gGyroBias) * ((float)(now - gLastImuUs) * 1e-6f);
  gLastImuUs = now;
  while (gYawDeg > 180.0f) gYawDeg -= 360.0f;
  while (gYawDeg <= -180.0f) gYawDeg += 360.0f;
  gImuOk = true;
}

// --- MODULAR ULTRASONIC DRIVER (NON-BLOCKING CADENCE) ---
uint32_t gLastUsMs = 0;
float gFrontCm = 999.0f;
void updateUltrasonic(uint32_t nowMs) {
  if (nowMs - gLastUsMs < 60UL) return;
  gLastUsMs = nowMs;
  hal::writeDigital(PIN_US_TRIG, false); delayMicroseconds(2);
  hal::writeDigital(PIN_US_TRIG, true);  delayMicroseconds(10);
  hal::writeDigital(PIN_US_TRIG, false);
  unsigned long dur = pulseIn(PIN_US_ECHO, HIGH, 12000UL);
  gFrontCm = dur ? (dur * 0.0343f * 0.5f) : 999.0f;
}

// --- PLATFORM-INDEPENDENT NAVIGATION STATE & SAFETY ---
NavState gState = NAV_DISARMED;
SafetyFault gFault = FAULT_NONE;
bool gArmed = false;
float gPosX = START_X_CM, gPosY = START_Y_CM;
uint8_t gWpIdx = 0;
float gSegDist = 0.0f, gTargetYaw = START_YAW_DEG;
int32_t gSegStartL = 0, gSegStartR = 0;
uint32_t gLastHostMs = 0, gLastTelMs = 0;
int16_t gLastLPwm = 0, gLastRPwm = 0;
char gRxBuf[36]; uint8_t gRxLen = 0;

float wrapDeg(float a) { while (a > 180.0f) a -= 360.0f; while (a <= -180.0f) a += 360.0f; return a; }

void safeStop(SafetyFault f) {
  setMotors(0, 0);
  gLastLPwm = 0; gLastRPwm = 0;
  gArmed = false;
  if (f != FAULT_NONE) { gFault = f; gState = NAV_FAULT_STOP; }
  else { gState = NAV_DISARMED; }
}

void beginWp(uint8_t idx) {
  Waypoint2D wp = hal::readWaypoint(WAYPOINTS, idx);
  float dx = wp.xCm - gPosX, dy = wp.yCm - gPosY;
  gSegDist = hypotf(dx, dy);
  gTargetYaw = wrapDeg(atan2f(dy, dx) * 57.2957795f);
  gSegStartL = hal::readAtomicInt32(&gTicksL);
  gSegStartR = hal::readAtomicInt32(&gTicksR);
  gState = NAV_TURNING;
}

void sendId() {
  Serial.print(F("V1,ID,")); Serial.print(F(FW_VERSION)); Serial.print(',');
  Serial.print(F(TARGET_MCU)); Serial.print(','); Serial.println(F(TARGET_BOARD));
}

void handleCommand(const char* cmd, uint32_t nowMs) {
  gLastHostMs = nowMs;
  if (strcmp(cmd, "ID") == 0) { sendId(); return; }
  if (strcmp(cmd, "PING") == 0) { Serial.println(F("V1,ACK,PING")); return; }
  if (strcmp(cmd, "STOP") == 0) { safeStop(FAULT_ESTOP); Serial.println(F("V1,ACK,STOP")); return; }
  if (strcmp(cmd, "DISARM") == 0) { safeStop(FAULT_NONE); Serial.println(F("V1,ACK,DISARM")); return; }
  if (strcmp(cmd, "CLEAR_FAULT") == 0) { gFault = FAULT_NONE; safeStop(FAULT_NONE); Serial.println(F("V1,ACK,CLEAR_FAULT")); return; }
  if (strcmp(cmd, "ARM") == 0) {
    if (gFault == FAULT_NONE) { gArmed = true; gState = NAV_ARMED_IDLE; Serial.println(F("V1,ACK,ARM")); }
    else { Serial.println(F("V1,ERR,1,FAULT_ACTIVE")); }
    return;
  }
  if (strcmp(cmd, "GO") == 0) {
    if (gArmed && gFault == FAULT_NONE && N_WAYPOINTS > 0) { gWpIdx = 0; beginWp(0); Serial.println(F("V1,ACK,GO")); }
    else { Serial.println(F("V1,ERR,2,NOT_ARMED")); }
    return;
  }
  Serial.println(F("V1,ERR,9,UNKNOWN_CMD"));
}

void pollSerial(uint32_t nowMs) {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\\r') continue;
    if (c == '\\n') {
      gRxBuf[gRxLen] = '\\0';
      if (gRxLen > 0) handleCommand(gRxBuf, nowMs);
      gRxLen = 0;
    } else if (gRxLen < sizeof(gRxBuf) - 1) {
      gRxBuf[gRxLen++] = c;
    }
  }
}

void setup() {
  Serial.begin(BAUD_RATE);
#if ACTIVE_DRIVER_MODE == DRIVER_MODE_PWM_DIR
  hal::initPwmPin(PIN_ML_PWM, 20000); hal::initDigitalOut(PIN_ML_IN1); hal::initDigitalOut(PIN_ML_IN2);
  hal::initPwmPin(PIN_MR_PWM, 20000); hal::initDigitalOut(PIN_MR_IN1); hal::initDigitalOut(PIN_MR_IN2);
#else
  hal::initPwmPin(PIN_ML_IN1, 20000); hal::initPwmPin(PIN_ML_IN2, 20000);
  hal::initPwmPin(PIN_MR_IN1, 20000); hal::initPwmPin(PIN_MR_IN2, 20000);
#endif
  setMotors(0, 0); // Motors strictly disabled on boot
  hal::initDigitalOut(PIN_US_TRIG);
  hal::initDigitalIn(PIN_US_ECHO);
  hal::attachEncoderIsr(PIN_ENC_L, isrEncLeft);
  hal::attachEncoderIsr(PIN_ENC_R, isrEncRight);
  initImu();
  sendId();
}

void loop() {
  uint32_t nowMs = millis();
  pollSerial(nowMs);
  updateImu();
  updateUltrasonic(nowMs);

  if (gArmed && (gState == NAV_TURNING || gState == NAV_MOVING)) {
    if (!gImuOk) { safeStop(FAULT_IMU); }
    else if (COMM_TO_MS > 0 && gLastHostMs > 0 && (nowMs - gLastHostMs) > COMM_TO_MS) { safeStop(FAULT_COMM_TIMEOUT); }
    else if (gFrontCm < STOP_OBS_CM) { safeStop(FAULT_OBSTACLE); }
    else if (gState == NAV_TURNING) {
      float err = wrapDeg(gTargetYaw - gYawDeg);
      if (fabsf(err) < 2.0f) {
        setMotors(0, 0);
        gSegStartL = hal::readAtomicInt32(&gTicksL);
        gSegStartR = hal::readAtomicInt32(&gTicksR);
        gState = NAV_MOVING;
      } else {
        int16_t p = (int16_t)(2.5f * err);
        if (p > 160) p = 160; if (p < -160) p = -160;
        if (p > 0 && p < MIN_PWM) p = MIN_PWM;
        if (p < 0 && p > -MIN_PWM) p = -MIN_PWM;
        gLastLPwm = -p; gLastRPwm = p;
        setMotors(gLastLPwm, gLastRPwm);
      }
    } else if (gState == NAV_MOVING) {
      int32_t dL = hal::readAtomicInt32(&gTicksL) - gSegStartL;
      int32_t dR = hal::readAtomicInt32(&gTicksR) - gSegStartR;
      float tr = 0.5f * (float)(dL + dR) * CM_PER_TICK;
      if (tr >= gSegDist) {
        Waypoint2D wp = hal::readWaypoint(WAYPOINTS, gWpIdx);
        gPosX = wp.xCm; gPosY = wp.yCm;
        gWpIdx++;
        if (gWpIdx >= N_WAYPOINTS) { setMotors(0, 0); gLastLPwm = 0; gLastRPwm = 0; gArmed = false; gState = NAV_GOAL_REACHED; }
        else { beginWp(gWpIdx); }
      } else {
        int16_t corr = (int16_t)(3.0f * wrapDeg(gTargetYaw - gYawDeg));
        int16_t base = (MIN_PWM + MAX_PWM) / 2;
        gLastLPwm = base - corr; gLastRPwm = base + corr;
        setMotors(gLastLPwm, gLastRPwm);
      }
    }
  }

  if (nowMs - gLastTelMs >= 100UL) {
    gLastTelMs = nowMs;
    Serial.print(F("V1,TEL,")); Serial.print(nowMs); Serial.print(',');
    Serial.print(gPosX, 1); Serial.print(','); Serial.print(gPosY, 1); Serial.print(',');
    Serial.print(gYawDeg, 1); Serial.print(','); Serial.print(gFrontCm, 1); Serial.print(',');
    Serial.print(gLastLPwm); Serial.print(','); Serial.print(gLastRPwm); Serial.print(',');
    Serial.print((uint8_t)gState); Serial.print(','); Serial.print(gArmed ? 1 : 0); Serial.print(',');
    Serial.println((uint8_t)gFault);
  }
}
`;

  const fqbn = hwConfig.fqbn || board.fqbn;
  const filename = `astar_robot_${board.id.replace(/[^a-z0-9_-]/gi, '_')}.ino`;

  return {
    ok: true,
    blocked: false,
    validation,
    filename,
    boardId: board.id,
    fqbn,
    family: family.name,
    libraries: validation.libraries,
    buildInstructions: [
      `Board: ${board.name} (FQBN: ${fqbn})`,
      `Core: ${family.corePackage} (${board.framework})`,
      `Compile check: arduino-cli compile --fqbn ${fqbn} <folder_sketch>`,
      `Safety: Motor dinonaktifkan saat boot. Kirim perintah 'ARM' lalu 'GO' secara eksplisit setelah pengujian roda terangkat.`
    ],
    code
  };
}
