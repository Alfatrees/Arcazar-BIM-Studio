/**
 * The Location group of the Site tab (B0.5 T13, R2): search an address, type coordinates, drop
 * the pin, and set north. Each stores the site pin with `site.set_location`. The place chosen in
 * the search is also kept as the project's address (B0.18 R27).
 */
import { TextInput } from "../design/parts.js";
import { Button } from "../design/controls.js";
import { useEffect, useMemo, useState } from "react";
import { formatAngle, formatPlace } from "../format.js";
import { createSearcher, type AddressResult } from "../map/address-search.js";
import { parseCoordinate } from "../map/coordinates.js";
import { addressText } from "./address.js";
import { AddressLine, ApplyButton, Note, Problem, TextBox } from "./parts.js";
import { useSite } from "./site.js";

export function SearchForm() {
  const site = useSite();
  const [text, setText] = useState("");
  const [results, setResults] = useState<AddressResult[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const searcher = useMemo(
    () =>
      createSearcher(
        site.search,
        (r) => {
          setResults(r);
          setProblem(null);
        },
        setProblem,
      ),
    [site.search],
  );
  useEffect(
    () => () => {
      searcher.cancel();
    },
    [searcher],
  );

  const choose = async (r: AddressResult) => {
    setProblem((await site.setLocation(r.place, true)) ?? (await site.setAddress(addressText(r))));
  };
  const enough = text.trim().length >= 3;
  return (
    <div className="site-form">
      <label className="search-box site-search">
        <TextInput
          look="bare"
          type="search"
          aria-label="Search an address"
          placeholder="Street, area or city"
          value={text}
          autoFocus
          onChange={(e) => {
            setText(e.currentTarget.value);
            setResults(null);
            searcher.type(e.currentTarget.value);
          }}
        />
      </label>
      <Problem text={problem} />
      {!enough && <Note>Type at least three letters.</Note>}
      {enough && results === null && problem === null && <Note>Searching…</Note>}
      {enough && results?.length === 0 && (
        <Note>No places found. Try fewer words, or type the coordinates.</Note>
      )}
      {results !== null && results.length > 0 && (
        <ul className="site-results" role="listbox" aria-label="Places found">
          {results.map((r, i) => (
            <li
              key={`${r.label}-${String(i)}`}
              role="option"
              aria-label={r.label}
              aria-description={r.detail === "" ? undefined : r.detail}
              aria-selected={false}
              tabIndex={0}
              className="site-result"
              onClick={() => void choose(r)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void choose(r);
                }
              }}
            >
              <span className="site-result-name">{r.label}</span>
              {r.detail !== "" && <span className="site-result-detail">{r.detail}</span>}
            </li>
          ))}
        </ul>
      )}
      <AddressLine address={site.address} />
      <Note>
        The place chosen sets the site pin and is kept as the project&apos;s address. Search by
        Photon, © OpenStreetMap contributors.
      </Note>
    </div>
  );
}

export function CoordinatesForm() {
  const site = useSite();
  const here = site.info?.location;
  const [lat, setLat] = useState(here === null || here === undefined ? "" : String(here.latitude));
  const [lng, setLng] = useState(here === null || here === undefined ? "" : String(here.longitude));
  const [problem, setProblem] = useState<string | null>(null);

  const apply = async () => {
    const la = await parseCoordinate(site.core, lat, "latitude");
    const lo = await parseCoordinate(site.core, lng, "longitude");
    if ("problem" in la || "problem" in lo) {
      setProblem("problem" in la ? la.problem : "problem" in lo ? lo.problem : null);
      return;
    }
    setProblem(await site.setLocation({ latitude: la.value, longitude: lo.value }, true));
  };
  return (
    <div className="site-form">
      <Note>
        Decimal degrees, such as 26.8467, or degrees, minutes and seconds, such as 26° 50′ 48″ N.
      </Note>
      <TextBox label="Latitude" value={lat} onChange={setLat} wide />
      <TextBox label="Longitude" value={lng} onChange={setLng} wide />
      <Problem text={problem} />
      <div className="actions">
        <Button tone="accent" onClick={() => void apply()}>
          Set the pin
        </Button>
      </div>
    </div>
  );
}

export function PinForm() {
  const here = useSite().info?.location;
  return (
    <div className="site-form">
      <Note>Click the map where the plot is. The pin moves there and is stored.</Note>
      <Note>{here == null ? "No site pin yet." : `The pin is at ${formatPlace(here)}.`}</Note>
    </div>
  );
}

export function NorthForm() {
  const site = useSite();
  const here = site.info?.location;
  const [text, setText] = useState(here == null ? "0" : String(here.north_angle_deg));
  const [problem, setProblem] = useState<string | null>(null);
  if (here == null) {
    return (
      <div className="site-form">
        <Note>Set the site pin first: north is turned about it.</Note>
      </div>
    );
  }
  const apply = async () => {
    const degrees = Number(text.trim());
    if (text.trim() === "" || !Number.isFinite(degrees)) {
      setProblem("Type the angle of north in degrees.");
      return;
    }
    const { north_angle } = await site.core.northAngle({ north_angle_deg: degrees });
    setProblem(await site.setLocation(here, false, north_angle));
  };
  return (
    <div className="site-form">
      <Note>
        The angle from the plan&apos;s up direction to true north, counter-clockwise. Now{" "}
        {formatAngle(here.north_angle_deg)}.
      </Note>
      <TextBox label="North angle" value={text} onChange={setText} unit="°" />
      <Problem text={problem} />
      <ApplyButton ready onApply={() => void apply()} />
    </div>
  );
}
