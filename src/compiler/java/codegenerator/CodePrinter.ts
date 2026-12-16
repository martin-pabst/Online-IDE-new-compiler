import { Program } from "../../common/interpreter/Program";
import { Step } from "../../common/interpreter/Step";
import { JCM } from "../language/JavaCompilerMessages";

export class CodePrinter{

    printProgram(p: Program | undefined): string {
        if(!p) return JCM.missingProgram().message;
        let s = p.tryInfos.map((info, i) => `// try statement ${i}: ${JSON.stringify(info)}\n`).join("");
        for(let step of p.stepsSingle){
            s += "\n\n// Step " + step.index + "\n";
            s += this.printStep(step);
        }
        return s;
    }

    printStep(step: Step): string {
        return step.codeAsString;
    }

    getJavaDocHeading(heading: string){
        let s: string = "/**\n";
        s += heading.split("\n").map(line => " * " + line).join("\n");
        s += "\n */\n";
        return s;
    }


}