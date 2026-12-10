import jQuery from 'jquery';
import { afterEach, beforeEach, expect, test } from 'vitest';

import { ApiDoc } from '../client/help/ApiDoc';
import type { NonPrimitiveType } from '../compiler/java/types/NonPrimitiveType';

beforeEach(() => {
    document.body.innerHTML = `
        <input id="api-search">
        <section class="api-typeGroup" id="classGroup">
            <span class="api-count"></span>
            <div id="classes"></div>
        </section>
        <section class="api-typeGroup" id="interfaceGroup">
            <span class="api-count"></span>
            <div id="interfaces"></div>
        </section>
        <section class="api-typeGroup" id="enumGroup">
            <span class="api-count"></span>
            <div id="enums"></div>
        </section>
        <div id="api-emptySearch"></div>
    `;
});

afterEach(() => {
    document.body.innerHTML = '';
});

test('clearing the API search restores groups hidden by an earlier search', () => {
    let apiDoc = new ApiDoc();

    apiDoc.typeItems.set(
        { identifier: 'String' } as NonPrimitiveType,
        jQuery('<button class="jo_menu-class">String</button>').appendTo('#classes')
    );
    apiDoc.typeItems.set(
        { identifier: 'Consumer' } as NonPrimitiveType,
        jQuery('<button class="jo_menu-class">Consumer</button>').appendTo('#interfaces')
    );
    apiDoc.typeItems.set(
        { identifier: 'Day' } as NonPrimitiveType,
        jQuery('<button class="jo_menu-class">Day</button>').appendTo('#enums')
    );

    jQuery('#api-search').val('Consumer');
    apiDoc.filterTypes();

    expect(jQuery('#classGroup').css('display')).toBe('none');
    expect(jQuery('#interfaceGroup').css('display')).not.toBe('none');
    expect(jQuery('#enumGroup').css('display')).toBe('none');
    expect(jQuery('#interfaceGroup .api-count').text()).toBe('1');

    jQuery('#api-search').val('');
    apiDoc.filterTypes();

    expect(jQuery('#classGroup').css('display')).not.toBe('none');
    expect(jQuery('#interfaceGroup').css('display')).not.toBe('none');
    expect(jQuery('#enumGroup').css('display')).not.toBe('none');
    expect(jQuery('.api-typeGroup .api-count').map((_, item) => jQuery(item).text()).get())
        .toEqual(['1', '1', '1']);
    expect(jQuery('#api-emptySearch').css('display')).toBe('none');
});
