/**
 * B0.11 D1 (D-097): a part of a panel in its own error boundary. If it fails, it shows its
 * message with Report, and the rest of the panel goes on. Report arrives with B0.9 (issues).
 */
import { Component, type ReactNode } from "react";
import { Button } from "../design/controls.js";

interface Props {
  /** The module's error code, such as `web.properties.failed`. */
  code: string;
  children: ReactNode;
}

export class PanelBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: Error): void {
    // The code and the error's kind only: a message may quote what the person typed.
    console.error(`${this.props.code}: ${error.name}`);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="panel-fault" data-fault={this.props.code}>
        <p className="panel-note">This part of the panel stopped working.</p>
        {/* Reporting a fault arrives with the issues of B0.9 (D-097 item 7). */}
        <Button later="B0.9">Report</Button>
      </div>
    );
  }
}
