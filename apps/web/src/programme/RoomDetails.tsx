/** B0.15 (R12, R14, R15): every value of one row of the programme, each change one command. */
import { useState } from "react";
import { Button } from "../design/controls.js";
import { FormRow, Select, TextInput } from "../design/parts.js";
import type { AreaType, Row2, RowTotal, SpaceTypeInfo, Tag } from "../state/generated/core-api.js";
import { formatQuantity, parseQuantity, type ProjectUnits } from "../state/units.js";
import { CellInput } from "./CellInput.js";
import { COUNTS_AS, STOREYS, words } from "./read.js";

type SizeBy = "library" | "area" | "sides";
const sizeBy = (size: Row2["size"]): SizeBy =>
  typeof size === "string" ? "library" : Array.isArray(size) ? "sides" : "area";

interface Props {
  name: string;
  row: Row2;
  figures: RowTotal;
  spaceTypes: SpaceTypeInfo[];
  units: ProjectUnits;
  onChange: (row: Partial<Row2>) => void;
  onRefused: (message: string) => void;
}

export function RoomDetails({ name, row, figures, spaceTypes, units, onChange, onRefused }: Props) {
  // Chosen here before a figure is typed: an area is asked for, never worked out.
  // It holds for the size it was chosen beside: another size, by an edit or an Undo, ends it.
  const [asArea, setAsArea] = useState<string | null>(null);
  const size = JSON.stringify(row.size);
  if (asArea !== null && asArea !== size) setAsArea(null);
  const by = asArea === size ? "area" : sizeBy(row.size);
  const measured = (text: string, quantity: "area" | "length", then: (v: number) => void) => {
    try {
      then(parseQuantity(text, quantity, units));
    } catch (e) {
      onRefused(words(e));
    }
  };
  const length = (v: number) => formatQuantity(v, "length", units, "field");
  const tags = row.tags ?? [];
  const typed = (label: string, value: string, onCommit: (text: string) => void) => (
    <FormRow label={label}>
      <CellInput
        look="box"
        name={`${name}: ${label.toLowerCase()}`}
        value={value}
        onCommit={onCommit}
      />
    </FormRow>
  );
  const level = row.level ?? "";
  return (
    <div className="programme-details" role="group" aria-label={`Details of ${name}`}>
      {row.name == null && (
        <>
          {typed("Own name", "", (text) => {
            onChange({ name: text });
          })}
          <FormRow label="Space type">
            <Select
              aria-label={`${name}: space type`}
              value={row.type}
              onChange={(e) => {
                onChange({ type: e.currentTarget.value });
              }}
            >
              {spaceTypes.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.label}
                </option>
              ))}
            </Select>
          </FormRow>
        </>
      )}
      {typed("Department", row.unit ?? "", (text) => {
        onChange({ unit: text.trim() || null });
      })}
      <FormRow label="Storey">
        <Select
          aria-label={`${name}: storey`}
          value={level}
          onChange={(e) => {
            onChange({ level: e.currentTarget.value || null });
          }}
        >
          <option value="">Any</option>
          {(STOREYS.includes(level) || level === "" ? STOREYS : [level, ...STOREYS]).map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </Select>
      </FormRow>
      <FormRow label="Counts as">
        <Select
          aria-label={`${name}: counts as`}
          value={row.area_type ?? ""}
          onChange={(e) => {
            onChange({ area_type: (e.currentTarget.value || null) as AreaType | null });
          }}
        >
          <option value="">As the library says</option>
          {Object.entries(COUNTS_AS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </FormRow>
      <FormRow label="Size by">
        <Select
          aria-label={`${name}: size by`}
          value={by}
          onChange={(e) => {
            const next = e.currentTarget.value as SizeBy;
            setAsArea(next === "area" ? size : null);
            if (next === sizeBy(row.size)) return;
            if (next === "library") onChange({ size: "M" });
            if (next === "sides") onChange({ size: [figures.width, figures.depth] });
          }}
        >
          <option value="library">Size in the library</option>
          <option value="area">Area</option>
          <option value="sides">Width and depth</option>
        </Select>
      </FormRow>
      {by === "area" &&
        typeof row.size !== "string" &&
        !Array.isArray(row.size) &&
        typed("Area of one", formatQuantity(row.size.area, "area", units, "field"), (text) => {
          measured(text, "area", (area) => {
            onChange({ size: { area } });
          });
        })}
      {by === "area" &&
        sizeBy(row.size) !== "area" &&
        typed("Area of one", "", (text) => {
          measured(text, "area", (area) => {
            onChange({ size: { area } });
          });
        })}
      {by === "sides" && Array.isArray(row.size) && (
        <>
          {typed("Width", length(row.size[0]), (text) => {
            measured(text, "length", (w) => {
              onChange({ size: [w, (row.size as [number, number])[1]] });
            });
          })}
          {typed("Depth", length(row.size[1]), (text) => {
            measured(text, "length", (d) => {
              onChange({ size: [(row.size as [number, number])[0], d] });
            });
          })}
        </>
      )}
      {typed("Clear height wanted", row.height == null ? "" : length(row.height), (text) => {
        if (text.trim() === "") onChange({ height: null });
        else
          measured(text, "length", (height) => {
            onChange({ height });
          });
      })}
      {typed("Notes", row.notes ?? "", (text) => {
        onChange({ notes: text.trim() || null });
      })}
      {tags.map((t) => (
        <FormRow key={t.category} label={t.category}>
          <CellInput
            look="box"
            name={`${name}: ${t.category}`}
            value={t.value}
            onCommit={(text) => {
              // One value for each category; an empty one takes the tag away (R14).
              const value = text.trim();
              onChange({
                tags: tags.flatMap((x) => (x !== t ? [x] : value === "" ? [] : [{ ...t, value }])),
              });
            }}
          />
        </FormRow>
      ))}
      <AddTag
        name={name}
        onAdd={(tag) => {
          // A second value in one category takes the first one's place.
          onChange({ tags: [...tags.filter((x) => x.category !== tag.category), tag] });
        }}
      />
    </div>
  );
}

function AddTag({ name, onAdd }: { name: string; onAdd: (tag: Tag) => void }) {
  const [category, setCategory] = useState("");
  const [value, setValue] = useState("");
  const ready = category.trim() !== "" && value.trim() !== "";
  return (
    <>
      <FormRow label="New tag">
        <TextInput
          aria-label={`${name}: new tag`}
          value={category}
          onChange={(e) => {
            setCategory(e.currentTarget.value);
          }}
        />
      </FormRow>
      <FormRow label="Its value">
        <TextInput
          aria-label={`${name}: new tag's value`}
          value={value}
          onChange={(e) => {
            setValue(e.currentTarget.value);
          }}
        />
      </FormRow>
      <div className="programme-end">
        <Button
          ready={ready}
          onClick={() => {
            onAdd({ category: category.trim(), value: value.trim() });
            setCategory("");
            setValue("");
          }}
        >
          Add tag
        </Button>
      </div>
    </>
  );
}
