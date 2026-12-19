import { v } from "convex/values";
import { internal } from "../_generated/api";
import { internalMutation } from "../_generated/server";
import { workflow } from "../workflows/config";

const BATCH_SIZE = 25;

/**
 * Delete the stored state of every finished workflow (success, failed or canceled).
 *
 * The workflow component keeps a journal entry in its `steps` table for every step of
 * every run (with the step's args and return value), plus the `workflows` and `events`
 * rows, until `workflow.cleanup` is called. Nothing called it, so every statistics and
 * wardrobe run stayed in the database forever. The wardrobe workflow is the worst: its
 * `scanItemsDone` event and the `generateCombinations` step both carry every matching item.
 *
 * `workflow.cleanup` also cleans the sub-workflows started with `step.runWorkflow`, and
 * skips workflows that are still running. Walks the whole table in batches, then stops.
 */
export const _internal = internalMutation({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    cleaned: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { page, continueCursor, isDone } = await workflow.list(ctx, {
      order: "asc",
      paginationOpts: { cursor: args.cursor ?? null, numItems: BATCH_SIZE },
    });

    let cleaned = args.cleaned ?? 0;
    for (const wf of page) {
      if (!wf.runResult) continue; // still running
      if (await workflow.cleanup(ctx, wf.workflowId)) cleaned++;
    }

    if (isDone) {
      console.log(`Purged ${cleaned} finished workflows`);
      return;
    }

    await ctx.scheduler.runAfter(0, internal.crons.purgeWorkflows._internal, {
      cursor: continueCursor,
      cleaned,
    });
  },
});
