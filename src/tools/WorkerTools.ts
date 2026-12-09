/**
 * Creates a web worker. Browsers only load worker scripts of the page's own origin, but the embedded IDE
 * is usually loaded from another origin than the page that embeds it. In this case the worker is started
 * from a blob url which loads the script (the script's server then has to allow cross-origin requests).
 */
export function createWorkerCrossOriginSafe(url: string, options?: WorkerOptions): Worker {
    const absoluteUrl = new URL(url, document.baseURI);
    if (absoluteUrl.origin == location.origin) {
        return new Worker(absoluteUrl.href, options);
    }

    const source = options?.type == "module"
        ? `import ${JSON.stringify(absoluteUrl.href)};`
        : `importScripts(${JSON.stringify(absoluteUrl.href)});`;
    const blobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    return new Worker(blobUrl, options);
}
