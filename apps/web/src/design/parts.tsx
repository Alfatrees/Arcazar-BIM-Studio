/**
 * The standard parts every screen is made of (B0.23 R11): plain buttons, typed boxes, choices,
 * tables, lists, messages, questions and empty states. No screen writes its own `<button>`,
 * `<input>`, `<select>`, `<textarea>`, `<table>`, dialog or message: the lint rule
 * `parts/no-raw-control` refuses it. Each part passes on what the page's own element takes.
 */
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "./controls.js";

const classes = (...names: (string | false | undefined)[]) =>
  names.filter((n) => n !== false && n !== undefined && n !== "").join(" ");

/** A button with a look of its own: a face of the view cube, a handle on the plan, a name in a
 * bar. A button with words in a panel is `Button`; a row of a list is `ListItem`. */
export function PlainButton(p: ComponentProps<"button">) {
  return <button type="button" {...p} />;
}

/** A row of a list that opens or chooses something. */
export function ListItem({ className, ...p }: ComponentProps<"button">) {
  return <PlainButton {...p} className={classes("list-item", className)} />;
}

/** `box` fills the width under its label; `row` is the small box at the end of a row; `bare` has
 * no box, for a search box or a cell that draws its own. */
type Look = "box" | "row" | "bare";
const LOOK = { box: "input", row: "field-value", bare: "" } as const;

/** A box for typed text. */
export function TextInput({
  look = "box",
  className,
  ...p
}: ComponentProps<"input"> & { look?: Look }) {
  return <input {...p} className={classes(LOOK[look], className)} />;
}

/** A box for several lines of text. */
export function TextArea({
  look = "box",
  className,
  ...p
}: ComponentProps<"textarea"> & { look?: Look }) {
  return <textarea {...p} className={classes(LOOK[look], className)} />;
}

/** A choice of one from a list. */
export function Select({
  look = "box",
  className,
  ...p
}: ComponentProps<"select"> & { look?: Look }) {
  return <select {...p} className={classes("select", LOOK[look], className)} />;
}

interface CheckboxProps {
  checked: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
  /** The name for assistive technology, where the words stand elsewhere, as in a table. */
  label?: string;
  disabled?: boolean;
  className?: string;
}

/** A tick with its words; the words can be pressed too. */
export function Checkbox({
  checked,
  onChange,
  children,
  label,
  disabled,
  className,
}: CheckboxProps) {
  return (
    <label className={classes("check", className)}>
      <input
        type="checkbox"
        aria-label={label}
        disabled={disabled}
        checked={checked}
        onChange={(e) => {
          onChange(e.currentTarget.checked);
        }}
      />
      {children}
    </label>
  );
}

interface FileButtonProps {
  children: ReactNode;
  /** The name for assistive technology, when it says more than the words shown. */
  label?: string;
  accept: string;
  onFile: (file: File) => void;
}

/** A button that asks for a file. The same file can be given again. */
export function FileButton({ children, label, accept, onFile }: FileButtonProps) {
  return (
    <label className="button tone-chip file-button">
      {children}
      <input
        type="file"
        className="file-input"
        accept={accept}
        aria-label={label}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          if (file !== undefined) onFile(file);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}

/** A label above its box. */
export function FormRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <label className="form-row">
      <span>{label}</span>
      {children}
    </label>
  );
}

/** A table: numbers stand right, the first column left. */
export function Table({ className, ...p }: ComponentProps<"table">) {
  return <table {...p} className={classes("table", className)} />;
}

interface NoticeProps extends ComponentProps<"div"> {
  /** `alert` is read out at once; `status` when the person pauses. */
  role?: "alert" | "status";
  /** `warn` is orange and only for a broken rule or an unverified value. */
  tone?: "plain" | "good" | "warn";
}

/** One message, one look. */
export function Notice({
  role = "status",
  tone = "plain",
  className,
  children,
  ...p
}: NoticeProps) {
  return (
    <div
      {...p}
      role={role}
      className={classes("notice", tone !== "plain" && `is-${tone}`, className)}
    >
      <Icon name="info" />
      <div className="notice-text">{children}</div>
    </div>
  );
}

/** What stands where nothing is yet, and what to do about it. */
export function Empty({ children, ...p }: ComponentProps<"div">) {
  return (
    <div {...p} className="empty">
      {children}
    </div>
  );
}

/** A question that must be answered before the work goes on, asked where the work is. */
export function Question({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="alertdialog" aria-label={label} className="question">
      {children}
    </div>
  );
}

/** A small window over the screen. The caller places it and closes it. */
export function Popup({ label, ...p }: ComponentProps<"div"> & { label: string }) {
  return <div {...p} role="dialog" aria-label={label} />;
}
