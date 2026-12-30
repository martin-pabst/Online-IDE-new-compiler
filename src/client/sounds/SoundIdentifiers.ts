/** all sounds of a workspace or repository; the server checks it, too (SoundManager.java) */
export const MAX_TOTAL_SOUND_SIZE = 2 * 1024 * 1024;

export const MAX_SOUND_IDENTIFIER_LENGTH = 30;

/** valid in Java and Python */
const IDENTIFIER = /^[\p{L}_][\p{L}\p{Nd}_]*$/u;

/** keywords of Java and Python, members of class Sound; same list in SoundManager.java of the server */
const RESERVED_IDENTIFIERS = new Set((
    "abstract assert boolean break byte case catch char class const continue default do double else enum extends final " +
    "finally float for goto if implements import instanceof int interface long native new package private protected public " +
    "return short static strictfp super switch synchronized this throw throws transient try void volatile while true false " +
    "null record var yield sealed permits _ " +
    "False None True and as async await def del elif except from global in is lambda nonlocal not or pass raise with " +
    "playSound getVolume stopAllSounds play_sound get_volume stop_all_sounds").split(" "));

export function isValidSoundIdentifier(identifier: string): boolean {
    return identifier.length <= MAX_SOUND_IDENTIFIER_LENGTH && IDENTIFIER.test(identifier) && !RESERVED_IDENTIFIERS.has(identifier);
}

/**
 * Identifier for a new sound: name of the file without suffix and without forbidden characters. If it is already in
 * use, a number is appended: bell, bell_2, bell_3, ...
 */
export function getSoundIdentifierForFile(filename: string, usedIdentifiers: Iterable<string>): string {
    // (file names from macOS are decomposed: ö = o + combining diaeresis)
    let identifier = filename.normalize("NFC").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{Nd}_]/gu, "");
    if (identifier == "") identifier = "sound";
    if (/^\p{Nd}/u.test(identifier)) identifier = "_" + identifier;
    identifier = shorten(identifier, "");
    if (RESERVED_IDENTIFIERS.has(identifier)) identifier = shorten(identifier, "_");

    const used = new Set(usedIdentifiers);
    let result = identifier;
    for (let i = 2; used.has(result) || !isValidSoundIdentifier(result); i++) result = shorten(identifier, "_" + i);
    return result;
}

/** doesn't cut characters which consist of two code units */
function shorten(identifier: string, suffix: string): string {
    const characters = Array.from(identifier);
    while (characters.join("").length + suffix.length > MAX_SOUND_IDENTIFIER_LENGTH) characters.pop();
    return characters.join("") + suffix;
}
