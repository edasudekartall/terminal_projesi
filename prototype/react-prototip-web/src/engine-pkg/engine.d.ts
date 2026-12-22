/* tslint:disable */
/* eslint-disable */

export class Simulation {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Yeni yolcu senaryosu ekler. `kind`: "departure" veya "arrival".
     */
    add_journey(kind: string, flight: string): number;
    constructor();
    /**
     * Senaryoyu bir operasyon adımı ilerletir.
     */
    next_step(id: number): boolean;
    /**
     * Tüm senaryoların anlık durumu (JSON).
     */
    snapshot(): string;
}

export function engine_version(): string;

/**
 * Giden veya gelen akışın adımları (JSON). `kind`: "departure" veya "arrival".
 */
export function journey_steps(kind: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_simulation_free: (a: number, b: number) => void;
    readonly engine_version: () => [number, number];
    readonly journey_steps: (a: number, b: number) => [number, number];
    readonly simulation_add_journey: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly simulation_new: () => number;
    readonly simulation_next_step: (a: number, b: number) => number;
    readonly simulation_snapshot: (a: number) => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
