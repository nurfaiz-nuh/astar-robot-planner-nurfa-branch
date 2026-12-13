import { degToRad, integrateDifferentialDrive, inverseKinematics } from './differentialDrive.js';
import { createInitialRobotState } from './robotState.js';
import { checkRobotCollision } from './collisionDetection.js';
import { comparePlannedAndSimulated } from './trajectoryComparison.js';

export const DEFAULT_FIXED_DT = 0.01; // 100 Hz deterministic fixed timestep

/**
 * Evaluate differential-drive wheel velocity commands (wL, wR) at time t
 * from the Phase 2 segment-based trajectory.
 */
export function evaluateTrajectoryCommandAt(trajectory, t, params) {
  if (!trajectory || !trajectory.segments || trajectory.segments.length === 0) {
    return { wL: 0, wR: 0, segmentIndex: -1, mode: 'idle', done: true };
  }

  const totalT = trajectory.summary.totalTimeSec;
  if (t >= totalT - 1e-12) {
    return { wL: 0, wR: 0, segmentIndex: trajectory.segments.length - 1, mode: 'idle', done: true };
  }

  for (let i = 0; i < trajectory.segments.length; i++) {
    const seg = trajectory.segments[i];
    if (t < seg.tEnd - 1e-12 || i === trajectory.segments.length - 1) {
      const localT = Math.max(0, Math.min(seg.duration, t - seg.tStart));
      if (seg.mode === 'straight') {
        const { v } = seg.profile.evalAt(localT);
        const { wL, wR } = inverseKinematics(v, 0, params.rr, params.LL);
        return { wL, wR, segmentIndex: i, mode: 'straight', done: false };
      }
      const { wDeg } = seg.profile.evalAt(localT);
      const { wL, wR } = inverseKinematics(0, degToRad(wDeg), params.rr, params.LL);
      return { wL, wR, segmentIndex: i, mode: 'pivot', done: false };
    }
  }

  return { wL: 0, wR: 0, segmentIndex: -1, mode: 'idle', done: true };
}

/**
 * Deterministic fixed-timestep Differential Drive Simulation Engine.
 * Frame-rate independent via internal fixed-dt accumulator.
 */
export class DifferentialDriveSimulator {
  constructor(config = {}) {
    this.fixedDt = config.fixedDt || DEFAULT_FIXED_DT;
    this.speedMultiplier = config.speedMultiplier || 1;
    this.hooks = config.hooks || {}; // Extension point: { dynamicsHook, sensorHook }
    this.accumulator = 0;
    this.context = null;
    this.state = createInitialRobotState({ start: { x: 0, y: 0 }, startHeading: 0 });
  }

  configure({ planResult, trajectory, wall, N, cell, start, startHeading, params }) {
    this.context = {
      planResult,
      trajectory,
      wall,
      N,
      cell,
      start: start ? { ...start } : { x: 0, y: 0 },
      startHeading: startHeading ?? 0,
      params: { ...params }
    };
    this.reset();
  }

  setSpeed(multiplier) {
    if (Number.isFinite(multiplier) && multiplier > 0) {
      this.speedMultiplier = multiplier;
    }
  }

  reset() {
    this.accumulator = 0;
    const start = this.context?.start || { x: 0, y: 0 };
    const startHeading = this.context?.startHeading ?? 0;
    this.state = createInitialRobotState({ start, startHeading });
    return this.getSnapshot();
  }

  canRun() {
    return Boolean(this.context && this.context.planResult && this.context.trajectory);
  }

  play() {
    if (!this.canRun()) return false;
    if (this.state.status === 'goal_reached' || this.state.status === 'collision') {
      this.reset();
    }
    const totalT = this.context.trajectory.summary.totalTimeSec;
    if (totalT <= 1e-9) {
      this.state.status = 'goal_reached';
      this.state.progress = 1;
      return true;
    }
    this.state.status = 'running';
    return true;
  }

  pause() {
    if (this.state.status === 'running') {
      this.state.status = 'paused';
    }
  }

  resume() {
    if (this.state.status === 'paused') {
      this.state.status = 'running';
    }
  }

  /**
   * Advance simulation by wall-clock elapsed seconds using fixed-dt accumulator.
   */
  advanceWallClock(elapsedSec) {
    if (this.state.status !== 'running' || !this.canRun()) return this.getSnapshot();
    const clampedElapsed = Math.max(0, Math.min(0.25, elapsedSec));
    this.accumulator += clampedElapsed * this.speedMultiplier;

    let steps = 0;
    const maxStepsPerFrame = 120;
    while (this.accumulator >= this.fixedDt - 1e-12 && steps < maxStepsPerFrame) {
      this.accumulator -= this.fixedDt;
      this.stepFixed(1);
      steps++;
      if (this.state.status !== 'running') {
        this.accumulator = 0;
        break;
      }
    }
    return this.getSnapshot();
  }

