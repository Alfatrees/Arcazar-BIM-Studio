/**
 * B0.27 step 2 (R15): an order in English beside the pages of its original. It always says who
 * translated it, and that no person has checked it until one has.
 */
import { useEffect, useRef, useState } from "react";
import "./rules.css";
import { Brand, Button } from "../design/controls.js";
import { Notice } from "../design/parts.js";
import { ServerError, type OrderShown, type ServerClient } from "../state/server.js";
import { day } from "./view.js";

const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The item the address names, such as `#item-7`. */
const asked = () => Number(/^#item-(\d+)$/.exec(location.hash)?.[1] ?? 0);

function Original({
  server,
  order,
  page,
  onPage,
}: {
  server: ServerClient;
  order: OrderShown;
  page: number;
  onPage: (page: number) => void;
}) {
  const [picture, setPicture] = useState<string | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    let live = true;
    server.orderPage(order.id, page).then(
      (blob) => {
        if (!live) return;
        url = URL.createObjectURL(blob);
        setPicture(url);
        setFault(null);
      },
      (e: unknown) => {
        if (live) setFault(words(e));
      },
    );
    return () => {
      live = false;
      if (url !== null) URL.revokeObjectURL(url);
    };
  }, [server, order.id, page]);
  return (
    <>
      <div className="actions">
        <Button
          ready={page > 1}
          onClick={() => {
            onPage(page - 1);
          }}
        >
          Page before
        </Button>
        <span data-order-page>
          Page {page} of {order.page_count}
        </span>
        <Button
          ready={page < order.page_count}
          onClick={() => {
            onPage(page + 1);
          }}
        >
          Next page
        </Button>
      </div>
      {fault !== null && <Notice>{fault}</Notice>}
      {picture !== null && fault === null && (
        <img
          className="order-page"
          src={picture}
          alt={`Page ${String(page)} of the order in ${order.language}`}
        />
      )}
    </>
  );
}

export function Order({
  server,
  id,
  onBack,
  onSignedOut,
}: {
  server: ServerClient;
  id: string;
  onBack: () => void;
  onSignedOut: () => void;
}) {
  const [order, setOrder] = useState<OrderShown | null>(null);
  const [fault, setFault] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const original = useRef<HTMLElement>(null);
  useEffect(() => {
    let live = true;
    server.order(id).then(
      (o) => {
        if (!live) return;
        setOrder(o);
        setPage(o.text?.items.find((i) => i.number === asked())?.pages[0] ?? 1);
      },
      (e: unknown) => {
        if (!live) return;
        if (e instanceof ServerError && e.signedOut) onSignedOut();
        else setFault(words(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, id, onSignedOut]);
  useEffect(() => {
    if (order !== null) document.getElementById(`item-${String(asked())}`)?.scrollIntoView();
  }, [order]);
  const text = order?.text ?? null;
  return (
    <div className="settings" data-page="order">
      <nav className="settings-nav" aria-label="Order">
        <Brand name="Bye-laws" />
        <a
          className="settings-back"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
        >
          Back
        </a>
      </nav>
      <main className="settings-body order-body">
        <h1 className="settings-title">
          {order === null ? "Order" : `Order ${order.order}, ${day(order.date)}`}
        </h1>
        {fault !== null && <Notice>{fault}</Notice>}
        {order !== null && <p className="settings-lead">{order.title}</p>}
        {order !== null && text === null && (
          <Notice data-order-missing>
            The wording of this order is not held on this server. Its title, number and date are.
            {order.url.startsWith("http") && (
              <>
                {" "}
                <a href={order.url} target="_blank" rel="noreferrer noopener">
                  Open the original
                </a>
              </>
            )}
          </Notice>
        )}
        {order !== null && text !== null && (
          <>
            <Notice data-translated>
              Translated by {text.translated_by},{" "}
              {text.checked_by === null
                ? "not checked by a person"
                : `checked by ${text.checked_by}`}
              . Where the two differ, the {order.language} original holds.
            </Notice>
            <div className="order-sides">
              <section aria-label="In English" className="order-text">
                <p>{text.opening}</p>
                {text.items.map((i) => (
                  <article key={i.number} id={`item-${String(i.number)}`} data-item={i.number}>
                    <h2>
                      {i.number}. Clause {i.clause}
                    </h2>
                    <p>
                      <strong>Question.</strong> {i.question}
                    </p>
                    <p>
                      <strong>Answer.</strong> {i.answer}
                    </p>
                    <div className="actions">
                      {i.pages.map((p) => (
                        <Button
                          key={p}
                          tone="quiet"
                          onClick={() => {
                            setPage(p);
                            original.current?.scrollIntoView({ block: "nearest" });
                          }}
                        >
                          Original, page {p}
                        </Button>
                      ))}
                    </div>
                  </article>
                ))}
                <p>{text.closing}</p>
              </section>
              <section
                ref={original}
                aria-label={`Original in ${order.language}`}
                className="order-original"
              >
                <Original server={server} order={order} page={page} onPage={setPage} />
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
