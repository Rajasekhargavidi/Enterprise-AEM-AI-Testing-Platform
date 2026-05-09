// AI Generated Code by Deloitte + Cursor (BEGIN)

declare module 'pixelmatch' {
  function pixelmatch(
    img1: Buffer | Uint8Array,
    img2: Buffer | Uint8Array,
    output: Buffer | Uint8Array | null,
    width: number,
    height: number,
    options?: { threshold?: number; alpha?: number; includeAA?: boolean },
  ): number;
  export default pixelmatch;
}

declare module 'pngjs' {
  export class PNG {
    width: number;
    height: number;
    data: Buffer<ArrayBuffer>;

    constructor(opts: { width: number; height: number });

    static sync: {
      read(buffer: Buffer): PNG;
      write(png: PNG): Buffer;
    };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
