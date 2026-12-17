// Activity storage (chrome.storage.local, tanpa fallback/mirror).
import type { ActivityChat, ActivityMessage } from '../types.ts';
import { ACTIVITY_KEY } from './keys.ts';

function store() {
  try {
    return chrome?.storage?.local;
  } catch {
    return undefined;
  }
}

export function loadActivity(): Promise<ActivityChat[]> {
  const s = store();
  if (!s) return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      s.get({ [ACTIVITY_KEY]: [] }, (d: any) => {
        resolve(Array.isArray(d?.[ACTIVITY_KEY]) ? d[ACTIVITY_KEY] : []);
      });
    } catch {
      resolve([]);
    }
  });
}

export function saveActivity(chats: ActivityChat[]): Promise<void> {
  const s = store();
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      s.set({ [ACTIVITY_KEY]: chats }, () => resolve());
    } catch {
      resolve();
    }
  });
}

export async function clearActivity(): Promise<void> {
  await saveActivity([]);
}

export async function markChatRead(chatPhone: string): Promise<void> {
  const chats = await loadActivity();
  let changed = false;
  const next = chats.map((c) => {
    if (c.phone !== chatPhone) return c;
    const msgs = c.messages.map((m) => {
      if (m.dir === 'in' && m.status === 'unread') {
        changed = true;
        return { ...m, status: 'read' as const };
      }
      return m;
    });
    return { ...c, messages: msgs };
  });
  if (changed) await saveActivity(next);
}

const MAX_CHATS = 100;
const MAX_MESSAGES_PER_CHAT = 200;

export async function appendActivityMessage(
  msg: ActivityMessage,
  chatName?: string
): Promise<void> {
  if (!msg.text || msg.text.trim() === '') return;

  const chats = await loadActivity();
  const chatKey = msg.chatType === 'group' ? msg.chatId || msg.phone : msg.phone;
  if (!chatKey) return;

  const idx = chats.findIndex((c) => c.phone === chatKey);
  if (idx >= 0) {
    const existing = chats[idx];
    const nextMessages = [...existing.messages, msg].slice(-MAX_MESSAGES_PER_CHAT);
    const updated: ActivityChat = {
      ...existing,
      name: chatName || existing.name || chatKey,
      messages: nextMessages,
    };
    const next = [updated, ...chats.slice(0, idx), ...chats.slice(idx + 1)];
    await saveActivity(next.slice(0, MAX_CHATS));
  } else {
    const created: ActivityChat = {
      phone: chatKey,
      name: chatName || msg.name || chatKey,
      chatType: msg.chatType,
      messages: [msg],
    };
    await saveActivity([created, ...chats].slice(0, MAX_CHATS));
  }
}
