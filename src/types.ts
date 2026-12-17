// Base contract: every downstream consumer reads the normalized message,
// never the raw WhatsApp MsgModel.
export interface NormalizedMessage {
  /** Serialized WhatsApp chat JID (mis. 628xx@c.us, 123@lid, 120363xx@g.us) untuk balas pesan. */
  chatId?: string;
  name: string;
  phone: string;
  text: string;
  messageType: string;
  /** Unix milliseconds. Consumers format it themselves. */
  timestamp: number;
  status: "unread" | "read";
  chatType: "group" | "individual";
}

/** Satu pesan di activity: NormalizedMessage + arah. */
export interface ActivityMessage extends NormalizedMessage {
  dir: "in" | "out";
}

/** Satu percakapan di activity. */
export interface ActivityChat {
  phone: string;
  name: string;
  chatType: "group" | "individual";
  messages: ActivityMessage[];
}
