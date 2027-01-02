/** Settings, the part "This computer" (B1.22 R34): where the person's work stands. */
import { useEffect, useState } from "react";
import { theShell } from "../auth/shell.js";
import { Button } from "../design/controls.js";
import { Notice, Table } from "../design/parts.js";
import type { ServerClient, ThisComputerInfo } from "../state/server.js";

/** A size in words: whole megabytes, or gigabytes with one decimal. */
export const sizeWords = (bytes: number) =>
  bytes < 1e9
    ? `${String(Math.max(1, Math.round(bytes / 1e6)))} MB`
    : `${(bytes / 1e9).toFixed(1)} GB`;

export function ThisComputer({ server }: { server: ServerClient | undefined }) {
  const [told, setTold] = useState<ThisComputerInfo | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const say = (e: unknown) => {
    setFault(e instanceof Error ? e.message : String(e));
  };
  useEffect(() => {
    server?.computer().then(setTold, say);
  }, [server]);
  const show = (which: "data" | "logs") => {
    setFault(null);
    theShell()?.showFolder(which).catch(say);
  };
  return (
    <>
      <h1 className="settings-title">This computer</h1>
      <p className="settings-lead">Everything you make stays in one folder on this computer.</p>
      <section className="settings-card" aria-label="Where your work stands">
        {told !== null && (
          <Table>
            <tbody>
              {[
                ["Folder of your projects", told.folder],
                ["It holds", sizeWords(told.bytes)],
                ["Free on its disk", sizeWords(told.free)],
                ["Version", told.version ?? "From the sources"],
                ["Address in this computer", told.address],
              ].map(([name, value]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        {fault !== null && <Notice>{fault}</Notice>}
        <div className="ai-row">
          <Button
            tone="chip"
            onClick={() => {
              show("data");
            }}
          >
            Show the folder
          </Button>
          <Button
            tone="chip"
            onClick={() => {
              show("logs");
            }}
          >
            Show the log
          </Button>
        </div>
      </section>
    </>
  );
}
