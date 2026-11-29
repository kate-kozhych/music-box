export type SessionMessage = { type: "signed-out" } | { type: "signed-in"; userId: string };

const CHANNEL_NAME = "musicbox-session";

let channel: BroadcastChannel | null = null;

function sharedChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") {
    return null;
  }
  channel ??= new BroadcastChannel(CHANNEL_NAME);
  return channel;
}

export function publishSession(message: SessionMessage): void {
  sharedChannel()?.postMessage(message);
}

export function subscribeToSession(handler: (message: SessionMessage) => void): () => void {
  const target = sharedChannel();
  if (target === null) {
    return () => {};
  }
  const listener = (event: MessageEvent<SessionMessage>) => {
    handler(event.data);
  };
  target.addEventListener("message", listener);
  return () => {
    target.removeEventListener("message", listener);
  };
}
