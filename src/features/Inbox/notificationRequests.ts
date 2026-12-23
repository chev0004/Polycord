import type { NotificationKind, WarningCategory } from '@/types';

export type StoredNotification = {
  id: string;
  kind: NotificationKind;
  actorName?: string;
  actorAvatarUrl?: string;
  actorProfileId?: string;
  isGuest?: boolean;
  fromDiscord?: boolean;
  hidden?: boolean;
  message?: string;
  warningCategory?: WarningCategory;
  acknowledgedAt?: string;
  read: boolean;
  createdAt: string;
};

type StoredInbox = {
  notifications: StoredNotification[];
  premium: boolean;
};

const ENDPOINT = '/api/notifications';

let sharedRead: Promise<StoredInbox> | undefined;

const jsonRequest = async (method: string, body: unknown) => {
  const response = await fetch(ENDPOINT, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  sharedRead = undefined;

  if (!response.ok) {
    throw new Error(`Notification request failed: ${method}`);
  }
};

const readNotifications = async (): Promise<StoredInbox> => {
  const response = await fetch(ENDPOINT, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(`Notification request failed: ${response.status}`);
  }
  return response.json();
};

export const fetchNotifications = () => {
  if (sharedRead) return sharedRead;
  const read = readNotifications().finally(() => {
    if (sharedRead === read) sharedRead = undefined;
  });
  sharedRead = read;
  return read;
};

export const setNotificationReadRequest = (id: string, read: boolean) =>
  jsonRequest('PATCH', { id, read });

export const acknowledgeNoticeRequest = (id: string) =>
  jsonRequest('PATCH', { id, acknowledge: true });

export const markAllNotificationsReadRequest = () =>
  jsonRequest('PATCH', { all: true });

export const deleteNotificationRequest = (id: string) =>
  jsonRequest('DELETE', { id });

export const clearNotificationsRequest = () =>
  jsonRequest('DELETE', { all: true });

export const notifyUsernameCopied = (profileId: string) =>
  jsonRequest('POST', { profileId });
