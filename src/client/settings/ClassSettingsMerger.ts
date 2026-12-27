import { SecureJSON } from "../../tools/SecureJSON";
import type { SettingValues } from "./SettingsMetadata";
import type { SettingValue } from "./SettingsStore";

/**
 * Settings of one class of a student (LoginResponse.classSettingsList, GetSettingsResponse.classSettings).
 */
export type ClassSettingsEntry = { classId: number, className?: string, settings: string | null | undefined };

/**
 * @returns the values of a setting ordered from the most restrictive to the most generous one, undefined if
 * the setting has no such order
 */
export type RestrictivenessLookup = (key: string) => SettingValue[] | undefined;

/**
 * A student may be member of several classes. Their settings are merged key by key:
 *  - a key set in only one class: this value
 *  - different values: the most restrictive one (lowest index in restrictiveness); values missing in
 *    restrictiveness count as most generous
 *  - without restrictiveness: the value of the class with the smallest id
 * During an exam only the settings of the exam's class count (the exam's teacher configured them).
 */
export class ClassSettingsMerger {

    static merge(classSettingsList: ClassSettingsEntry[] | null | undefined,
        getRestrictiveness: RestrictivenessLookup,
        pruefungKlasseId?: number | null): SettingValues {

        let list = (classSettingsList ?? []).slice().sort((a, b) => a.classId - b.classId);

        if (pruefungKlasseId != null) {
            let pruefungClass = list.find(cs => cs.classId == pruefungKlasseId);
            if (pruefungClass != null) return ClassSettingsMerger.parse(pruefungClass.settings);
        }

        let merged: Record<string, SettingValue> = {};

        for (let entry of list) {
            let values = ClassSettingsMerger.parse(entry.settings);
            for (let key of Object.keys(values)) {
                let value = values[key];
                if (value === undefined) continue;
                if (merged[key] === undefined) {
                    merged[key] = value;
                    continue;
                }
                let order = getRestrictiveness(key);
                if (order == null) continue;    // the class with the smallest id wins
                if (ClassSettingsMerger.rank(order, value) < ClassSettingsMerger.rank(order, merged[key])) {
                    merged[key] = value;
                }
            }
        }

        return <SettingValues>merged;
    }

    private static rank(order: SettingValue[], value: SettingValue): number {
        let index = order.indexOf(value);
        return index < 0 ? order.length : index;
    }

    private static parse(settings: string | null | undefined): Record<string, SettingValue> {
        if (settings == null || settings == "") return {};
        try {
            let values = SecureJSON.parse(settings);
            return values != null && typeof values == "object" ? values : {};
        } catch (e) {
            return {};
        }
    }
}
