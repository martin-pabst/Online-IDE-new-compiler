import { Main } from "../../../../client/main/Main";
import { Thread } from "../../../../compiler/common/interpreter/Thread";
import { JRC } from "../../../../compiler/java/language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../../compiler/java/module/libraries/DeclareType";
import { ObjectClass } from "../../../../compiler/java/runtime/system/javalang/ObjectClassStringClass";
import { RuntimeExceptionClass } from "../../../../compiler/java/runtime/system/javalang/RuntimeException";
import { NonPrimitiveType } from "../../../../compiler/java/types/NonPrimitiveType";
import { ConnectionClass } from "./ConnectionClass";
import { waitForDatabase } from "./DatabaseWait";

export class DatabaseManagerClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        {type: "declaration", signature: "class DatabaseManager extends Object", comment: JRC.databaseManagerClassComment},

        {type: "method", signature: "static Connection getConnection(string code)", java: DatabaseManagerClass._mj$getConnection$Connection$string, comment: JRC.databaseManagerGetConnectionComment}
    ];

    type: NonPrimitiveType;

    static _mj$getConnection$Connection$string(t: Thread, code: string){

        let interpreter = t.scheduler.interpreter;
        let main = <Main>interpreter.getMain();

        if(!main || main.isEmbedded()){
            throw new RuntimeExceptionClass(JRC.databaseManagerNotInEmbeddedVersionException());
        }

        let ch: ConnectionClass = new ConnectionClass(t.scheduler.interpreter);

        const wait = waitForDatabase(t, main);
        ch.connect(code, (error: string) => wait.return(error == null ? ch : null));

    }

}