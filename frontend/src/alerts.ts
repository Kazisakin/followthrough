/** Pop-ups from the computer itself, shown only after the manager turns them on. */
const supported = () => typeof Notification !== "undefined";

export type AlertState = "on" | "off" | "blocked";
export const alertState = (): AlertState => (!supported() || Notification.permission === "denied" ? "blocked" : Notification.permission === "granted" ? "on" : "off");

export async function turnOnAlerts(): Promise<AlertState> {
  if (supported()) await Notification.requestPermission();
  return alertState();
}

export function desktopAlert(title: string, body: string): void {
  if (alertState() === "on") new Notification(title, { body, icon: "/icon.svg", tag: "followthrough" });
}
