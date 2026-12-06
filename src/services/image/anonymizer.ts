/**
 * Local-only anonymizer: strips student filenames immediately on upload
 * and assigns sequential anonymous IDs ("학생 01", "학생 02", ...).
 * The filename lookup map stays strictly in local browser memory for
 * optional teacher-only CSV merging and is NEVER included in API requests.
 */

const localFilenameLookup = new Map<string, string>();

export function formatAnonId(oneBasedIndex: number): string {
  const padded = String(Math.max(1, Math.floor(oneBasedIndex))).padStart(2, '0');
  return `학생 ${padded}`;
}

export function assignAnonIds(
  files: Array<{ name: string }>,
  startIndex = 1,
): Array<{ anonId: string; orderIndex: number }> {
  return files.map((file, idx) => {
    const orderIndex = startIndex + idx;
    const anonId = formatAnonId(orderIndex);
    localFilenameLookup.set(anonId, file.name);
    return { anonId, orderIndex };
  });
}

export function getLocalOriginalFilename(anonId: string): string | undefined {
  return localFilenameLookup.get(anonId);
}

export function clearLocalFilenameLookup(): void {
  localFilenameLookup.clear();
}

export function getLocalFilenameEntries(): Record<string, string> {
  return Object.fromEntries(localFilenameLookup.entries());
}
