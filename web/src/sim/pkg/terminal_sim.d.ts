/* tslint:disable */
/* eslint-disable */

/**
 * Tarayıcı tarafı. `agents()` her ajan için 13 sayı döner:
 * id, tür, şablon, x, z, yön, hareket, araçta, bagaj, yolculuk, adım, parti, yerden yükseklik.
 */
export class Sim {
    free(): void;
    [Symbol.dispose](): void;
    agents(): Float32Array;
    counters(): Uint32Array;
    density(): Float32Array;
    static grid(): Float32Array;
    /**
     * Kontrol noktalarındaki kişiler: her biri için 6 sayı döner:
     * kimlik, durum (1 sırada, 2 eşyasını koyuyor, 3 dedektörde, 4 aranıyor, 5 eşyasını alıyor, 6 geçti, 7 pasaportta, 8 bagaj x-ray, 9 masajda, 10 spa yolunda),
     * nokta (hat ya da kabin), tepsinin banttaki yeri (yoksa -99), montu çıkarılmış mı, işin tamamlanan payı.
     */
    kontrol(): Float32Array;
    constructor(json: string, seed: number);
    set_time(t: number): void;
    step(dt: number): void;
    time(): number;
    /**
     * Uçaklar: her biri için 13 sayı döner:
     * kimlik, durum (0 yaklaşma, 1 iniş, 2 taksi, 3 park, 4 kapanış, 5 taksi, 6 pist başı, 7 kalkış, 8 tırmanış),
     * tip, x, y, z, yön (atan2(dx, dz)), yunuslama, kapı, motor, hız, inen toplam, kalkan toplam.
     */
    ucaklar(): Float32Array;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_sim_free: (a: number, b: number) => void;
    readonly sim_agents: (a: number) => [number, number];
    readonly sim_counters: (a: number) => [number, number];
    readonly sim_density: (a: number) => [number, number];
    readonly sim_grid: () => [number, number];
    readonly sim_kontrol: (a: number) => [number, number];
    readonly sim_new: (a: number, b: number, c: number) => [number, number, number];
    readonly sim_set_time: (a: number, b: number) => void;
    readonly sim_step: (a: number, b: number) => void;
    readonly sim_time: (a: number) => number;
    readonly sim_ucaklar: (a: number) => [number, number];
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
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
