export type HairColor = { name: string; label: string; lo: number[]; hi: number[]; lift: number };

export const HAIR_COLORS: HairColor[];

export function startLivingPortrait(options?: {
  base?: string;
  names?: string[];
  version?: string;
  /** load hairmask.webp so her hair colour can change */
  hairMask?: boolean;
}): void;
