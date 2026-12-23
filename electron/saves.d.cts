declare function saves(dir: string): { read(slot: number): Promise<{ main: string | null; backup: string | null }>; write(slot: number, json: string): Promise<void>; remove(slot: number): Promise<void> };
export = saves;
