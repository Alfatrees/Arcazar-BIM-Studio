/**
 * B0.22 (R1, R2): the plot's edges as the screen numbers them, and the published command that
 * marks one. The roles proposed are the core's; nothing changes until the person accepts.
 */
import type { ModelTools } from "../state/modelContext.js";
import type {
  EdgeData,
  Plot,
  ProposedRole,
  Role,
  SiteAnswer,
} from "../state/generated/core-api.js";

export const ROLE_WORDS: Record<Role, string> = { front: "front", rear: "rear", side: "side" };

/** The plot has no edge that faces the road, so no setback can be measured. */
export const frontMissing = (edges: EdgeData[]): boolean => !edges.some((e) => e.role === "front");

/**
 * Marks each edge given with its role; one step of undo for each. The road width is read from
 * the core just before, so one typed a moment ago, or changed by someone else, is kept.
 */
export async function setRoles(
  tools: ModelTools,
  drawn: Plot,
  roles: ProposedRole[],
): Promise<void> {
  for (const { index, role } of roles) {
    const plot = (await tools.query<SiteAnswer>("site", {})).plot;
    if (JSON.stringify(plot?.outline) !== JSON.stringify(drawn.outline))
      throw new Error("The plot changed. Mark its edges again.");
    const road_width = plot?.edges[index]?.road_width ?? null;
    await tools.apply({ name: "site.set_edge", version: 1, args: { index, role, road_width } });
  }
}
