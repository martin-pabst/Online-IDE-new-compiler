import { Program } from "../../../common/interpreter/Program.ts";
import { JavaExecutable } from "../../JavaExecutable.ts";
import { TypeResolver } from "../../TypeResolver/TypeResolver.ts";
import { JavaSymbolTable } from "../../codegenerator/JavaSymbolTable.ts";
import { Lexer } from "../../lexer/Lexer.ts";
import { JavaReplCodeGenerator } from "./JavaReplCodeGenerator.ts";
import { JavaReplCompiledModule } from "./JavaReplCompiledModule.ts";
import { JavaReplParser } from "./JavaReplParser.ts";

export type ProgramAndModule = { module: JavaReplCompiledModule, program: Program | undefined };

export class JavaReplCompiler {

    compile(code: string, symbolTable: JavaSymbolTable, executable: JavaExecutable, withToStringCall: boolean, isStandalone: boolean,
        ignoreFieldVisibility: boolean = false)
        : ProgramAndModule {
        let replCompiledModule: JavaReplCompiledModule = new JavaReplCompiledModule(code);
        replCompiledModule.moduleManager = executable.getModuleManager();

        let lexerOutput = new Lexer().lex(code);
        replCompiledModule.storeLexerOutput(lexerOutput);

        let replParser = new JavaReplParser(replCompiledModule);
        replParser.parse();

        let libraryTypestore = executable.libraryModuleManager.typestore;
        let compiledTypesTypestore = executable.getModuleManager().typestore;

        TypeResolver.resolveReplModule(replCompiledModule, executable.getModuleManager(), executable.libraryModuleManager);

        let replCodeGenerator = new JavaReplCodeGenerator(replCompiledModule, libraryTypestore,
            compiledTypesTypestore);
        replCodeGenerator.ignoreFieldVisibility = ignoreFieldVisibility;

        if(isStandalone){
            let stackframe = symbolTable.getStackFrame();
            stackframe.nextFreePosition = stackframe.numberOfReplLocalVariables;
            stackframe.numberOfLocalVariables = stackframe.numberOfReplLocalVariables;

            symbolTable.identifierToSymbolMap.forEach((symbol, identifier) => {
                if (symbol.stackframePosition >= stackframe.nextFreePosition!) {
                    symbolTable.identifierToSymbolMap.delete(identifier);
                }
            })
        }

        let program = replCodeGenerator.start(symbolTable, withToStringCall, isStandalone);
        return {
            module: replCompiledModule,
            program: program
        }

    }

}
