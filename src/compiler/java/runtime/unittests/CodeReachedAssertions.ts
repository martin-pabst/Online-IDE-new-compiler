import { generateSecret } from "../../../../tools/StringTools";
import { JavaBaseModule } from "../../module/JavaBaseModule";
import { JavaModuleManager } from "../../module/JavaModuleManager";
import { IRange } from "../../../common/range/Range";

export class CodeReachedAssertion {

    public reached: boolean = false;
    public key: string;

    constructor(public messageIfNotReached: string, public module: JavaBaseModule, public range: IRange){
        this.key = generateSecret(10);
    }
}

export class CodeReachedAssertions {

    assertions: Map<string, CodeReachedAssertion> = new Map();

    init(moduleManager: JavaModuleManager) {
        this.assertions.clear();
        moduleManager.getModules().forEach( m => {
            this.addAll(m.codeReachedAssertions);
        })
    }

    addAll(otherAssertions: CodeReachedAssertions){
        otherAssertions.assertions.forEach((assertion, key) => this.assertions.set(key, assertion));
    }

    registerAssertion(assertion: CodeReachedAssertion){
        this.assertions.set(assertion.key, assertion);
    }

    registerAssertionReached(key: string){
        let assertion = this.assertions.get(key);
        if(assertion) assertion.reached = true;
    }

    getUnreachedAssertions(): CodeReachedAssertion[]{

        let ret: CodeReachedAssertion[] =  [];
        this.assertions.forEach((assertion, key) => {
            if(!assertion.reached) ret.push(assertion);
        })

        return ret;

    }


}