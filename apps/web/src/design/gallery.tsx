/**
 * The gallery: every component of the design system, side by side in the three themes.
 * Opened at `/gallery.html`. Check V13 runs the contrast check over it.
 */
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "./tokens.css";
import "./components.css";
import "./gallery.css";
import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Brand, Button, Field, Icon, IconButton, SegmentedControl } from "./controls.js";
import { ICONS, type IconName } from "./icons.js";
import {
  Checkbox,
  Empty,
  FileButton,
  FormRow,
  ListItem,
  Notice,
  Popup,
  Question,
  Select,
  Table,
  TextArea,
  TextInput,
} from "./parts.js";
import { Menu } from "./Menu.js";
import { Panel } from "./Panel.js";
import { StatusDivider, StatusMessage, StatusReading, ViewTabs } from "./StatusBar.js";
import { Tabs } from "./Tabs.js";
import { TooltipLayer } from "./Tooltip.js";
import { Tree } from "./Tree.js";

const THEMES = ["dark", "light", "wireframe"] as const;

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="gallery-part" data-gallery-part={name}>
      <h3 className="gallery-name">{name}</h3>
      <div className="gallery-row">{children}</div>
    </div>
  );
}

function Column({ theme }: { theme: (typeof THEMES)[number] }) {
  const [tab, setTab] = useState("concept");
  const [segment, setSegment] = useState<"shaded" | "wireframe">("shaded");
  const [minimised, setMinimised] = useState(false);
  const [ticked, setTicked] = useState(true);
  const panelTabs = (kind: "head" | "body") => (
    <Tabs
      kind={kind}
      label={`Tabs of a panel, ${kind}`}
      selected={tab}
      onSelect={setTab}
      items={[
        { id: "concept", label: "Work" },
        { id: "site", label: "Team" },
      ]}
    />
  );
  return (
    <section
      className="gallery-column"
      data-theme={theme}
      data-gallery-theme={theme}
      aria-label={`The ${theme} theme`}
    >
      <h2 className="gallery-theme">
        <Brand name={theme.charAt(0).toUpperCase() + theme.slice(1)} />
      </h2>
      <Part name="Button">
        <Button>Promote to element</Button>
        <Button tone="accent">Place</Button>
        <Button tone="quiet">Cancel</Button>
        <Button pressed>Chosen</Button>
        <Button later="B0.7">Change with AI</Button>
        <Button ready={false}>Apply</Button>
      </Part>
      <Part name="IconButton">
        <IconButton kind="tool" icon="select" label="Select" />
        <IconButton kind="tool" icon="box" label="Box" active pressed />
        <IconButton kind="tool" icon="mirror" label="Mirror" later="B2" />
        <IconButton kind="panel" icon="figures" label="Figures panel" pressed>
          <span className="underline" data-underline aria-hidden="true" />
        </IconButton>
        <IconButton kind="panel" icon="layers" label="Layers panel" pressed={false}>
          <span className="underline" data-underline aria-hidden="true" />
        </IconButton>
        <IconButton icon="undo" label="Undo" />
      </Part>
      <Part name="Tabs">
        <div className="gallery-tabs">
          <Tabs
            kind="ribbon"
            label="Ribbon tabs"
            selected={tab}
            onSelect={setTab}
            items={[
              { id: "site", label: "Site" },
              { id: "concept", label: "Concept" },
              { id: "structure", label: "Structure", later: "B4" },
            ]}
          />
        </div>
      </Part>
      <Part name="Panel">
        <Panel
          id={`gallery-${theme}`}
          title="Figures"
          className="is-static"
          minimised={minimised}
          width={260}
          grip="bottom-right"
          onMinimise={() => {
            setMinimised(!minimised);
          }}
          onClose={() => undefined}
          onResize={() => undefined}
        >
          {panelTabs("body")}
          <Field label="Plot area" value="1,200.00 m²" />
          <Field label="Coverage" value="0.20" />
        </Panel>
        <Panel
          id={`gallery-small-${theme}`}
          title="Layers"
          heading={panelTabs("head")}
          className="is-static"
          minimised
          width={260}
          onMinimise={() => undefined}
          onClose={() => undefined}
        >
          Not shown
        </Panel>
      </Part>
      <Part name="Field">
        <div className="gallery-stack">
          <Field label="Width" value="12.00 m" onCommit={() => undefined} />
          <Field label="Area" value="240.00 m²" />
        </div>
      </Part>
      <Part name="Form">
        <div className="gallery-stack">
          <FormRow label="Road width">
            <TextInput defaultValue="12.00 m" />
          </FormRow>
          <FormRow label="Side 2 length">
            <TextInput defaultValue="4O" aria-invalid />
          </FormRow>
          <FormRow label="Building use">
            <Select defaultValue="house">
              <option value="house">House</option>
              <option value="shop">Shop</option>
            </Select>
          </FormRow>
          <FormRow label="How it works">
            <TextArea rows={2} defaultValue="Keeps the front open." />
          </FormRow>
          <Checkbox checked={ticked} onChange={setTicked}>
            Show the names
          </Checkbox>
          <Checkbox
            checked={!ticked}
            onChange={(on) => {
              setTicked(!on);
            }}
          >
            Hide the names
          </Checkbox>
          <FileButton accept=".dxf" onFile={() => undefined}>
            Choose a DXF file
          </FileButton>
        </div>
      </Part>
      <Part name="List">
        <div className="gallery-stack">
          <ul className="list">
            <li>
              <ListItem aria-expanded={false}>Rule verifier</ListItem>
            </li>
            <li>
              <ListItem aria-expanded>Massing designer</ListItem>
            </li>
            <li>
              <ListItem aria-disabled>Structural engineer</ListItem>
            </li>
          </ul>
        </div>
      </Part>
      <Part name="Table">
        <div className="gallery-stack">
          <Table>
            <thead>
              <tr>
                <th scope="col">Space</th>
                <th scope="col">Area</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Kitchen</th>
                <td>12.00 m²</td>
              </tr>
              <tr>
                <th scope="row">Bedroom</th>
                <td>14.00 m²</td>
              </tr>
            </tbody>
          </Table>
        </div>
      </Part>
      <Part name="Notice">
        <div className="gallery-stack gallery-notices">
          <Notice>Working on an option of its own.</Notice>
          <Notice tone="good">
            <strong>Permitted here.</strong>
          </Notice>
          <Notice tone="warn">
            <strong>Over the limit.</strong> 16.80 m of 15.00 m.
          </Notice>
        </div>
      </Part>
      <Part name="Question">
        <div className="gallery-stack">
          <Question label={`Replace the plot, ${theme}?`}>
            <p>This replaces the plot already set. Replace it?</p>
            <div className="actions">
              <Button tone="accent">Replace</Button>
              <Button>Keep</Button>
            </div>
          </Question>
        </div>
      </Part>
      <Part name="Popup">
        <Popup label={`All Draw tools, ${theme}`} className="menu is-static">
          <ListItem>
            <Icon name="box" />
            Box
          </ListItem>
        </Popup>
      </Part>
      <Part name="Empty">
        <Empty>
          No report yet. Make one of the current option.
          <Button>Make a report</Button>
        </Empty>
      </Part>
      <Part name="Menu">
        <Menu
          label={`Theme, ${theme}`}
          className="is-static"
          onClose={() => undefined}
          items={[
            { id: "dark", label: "Dark", checked: theme !== "light" },
            { id: "light", label: "Light", checked: theme === "light" },
            { id: "share", label: "Share", later: "B3", separatorBefore: true },
          ]}
        />
      </Part>
      <Part name="Tooltip">
        <span className="tooltip is-static">Mirror: arrives in B2</span>
      </Part>
      <Part name="SegmentedControl">
        <SegmentedControl
          label="Visual style"
          value={segment}
          onChange={setSegment}
          segments={[
            { value: "shaded", label: "Shaded" },
            { value: "wireframe", label: "Wireframe" },
          ]}
        />
      </Part>
      <Part name="Tree">
        <div className="gallery-stack">
          <Tree
            label="Views"
            rows={[
              { id: "views", label: "Views", depth: 0, open: true },
              { id: "plans", label: "Plans", depth: 1, open: true },
              { id: "ground", label: "Ground", depth: 2, chosen: true },
              { id: "sheets", label: "Sheets", depth: 0, open: false, later: "B5", note: "B5" },
              { id: "sketch", label: "Sketch objects", depth: 1, visible: true },
            ]}
          />
        </div>
      </Part>
      <Part name="StatusBar">
        <div className="gallery-status">
          <StatusMessage>Box 1 selected.</StatusMessage>
          <StatusReading>Metres</StatusReading>
          <StatusDivider />
          <ViewTabs
            views={[{ id: "plan", label: "Plan: Ground" }]}
            active="plan"
            onChoose={() => undefined}
            onClose={() => undefined}
          />
        </div>
      </Part>
      <Part name="Icons">
        <div className="gallery-icons">
          {(Object.keys(ICONS) as IconName[]).map((name) => (
            <span key={name} className="gallery-icon" title={name}>
              <Icon name={name} />
            </span>
          ))}
        </div>
      </Part>
    </section>
  );
}

function Gallery() {
  return (
    <main className="gallery">
      {THEMES.map((t) => (
        <Column key={t} theme={t} />
      ))}
      <TooltipLayer />
    </main>
  );
}

const root = document.getElementById("root");
if (root === null) throw new Error("The page has no element with the id 'root'.");
createRoot(root).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
);
