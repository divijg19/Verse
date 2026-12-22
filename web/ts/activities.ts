import type { Entry } from "./reading";
import { discovery } from "./discovery";
import { games } from "./games";
import { writing } from "./draft";
import type { ActivityTools } from "./activity_tools";

export function init(tools: ActivityTools) {
  let editor: ReturnType<typeof writing> | undefined,
    refreshGame: (() => void) | undefined,
    refreshDiscovery: (() => void) | undefined;
  return {
    write(verse?: string) {
      editor ??= writing(tools);
      editor(verse);
    },
    wander(list: Entry[], today: () => number) {
      refreshDiscovery ??= discovery(list, today, tools);
      refreshDiscovery();
    },
    wordplay(list: Entry[], today: () => number) {
      refreshGame ??= games(list, today);
      refreshGame();
    },
  };
}
