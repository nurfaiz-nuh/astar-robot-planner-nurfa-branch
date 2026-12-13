import { MCU_FAMILIES, getBoardById, listBoards } from '../hardware/boardRegistry.js';
import { getComponentById, listComponents } from '../hardware/componentRegistry.js';
import { validateHardwareConfiguration } from '../hardware/compatibilityValidator.js';
import {
  PROVENANCE_LABELS,
  createDefaultHardwareConfig,
  exportHardwareConfigJson,
  setPinInConfig,
  switchBoardInConfig
} from '../hardware/configurationManager.js';
import { generateMultiMcuFirmware } from '../hardware/firmwareGenerator.js';
import { HardwareSerialClient, isWebSerialSupported } from '../hardware/serialTransport.js';
import { downloadTextFile } from '../export/reportGenerator.js';
import { showToast } from './controls.js';

const $ = (id) => document.getElementById(id);

export class HardwareWorkspaceController {
  constructor({ getPlanContext, toastRegion, onStateChange = null }) {
    this.getPlanContext = getPlanContext;
    this.toastRegion = toastRegion;
    this.onStateChange = onStateChange;
    this.config = createDefaultHardwareConfig('arduino-nano-atmega328p');
    this.lastValidation = null;
    this.lastGenerated = null;
    this.consoleLines = [];
    this.latestId = null;
    this.latestTelemetry = null;
    this.connectionState = { connected: false, mode: 'offline', baudRate: 115200 };

    this.serialClient = new HardwareSerialClient({
      baudRate: this.config.safety.baudRate,
      timeoutMs: this.config.safety.commTimeoutMs,
      onEvent: (evt) => this.#handleSerialEvent(evt)
    });

    this.#initSelectors();
    this.#bindEvents();
    this.refresh();
  }

  #initSelectors() {
    // MCU Family select
    const famSel = $('hw-family');
    famSel.innerHTML = MCU_FAMILIES.map(
      (f) => `<option value="${f.id}">${f.name}${f.status !== 'supported' ? ' (Planned)' : ''}</option>`
    ).join('');
    famSel.value = this.config.familyId;

    this.#populateBoardSelect();
    this.#populateComponentSelects();

