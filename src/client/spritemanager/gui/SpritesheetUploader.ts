import jQuery from 'jquery';
import { csrfToken } from '../../communication/AjaxHelper.js';
import { UploadSpriteResponse } from '../../communication/Data.js';

/**
 * Uploads a spritesheet (zip file with png + json) for a workspace (workspaceId == null: for a repository
 * that is being created). Resolves to the id of the stored spritesheet.
 */
export function uploadSpritesheet(spriteSheet: Uint8Array, workspaceId: number, deleteSpritesheet: boolean): Promise<number> {
    let headers: { [key: string]: string; } = { 'x-workspaceid': "" + workspaceId, "x-filetype": deleteSpritesheet ? "delete" : "zip" };
    if (csrfToken != null) headers["x-token-pm"] = csrfToken;
    return new Promise((resolve, reject) => {
        jQuery.ajax({
            type: 'POST',
            async: true,
            contentType: 'application/octet-stream',
            data: spriteSheet,
            processData: false,
            headers: headers,
            url: "servlet/uploadSprite",
            success: function (response: UploadSpriteResponse) {
                if (response.success) {
                    resolve(response.spriteFileId);
                } else {
                    reject(response.message);
                }
            },
            error: function (jqXHR, message) {
                reject(message);
            }
        });
    });
}
