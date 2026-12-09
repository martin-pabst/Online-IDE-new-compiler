type PendingRequest = { resolve: (value: any) => void, reject: (reason: any) => void, method: string };

export type RequestHandler = (params: any) => any;
export type NotificationHandler = (params: any) => void;

/**
 * Minimal JSON-RPC 2.0 connection over postMessage (as used by language servers running in web workers,
 * see vscode-jsonrpc's BrowserMessageReader/BrowserMessageWriter).
 */
export class JsonRpcConnection {

    #nextId: number = 1;
    #pending: Map<number, PendingRequest> = new Map();
    #requestHandlers: Map<string, RequestHandler> = new Map();
    #notificationHandlers: Map<string, NotificationHandler> = new Map();

    /**
     * @param send posts a message to the other side
     * @param onOtherMessage gets messages which aren't JSON-RPC messages
     */
    constructor(private send: (message: any) => void, private onOtherMessage?: (message: any) => void) {
    }

    request<T = any>(method: string, params: any): Promise<T> {
        const id = this.#nextId++;
        return new Promise<T>((resolve, reject) => {
            this.#pending.set(id, { resolve: resolve, reject: reject, method: method });
            this.send({ jsonrpc: "2.0", id: id, method: method, params: params });
        });
    }

    notify(method: string, params: any) {
        this.send({ jsonrpc: "2.0", method: method, params: params });
    }

    onRequest(method: string, handler: RequestHandler) {
        this.#requestHandlers.set(method, handler);
    }

    onNotification(method: string, handler: NotificationHandler) {
        this.#notificationHandlers.set(method, handler);
    }

    /**
     * Rejects all pending requests (e.g. when the worker has been terminated)
     */
    dispose() {
        for (const pending of this.#pending.values()) pending.reject(new Error("Connection disposed"));
        this.#pending.clear();
    }

    handleMessage(message: any) {
        if (!message || message.jsonrpc != "2.0") {
            this.onOtherMessage?.(message);
            return;
        }

        if (message.method === undefined) {
            // response
            const pending = this.#pending.get(message.id);
            if (!pending) return;
            this.#pending.delete(message.id);
            if (message.error) {
                pending.reject(message.error);
            } else {
                pending.resolve(message.result);
            }
            return;
        }

        if (message.id !== undefined) {
            // request from the other side
            const handler = this.#requestHandlers.get(message.method);
            if (!handler) {
                this.send({ jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
                return;
            }
            Promise.resolve().then(() => handler(message.params)).then(
                result => this.send({ jsonrpc: "2.0", id: message.id, result: result ?? null }),
                error => this.send({ jsonrpc: "2.0", id: message.id, error: { code: -32603, message: String(error?.message ?? error) } })
            );
            return;
        }

        this.#notificationHandlers.get(message.method)?.(message.params);
    }
}
