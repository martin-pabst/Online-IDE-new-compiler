export type InputManagerValidator = (value: string) => {
    convertedValue: any,
    errorMessage: string | undefined
}

export type InputManagerCallback = (value: any) => void;

export interface IInputManager {
    readInput(question: string, defaultValue: string | undefined, validator: InputManagerValidator, successCallback: InputManagerCallback): void;
    waitForKey(keys: string[] | undefined, successCallback: InputManagerCallback);
    hide(): void;
    /** true while the input field of readInput is shown */
    isWaitingForInput(): boolean;
}

