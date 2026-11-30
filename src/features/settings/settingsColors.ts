/* Settings: the only file with hexadecimal colors (defaults, palette and text colors for contrast). */

export const SETTINGS_DEFAULT_PRIMARY = "#168A68";
export const SETTINGS_DEFAULT_SECONDARY = "#48B995";

/** Text colors used on top of a chosen color (see settingsColorLogic.ts). */
export const SETTINGS_TEXT_LIGHT = "#FFFFFF";
export const SETTINGS_TEXT_DARK = "#1F2933";

export type SettingsSwatch = { name: string; value: string };

export const SETTINGS_COLOR_PALETTE: SettingsSwatch[] = [
  { name: "Verde Pethory", value: "#168A68" },
  { name: "Verde claro", value: "#48B995" },
  { name: "Azul", value: "#2563EB" },
  { name: "Azul claro", value: "#38BDF8" },
  { name: "Roxo", value: "#7C3AED" },
  { name: "Rosa", value: "#DB2777" },
  { name: "Laranja", value: "#EA580C" },
  { name: "Amarelo", value: "#F59E0B" },
  { name: "Vermelho", value: "#DC2626" },
  { name: "Grafite", value: "#374151" },
];
