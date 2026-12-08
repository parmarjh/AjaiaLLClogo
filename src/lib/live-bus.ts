import { EventEmitter } from "node:events";

export interface PresenceEntry {
  userId: string;
  name: string;
  email: string;
  lastSeen: number;
}

export interface DocumentLiveEvent {
  type: "document-updated" | "shares-updated" | "presence";
  documentId: string;
  updatedBy?: string;
  title?: string;
  content?: string;
  updatedAt?: string;
  activeUsers?: PresenceEntry[];
}

const PRESENCE_TTL_MS = 15_000;

class LiveDocumentBus {
  private emitter = new EventEmitter();
  private presence = new Map<string, Map<string, PresenceEntry>>();

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  subscribe(
    documentId: string,
    listener: (event: DocumentLiveEvent) => void
  ): () => void {
    const channel = `doc:${documentId}`;
    this.emitter.on(channel, listener);
    return () => {
      this.emitter.off(channel, listener);
    };
  }

  publish(event: DocumentLiveEvent) {
    this.emitter.emit(`doc:${event.documentId}`, event);
  }

  touchPresence(documentId: string, entry: Omit<PresenceEntry, "lastSeen">) {
    let docMap = this.presence.get(documentId);
    if (!docMap) {
      docMap = new Map();
      this.presence.set(documentId, docMap);
    }
    docMap.set(entry.userId, { ...entry, lastSeen: Date.now() });
    this.pruneExpired(documentId);
    this.publish({
      type: "presence",
      documentId,
      activeUsers: this.getActiveUsers(documentId),
    });
  }

  removePresence(documentId: string, userId: string) {
    const docMap = this.presence.get(documentId);
    if (!docMap) return;
    docMap.delete(userId);
    this.pruneExpired(documentId);
    this.publish({
      type: "presence",
      documentId,
      activeUsers: this.getActiveUsers(documentId),
    });
  }

  getActiveUsers(documentId: string): PresenceEntry[] {
    this.pruneExpired(documentId);
    const docMap = this.presence.get(documentId);
    if (!docMap) return [];
    return Array.from(docMap.values());
  }

  private pruneExpired(documentId: string) {
    const docMap = this.presence.get(documentId);
    if (!docMap) return;
    const cutoff = Date.now() - PRESENCE_TTL_MS;
    for (const [uid, entry] of docMap.entries()) {
      if (entry.lastSeen < cutoff) {
        docMap.delete(uid);
      }
    }
  }
}

const globalForBus = global as unknown as { liveDocBus?: LiveDocumentBus };
export const liveDocBus = globalForBus.liveDocBus || new LiveDocumentBus();
if (process.env.NODE_ENV !== "production") {
  globalForBus.liveDocBus = liveDocBus;
}
