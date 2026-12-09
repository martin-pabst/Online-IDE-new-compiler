import { lm } from "../../tools/language/LanguageManager";

export class ImageFileMessages {
    static noFilesToImport = () => lm({
        'de': 'Keine Dateien zum Import vorhanden.',
        'en': 'No files to import.'
    });


}

export class SpritesheetDataMessages {
    static couldntLoadSpritesheet = () => lm({
        'de': 'Konnte das Spritesheet nicht laden: ',
        'en': "Couldn't load spritesheet: "
    });
    
}