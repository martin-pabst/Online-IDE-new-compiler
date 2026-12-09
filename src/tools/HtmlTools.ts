import jQuery from 'jquery';
import { escapeHtml } from "./StringTools.js";

export function makeEditable(elementWithText: JQuery<HTMLElement> | HTMLElement,
    elementToReplace: JQuery<HTMLElement> | HTMLElement | undefined,
    renameDoneCallback: (newContentHtmlEscaped: string, newContent: string) => void, selectionRange?: { start: number, end: number }) {

    if (elementWithText instanceof HTMLElement) {
        elementWithText = jQuery(elementWithText);
    }

    if (!elementToReplace) elementToReplace = elementWithText;

    if (elementToReplace instanceof HTMLElement) {
        elementToReplace = jQuery(elementToReplace);
    }

    let etr: JQuery<HTMLElement> = <any>elementToReplace;

    let mousePointer = window.PointerEvent ? "pointer" : "mouse";

    let $input = jQuery('<input type="text" class="jo_inplaceeditor" spellcheck="false">');
    $input.css({
        color: elementToReplace.css('color'),
        position: elementToReplace.css('position'),
        "background-color": elementToReplace.css('background-color'),
        "font-size": elementToReplace.css('font-size'),
        "font-weight": elementToReplace.css('font-weight'),
        "line-height": elementToReplace.css('line-height'),
        "flex": elementToReplace.css('flex'),
        "box-sizing": "border-box"
    });

    let oldHeight = elementToReplace.css('height');
    if(oldHeight != null && oldHeight != '0px'){
        $input.css('height', oldHeight);
    }

    let oldWidth = elementToReplace.css('width');
    if(oldWidth != null && oldWidth != '0px'){
        $input.css('width', oldWidth);
    }


    $input.val(elementWithText.text());
    $input.on(mousePointer + "down", (e) => { e.stopPropagation(); })
    $input.on(mousePointer + "up", (e) => { e.stopPropagation(); })
    $input[0].addEventListener("touchstart", (event) => {
        event.stopPropagation();
        $input[0].focus();
    }, { passive: true });
    
    $input.on("click", (e) => {
        e.stopPropagation();
        $input[0].focus();
    })


    if (selectionRange != null) {
        (<HTMLInputElement>$input[0]).setSelectionRange(selectionRange.start, selectionRange.end);
    }

    elementToReplace.after($input);
    elementToReplace.hide();
    setTimeout(() => {
        $input[0].focus();
        let event = new KeyboardEvent('touchstart', { 'bubbles': true });
        $input[0].dispatchEvent(event);
    }, 300);

    $input.on("keydown.me", (ev) => {
        if (ev.key == "Enter" || ev.key == "Escape") {
            $input.off("keydown.me");
            $input.off("focusout.me");
            $input.remove();
            etr!.show();
            let newValue = <string>$input.val();
            let newValueHtmlEscaped = escapeHtml(newValue);
            renameDoneCallback(newValueHtmlEscaped, newValue);
            return;
        }
    });
    
    $input.on("focusout.me", (_ev) => {
        $input.off("keydown.me");
        $input.off("focusout.me");
        $input.remove();
        etr!.show();
            let newValue = <string>$input.val();
            let newValueHtmlEscaped = escapeHtml(newValue);
            renameDoneCallback(newValueHtmlEscaped, newValue);
        return;
    });

}

export type ContextMenuItem = {
    caption: string;
    color?: string;
    callback: () => void;
    link?: string;
    subMenu?: ContextMenuItem[];
    iconClass?: string
};

/**
 * Root element (css class joeCssFence) of the IDE instance the user interacted with last.
 * A page may contain several embedded IDEs with different themes, see ThemeManager.
 */
let cssFenceOfLastInteraction: HTMLElement | undefined;

if (typeof document !== "undefined") {
    const rememberCssFence = (event: Event) => {
        if (!(event.target instanceof Element)) return;
        let cssFence = event.target.closest('.joeCssFence');
        if (cssFence instanceof HTMLElement) cssFenceOfLastInteraction = cssFence;
    }
    // capture phase, as some components stop propagation
    document.addEventListener("pointerdown", rememberCssFence, true);
    document.addEventListener("mousedown", rememberCssFence, true);
    document.addEventListener("focusin", rememberCssFence, true);
}

