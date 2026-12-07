import { routeArrows, RoutingInput } from "./Router.js";

/**
 * Web worker that routes the arrows of a class diagram (see Router.ts). ClassDiagram.updateArrows starts a new
 * one for every update.
 */
self.onmessage = (event: MessageEvent<RoutingInput>) => {
    const input = event.data;
    if (input?.xMax == null) return;   // the monaco editor sends messages to every worker
    self.postMessage(routeArrows(input));
    self.close();
};
