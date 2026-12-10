import type { ZipArchive } from './zip-reader';

const MAX_PARALLEL = 4;

/** Unpacks attachments only when they are about to be seen, and keeps each one's blob URL until disposed. */
export class MediaStore {
  private readonly urls = new Map<string, Promise<string>>();
  private readonly waiting: Array<() => void> = [];
  private running = 0;
  private disposed = false;

  constructor(private readonly archive: ZipArchive) {}

  sizeOf(name: string): number | null {
    return this.archive.findEntry(name)?.uncompressedSize ?? null;
  }

  load(name: string, mimeType: string): Promise<string> {
    const known = this.urls.get(name);
    if (known) return known;
    const pending = this.extract(name, mimeType);
    this.urls.set(name, pending);
    pending.catch(() => this.urls.delete(name)); // a later attempt may succeed
    return pending;
  }

  dispose() {
    this.disposed = true;
    for (const pending of this.urls.values()) {
      pending.then(url => URL.revokeObjectURL(url), () => undefined);
    }
    this.urls.clear();
  }

  private async extract(name: string, mimeType: string): Promise<string> {
    const entry = this.archive.findEntry(name);
    if (!entry) throw new Error(`"${name}" is not in the archive.`);
    if (this.running >= MAX_PARALLEL) await new Promise<void>(resolve => this.waiting.push(resolve));
    this.running += 1;
    try {
      if (this.disposed) throw new Error('Archive closed.');
      return URL.createObjectURL(await this.archive.extractBlob(entry, mimeType));
    } finally {
      this.running -= 1;
      this.waiting.shift()?.();
    }
  }
}
