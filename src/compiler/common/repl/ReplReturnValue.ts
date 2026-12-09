import { BaseType } from "../BaseType";
import { Error } from "../Error";

export type ReplReturnValue = {
    /**
     * value of the executed term; its representation depends on the language, the console shows it
     * with Repl.valuePresenter
     */
    value: any,
    /**
     * string representation of value (e.g. result of toString())
     */
    text: string,
    type: BaseType | undefined,
    errors?: Error[]
} | undefined;
