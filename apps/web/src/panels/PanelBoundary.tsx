/**
 * B0.11 D1 and D2 (D-097, D-098): a part of a panel in its own error boundary. If it fails, it
 * shows its message, with the error where asked, that the rest goes on, Try again, which draws it
 * afresh, and Report, which makes an issue naming the module (B0.9 R35).
 */
import { Notice } from "../design/parts.js";
import { Component, createContext, useContext, useState, type ReactNode } from "react";
import { Button } from "../design/controls.js";

interface Props {
  /** The module's error code, such as `web.properties.failed`. */
  code: string;
  /** What the person reads; "This part of the panel stopped working." unless given. */
  message?: string;
  /** Show the error's own words under the message. */
  showError?: boolean;
  /** Show nothing when it fails: for a mark beside a control, such as a count. */
  quiet?: boolean;
  children: ReactNode;
}

/** Tells the server that a module stopped working; gives the number of its issue. */
type ReportFault = (module: string, code: string) => Promise<number>;
const Faults = createContext<ReportFault | null>(null);
export const FaultsProvider = Faults.Provider;

function Report({ code }: { code: string }) {
  const report = useContext(Faults);
  const [said, setSaid] = useState<string | null>(null);
  // Outside a project there is no list of issues to report to.
  if (report === null) return null;
  if (said !== null) return <p className="panel-note">{said}</p>;
  return (
    <Button
      onClick={() => {
        // `web.rules.limits_failed` is the module `web.rules`.
        report(code.split(".").slice(0, 2).join("."), code).then(
          (number) => {
            setSaid(`Reported as issue ${String(number)}.`);
          },
          (e: unknown) => {
            setSaid(`Not reported: ${e instanceof Error ? e.message : String(e)}`);
          },
        );
      }}
    >
      Report
    </Button>
  );
}

/** True when a browser test planted a fault in `part` for this tab (V27, V29): the session
 * setting `arcazar.plant` lists the parts, separated by commas. Always false in a production
 * build, which never reads the setting (B0.13 R27). */
export function planted(part: string): boolean {
  // The build mode is read here, in place, so a production build drops the rest (V22).
  if (import.meta.env.MODE !== "testbuild") return false;
  try {
    return (sessionStorage.getItem("arcazar.plant") ?? "").split(",").includes(part);
  } catch {
    return false;
  }
}

export class PanelBoundary extends Component<Props, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  override componentDidCatch(error: Error): void {
    // The code and the error's kind only: a message may quote what the person typed.
    console.error(`${this.props.code}: ${error.name}`);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (this.props.quiet === true) return null;
    return (
      <Notice role="alert" className="panel-fault" data-fault={this.props.code}>
        <div>
          <p className="panel-note">
            {this.props.message ?? "This part of the panel stopped working."}
          </p>
          {this.props.showError === true && <p className="panel-note">{error.message}</p>}
          <p className="panel-note">Your design is kept, and the rest works on.</p>
        </div>
        <div className="actions">
          <Button
            onClick={() => {
              this.setState({ error: null });
            }}
          >
            Try again
          </Button>
          <Report code={this.props.code} />
        </div>
      </Notice>
    );
  }
}
