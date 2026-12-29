import { SystemException } from "../../common/interpreter/SystemException";
import { EosRuntimeMessages } from "../language/EosRuntimeMessages";

/**
 * Error while an EOS program runs. The thread adds the position (range of the statement).
 */
export class EosRuntimeException extends SystemException {
    constructor(message: string) {
        super(EosRuntimeMessages.RuntimeError(), message);
    }
}
