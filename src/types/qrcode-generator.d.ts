declare module "qrcode-generator" {
  interface QRCodeSvgOptions {
    cellSize?: number;
    margin?: number;
    scalable?: boolean;
  }
  interface QRCodeInstance {
    addData(data: string, mode?: string): void;
    make(): void;
    createSvgTag(options?: QRCodeSvgOptions): string;
    createSvgTag(cellSize?: number, margin?: number): string;
    createDataURL(cellSize?: number, margin?: number): string;
    isDark(row: number, col: number): boolean;
    getModuleCount(): number;
  }
  type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";
  export default function qrcode(typeNumber: number, errorCorrectionLevel: ErrorCorrectionLevel): QRCodeInstance;
}
