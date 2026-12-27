import type { Draw } from "./draw"

/**
 * Per-addon raw-pixel table shared by `Ui.raw` and the legacy `Draw` slice.
 * The Draw module fills this same table when it loads, so `ui.raw === Draw`;
 * the compiler includes that slice when a client `raw` reference is found.
 * @client
 */
export const raw: typeof Draw = {} as typeof Draw