  /**
   * Execute N deterministic fixed-timestep steps following the planned trajectory.
   */
  stepFixed(stepCount = 1) {
    if (!this.canRun()) return this.getSnapshot();

    const { trajectory, wall, N, cell, params } = this.context;
    const totalT = trajectory.summary.totalTimeSec;

    if (totalT <= 1e-9) {
      this.state.status = 'goal_reached';
      this.state.progress = 1;
      return this.getSnapshot();
    }

    if (this.state.status === 'idle') {
      this.state.status = 'paused';
    }

    for (let s = 0; s < stepCount; s++) {
      if (this.state.status === 'collision' || this.state.status === 'goal_reached') {
        break;
      }

      const remaining = totalT - this.state.t;
      if (remaining <= 1e-9) {
        this.#finishGoal();
        break;
      }

      const dt = Math.min(this.fixedDt, remaining);
      // Sample analytical velocity at midpoint t + 0.5*dt for exact piecewise integration
      const cmd = evaluateTrajectoryCommandAt(trajectory, this.state.t + 0.5 * dt, params);
      this.state.activeSegmentIndex = cmd.segmentIndex;
      this.state.activeMode = cmd.mode;

      const stepped = this.stepWithWheelVelocities(cmd.wL, cmd.wR, dt, wall, N, cell, params);
      if (stepped.collided) {
        break;
      }

      if (totalT - this.state.t <= 1e-9) {
        this.#finishGoal();
        break;
      }
    }

    return this.getSnapshot();
  }

  /**
   * Low-level single fixed-step integrator for explicit wheel angular velocities (rad/s).
   * Useful both internally and for independent open-loop unit tests (differential wheel speeds, collision).
   */
  stepWithWheelVelocities(wL, wR, dt, wall, N, cell, params) {
    const next = integrateDifferentialDrive(
      this.state,
      wL,
      wR,
      params,
      dt,
      this.hooks.dynamicsHook
    );

    const col = checkRobotCollision({
      x: next.x,
      y: next.y,
      thetaRad: next.thetaRad,
      rw: params.rw,
      rl: params.rl,
      wall,
      N,
      cell
    });

    this.state.t += dt;
    this.state.x = next.x;
    this.state.y = next.y;
    this.state.thetaRad = next.thetaRad;
    this.state.thetaDeg = next.thetaDeg;
    this.state.v = next.v;
    this.state.omegaRad = next.omegaRad;
    this.state.omegaDeg = next.omegaDeg;
    this.state.wL = next.wL;
    this.state.wR = next.wR;
    this.state.distanceTraveled += next.stepDistance;

    const totalT = this.context?.trajectory?.summary?.totalTimeSec || 0;
    this.state.progress = totalT > 0 ? Math.min(1, this.state.t / totalT) : 1;

    // Record trail point (always record on collision, first/last, or every >= 0.04s / >= 0.5 cm)
    const lastPt = this.state.trail[this.state.trail.length - 1];
    const moved = lastPt ? Math.hypot(next.x - lastPt.x, next.y - lastPt.y) : Infinity;
    const dtSince = lastPt ? this.state.t - lastPt.t : Infinity;
    if (col.collided || moved >= 0.5 || dtSince >= 0.04) {
      this.state.trail.push({ t: this.state.t, x: next.x, y: next.y, thetaRad: next.thetaRad });
    }

    if (col.collided) {
      this.state.status = 'collision';
      this.state.v = 0;
      this.state.omegaRad = 0;
      this.state.omegaDeg = 0;
      this.state.wL = 0;
      this.state.wR = 0;
      this.state.collision = col;
    }

    return col;
  }

  #finishGoal() {
    const totalT = this.context.trajectory.summary.totalTimeSec;
    this.state.t = totalT;
    this.state.progress = 1;
    this.state.v = 0;
    this.state.omegaRad = 0;
    this.state.omegaDeg = 0;
    this.state.wL = 0;
    this.state.wR = 0;
    this.state.activeMode = 'idle';
    this.state.status = 'goal_reached';

    const lastPt = this.state.trail[this.state.trail.length - 1];
    if (!lastPt || Math.hypot(this.state.x - lastPt.x, this.state.y - lastPt.y) > 1e-4 || lastPt.t < totalT) {
      this.state.trail.push({
        t: this.state.t,
        x: this.state.x,
        y: this.state.y,
        thetaRad: this.state.thetaRad
      });
    }
  }

  getComparison() {
    if (!this.context) return null;
    return comparePlannedAndSimulated({
      planResult: this.context.planResult,
      trajectory: this.context.trajectory,
      simState: this.state
    });
  }

  getSnapshot() {
    return {
      state: this.state,
      comparison: this.getComparison(),
      speedMultiplier: this.speedMultiplier,
      fixedDt: this.fixedDt,
      totalTimeSec: this.context?.trajectory?.summary?.totalTimeSec || 0
    };
  }
}