function getCssFenceOfLastInteraction(): HTMLElement | undefined {
    if (cssFenceOfLastInteraction?.isConnected) return cssFenceOfLastInteraction;
    return jQuery('.joeCssFence')[0];
}

export function openContextMenu(items: ContextMenuItem[], x: number, y: number, isSubMenu: boolean = false): JQuery<HTMLElement> {

    let mousePointer = window.PointerEvent ? "pointer" : "mouse";

    if (!isSubMenu) jQuery('.jo_contextmenu').remove();

    let $contextMenu = jQuery('<div class="jo_contextmenu"></div>');

    // the context menu is appended to body, so it doesn't inherit the theme's css variables from the IDE's root element:
    let rootElement = getCssFenceOfLastInteraction();
    let rootStyle = rootElement ? getComputedStyle(rootElement) : undefined;
    let backgroundColor = rootStyle?.getPropertyValue('--contextmenu-background').trim() ?? "";
    $contextMenu.css('background-color', backgroundColor);

    let fontColorNormal = rootStyle?.getPropertyValue('--fontColorNormal').trim() ?? "";

    let $openSubMenu: JQuery<HTMLElement> | undefined = undefined;
    let parentMenuItem: ContextMenuItem | undefined = undefined;

    for (let mi of items) {
        if(mi.caption.trim() == '-') {
           $contextMenu.append(jQuery('<div class="jo_menuitemdivider"></div>'));
           continue;
        }

        let iconString = mi.iconClass ? `<span class="${mi.iconClass} jo_contextmenu_icon"></span>` : '';
        let caption: string = mi.caption;
        if (mi.link != null) {
            caption = `<a href="${mi.link}" target="_blank" class="jo_menulink">${mi.caption}</a>`;
        }
        let $item: JQuery<HTMLElement> = jQuery(`<div>${iconString}` + caption + (mi.subMenu != null ? '<span style="float: right; "> &nbsp; &nbsp; &gt;</span>' : "") + '</div>');
        $item.find('a').attr('style', 'color: ' + fontColorNormal + " !important");
        $item.attr('style', 'color: ' + fontColorNormal + " !important");
        if (mi.color != null) {
            $item.css('color', mi.color);
        }
        if (mi.link == null) {
            $item.on(mousePointer + 'up.contextmenu', (ev) => {
                ev.stopPropagation();
                if (mi.subMenu) {
                    $item.trigger("move.contextmenu");
                } else {
                    jQuery('.jo_contextmenu').remove();
                    jQuery(document).off(mousePointer + "up.contextmenu");
                    jQuery(document).off(mousePointer + "down.contextmenu");
                    jQuery(document).off("keydown.contextmenu");
                    mi.callback();
                }
            });
            $item.on(mousePointer + 'down.contextmenu', (ev) => {
                ev.stopPropagation();
            });
        } else {
            let $link = $item.find('a');
            $link.on(mousePointer + "up", (event) => {
                event.stopPropagation();
                setTimeout(() => {
                    $item.hide();
                }, 500);
            })
            $link.on(mousePointer + "down", (event) => {
                event.stopPropagation();
            })

        }

        $item.on(mousePointer + 'move.contextmenu', () => {
            if (mi != parentMenuItem && $openSubMenu != null) {
                $openSubMenu.remove();
                parentMenuItem = undefined;
                $openSubMenu = undefined;
            }
            if (mi.subMenu != null) {
                $openSubMenu = openContextMenu(mi.subMenu, $item.offset()!.left + $item.width()!, $item.offset()!.top, true);
            }
        });

        $contextMenu.append($item);
    }

    jQuery(document).on(mousePointer + "down.contextmenu", (_e) => {
        jQuery(document).off(mousePointer + "down.contextmenu");
        jQuery(document).off("keydown.contextmenu");
        jQuery('.jo_contextmenu').remove();
    })

    jQuery(document).on("keydown.contextmenu", (ev) => {
        if (ev.key == "Escape") {
            jQuery(document).off(mousePointer + "up.contextmenu");
            jQuery(document).off("keydown.contextmenu");
            jQuery('.jo_contextmenu').remove();
        }
    });

    let leftRight = x > window.innerWidth * 0.8 ? "right" : "left";
    let xp = x > window.innerWidth * 0.8 ? window.innerWidth - x : x;
    let topBottom = "top"; //y > window.innerHeight * 0.8 ? "bottom" : "top";
    // let yp = y > window.innerHeight * 0.8 ? window.innerHeight - y : y;

    jQuery("body").append($contextMenu);
    $contextMenu.show();

    let css: { [key: string]: any } = {};
    
    let yp = y;
    let height = $contextMenu.height() || 0;
    if (y + height > window.innerHeight) {
        yp = y - (height - (window.innerHeight - y)) - 20;
    }

    if(height > window.innerHeight - 20){
        yp = 10;
        css['max-height'] = (window.innerHeight - 20) + "px";
        css['overflow'] = "auto";
    }

    css[leftRight] = xp + "px";
    css[topBottom] = yp + "px";

    $contextMenu.css(css);

    $contextMenu.on(mousePointer + "down.contextmenu", (ev) => {
        ev.stopPropagation();
    });

    return $contextMenu;
}

