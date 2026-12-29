import { SettingsMessages } from "./SettingsMessages";
import { TranslatedText } from "../../tools/language/LanguageManager";
import { AllSettingsMetadata, GroupOfSettingMetadata, SettingMetadata, SettingValues } from "./SettingsMetadata";
import type { UserData } from "../communication/Data";
import { SettingDefaultValues, SettingKey, SettingsScope, SettingsStore, SettingValue, SettingPrecedenceValues, SettingPrecedence, SettingsPrecedenceArrays } from "./SettingsStore";
import { SecureJSON } from "../../tools/SecureJSON";
import { ClassSettingsEntry, ClassSettingsMerger } from "./ClassSettingsMerger";


export class Settings implements SettingsStore {

    hieararchyTexts: TranslatedText[] = [
        SettingsMessages.ScopeUser,
        SettingsMessages.ScopeClass,
        SettingsMessages.ScopeSchool
    ];

    values: Record<SettingsScope, SettingValues> = {
        user: {},
        class: {},
        school: {},
        default: {}
    }

    /**
     * Settings of all classes of a student (null: values.class was given as one serialized string).
     */
    private classSettingsList: ClassSettingsEntry[] | null = null;
    private pruefungKlasseId: number | null = null;

    /**
     * Restrictions of the exam the student is writing (Pruefung.settings). They take precedence over all scopes.
     */
    private pruefungSettings: SettingValues = {};

    /**
     * @param classSettings serialized settings of the class or settings of all classes of a student
     *  (they are merged, see ClassSettingsMerger)
     * @param pruefungKlasseId class of the running exam: only its settings count
     */
    constructor(private user: UserData | undefined,
        userSettings: string | undefined,
        classSettings: string | ClassSettingsEntry[] | undefined, schoolSettings: string | undefined,
        pruefungKlasseId?: number | null) {
        // Initialize default values

        for (let key in SettingDefaultValues) {
            this.values.default[key] = SettingDefaultValues[key];
        }

        this.values.user = userSettings ? SecureJSON.parse(userSettings) : {};
        if (Array.isArray(classSettings)) {
            this.classSettingsList = classSettings;
            this.pruefungKlasseId = pruefungKlasseId ?? null;
            this.mergeClassSettings();
        } else {
            this.values.class = classSettings ? SecureJSON.parse(classSettings) : {};
        }
        this.values.school = schoolSettings ? SecureJSON.parse(schoolSettings) : {};

    }

    /**
     * Called when an exam starts (class id of the exam) or stops (null): during an exam only the settings of the
     * exam's class count.
     */
    public setPruefungKlasseId(pruefungKlasseId: number | null | undefined) {
        this.pruefungKlasseId = pruefungKlasseId ?? null;
        if (this.classSettingsList != null) this.mergeClassSettings();
    }

    /**
     * Called when an exam starts (its serialized settings) or stops (null).
     */
    public setPruefungSettings(serializedSettings: string | null | undefined) {
        this.pruefungSettings = SecureJSON.parse(serializedSettings) ?? {};
    }

    private mergeClassSettings() {
        this.values.class = ClassSettingsMerger.merge(this.classSettingsList,
            (key) => Settings.findSettingMetadata(key)?.restrictiveness, this.pruefungKlasseId);
    }

    private static settingMetadataMap: Map<string, SettingMetadata> | null = null;

    public static findSettingMetadata(key: string): SettingMetadata | undefined {
        if (Settings.settingMetadataMap == null) {
            let map = new Map<string, SettingMetadata>();
            let collect = (group: GroupOfSettingMetadata) => {
                for (let s of group.settings) {
                    if (s.settingType == 'setting') map.set(s.key, s);
                    if (s.settingType == 'group') collect(s);
                }
            };
            AllSettingsMetadata.forEach(collect);
            Settings.settingMetadataMap = map;
        }
        return Settings.settingMetadataMap.get(key);
    }

    public setValue(scope: SettingsScope, key: SettingKey, value: SettingValue) {
        this.values[scope][key] = value;
    }

    public getValue(key: SettingKey, scope?: SettingsScope): SettingValue | undefined {
        if (scope) {
            return this.values[scope][key];
        }

        if (this.pruefungSettings[key] !== undefined) return this.pruefungSettings[key];

        let settingsPrecedence: SettingPrecedence = SettingPrecedenceValues[key] || 'userClassSchoolDefault';

        if (this.user?.is_teacher || this.user?.is_schooladmin) {
            settingsPrecedence = 'userClassSchoolDefault';
        }

        let settingPrecedenceArray = SettingsPrecedenceArrays[settingsPrecedence];

        for (let s of settingPrecedenceArray) {
            if (this.values[s] && this.values[s][key] !== undefined) {
                return this.values[s][key];
            }
        }

        // If not found in any scope, return undefined
        return undefined;
    }

}
