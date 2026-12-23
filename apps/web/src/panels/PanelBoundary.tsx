/**
 * B0.11 D1 and D2 (D-097, D-098): a part of a panel in its own error boundary. If it fails, it
 * shows its message, with the error where asked, and Report; the rest of the screen goes on.
 * Report arrives with B0.9 (issues).
 */
import { Notice } from "../design/parts.js";
import { Component, type ReactNode } from "react";
import { Button } from "../design/controls.js";

interface Props {
  /** The module's error code, such as `web.properties.failed`. */
  code: string;
  /** What the person reads; "This part of the panel stopped working." unless given. */
  message?: string;
  /** Show the error's own words under the message. */
  showError?: boolean;
  children: ReactNode;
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
    return (
      <Notice role="alert" className="panel-fault" data-fault={this.props.code}>
        <div>
          <p className="panel-note">
            {this.props.message ?? "This part of the panel stopped working."}
          </p>
          {this.props.showError === true && <p className="panel-note">{error.message}</p>}
        </div>
        {/* Reporting a fault arrives with the issues of B0.9 (D-097 item 7). */}
        <Button later="B0.9">Report</Button>
      </Notice>
    );
  }
}
