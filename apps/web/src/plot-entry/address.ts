/**
 * The project's address (B0.18 R27): the place chosen in Search an address, kept as the site's
 * `arc.site.address` (a catalogue property) with `object.set_properties`, and read back through
 * the core's `element_properties` question, so it comes back after a reload.
 */
import type { AddressResult } from "../map/address-search.js";
import type { PlotCore } from "./plot-core.js";

const ADDRESS = "arc.site.address";

/** The address stored for a place found: its name, then where it is. */
export function addressText(r: AddressResult): string {
  return r.detail === "" ? r.label : `${r.label}, ${r.detail}`;
}

/** The stored address, or null when none is stored. */
export async function readAddress(core: PlotCore): Promise<string | null> {
  const { properties } = await core.siteProperties();
  const text = properties.find((p) => p.property === ADDRESS)?.text ?? "";
  return text === "" ? null : text;
}

/** Stores the address, read against the site as it is now. */
export async function storeAddress(core: PlotCore, text: string): Promise<void> {
  const { position } = await core.siteProperties();
  await core.apply("object.set_properties", {
    lines: [{ element: "site", property: ADDRESS, value: text, seen_at: position }],
  });
}