    // Feature-detect Web Serial
    const webBtn = $('btn-hw-webserial');
    if (!isWebSerialSupported()) {
      webBtn.disabled = true;
      webBtn.title = 'Web Serial API tidak didukung di browser ini. Gunakan Mock Mode atau Manual Log Import.';
    }
  }

  #populateBoardSelect() {
    const boardSel = $('hw-board');
    const boards = listBoards(this.config.familyId);
    if (boards.length === 0) {
      boardSel.innerHTML = '<option value="">Belum ada board profile (Extension Ready)</option>';
      boardSel.disabled = true;
    } else {
      boardSel.disabled = false;
      boardSel.innerHTML = boards.map((b) => `<option value="${b.id}">${b.name}</option>`).join('');
      if (!boards.some((b) => b.id === this.config.boardId)) {
        this.config = switchBoardInConfig(this.config, boards[0].id);
      }
      boardSel.value = this.config.boardId;
    }

    // Bootloader / FQBN selector
    const board = getBoardById(this.config.boardId);
    const fqbnSel = $('hw-fqbn');
    if (board && board.alternateFqbns && board.alternateFqbns.length > 0) {
      fqbnSel.innerHTML = board.alternateFqbns
        .map((opt) => `<option value="${opt.fqbn}">${opt.label}</option>`)
        .join('');
      fqbnSel.value = this.config.fqbn || board.fqbn;
      fqbnSel.disabled = false;
    } else if (board) {
      fqbnSel.innerHTML = `<option value="${board.fqbn}">${board.fqbn}</option>`;
      fqbnSel.value = board.fqbn;
      fqbnSel.disabled = true;
    } else {
      fqbnSel.innerHTML = '<option value="">N/A</option>';
      fqbnSel.disabled = true;
    }
  }

  #populateComponentSelects() {
    const map = [
      ['hw-comp-driver', 'motor_driver', 'motorDriver'],
      ['hw-comp-encoder', 'encoder', 'encoder'],
      ['hw-comp-imu', 'imu', 'imu'],
      ['hw-comp-distance', 'distance_sensor', 'distanceSensor'],
      ['hw-comp-comm', 'communication', 'communication']
    ];

    for (const [elId, cat, key] of map) {
      const sel = $(elId);
      const items = listComponents(cat);
      sel.innerHTML = items
        .map((c) => {
          const suffix = c.driverStatus !== 'implemented' ? ' [Extension]' : '';
          return `<option value="${c.id}">${c.name}${suffix}</option>`;
        })
        .join('');
      sel.value = this.config.components[key];
    }
  }

  #renderPinEditor() {
    const container = $('hw-pin-editor');
    const board = getBoardById(this.config.boardId);
    if (!board) {
      container.innerHTML = '<p class="field-error">Pilih board yang didukung untuk mengedit pin.</p>';
      return;
    }

    const compIds = Object.values(this.config.components).filter(Boolean);
    const requiredPins = [];
    for (const id of compIds) {
      const comp = getComponentById(id);
      if (comp && comp.pinRequirements) {
        requiredPins.push(...comp.pinRequirements);
      }
    }

    const pinOptions = [...board.pins.digital, ...(board.pins.analogOnly || [])];
    container.innerHTML = '';

    for (const req of requiredPins) {
      const row = document.createElement('div');
      row.className = 'field-group';

      const prov = this.config.pinProvenance[req.role] || 'assumption';
      const label = document.createElement('label');
      label.className = 'field-label';
      label.setAttribute('for', `pin-${req.role}`);
      label.textContent = req.label;
      if (prov === 'user_configured') {
        const tag = document.createElement('span');
        tag.className = 'tag-assumption';
        tag.textContent = 'custom';
        label.appendChild(tag);
      }

      const sel = document.createElement('select');
      sel.id = `pin-${req.role}`;
      sel.className = 'select-control mono';
      sel.innerHTML = `<option value="">-- Belum dipetakan --</option>` +
        pinOptions.map((pn) => `<option value="${pn}">${pn}</option>`).join('');
      sel.value = this.config.pins[req.role] || '';

      sel.addEventListener('change', () => {
        this.config = setPinInConfig(this.config, req.role, sel.value);
        this.refresh();
      });

      row.append(label, sel);
      container.appendChild(row);
    }
  }

  #bindEvents() {
    $('hw-family').addEventListener('change', (e) => {
      this.config.familyId = e.target.value;
      const boards = listBoards(this.config.familyId);
      if (boards.length > 0) {
        this.config = switchBoardInConfig(this.config, boards[0].id);
      } else {
        this.config.boardId = '';
        this.config.fqbn = '';
      }
      this.#populateBoardSelect();
      this.refresh();
    });

    $('hw-board').addEventListener('change', (e) => {
      this.config = switchBoardInConfig(this.config, e.target.value);
      this.#populateBoardSelect();
      this.refresh();
    });

    $('hw-fqbn').addEventListener('change', (e) => {
      this.config.fqbn = e.target.value;
      this.refresh();
    });

    const compBindings = [
      ['hw-comp-driver', 'motorDriver'],
      ['hw-comp-encoder', 'encoder'],
      ['hw-comp-imu', 'imu'],
      ['hw-comp-distance', 'distanceSensor'],
      ['hw-comp-comm', 'communication']
    ];
    for (const [elId, key] of compBindings) {
      $(elId).addEventListener('change', (e) => {
        this.config.components[key] = e.target.value;
        this.refresh();
      });
    }

    $('btn-hw-export-json').addEventListener('click', () => {
      const ctx = this.getPlanContext();
      const json = exportHardwareConfigJson(this.config, ctx.params);
      downloadTextFile(`hardware_config_${this.config.boardId || 'custom'}.json`, json);
      showToast(this.toastRegion, { message: 'Konfigurasi hardware (.json) berhasil diunduh.' });
    });

    $('btn-export-ino').addEventListener('click', () => {
      this.handleGenerateFirmware(true);
    });

    $('btn-hw-webserial').addEventListener('click', async () => {
      this.serialClient.setBaudRate(Number($('hw-baud').value) || 115200);
      const res = await this.serialClient.connectWebSerial();
      if (!res.ok) {
        showToast(this.toastRegion, { message: res.error, tone: 'warning' });
      }
    });

    $('btn-hw-mock').addEventListener('click', () => {
      const board = getBoardById(this.config.boardId);
      const ctx = this.getPlanContext();
      this.serialClient.setBaudRate(Number($('hw-baud').value) || 115200);
      this.serialClient.connectMock({
        boardId: board ? board.id : 'arduino-nano-atmega328p',
        mcu: board ? board.mcu : 'ATmega328P',
        startX: ctx.start.x,
        startY: ctx.start.y,
        startYaw: [0, 90, 180, -90][ctx.startHeading] ?? 0
      });
    });

    $('btn-hw-disconnect').addEventListener('click', async () => {
      await this.serialClient.disconnect();
    });

    // Explicit Safety & Motion Commands (never triggered automatically)
    $('btn-hw-arm').addEventListener('click', () => this.serialClient.sendCommand('ARM'));
    $('btn-hw-disarm').addEventListener('click', () => this.serialClient.sendCommand('DISARM'));
    $('btn-hw-estop').addEventListener('click', () => this.serialClient.sendCommand('STOP'));
    $('btn-hw-go').addEventListener('click', () => this.serialClient.sendCommand('GO'));
    $('btn-hw-clear-fault').addEventListener('click', () => this.serialClient.sendCommand('CLEAR_FAULT'));
  }

  handleGenerateFirmware(triggerDownload = true) {
    const ctx = this.getPlanContext();
    const res = generateMultiMcuFirmware({
      hwConfig: this.config,
      planResult: ctx.planResult,
      params: ctx.params,
      startHeading: ctx.startHeading
    });
    this.lastGenerated = res;

    const exportNotice = $('export-notice');
    const buildBox = $('hw-build-info');

    if (!res.ok) {
      exportNotice.hidden = false;
      exportNotice.querySelector('.notice-text').textContent = res.error;
      buildBox.textContent = 'Generasi firmware diblokir / belum tersedia.';
      showToast(this.toastRegion, { message: res.error, tone: 'error' });
      return res;
    }

    exportNotice.hidden = true;
    buildBox.textContent = res.buildInstructions.join('\n');

    if (triggerDownload) {
      downloadTextFile(res.filename, res.code);
      showToast(this.toastRegion, {
        message: `Firmware ${res.filename} (${res.fqbn}) berhasil dihasilkan. Verifikasi rangkaian sebelum upload.`,
        tone: res.validation.status === 'WARNING' ? 'warning' : 'info'
      });
    }
    return res;
  }

  refresh() {
    this.#renderPinEditor();
    const ctx = this.getPlanContext();
    const waypointCount = ctx.planResult ? Math.max(0, ctx.planResult.wp.length - 1) : 0;
    this.lastValidation = validateHardwareConfiguration(this.config, { waypointCount });
    this.#renderValidationReport(this.lastValidation);
    this.#renderConnectionAndTelemetry();
  }

  #renderValidationReport(val) {
    const box = $('hw-validation-box');
    const statusBadge = $('hw-validation-status');
    const listEl = $('hw-validation-list');
    const resEl = $('hw-resource-summary');
    const genBtn = $('btn-export-ino');

    statusBadge.textContent = val.status;
    statusBadge.dataset.state = val.status === 'BLOCKED' ? 'error' : (val.status === 'WARNING' ? 'warning' : 'ok');

    box.className = val.status === 'BLOCKED'
      ? 'notice-box is-error'
      : (val.status === 'WARNING' ? 'notice-box is-warning' : 'notice-box is-success');

    const items = [];
    for (const b of val.blockers) items.push(`[BLOCKED] ${b.message}`);
    for (const w of val.warnings) items.push(`[WARNING] ${w.message}`);
    for (const i of val.infos) items.push(`[INFO] ${i.message}`);
    listEl.innerHTML = items.map((txt) => `<li>${txt}</li>`).join('');

    const libs = val.libraries.length > 0
      ? val.libraries.map((l) => l.name).join(', ')
      : 'Built-in core only';

    if (val.resourceEstimate) {
      const r = val.resourceEstimate;
      resEl.textContent =
        `Flash Limit: ${(r.flashLimitBytes / 1024).toFixed(0)} KB • ` +
        `SRAM Limit: ${(r.sramLimitBytes / 1024).toFixed(1)} KB • ` +
        `Est. SRAM: ~${r.estimatedSramBytes} B (${r.sramPercentEstimate}%, estimasi profil board) • ` +
        `Waypoint Storage: ${r.waypointStorage} • Libraries: ${libs}`;

      const metersEl = $('hw-resource-meters');
      if (metersEl) {
        const sramPct = Math.min(100, Math.max(0, Number(r.sramPercentEstimate) || 0));
        const sramTone = sramPct >= 80 ? 'danger' : (sramPct >= 60 ? 'warning' : 'ok');
        const estFlashPct = Math.min(100, Math.round((11000 / Math.max(1, r.flashLimitBytes)) * 100));
        metersEl.innerHTML = `
          <div class="meter-row">
            <div class="meter-labels">
              <span>Estimasi SRAM (Profil Board)</span>
              <span class="mono">~${r.estimatedSramBytes} B / ${(r.sramLimitBytes / 1024).toFixed(1)} KB (${sramPct}%)</span>
            </div>
            <div class="meter-track"><div class="meter-fill" data-tone="${sramTone}" style="width:${sramPct}%"></div></div>
          </div>
          <div class="meter-row">
            <div class="meter-labels">
              <span>Referensi Flash Baseline</span>
              <span class="mono">Kapasitas ${(r.flashLimitBytes / 1024).toFixed(0)} KB</span>
            </div>
            <div class="meter-track"><div class="meter-fill" data-tone="ok" style="width:${Math.max(4, estFlashPct)}%"></div></div>
          </div>
        `;
      }
    } else {
      resEl.textContent = `Libraries: ${libs}`;
      const metersEl = $('hw-resource-meters');
      if (metersEl) metersEl.innerHTML = '';
    }

    genBtn.disabled = !val.canGenerateFirmware;
    const board = getBoardById(this.config.boardId);
    genBtn.textContent = board
      ? `Generate Firmware ${board.mcu} (.ino)`
      : 'Generate Firmware (.ino)';

    const archBadge = $('hw-board-arch');
    if (archBadge) {
      const fam = (board?.family || this.config.familyId || 'MCU').toUpperCase();
      archBadge.textContent = board ? `${fam} · ${board.mcu}` : 'Extension Target';
    }
    const topMcu = $('topbar-mcu-chip');
    if (topMcu) {
      topMcu.textContent = board ? `${board.mcu} · ${board.name.split('(')[0].trim()}` : 'No Board';
    }
    if (typeof this.onStateChange === 'function') {
      this.onStateChange();
    }
  }

  #handleSerialEvent(evt) {
    if (evt.type === 'connection') {
      this.connectionState = { connected: evt.connected, mode: evt.mode, baudRate: evt.baudRate };
      if (!evt.connected) {
        this.latestTelemetry = null;
      }
      this.#appendConsole(evt.connected ? `[SYS] Connected (${evt.mode} @ ${evt.baudRate})` : '[SYS] Disconnected (safe-stop)');
    } else if (evt.type === 'tx') {
      this.#appendConsole(`TX > ${evt.raw}`);
    } else if (evt.type === 'rx') {
      this.#appendConsole(`RX < ${evt.raw}`);
      if (evt.parsed.type === 'id') this.latestId = evt.parsed;
      if (evt.parsed.type === 'telemetry') this.latestTelemetry = evt.parsed;
    } else if (evt.type === 'timeout') {
      this.#appendConsole(`[TIMEOUT] ${evt.message}`);
      showToast(this.toastRegion, { message: evt.message, tone: 'error' });
    } else if (evt.type === 'error') {
      this.#appendConsole(`[ERR] ${evt.message}`);
    }
    this.#renderConnectionAndTelemetry();
  }

  #appendConsole(line) {
    this.consoleLines.push(line);
    if (this.consoleLines.length > 35) this.consoleLines.shift();
    const pre = $('hw-serial-console');
    if (pre) {
      pre.textContent = this.consoleLines.join('\n');
      pre.scrollTop = pre.scrollHeight;
    }
  }

  #renderConnectionAndTelemetry() {
    const conn = this.connectionState.connected;
    $('btn-hw-disconnect').disabled = !conn;
    $('btn-hw-arm').disabled = !conn;
    $('btn-hw-disarm').disabled = !conn;
    $('btn-hw-estop').disabled = !conn;
    $('btn-hw-go').disabled = !conn;
    $('btn-hw-clear-fault').disabled = !conn;

    const badge = $('hw-conn-status');
    const connLabel = conn
      ? `${this.connectionState.mode === 'mock' ? 'MOCK (Offline)' : 'Web Serial'} @ ${this.connectionState.baudRate}`
      : 'Offline';
    badge.textContent = connLabel;
    badge.dataset.state = conn ? (this.connectionState.mode === 'mock' ? 'warning' : 'ok') : 'idle';

    // Sync topbar connection pill & monitor source provenance badge
    const topConn = $('topbar-conn-chip');
    const topConnText = $('topbar-conn-text');
    if (topConn && topConnText) {
      topConn.dataset.state = badge.dataset.state;
      topConnText.textContent = conn
        ? (this.connectionState.mode === 'mock' ? 'MOCK' : 'Web Serial')
        : 'Offline';
    }

    const srcBadge = $('monitor-source-badge');
    if (srcBadge) {
      if (!conn) {
        srcBadge.dataset.source = 'untested';
        srcBadge.textContent = 'DISCONNECTED';
      } else if (this.connectionState.mode === 'mock') {
        srcBadge.dataset.source = 'mock';
        srcBadge.textContent = 'DATA: MOCK (OFFLINE)';
      } else {
        srcBadge.dataset.source = 'planned';
        srcBadge.textContent = 'WEB SERIAL LIVE';
      }
    }

    const offlineBanner = $('monitor-offline-banner');
    if (offlineBanner) {
      offlineBanner.hidden = conn;
    }

    if (typeof this.onStateChange === 'function') {
      this.onStateChange();
    }

    const body = $('hw-telemetry-body');
    const idStr = this.latestId
      ? `${this.latestId.mcu} / ${this.latestId.board} (FW ${this.latestId.fwVersion})`
      : 'Belum teridentifikasi';

    if (!this.latestTelemetry) {
      body.innerHTML = `
        <tr><th>Identitas Board</th><td>${idStr}</td></tr>
        <tr><th>Telemetri</th><td>Menunggu frame V1,TEL…</td></tr>
      `;
      return;
    }

    const t = this.latestTelemetry;
    body.innerHTML = `
      <tr><th>Identitas Board</th><td>${idStr}</td></tr>
      <tr><th>Pose &amp; Ultrasonic</th><td>(${t.xCm.toFixed(1)}, ${t.yCm.toFixed(1)}) cm | θ=${t.yawDeg.toFixed(1)}° | Front=${t.frontCm.toFixed(1)} cm</td></tr>
      <tr><th>Motor PWM (L / R)</th><td>${t.lPwm} / ${t.rPwm}</td></tr>
      <tr><th>State / Safety</th><td>${t.navState} | Armed=${t.armed ? 'YES' : 'NO'} | Fault=${t.fault}</td></tr>
    `;
  }

  getDiagnostics() {
    return {
      config: this.config,
      validation: this.lastValidation,
      connection: this.connectionState,
      latestId: this.latestId,
      latestTelemetry: this.latestTelemetry,
      lastGeneratedOk: this.lastGenerated ? this.lastGenerated.ok : null
    };
  }
}
