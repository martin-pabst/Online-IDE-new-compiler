import { ConnectionClass } from "../../../../../client/libraries/java/database/ConnectionClass";
import { waitForDatabase } from "../../../../../client/libraries/java/database/DatabaseWait";
import { Main } from "../../../../../client/main/Main";
import { QueryResult } from "../../../../../tools/database/DatabaseTool";
import { CallbackParameter } from "../../../../common/interpreter/CallbackParameter";
import { CallbackFunction } from "../../../../common/interpreter/StepFunction";
import { Thread } from "../../../../common/interpreter/Thread";
import { LibraryDeclarations } from "../../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../../types/NonPrimitiveType";
import { ObjectClass, StringClass } from "../../system/javalang/ObjectClassStringClass";
import { NRWLang } from "./NRWLang";
import { NRWQueryResultClass } from "./NRWQueryResultClass";

/*
  Usage:
  DatabaseConnector c = new DatabaseConnector("239348H2NcLAvd");
  c.executeStatement("select * from fluss");
  var result = c.getCurrentQueryResult();
  String[][] data = result.getData();
  println(data[0]);
*/

export class NRWDatabaseConnectorClass extends ObjectClass {
    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", package: "nrw", signature: "class DatabaseConnector", comment: NRWLang.databaseConnectorClassComment },

        { type: "method", signature: "public DatabaseConnector(string code)", java: NRWDatabaseConnectorClass.prototype._cj$_constructor_$DatabaseConnector$string, comment: NRWLang.databaseConnectorConstructorComment},

        { type: "method", signature: "void executeStatement(string statement)", java: NRWDatabaseConnectorClass.prototype._mj$executeStatement$void$string, comment: NRWLang.databaseConnectorExecuteStatementComment },
        { type: "method", signature: "nrw.QueryResult getCurrentQueryResult()", native: NRWDatabaseConnectorClass.prototype._getCurrentQueryResult, comment: NRWLang.databaseConnectorGetCurrentQueryResultComment },
        { type: "method", signature: "string getErrorMessage()", native: NRWDatabaseConnectorClass.prototype._getErrorMessage, comment: NRWLang.databaseConnectorGetErrorMessageComment },
        { type: "method", signature: "void close()", native: NRWDatabaseConnectorClass.prototype._close, comment: NRWLang.databaseConnectorCloseComment },

    ]

    static type: NonPrimitiveType;

    ch: ConnectionClass;
    message: string = null;
    currentQueryResult: NRWQueryResultClass;

    constructor() {
        super();
        
    }

    _cj$_constructor_$DatabaseConnector$string(t: Thread, callback: CallbackParameter, code: string){

        let interpreter = t.scheduler.interpreter;
        let main = <Main>interpreter.getMain();

        if(!main || main.isEmbedded()){
            this.message = NRWLang.databaseConnectorNotInEmbeddedVersionException();
            t.s.push(this)
            if(callback) callback();
            return;
        }

        this.ch = new ConnectionClass(t.scheduler.interpreter);

        const wait = waitForDatabase(t, main);
        this.ch.connect(code, (error: string) => {
            if(error){
                this.message = NRWLang.connectionError() + ": " + error;
            }
            if (wait.return(this) && callback) callback();
        })

    }

    _mj$executeStatement$void$string(t: Thread, callback: CallbackFunction, statement: string){

        if(!this.ch){
            if(callback) callback();
            return;
        }

        const wait = waitForDatabase(t, this.ch.main);

        if(statement.trim().toLowerCase().startsWith('select')){

            this.ch.executeQuery(statement, (error: string, data: QueryResult) => {
                
                if(error){
                    this.message = error;
                    if (wait.return() && callback) callback();
                    return;
                }

                this.currentQueryResult = new NRWQueryResultClass();

                const values: string[][] = data.values.map(line => line.map(s => "" + s));
                const types = data.columns.map( c => "String");
                for(let line of data.values){
                    for(let c = 0; c < line.length; c++){
                        let d = line[c];
                        if(typeof d == "number"){
                            types[c] = "Number";
                        } else if(typeof d == "boolean"){
                            types[c] = "Boolean";
                        }
                    }
                }


                this.currentQueryResult._constructor1(values, data.columns, types);

                if (wait.return() && callback) callback();
            });

        } else {

            this.ch.executeWriteStatement(statement, (error: string) => {
                
                if(error){
                    this.message = error;
                    if (wait.return() && callback) callback();
                    return;
                }

                this.currentQueryResult = new NRWQueryResultClass();
                this.currentQueryResult._constructor1([], [], []);

                if (wait.return() && callback) callback();
            });

        }

    }


    _getCurrentQueryResult(){
        return this.currentQueryResult ? this.currentQueryResult : null;
    }

    _getErrorMessage(){
        return this.message;
    }

    _close(){
        if(this.ch) this.ch._close();
    }
}