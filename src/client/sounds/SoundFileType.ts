/**
 * Detects the type of sound files from their content (the server does the same: SoundType.java). The suffix of the file
 * and the type reported by the browser, which is guessed from the suffix, aren't used.
 */
export type SoundFileType = {
    mimeType: string,
    /** suffix of downloaded files and Howler's option "format" (a blob url has no suffix) */
    suffix: string
}

const SOUND_FILE_TYPES: SoundFileType[] = [
    { mimeType: "audio/ogg", suffix: "ogg" },
    { mimeType: "audio/ogg; codecs=opus", suffix: "opus" },
    { mimeType: "audio/mp4", suffix: "m4a" },
    { mimeType: "audio/webm", suffix: "webm" },
    { mimeType: "audio/aac", suffix: "aac" },
    { mimeType: "audio/mpeg", suffix: "mp3" }
];

const MAX_HEADER_SIZE = 300;

export function getSuffixOfSound(mimeType: string): string {
    return SOUND_FILE_TYPES.find(type => type.mimeType == mimeType)?.suffix ?? "mp3";
}

/**
 * @returns undefined if it's none of the accepted types
 */
export function detectSoundMimeType(bytes: Uint8Array): string | undefined {
    const start = skipId3Tags(bytes);

    if (startsWith(bytes, start, "OggS")) {
        const header = getHeader(bytes, start);
        if (header.includes("\x01vorbis")) return "audio/ogg";
        if (header.includes("OpusHead")) return "audio/ogg; codecs=opus";
        return undefined;
    }
    if (startsWith(bytes, start + 4, "ftyp")) return "audio/mp4";
    if (startsWith(bytes, start, "\x1a\x45\xdf\xa3")) {
        return getHeader(bytes, start).includes("webm") ? "audio/webm" : undefined;
    }

    if (start + 4 > bytes.length || bytes[start] != 0xff) return undefined;
    const second = bytes[start + 1], third = bytes[start + 2];
    // ADTS: 12 bits sync, then the layer is always 0
    if ((second & 0xf6) == 0xf0) return "audio/aac";
    // MPEG: 11 bits sync, version (1 is reserved), layer III (1), bitrate and sampling rate (all bits 1: invalid)
    const isMp3 = (second & 0xe0) == 0xe0 && (second & 0x18) != 0x08 && (second & 0x06) == 0x02
        && (third & 0xf0) != 0xf0 && (third & 0x0c) != 0x0c;
    return isMp3 ? "audio/mpeg" : undefined;
}

/**
 * @returns index of the first byte behind the tags and the zeros which some programs append to them
 */
function skipId3Tags(bytes: Uint8Array): number {
    let position = 0;
    while (startsWith(bytes, position, "ID3") && position + 10 <= bytes.length) {
        // 4 bytes with 7 bits each, without header and footer
        const size = (bytes[position + 6] & 0x7f) << 21 | (bytes[position + 7] & 0x7f) << 14
            | (bytes[position + 8] & 0x7f) << 7 | (bytes[position + 9] & 0x7f);
        const hasFooter = (bytes[position + 5] & 0x10) != 0;
        position += 10 + size + (hasFooter ? 10 : 0);
        while (position < bytes.length && bytes[position] == 0) position++;
    }
    return position;
}

function startsWith(bytes: Uint8Array, position: number, latin1: string): boolean {
    if (position + latin1.length > bytes.length) return false;
    for (let i = 0; i < latin1.length; i++) {
        if (bytes[position + i] != latin1.charCodeAt(i)) return false;
    }
    return true;
}

function getHeader(bytes: Uint8Array, start: number): string {
    return String.fromCharCode(...bytes.subarray(start, start + MAX_HEADER_SIZE));
}
