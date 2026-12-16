import { SchedulerState } from "./SchedulerState";

export type ControlAction = "start" | "pause" | "stop" | "stepOver" | "stepInto" | "stepOut" | "gotoCursor" | "restart" | "startTests";

export type ControlButtonsInfo = {
    state: SchedulerState,
    /** Is there a module which can be started? */
    hasStartableModule: boolean,
    hasTests: boolean,
    /** The console executes statements without running program: the stop button resets it. */
    consoleIsStandalone: boolean
}

/**
 * Which of the actions "interpreter.<action>" are active?
 */
export function getActiveControls(info: ControlButtonsInfo): Record<ControlAction, boolean> {
    const isPaused = info.state == SchedulerState.paused;
    const isActive = isPaused || info.state == SchedulerState.running;
    const hasEnded = info.state == SchedulerState.stopped || info.state == SchedulerState.error;
    // a paused program (or test) can be continued, no matter which file is open in the editor
    const canStep = isPaused || hasEnded && info.hasStartableModule;

    return {
        start: isPaused || hasEnded,
        pause: info.state == SchedulerState.running,
        stop: isActive || info.consoleIsStandalone,
        stepOver: canStep,
        stepInto: canStep,
        gotoCursor: canStep,
        stepOut: isPaused,
        restart: isActive && info.hasStartableModule,
        startTests: info.hasTests && info.state == SchedulerState.stopped
    }
}

/**
 * The start and the pause button are at the same place, only one of them is visible.
 */
export function isStartButtonVisible(info: ControlButtonsInfo): boolean {
    return info.state == SchedulerState.paused
        || (info.state == SchedulerState.stopped || info.state == SchedulerState.error) && info.hasStartableModule;
}
