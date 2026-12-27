import { compact, type CompactionResult, type ExtensionContext, type SessionBeforeCompactEvent, type SessionEntry } from "@earendil-works/pi-coding-agent";

/** Saved with each compaction. Pi's own details lack `summaryModel`, so the cost could not be calculated. */
export type CompactionDetails = { readonly readFiles: string[]; readonly modifiedFiles: string[]; readonly summaryModel: string };

type ThinkingLevel = Parameters<typeof compact>[6];

/** Pi's own compaction with the session's model, plus the name of the model that wrote the summary. */
export async function compactWithModelName(
  { preparation, branchEntries, customInstructions, signal }: SessionBeforeCompactEvent,
  { model, modelRegistry }: ExtensionContext,
  thinkingLevel: ThinkingLevel,
): Promise<CompactionResult<CompactionDetails> | undefined> {
  if (model === undefined) return undefined;
  let summaryModel: string | undefined;
  const { read, edited } = preparation.fileOps;
  const previous = previousDetails(branchEntries);
  // Pi carries these lists over from its own compactions, but not from an extension's.
  for (const file of previous?.readFiles ?? []) read.add(file);
  for (const file of previous?.modifiedFiles ?? []) edited.add(file);
  try {
    const result = await compact(preparation, model, undefined, undefined, customInstructions, signal, thinkingLevel, async (...request) => {
      const stream = modelRegistry.streamSimple(...request);
      // For a role, the answer names the model it was routed to.
      summaryModel = (await stream.result()).model;
      return stream;
    });
    if (summaryModel === undefined) return undefined;
    const { readFiles, modifiedFiles } = result.details as Omit<CompactionDetails, "summaryModel">;
    return { ...result, details: { readFiles, modifiedFiles, summaryModel } };
  } catch {
    return undefined; // Pi then compacts by itself, with its own retries and error messages.
  }
}

function previousDetails(entries: SessionEntry[]): Partial<CompactionDetails> | undefined {
  const previous = entries.findLast((entry) => entry.type === "compaction");
  return previous?.fromHook ? (previous.details as Partial<CompactionDetails> | undefined) : undefined;
}
