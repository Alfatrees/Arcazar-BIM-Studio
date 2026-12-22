//! The labels of a plan on the screen (B0.21): each item named below it, inside it or beside
//! its side, by the placer of the report's drawings, so that no label shares area with another
//! or with what the screen says is taken. An item whose label has no place becomes a number
//! listed in a key; one with no place even for a number is counted, never drawn over another.

use crate::place::{Bx, Placer, Stand, bounds, room, size};
use crate::{Options, fits_frame, side_place};

/// How far, at most, a name moves down from just below its element, mm: one line of text.
const DROP: u32 = 4;

/// Where an item's label goes.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Place {
    /// Just below the item, which no label covers: an element.
    Below,
    /// Just below the area, or inside it clear of every element: the plot.
    Under,
    /// Inside the area, on an element or not: a room, or the strip of a setback.
    Inside,
    /// Inside the area, clear of every element: the envelope.
    Clear,
    /// At the middle of a side, on the side away from `inward`.
    Side {
        /// The way into the plot from the side, of length 1.
        inward: [f64; 2],
    },
}

/// An item to label: millimetres on the drawing, y up.
#[derive(Debug, Clone, PartialEq)]
pub struct AnnotatedItem {
    /// Whose label it is.
    pub id: String,
    /// Where the label goes.
    pub place: Place,
    /// Its outline, or a side's two ends.
    pub outline: Vec<[f64; 2]>,
    /// Its name; `Options::widths` holds each text's width by the text itself.
    pub name: Option<String>,
    /// Its figures, or nothing.
    pub figure: String,
}

/// A label as placed.
#[derive(Debug, Clone, PartialEq)]
pub struct AnnotatedLabel {
    /// Whose it is.
    pub item: String,
    /// The name, above the figure.
    pub name: Option<String>,
    /// The figures; may be empty.
    pub figure: String,
    /// The number printed in the label's place, when it had no room.
    pub marker: Option<u32>,
    /// The room it has: `[x0, x1, y0, y1]`, mm.
    pub room: [f64; 4],
}

/// A line of the key.
#[derive(Debug, Clone, PartialEq)]
pub struct AnnotatedKey {
    /// The number on the drawing.
    pub marker: u32,
    /// Whose it is.
    pub item: String,
    /// The name.
    pub name: Option<String>,
    /// The figures.
    pub figure: String,
}

/// The labels of a view.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Annotated {
    /// The labels, in the order they were placed.
    pub labels: Vec<AnnotatedLabel>,
    /// The labels that stand as numbers.
    pub key: Vec<AnnotatedKey>,
    /// The items in view with no place even for a number.
    pub left_out: u32,
}

/// Labels `items`, in their order, in a view `frame` mm wide and high. No label crosses a line
/// of `lines` (every line drawn but the elements' own) or an element's outline, or shares area
/// with a box of `taken` (`[x0, x1, y0, y1]`).
/// An item whose label would stand outside the view has none.
#[must_use]
pub fn annotate(
    items: &[AnnotatedItem],
    lines: &[[[f64; 2]; 2]],
    taken: &[[f64; 4]],
    frame: [f64; 2],
    options: &Options,
) -> Annotated {
    let mut place = Placer::new(options, frame);
    // A number grows with the text; it is 2 mm a digit at the report's 4 mm a line.
    place.digit = options.line_mm / 2.0;
    // On the screen a name stands just below its element or gives way to a number.
    place.drop = DROP;
    for l in lines {
        place.edge(l[0], l[1]);
    }
    for i in items.iter().filter(|i| i.place == Place::Below) {
        place.outlined(&i.outline);
    }
    for t in taken {
        place.taken(*t);
    }
    let mut out = Annotated::default();
    for i in items {
        let b = bounds(&i.outline);
        let name = i.name.as_deref();
        if (name.is_none() && i.figure.is_empty()) || !seen(b, frame, i.place) {
            continue;
        }
        let put = match i.place {
            Place::Below => place.below(b, name, &i.figure),
            Place::Under => {
                place.below(b, name, &i.figure) || place.within(&i.outline, false, name, &i.figure)
            }
            Place::Inside => place.within(&i.outline, true, name, &i.figure),
            Place::Clear => place.within(&i.outline, false, name, &i.figure),
            Place::Side { inward } => side(&mut place, i, inward, frame, options),
        };
        // A number stands for an item seen whole; one partly out of view gets its label when
        // it is moved into view. Where elements touch, it stands on its own element.
        let whole = matches!(i.place, Place::Side { .. }) || fits_frame(b, frame);
        let stands: &[Stand] = match i.place {
            _ if put || !whole => &[],
            Place::Inside => &[Stand::Inside],
            Place::Below => &[Stand::Near, Stand::Own],
            _ => &[Stand::Near],
        };
        let marked = stands
            .iter()
            .any(|s| place.mark_clear(&i.outline, *s, name, &i.figure));
        if !put && !marked {
            out.left_out += u32::from(whole);
            continue;
        }
        let Some((label, room)) = place.last() else {
            continue;
        };
        if let Some(marker) = label.marker {
            out.key.push(AnnotatedKey {
                marker,
                item: i.id.clone(),
                name: i.name.clone(),
                figure: i.figure.clone(),
            });
        }
        out.labels.push(AnnotatedLabel {
            item: i.id.clone(),
            name: i.name.clone(),
            figure: i.figure.clone(),
            marker: label.marker,
            room,
        });
    }
    out
}

/// True when the place an item's label belongs in is in view.
fn seen(b: Bx, frame: [f64; 2], place: Place) -> bool {
    let across = b[1] > 0.0 && b[0] < frame[0];
    match place {
        Place::Below | Place::Under => {
            let middle = (b[0] + b[1]) / 2.0;
            (0.0..=frame[0]).contains(&middle) && b[2] > 0.0 && b[2] < frame[1]
        }
        Place::Side { .. } => {
            let at = [(b[0] + b[1]) / 2.0, (b[2] + b[3]) / 2.0];
            (0.0..=frame[0]).contains(&at[0]) && (0.0..=frame[1]).contains(&at[1])
        }
        _ => across && b[3] > 0.0 && b[2] < frame[1],
    }
}

/// A side's figure at its middle, reading away from the plot, a millimetre further out at a
/// time; then the same just inside.
fn side(
    place: &mut Placer<'_>,
    item: &AnnotatedItem,
    inward: [f64; 2],
    frame: [f64; 2],
    o: &Options,
) -> bool {
    let [a, b] = item.outline.as_slice() else {
        return false;
    };
    let mid = [(a[0] + b[0]) / 2.0, (a[1] + b[1]) / 2.0];
    let (w, lines) = size(o, item.name.as_deref(), &item.figure, None);
    let fits = |at, align| room(at, align, w, lines, o.line_mm);
    for normal in [[-inward[0], -inward[1]], inward] {
        for extra in 0..=8 {
            let (at, align) = side_place(mid, normal, f64::from(extra), &fits);
            if fits_frame(fits(at, align), frame)
                && place.put(at, align, item.name.as_deref(), &item.figure)
            {
                return true;
            }
        }
    }
    false
}
