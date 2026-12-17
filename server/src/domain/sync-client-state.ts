export type SyncClientState = {
  deviceId: string;
  timeZone: string;
  appVersion: string;
  osVersion: string;
  pendingWriteCount: number;
  oldestPendingWriteAgeSeconds: number | undefined;
  pendingPhotoCount: number;
};
