import { CallbackParameter } from "../../../../compiler/common/interpreter/CallbackParameter";
import { Thread } from "../../../../compiler/common/interpreter/Thread";
import { JRC } from "../../../../compiler/java/language/JavaRuntimeLibraryComments";
import { LibraryDeclarations } from "../../../../compiler/java/module/libraries/DeclareType";
import { ObjectClass } from "../../../../compiler/java/runtime/system/javalang/ObjectClassStringClass";
import { RuntimeExceptionClass } from "../../../../compiler/java/runtime/system/javalang/RuntimeException";
import { NonPrimitiveType } from "../../../../compiler/java/types/NonPrimitiveType";
import { QueryResult } from "../../../../tools/database/DatabaseTool";
import { ConnectionClass } from "./ConnectionClass";
import { waitForDatabase } from "./DatabaseWait";
import { ResultSetClass } from "./ResultSetClass";

export class StatementClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class Statement extends Object", comment: JRC.statementClassComment },

        { type: "method", signature: "final ResultSet executeQuery(string query)", java: StatementClass.prototype._mj$executeQuery$ResultSet$string, comment: JRC.statementExecuteQueryComment },
        { type: "method", signature: "final int executeUpdate(string query)", java: StatementClass.prototype._mj$executeUpdate$int$string, comment: JRC.statementExecuteUpdateComment },
    ];

    type: NonPrimitiveType;

    constructor(private connection: ConnectionClass) {
        super();
    }

    _mj$executeQuery$ResultSet$string(t: Thread, callback: CallbackParameter, query: string) {
        query = query.trim();
        if (!query.toLocaleLowerCase().startsWith("select"))
            throw new RuntimeExceptionClass(JRC.statementOnlySelectionStatementsWithQueryException());

        const wait = waitForDatabase(t, this.connection.main);
        this.connection.executeQuery(query, (error: string, queryResult: QueryResult) => {
            if (error != null) {
                wait.throw(new RuntimeExceptionClass(error));
            } else {
                wait.return(new ResultSetClass(queryResult));
            }
        })


    }

    _mj$executeUpdate$int$string(t: Thread, callback: CallbackParameter, query: string) {
        query = query.trim();
        if (query.toLocaleLowerCase().startsWith("select"))
            throw new RuntimeExceptionClass(JRC.statementExecuteUpdateException());

        const wait = waitForDatabase(t, this.connection.main);
        this.connection.executeWriteStatement(query, (error: string, lastRowId: number) => {
            if (error != null) {
                wait.throw(new RuntimeExceptionClass(error));
            } else {
                wait.return(lastRowId);
            }
        })


    }

}