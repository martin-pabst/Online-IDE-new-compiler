/**
 * Java's Double.toString and Float.toString: the shortest decimal which identifies the value, with at least one digit
 * after the decimal point; scientific notation ("1.0E7", "1.5E-4") if the magnitude is outside of [10^-3, 10^7).
 * (Javascript's String(1.0) is "1".)
 *
 * This module has no imports, so every runtime class may use it.
 */

/**
 * Value of type double as java prints it; null gives "null" (boxed value which is null)
 */
export function doubleToString(d: number | null | undefined): string {
    if (d == null) return "null";
    return specialValue(d) ?? decimalToString(d);
}

/**
 * Value of type float as java prints it: the shortest decimal which rounds to the same float, e.g. "0.1" for 0.1f
 * (whose exact value as double is 0.10000000149011612); null gives "null"
 */
export function floatToString(f: number | null | undefined): string {
    if (f == null) return "null";
    let special = specialValue(f);
    if (special) return special;

    f = Math.fround(f);
    for (let digits = 1; digits < 9; digits++) {
        let candidate = Number(f.toPrecision(digits));
        if (Math.fround(candidate) === f) return decimalToString(candidate);
    }
    return decimalToString(Number(f.toPrecision(9)));
}

function specialValue(d: number): string | undefined {
    if (Number.isNaN(d)) return "NaN";
    if (d === Infinity) return "Infinity";
    if (d === -Infinity) return "-Infinity";
    if (d === 0) return Object.is(d, -0) ? "-0.0" : "0.0";
    return undefined;
}

/**
 * Finite value which isn't 0. Javascript's String(d) and d.toExponential() already give the shortest digits.
 */
function decimalToString(d: number): string {
    let magnitude = Math.abs(d);
    if (magnitude >= 1e-3 && magnitude < 1e7) {
        let s = String(d);
        return s.includes(".") ? s : s + ".0";
    }

    let [mantissa, exponent] = d.toExponential().split("e");
    if (!mantissa.includes(".")) mantissa += ".0";
    return mantissa + "E" + Number.parseInt(exponent);
}
