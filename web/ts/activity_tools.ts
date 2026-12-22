import type { readIDs, saveButton } from "./reading";
import type { cardStudio, fullText } from "./studio";
import type { copyText } from "./share_card";

/** What the lazy activities module receives from the initial reader bundle. */
export type ActivityTools = {
  saveButton: typeof saveButton;
  readIDs: typeof readIDs;
  cardStudio: typeof cardStudio;
  fullText: typeof fullText;
  copyText: typeof copyText;
};
export const el = (id: string) => document.getElementById(id)!;
export const button = (id: string) => el(id) as HTMLButtonElement;
export const field = (id: string) => el(id) as HTMLInputElement;
