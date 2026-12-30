/**
 * Case insensitive search for a text in DOM trees and HTML strings, and highlighting of its occurrences.
 * All functions search inside single text nodes: an occurrence which spans several elements isn't found.
 */

/** texts in these elements can't be wrapped into spans */
const elementsWithoutMarkup = "select, textarea, script, style";

export function textContainsIgnoringCase(text: string, searchText: string): boolean {
    return text.toLocaleLowerCase().includes(searchText.toLocaleLowerCase());
}

export function htmlContainsText(html: string, searchText: string): boolean {
    // the content of a template element is inert: no images get loaded, no scripts run
    let template = document.createElement("template");
    template.innerHTML = html;
    return getTextNodes(template.content).some(textNode => textContainsIgnoringCase(textNode.data, searchText));
}

/**
 * Wraps all occurrences of searchText below root into spans with the given css class.
 * @returns the new spans
 */
export function highlightTextOccurrences(root: Node, searchText: string, className: string): HTMLSpanElement[] {
    let spans: HTMLSpanElement[] = [];
    let lowerCaseSearchText = searchText.toLocaleLowerCase();
    if (!lowerCaseSearchText) return spans;

    for (let textNode of getTextNodes(root)) {
        if (textNode.parentElement?.closest(elementsWithoutMarkup)) continue;
        let text = textNode.data;
        let lowerCaseText = text.toLocaleLowerCase();
        // toLocaleLowerCase may change the length of some characters, then indices don't fit
        if (lowerCaseText.length != text.length) continue;
        let index = lowerCaseText.indexOf(lowerCaseSearchText);
        if (index < 0) continue;

        let fragment = document.createDocumentFragment();
        let start = 0;
        while (index >= 0) {
            if (index > start) fragment.append(text.substring(start, index));
            let span = document.createElement("span");
            span.className = className;
            span.textContent = text.substring(index, index + lowerCaseSearchText.length);
            fragment.append(span);
            spans.push(span);
            start = index + lowerCaseSearchText.length;
            index = lowerCaseText.indexOf(lowerCaseSearchText, start);
        }
        if (start < text.length) fragment.append(text.substring(start));
        textNode.replaceWith(fragment);
    }

    return spans;
}

/** Removes the spans created by highlightTextOccurrences */
export function removeTextHighlighting(root: Element, className: string) {
    root.querySelectorAll("." + className).forEach(span => {
        let parent = span.parentNode!;
        span.replaceWith(span.textContent ?? "");
        parent.normalize();
    });
}

function getTextNodes(root: Node): Text[] {
    let textNodes: Text[] = [];
    let walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) textNodes.push(<Text>walker.currentNode);
    return textNodes;
}