export function makeTabs(tabDiv: JQuery<HTMLElement>) {
    let headings = tabDiv.find('.jo_tabheadings>div').not('.jo_noHeading');
    let tabs = tabDiv.find('.jo_tabs>div');

    let mousePointer = window.PointerEvent ? "pointer" : "mouse";

    headings.on(mousePointer + "down", (ev) => {
        let target = jQuery(ev.target);
        headings.removeClass('jo_active');
        target.addClass('jo_active');
        let tab = tabDiv.find('.' + target.data('target'));
        tabs.removeClass('jo_active');
        tabs.trigger('myhide');
        tab.addClass('jo_active');
        tab.trigger('myshow');
    });

}

export function convertPxToNumber(pxString: string): number {
    pxString = pxString.replace('px', '').trim();
    return Number.parseInt(pxString);
}

export function makeDiv(id: string, klass: string = "", text: string = "", css?: { [id: string]: any }, $parentDiv?: JQuery<HTMLElement>): JQuery<HTMLDivElement> {

    let s = "";
    if (id != null && id != "") s += ` id="${id}"`;

    if (klass != null && klass != "") s += ` class="${klass}"`;

    let div = jQuery(`<div${s}></div>`);

    if (css != null) {
        div.css(css);
    }

    if (text != null && text != "") {
        div.text(text);
    }

    if ($parentDiv != null) {
        $parentDiv.append(div);
    }

    return <any>div;

}

export type SelectItem = {
    value: string | number,
    object: any,
    caption: string
}

export function setSelectItems($selectElement: JQuery<HTMLSelectElement>, items: SelectItem[], activeItemValue?: string | number) {
    $selectElement.empty();
    items.forEach(item => {
        let selected: string = (item.value == activeItemValue) ? ' selected="selected"' : "";
        let element = jQuery(`<option value="${item.value}"${selected}>${item.caption}</option>`);
        $selectElement.append(element);
        element.data('object', item.object);
    }
    );

    $selectElement.data('items', items);


}

export function getSelectedObject($selectDiv: JQuery<HTMLSelectElement>) {

    let items: SelectItem[] = $selectDiv.data('items');

    let selectedValue = $selectDiv.val();

    return items.find(item => item.value == selectedValue)?.object;

}

export var jo_mouseDetected: boolean = false;
export function checkIfMousePresent() {
    if (matchMedia('(pointer:fine)').matches) {
        jo_mouseDetected = true;
    }
}

export function animateToTransparent($element: JQuery<HTMLElement>, cssProperty: string, startColorRgb: number[], duration: number) {
    let colorPraefix = 'rgba(' + startColorRgb[0] + ", " + startColorRgb[1] + ", " + startColorRgb[2] + ", ";
    let value = 1.0;
    let delta = value / (duration / 20);

    let animate = () => {
        $element.css(cssProperty, colorPraefix + value + ")");
        value -= delta;
        if (value < 0) {
            $element.css(cssProperty, "");
        } else {
            setTimeout(animate, 20);
        }
    }

    animate();
}

