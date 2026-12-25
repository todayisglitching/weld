/** Format a whole number of credits for display. */
export function formatMoney(credits: number): string {
    return "$" + Math.floor(credits);
}
