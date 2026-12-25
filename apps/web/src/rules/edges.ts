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

type Pixel = readonly [number, number];

/** The side of the plot a press lies on, within `reach` pixels, or null (B0.24 point 12). The
 * corners are where the plan draws them: this finds what was pointed at and measures nothing. */
export function sideAt(corners: Pixel[], [x, y]: Pixel, reach: number): number | null {
  let best: { side: number; away: number } | null = null;
  corners.forEach(([ax, ay], side) => {
    const [bx, by] = corners[(side + 1) % corners.length] ?? [ax, ay];
    const [dx, dy] = [bx - ax, by - ay];
    const long = dx * dx + dy * dy;
    const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
    const away = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (away <= reach && (best === null || away < best.away)) best = { side, away };
  });
  return (best as { side: number } | null)?.side ?? null;
}