export function downloadFile(obj: any, filename: string, isBlob: boolean = false) {
    var blob = isBlob ? obj : new Blob([typeof obj == 'string' ? obj : JSON.stringify(obj, undefined, 3)], { type: 'text/plain' });
    //@ts-ignore
    if (window.navigator && window.navigator.msSaveOrOpenBlob) {
        //@ts-ignore
        window.navigator.msSaveOrOpenBlob(blob, filename);
    } else {
        var e = document.createEvent('MouseEvents'),
            a = document.createElement('a');
        a.download = filename;
        a.href = window.URL.createObjectURL(blob);
        a.dataset.downloadurl = ['text/plain', a.download, a.href].join(':');
        //@ts-ignore
        e.initEvent('click', true, false, window, 0, 0, 0, 0, 0, false, false, false, false, 0, null);
        a.dispatchEvent(e);
        a.remove();
    }
}


function fallbackCopyTextToClipboard(text: string) {
    var textArea = document.createElement("textarea");
    textArea.value = text;

    // Avoid scrolling to bottom
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";

    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        document.execCommand('copy');
    } catch (err) {
        console.error('Fallback: Oops, unable to copy', err);
    }

    document.body.removeChild(textArea);
}

export function copyTextToClipboard(text: string) {
    if (!navigator.clipboard) {
        fallbackCopyTextToClipboard(text);
        return;
    }
    navigator.clipboard.writeText(text).then(function () {
    }, function (err) {
        console.error('Async: Could not copy text: ', err);
    });
}

export function lightenDarkenHexColor(col: string, amount: number) {
    var num = parseInt(col, 16);
    var r = (num >> 16) + amount;
    var g = ((num >> 8) & 0x00FF) + amount;
    var b = (num & 0x0000FF) + amount;
    var newColor = b | (g << 8) | (r << 16);
    return newColor.toString(16);
}

export function lightenDarkenIntColor(color: number, amount: number) {
    var r = (color >> 16);
    var g = ((color >> 8) & 0x00FF);
    var b = (color & 0x0000FF);
    r = (Math.round((0xff - r) * amount) + r) & 0xff;
    g = (Math.round((0xff - g) * amount) + g) & 0xff;
    b = (Math.round((0xff - b) * amount) + b) & 0xff;
    var newColor = b | (g << 8) | (r << 16);
    return newColor;
}

export function getCookieValue(name: string): string | undefined {
    const regex = new RegExp(`(^| )${name}=([^;]+)`)
    const match = document.cookie.match(regex)
    if (match) {
        return match[2]
    }
}

export function findGetParameter(parameterName: string): string | null {
    var result: string | null = null,
        tmp: string[] = [];
    location.search
        .substring(1)
        .split("&")
        .forEach(function (item) {
            tmp = item.split("=");
            if (tmp[0] === parameterName) result = decodeURIComponent(tmp[1]);
        });
    return result;
}

export function transferElements(sourceParent: HTMLElement, destParent: HTMLElement) {
    if (sourceParent && destParent) {
        while (sourceParent.children.length > 0) {
            let child = sourceParent.children[0];
            destParent.append(child);
        }
    }
}

export function isIPad() {
    if (navigator.userAgent.match(/Mac/) && navigator.maxTouchPoints) {
        // if the device is an iPad
        return true
    }
    return false;
}

/**
 * true if the primary input is a finger (phones, tablets): no hover, no
 * right-click, no delete key.
 */
export function isTouchDevice() {
    return isIPad() || !!window.matchMedia?.("(pointer: coarse)").matches;
}

export function preventTouchDefault(element: HTMLElement) {
    const touchHandler = (ev: TouchEvent) => {
        if(ev.touches.length == 1){
            ev.preventDefault() // Prevent text selection
        }
    }
    element.addEventListener('touchstart', touchHandler, { passive: false })
    element.addEventListener('touchmove', touchHandler, { passive: false })
    element.addEventListener('touchend', touchHandler, { passive: false })
    element.addEventListener('touchcancel', touchHandler, { passive: false })

}