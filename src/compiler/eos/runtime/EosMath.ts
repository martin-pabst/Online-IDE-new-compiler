/**
 * EOS function round: halves are rounded to the even neighbor, as in the original.
 */
export function eosRound(value: number): number {
    const floor = Math.floor(value);
    const fraction = value - floor;
    let rounded = floor;
    if (fraction > 0.5 || (fraction == 0.5 && floor % 2 != 0)) rounded++;
    return rounded + 0;     // no -0
}

/**
 * Value of an attribute of type Real which is computed from the exact geometry: without the tiny errors that turning and
 * stretching leave behind, so that r.breite = 40 is still true after r.drehen(30).
 */
export function withoutRoundingErrors(value: number): number {
    return Math.round(value * 1e10) / 1e10 + 0;     // no -0
}

/**
 * Text of a number of type Real: up to 15 significant digits, so that rounding errors don't show (0.1 + 0.2 = 0.3)
 */
export function realToString(value: number): string {
    if (!Number.isFinite(value)) return value > 0 ? "unendlich" : value < 0 ? "-unendlich" : "undefiniert";
    const rounded = Number(value.toPrecision(15));
    const exponent = rounded == 0 ? 0 : Math.floor(Math.log10(Math.abs(rounded)));
    if (exponent >= 15 || exponent < -5) return rounded.toExponential().replace("e+", "E").replace("e", "E");
    // (String(0.00001) is "0.00001", but String(0.0000001) would be "1e-7")
    return String(rounded);
}
