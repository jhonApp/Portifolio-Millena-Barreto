export type Role =
  | "action"
  | "actionHover"
  | "decoration"
  | "ink"
  | "muted"
  | "plum"
  | "soft"
  | "blush"
  | "white";

export const COLORS: Readonly<Record<Role, string>>;

export const GRADIENT: Readonly<{
  from: string;
  via: string;
  to: string;
  angleDeg: number;
  css: string;
}>;

export interface Pair {
  fg: Role | "gradientFrom";
  bg: Role | "gradientFrom";
  min: 3 | 4.5;
  surface: "web" | "pdf" | "email";
  largeText?: boolean;
}

export const PAIRS: ReadonlyArray<Pair>;
