import type { NormalizedMessage } from "./types";

(() => {
  "use strict";

  const win = window as any;
  if (win.__WAJS_INITIALIZED__) return;
  win.__WAJS_INITIALIZED__ = true;

  console.log("[./vioXwa] main loaded on", location.href);

  let readyHandled = false;

  const onWppReady = () => {
    if (readyHandled) return;
    readyHandled = true;

    const WPP = win.WPP;
    console.info("[./vioXwa] Initialized");

    try {
      console.info("[./vioXwa] Authenticated:", WPP.conn.isAuthenticated());
    } catch (e) {
      console.error("[./vioXwa] Failed to read auth state:", e);
    }

    WPP.on("chat.new_message", (message: any) => {
      // Skip our own outgoing messages.
      if (message?.id?.fromMe) return;
      normalizeMessage(message, WPP).then(
        (msg) => {
          console.info("[./vioXwa] msg");
          console.table(msg);
          window.postMessage(
            { source: "vioxwa", type: "incoming-message", msg },
            "*"
          );
        },
        (e) => console.error("[./vioXwa] msg error:", e)
      );
    });
  };

  // Split a Wid into user/server parts as-is (628xx@c.us / @lid / @g.us).
  const widParts = (w: any) => {
    const s = w?._serialized || (w ? String(w) : "");
    const at = s.indexOf("@");
    return {
      user: w?.user || (at >= 0 ? s.slice(0, at) : s),
      server: w?.server || (at >= 0 ? s.slice(at + 1) : ""),
      serialized: s,
    };
  };

  // A LID (@lid) is not a phone number — resolve it via the official
  // WPP.contact.getPnLidEntry (local cache; falls back to the raw LID).
  const resolvePhoneNumber = async (
    w: any,
    WPP: any
  ): Promise<{ phone: string; lidName: string }> => {
    const p = widParts(w);
    if (p.server !== "lid" || !p.serialized) {
      return { phone: p.user, lidName: "" };
    }
    try {
      if (typeof WPP?.contact?.getPnLidEntry !== "function") {
        return { phone: p.user, lidName: "" };
      }
      const entry = await WPP.contact.getPnLidEntry(p.serialized);
      return {
        phone: entry?.phoneNumber?.id || p.user,
        lidName: entry?.contact?.pushname || entry?.contact?.name || "",
      };
    } catch {
      return { phone: p.user, lidName: "" };
    }
  };

  // Normalize a MsgModel (docs: body/caption, t, notifyName, author/from,
  // isGroupMsg) into the NormalizedMessage base contract.
  const normalizeMessage = async (
    m: any,
    WPP: any,
    fallbackChatId?: string
  ): Promise<NormalizedMessage> => {
    const chatId =
      fallbackChatId ||
      m?.chat?.id?._serialized ||
      widParts(m?.chat?.id).serialized ||
      widParts(m?.from).serialized ||
      "";
    const isGroup =
      m?.isGroupMsg === true || chatId.endsWith("@g.us");
    const sender = isGroup ? m?.author || m?.sender : m?.from;
    const { phone, lidName } = await resolvePhoneNumber(sender, WPP);
    return {
      chatId,
      name: m?.notifyName || lidName || "",
      phone,
      text: m?.body ?? m?.caption ?? "",
      messageType: m?.type || "",
      timestamp: m?.t ? m.t * 1000 : Date.now(),
      status: "unread",
      chatType: isGroup ? "group" : "individual",
    };
  };

  let readyRegistered = false;

  const waitForWPP = () => {
    if (readyHandled) return;
    const WPP = win.WPP;
    if (!WPP?.loader) {
      setTimeout(waitForWPP, 500);
      return;
    }

    if (WPP.isReady) {
      onWppReady();
      return;
    }

    if (!readyRegistered) {
      readyRegistered = true;
      WPP.loader.onReady(onWppReady);
    }

    // Fallback poll jika loader.ready sempat terpanggil di celah race condition.
    setTimeout(waitForWPP, 500);
  };

  waitForWPP();

  // Bridge isolated-world content script <-> MAIN world WPP via postMessage.
  window.addEventListener("message", (ev: MessageEvent) => {
    if (ev.source !== window) return;
    const d = ev.data;
    if (!d || d.source !== "vioxwa") return;

    if (d.type === "wpp-status") {
      const out: Record<string, unknown> = {
        source: "vioxwa",
        type: "wpp-status-result",
        reqId: d.reqId,
        exists: false,
        ready: false,
        authenticated: null,
        error: null,
      };

      try {
        const WPP = win.WPP;
        out.exists = !!WPP;
        out.ready = Boolean(WPP?.isReady || readyHandled);
        if (out.ready && typeof WPP?.conn?.isAuthenticated === "function") {
          out.authenticated = WPP.conn.isAuthenticated();
        }
      } catch (e) {
        out.error = String(e);
      }

      window.postMessage(out, "*");
      return;
    }

    if (d.type === "process-unread") {
      (async () => {
        const WPP = win.WPP;
        if (!WPP?.isReady || !WPP?.chat) {
          throw new Error("WPP belum siap");
        }
        const chats: any[] =
          typeof WPP.chat.list === "function"
            ? await WPP.chat.list({
                onlyWithUnreadMessage: true,
                ignoreGroupMetadata: true,
              })
            : await WPP.chat.getUnreadChats(false);

        console.info(
          "[./vioXwa] process-unread: ditemukan",
          chats?.length ?? 0,
          "chat unread"
        );

        const pickLatestIncoming = (list: any[]): any | null => {
          if (!Array.isArray(list) || list.length === 0) return null;
          for (let i = list.length - 1; i >= 0; i--) {
            const m = list[i];
            if (m && !m.id?.fromMe && (m.body || m.caption)) return m;
          }
          for (let i = list.length - 1; i >= 0; i--) {
            const m = list[i];
            if (m && !m.id?.fromMe) return m;
          }
          return null;
        };

        const collected: NormalizedMessage[] = [];
        for (const chat of chats || []) {
          const cid = widParts(chat?.id).serialized;
          if (!cid || cid.endsWith("@broadcast") || cid.endsWith("@newsletter")) {
            continue;
          }
          try {
            let latest: any = null;

            // 1. Coba ambil pesan unread via WPP.chat.getMessages(..., { onlyUnread: true })
            try {
              const unreadMsgs = await WPP.chat.getMessages(cid, {
                count: -1,
                onlyUnread: true,
              });
              latest = pickLatestIncoming(unreadMsgs);
            } catch {
              // lanjut ke fallback
            }

            // 2. Fallback: ambil 10 pesan terakhir (berguna bila chat ditandai unread manual)
            if (!latest) {
              try {
                const recentMsgs = await WPP.chat.getMessages(cid, { count: 10 });
                latest = pickLatestIncoming(recentMsgs);
              } catch {
                // lanjut ke fallback
              }
            }

            // 3. Fallback: baca langsung dari in-memory ChatModel.msgs
            if (!latest && typeof chat?.msgs?.getModelsArray === "function") {
              latest = pickLatestIncoming(chat.msgs.getModelsArray());
            }

            if (!latest) {
              console.warn("[./vioXwa] tidak ada pesan masuk ditemukan di chat:", cid);
              continue;
            }
            const normalized = await normalizeMessage(latest, WPP, cid);
            collected.push(normalized);
          } catch (e) {
            console.warn("[./vioXwa] gagal ambil unread chat:", cid, e);
          }
        }

        // Urutkan dari yang paling lama ke terbaru agar antrean FIFO natural.
        collected.sort((a, b) => a.timestamp - b.timestamp);

        console.info(
          "[./vioXwa] process-unread: mengantrekan",
          collected.length,
          "pesan"
        );

        for (const msg of collected) {
          console.info("[./vioXwa] unread msg");
          console.table(msg);
          window.postMessage(
            { source: "vioxwa", type: "incoming-message", msg },
            "*"
          );
        }

        return { ok: true, count: collected.length };
      })().then(
        (res) =>
          window.postMessage(
            {
              source: "vioxwa",
              type: "process-unread-result",
              reqId: d.reqId,
              ok: true,
              count: res.count,
            },
            "*"
          ),
        (e) =>
          window.postMessage(
            {
              source: "vioxwa",
              type: "process-unread-result",
              reqId: d.reqId,
              ok: false,
              error: String(e),
            },
            "*"
          )
      );
      return;
    }

    if (d.type === "chat-action") {
      (async () => {
        const WPP = win.WPP;
        if (!WPP?.isReady || !WPP?.chat) {
          throw new Error("WPP belum siap");
        }
        if (!d.chatId) {
          throw new Error("chatId tidak valid");
        }
        switch (d.action) {
          case "open":
            if (typeof WPP.chat.openChatBottom === "function") {
              await WPP.chat.openChatBottom(d.chatId);
            }
            break;
          case "read":
            if (typeof WPP.chat.markIsRead === "function") {
              await WPP.chat.markIsRead(d.chatId);
            }
            break;
          case "typing-start":
            if (typeof WPP.chat.markIsComposing === "function") {
              await WPP.chat.markIsComposing(d.chatId);
            }
            break;
          case "typing-stop":
            if (typeof WPP.chat.markIsPaused === "function") {
              await WPP.chat.markIsPaused(d.chatId);
            }
            break;
          case "close":
            if (typeof WPP.chat.closeChat === "function") {
              await WPP.chat.closeChat();
            }
            break;
        }
      })().then(
        () =>
          window.postMessage(
            { source: "vioxwa", type: "chat-action-result", reqId: d.reqId, ok: true },
            "*"
          ),
        (e) =>
          window.postMessage(
            {
              source: "vioxwa",
              type: "chat-action-result",
              reqId: d.reqId,
              ok: false,
              error: String(e),
            },
            "*"
          )
      );
      return;
    }

    if (d.type === "send-reply") {
      (async () => {
        const WPP = win.WPP;
        if (!WPP?.isReady || typeof WPP?.chat?.sendTextMessage !== "function") {
          throw new Error("WPP belum siap untuk mengirim pesan");
        }
        if (!d.chatId || typeof d.text !== "string") {
          throw new Error("chatId atau text tidak valid");
        }
        try {
          await WPP.chat.sendTextMessage(d.chatId, d.text);
        } catch (primaryErr) {
          if (d.fallbackChatId && d.fallbackChatId !== d.chatId) {
            console.warn(
              "[./vioXwa] sendTextMessage gagal di",
              d.chatId,
              "— retry ke",
              d.fallbackChatId
            );
            await WPP.chat.sendTextMessage(d.fallbackChatId, d.text);
          } else {
            throw primaryErr;
          }
        }
        return { ok: true };
      })().then(
        () =>
          window.postMessage(
            { source: "vioxwa", type: "send-reply-result", reqId: d.reqId, ok: true },
            "*"
          ),
        (e) =>
          window.postMessage(
            {
              source: "vioxwa",
              type: "send-reply-result",
              reqId: d.reqId,
              ok: false,
              error: String(e),
            },
            "*"
          )
      );
    }
  });
})();
