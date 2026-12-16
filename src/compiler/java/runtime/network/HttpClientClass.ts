import { CallbackFunction } from "../../../common/interpreter/StepFunction.ts";
import { Thread } from "../../../common/interpreter/Thread.ts";
import { JRC } from "../../language/JavaRuntimeLibraryComments.ts";
import { LibraryDeclarations } from "../../module/libraries/DeclareType";
import { NonPrimitiveType } from "../../types/NonPrimitiveType";
import { ObjectClass } from "../system/javalang/ObjectClassStringClass";
import { RuntimeExceptionClass } from "../system/javalang/RuntimeException.ts";
import { HttpRequestClass } from "./HttpRequestClass.ts";
import { HttpResponseClass } from "./HttpResponseClass.ts";

export class HttpClientClass extends ObjectClass {

    static __javaDeclarations: LibraryDeclarations = [
        { type: "declaration", signature: "class HttpClient extends Object", comment: JRC.HttpClientComment },

        {type: "method", signature: "HttpClient()", native: HttpClientClass.prototype._httpClientConstructor, comment: JRC.HttpClientConstructorComment},
        {type: "method", signature: "HttpResponse send(HttpRequest request)", java: HttpClientClass.prototype._mj$send$HttpResponse$HttpRequest, comment: JRC.HttpClientSendComment},

    ]

    static type: NonPrimitiveType;

    _httpClientConstructor(){
        return this;
    }

    _mj$send$HttpResponse$HttpRequest(t: Thread, callback: CallbackFunction, request: HttpRequestClass) {

        const interpreter = t.scheduler.interpreter;
        interpreter.showProgramPointer(undefined, "HttpRequestClass");

        let headerObject: { [key: string]: string } = {};
        for (let header of request.headers) {
            headerObject[header.key] = header.value;
        }

        const token = t.block();

        const getResponse = async () => {
            const response = await fetch(request.uri, {
                method: request.method,
                body: request.method == "GET" ? undefined : request.postData,
                headers: headerObject,
                redirect: "follow",
                cache: "no-cache"
            });
            return new HttpResponseClass(response, await response.text());
        }

        getResponse().then(
            (response) => {
                interpreter.hideProgrampointerPosition("HttpRequestClass");
                if (t.unblock(token, response) && callback) callback();
            },
            (reason) => {
                interpreter.hideProgrampointerPosition("HttpRequestClass");
                t.throwWhenBlocked(token, new RuntimeExceptionClass("" + reason));
            });
    }


}