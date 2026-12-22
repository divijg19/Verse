/**
 * The Home status line, shared by the activity switcher and the lazy activities.
 *
 * Each writer names its activity, and a message is shown only while that activity still owns the
 * line. Opening another activity changes the owner, so a copy or export that finishes late cannot
 * speak for the experience the reader is now looking at.
 *
 * The owner lives on the element rather than in a module variable: the switcher is in the initial
 * reader bundle and the activities are a second, lazily imported bundle, so each would otherwise
 * hold its own copy and the activities could never see the switcher's owner.
 */
const node = () => document.getElementById("activity-status");

/** Gives the status line to one activity and clears whatever the previous one left. */
export function enterActivity(name: string): void {
  const status = node();
  if (!status) return;
  status.dataset.owner = name;
  status.textContent = "";
}

/** The status line when `name` owns it, for messages that need markup such as a Retry button. */
export function statusFor(name: string): HTMLElement | null {
  const status = node();
  return status?.dataset.owner === name ? status : null;
}

/** Writes a message only if the activity that produced it is still on screen. */
export function announce(name: string, message: string): void {
  const status = statusFor(name);
  if (status) status.textContent = message;
}
