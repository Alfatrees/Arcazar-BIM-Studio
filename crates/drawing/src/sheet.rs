//! Text that belongs to the drawing (B0.24 R26, R27, R29): it has a height on the sheet, so a
//! place found for it holds at every zoom and on every screen. Millimetres on the sheet, y up.
//! No label shares area with another, crosses a line it is given, or lies over an element that is
//! not its own. One that does not fit its room is broken into lines, then written at the next
//! smaller height, then without its figures, and then becomes a number listed in the key.

use geom2d::math;

use crate::annotate::Place;
use crate::place::{Bx, bounds, crosses, grid, middle_in, overlap};

/// From one line of a label to the next, in text heights: a type of 1.4 text heights, set at
/// one and a quarter.
const PITCH: f64 = 1.75;
/// Room kept free around a label's letters, in text heights.
const PAD: f64 = 0.35;
/// Between a label and a drawn line, or an element it names from outside, in text heights.
const GAP: f64 = 0.35;
/// How far a label moves away from its first place outside its item, in text heights.
const AWAY: u32 = 8;
/// The most places tried inside one area.
const PLACES: f64 = 1_500.0;
/// A name is broken into at most so many lines.
const LINES: usize = 4;
/// A name of more words is written on one line: the ways to break it are too many to try.
const WORDS: usize = 12;
/// The most places tried to each side along an item.
const STEPS: f64 = 40.0;
/// Between the name and the figures on one line, in text heights.
const APART: f64 = 0.9;

/// An item to label.
#[derive(Debug, Clone, PartialEq)]
pub struct SheetItem {
    /// Whose label it is.
    pub id: String,
    /// Where it goes. Beside a [`Place::Side`] the label stands on one line along the side.
    pub place: Place,
    /// Its outline, or a side's two ends.
    pub outline: Vec<[f64; 2]>,
    /// Its name as drawn.
    pub name: Option<String>,
    /// Its figures, a line each.
    pub figures: Vec<String>,
}

/// A label as placed.
#[derive(Debug, Clone, PartialEq)]
pub struct SheetLabel {
    /// Whose it is.
    pub item: String,
    /// The lines of its name.
    pub name: Vec<String>,
    /// The lines of its figures.
    pub figures: Vec<String>,
    /// The number that stands in its place, when it had no room.
    pub marker: Option<u32>,
    /// The height of its capitals.
    pub height: f64,
    /// Its middle.
    pub at: [f64; 2],
    /// Its box along its lines and across them, with the space around the letters.
    pub size: [f64; 2],
    /// The way its lines run, radians counter-clockwise from the x axis: above −90 and at most
    /// 90 degrees, so no label is upside down.
    pub angle: f64,
}

/// What [`letter`] gives.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Lettered {
    /// The labels. Those with a number are listed in the key, in the order of the numbers.
    pub labels: Vec<SheetLabel>,
    /// How many items had no room even for a number.
    pub left_out: u32,
}

/// The text a label is set in: how wide each text is in names and in figures, for letters
/// whose capitals are 1 high, and the heights it may be written at, the first one wanted first.
pub struct Type<'a> {
    /// The width of a word of a name.
    pub name: &'a dyn Fn(&str) -> f64,
    /// The width of a line of figures.
    pub figure: &'a dyn Fn(&str) -> f64,
    /// The heights, mm.
    pub heights: &'a [f64],
}

/// A box that may be turned.
#[derive(Debug, Clone, Copy)]
struct Quad {
    at: [f64; 2],
    half: [f64; 2],
    /// Cosine and sine of its angle.
    turn: [f64; 2],
}

impl Quad {
    /// A point as the box sees it: from its middle, along its own axes.
    fn local(&self, p: [f64; 2]) -> [f64; 2] {
        let (x, y) = (p[0] - self.at[0], p[1] - self.at[1]);
        let [c, s] = self.turn;
        [x * c + y * s, y * c - x * s]
    }

    fn own(&self, more: f64) -> Bx {
        let [w, h] = self.half;
        [-w - more, w + more, -h - more, h + more]
    }

    fn corners(&self) -> [[f64; 2]; 4] {
        let [c, s] = self.turn;
        [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]].map(|[i, j]| {
            let (x, y) = (i * self.half[0], j * self.half[1]);
            [self.at[0] + x * c - y * s, self.at[1] + x * s + y * c]
        })
    }

    fn around(&self) -> Bx {
        bounds(&self.corners())
    }

    /// True when they share area: no axis of either separates them.
    fn meets(&self, o: &Self) -> bool {
        overlap(self.own(0.0), bounds(&o.corners().map(|p| self.local(p))))
            && overlap(o.own(0.0), bounds(&self.corners().map(|p| o.local(p))))
    }

    /// True when the segment comes nearer than `gap`.
    fn crossed(&self, l: &[[f64; 2]; 2], gap: f64) -> bool {
        crosses(self.own(gap), self.local(l[0]), self.local(l[1]))
    }
}

/// An element: its box and its outline, each side of which is also a drawn line.
struct Solid<'a> {
    around: Bx,
    ring: &'a [[f64; 2]],
}

/// A label's lines at one height.
struct Block {
    name: Vec<String>,
    figures: Vec<String>,
    height: f64,
    size: [f64; 2],
}

struct Sheet<'a> {
    lines: Vec<[[f64; 2]; 2]>,
    solids: Vec<Solid<'a>>,
    put: Vec<Quad>,
}

/// What is near an item: looked up once, not at each place tried.
struct Near<'a> {
    lines: Vec<[[f64; 2]; 2]>,
    solids: Vec<&'a Solid<'a>>,
    put: Vec<Quad>,
}

impl Near<'_> {
    /// Of these, what is near a smaller region.
    fn near(&self, region: Bx) -> Self {
        Self {
            lines: self
                .lines
                .iter()
                .filter(|l| crosses(region, l[0], l[1]))
                .copied()
                .collect(),
            solids: self
                .solids
                .iter()
                .filter(|s| overlap(region, s.around))
                .copied()
                .collect(),
            put: self
                .put
                .iter()
                .filter(|q| overlap(region, q.around()))
                .copied()
                .collect(),
        }
    }

    /// True when `q` is clear of every label, line and element, but for the element `on`.
    fn clear(&self, q: &Quad, gap: f64, on_elements: bool, on: Option<&[[f64; 2]]>) -> bool {
        !self.put.iter().any(|o| q.meets(o))
            && !self.lines.iter().any(|l| q.crossed(l, gap))
            && (on_elements
                || !self
                    .solids
                    .iter()
                    .any(|s| on != Some(s.ring) && inside(s.ring, s.around, q.at)))
    }
}

/// True when `p` lies inside the ring, whose box is `around`.
fn inside(ring: &[[f64; 2]], around: Bx, p: [f64; 2]) -> bool {
    let at = [p[0], p[0], p[1], p[1]];
    p[0] > around[0]
        && p[0] < around[1]
        && p[1] > around[2]
        && p[1] < around[3]
        && middle_in(ring, at)
}

impl Sheet<'_> {
    fn near(&self, region: Bx) -> Near<'_> {
        Near {
            lines: self
                .lines
                .iter()
                .filter(|l| crosses(region, l[0], l[1]))
                .copied()
                .collect(),
            solids: self
                .solids
                .iter()
                .filter(|s| overlap(region, s.around))
                .collect(),
            put: self
                .put
                .iter()
                .filter(|q| overlap(region, q.around()))
                .copied()
                .collect(),
        }
    }
}

/// `words` on `n` lines, in their order, the widest line as narrow as it can be.
fn broken(words: &[&str], n: usize, width: &dyn Fn(&str) -> f64) -> Vec<String> {
    if n <= 1 || words.len() <= 1 {
        return vec![words.join(" ")];
    }
    let mut best: Option<(f64, Vec<String>)> = None;
    for first in 1..=words.len() + 1 - n.min(words.len()) {
        let head = words[..first].join(" ");
        let mut lines = broken(&words[first..], n - 1, width);
        let widest = lines.iter().map(|l| width(l)).fold(width(&head), f64::max);
        if best
            .as_ref()
            .is_none_or(|(w, _)| widest < *w - geom2d::tolerance::LENGTH)
        {
            lines.insert(0, head);
            best = Some((widest, lines));
        }
    }
    best.map_or_else(|| vec![words.join(" ")], |(_, lines)| lines)
}

/// The ways to write an item, the one wanted most first.
fn blocks(item: &SheetItem, t: &Type<'_>) -> Vec<Block> {
    let name = item.name.as_deref().filter(|n| !n.trim().is_empty());
    // A word counts with its spaces, so a line is as wide as its words.
    let wide = |l: &str| {
        let words: Vec<&str> = l.split_whitespace().collect();
        #[allow(clippy::cast_precision_loss)]
        let spaces = words.len().saturating_sub(1) as f64 * 0.4;
        words.iter().map(|w| (t.name)(w)).sum::<f64>() + spaces
    };
    let words: Vec<&str> = name.unwrap_or("").split_whitespace().collect();
    let names: Vec<Vec<String>> = if words.is_empty() {
        vec![Vec::new()]
    } else {
        let one = matches!(item.place, Place::Side { .. }) || words.len() > WORDS;
        let most = if one { 1 } else { words.len().min(LINES) };
        (1..=most).map(|n| broken(&words, n, &wide)).collect()
    };
    let mut out = Vec::new();
    for with in [true, false] {
        if !with && (item.figures.is_empty() || words.is_empty()) {
            continue;
        }
        let figures = if with { &item.figures[..] } else { &[] };
        for height in t.heights {
            for name in &names {
                let widths = name
                    .iter()
                    .map(|l| wide(l))
                    .chain(figures.iter().map(|f| (t.figure)(f)));
                let (w, n) = if matches!(item.place, Place::Side { .. }) {
                    let parts: Vec<f64> = widths.collect();
                    #[allow(clippy::cast_precision_loss)]
                    let gaps = parts.len().saturating_sub(1) as f64 * APART;
                    (parts.iter().sum::<f64>() + gaps, 1)
                } else {
                    (widths.fold(0.0, f64::max), name.len() + figures.len())
                };
                out.push(Block {
                    name: name.clone(),
                    figures: figures.to_vec(),
                    height: *height,
                    size: boxed(w, n, *height),
                });
            }
        }
    }
    out
}

/// The box of `n` lines `w` wide, for letters 1 high, at `height`.
fn boxed(w: f64, n: usize, height: f64) -> [f64; 2] {
    #[allow(clippy::cast_precision_loss)]
    let lines = n.max(1) as f64;
    [
        (w + 2.0 * PAD) * height,
        ((lines - 1.0) * PITCH + 1.0 + 2.0 * PAD) * height,
    ]
}

/// The first clear place for a box of `size`, with text `height` high.
fn find(all: &Near<'_>, item: &SheetItem, size: [f64; 2], height: f64) -> Option<Quad> {
    let gap = GAP * height;
    let flat = |at: [f64; 2]| Quad {
        at,
        half: [size[0] / 2.0, size[1] / 2.0],
        turn: [1.0, 0.0],
    };
    let b = bounds(&item.outline);
    match item.place {
        Place::Side { inward } => along(all, item, inward, size, height),
        Place::Inside | Place::Clear => within(all, item, size, item.place == Place::Inside),
        Place::Below | Place::Under => {
            let reach = f64::max(b[1] - b[0], size[0]) / 2.0;
            let side = reach + size[0] / 2.0 + gap;
            let deep = 2.0 * gap + f64::from(AWAY) * height + size[1];
            let middle = f64::midpoint(b[0], b[1]);
            let near = all.near([middle - side, middle + side, b[2] - deep, b[2]]);
            let mut tries = Vec::new();
            // A wide item is tried at wider steps, not at more of them.
            let along = height.max(reach / STEPS);
            for down in 0..=AWAY {
                let mut step = 0.0;
                while step <= reach {
                    for side in [step, -step] {
                        tries.push((step + 2.0 * f64::from(down) * height, down, side));
                    }
                    step += along;
                }
            }
            // The nearest first; on a tie the higher, then the right.
            tries.sort_by(|a, b| {
                a.0.total_cmp(&b.0)
                    .then(a.1.cmp(&b.1))
                    .then(b.2.total_cmp(&a.2))
            });
            tries
                .into_iter()
                .map(|(_, down, side)| {
                    let y = b[2] - 1.01 * gap - f64::from(down) * height - size[1] / 2.0;
                    flat([middle + side, y])
                })
                .find(|q| near.clear(q, gap, false, None))
                .or_else(|| {
                    (item.place == Place::Under)
                        .then(|| within(all, item, size, false))
                        .flatten()
                })
        }
    }
}

/// Inside the item's outline, as near its middle as is clear.
fn within(near: &Near<'_>, item: &SheetItem, size: [f64; 2], on_elements: bool) -> Option<Quad> {
    let b = bounds(&item.outline);
    let half = [size[0] / 2.0, size[1] / 2.0];
    let region = [
        b[0] + half[0],
        b[1] - half[0],
        b[2] + half[1],
        b[3] - half[1],
    ];
    if region[0] > region[1] || region[2] > region[3] {
        return None;
    }
    let near = near.near(b);
    let n = item.outline.len();
    let fits = |at: [f64; 2]| {
        let q = Quad {
            at,
            half,
            turn: [1.0, 0.0],
        };
        let own = |k: usize| [item.outline[k], item.outline[(k + 1) % n]];
        (inside(&item.outline, b, at)
            && !(0..n).any(|k| q.crossed(&own(k), 0.0))
            && near.clear(&q, 0.0, on_elements, None))
        .then_some(q)
    };
    let middle = [f64::midpoint(b[0], b[1]), f64::midpoint(b[2], b[3])];
    // A long and thin area is searched about its middle, so the places stay as few there too.
    let step = math::sqrt((region[1] - region[0]) * (region[3] - region[2]) / PLACES).max(1.0);
    let far = step * PLACES / 2.0;
    let region = [
        region[0].max(middle[0] - far),
        region[1].min(middle[0] + far),
        region[2].max(middle[1] - far),
        region[3].min(middle[1] + far),
    ];
    fits(middle).or_else(|| {
        grid(region, middle, PLACES, true)
            .into_iter()
            .find_map(fits)
    })
}

/// Along a side, on its outside: at its middle, or moved along it and away from it.
fn along(
    near: &Near<'_>,
    item: &SheetItem,
    inward: [f64; 2],
    size: [f64; 2],
    height: f64,
) -> Option<Quad> {
    let [a, b] = item.outline.as_slice() else {
        return None;
    };
    let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
    let long = math::norm(geom2d::Point2 { x: dx, y: dy });
    if long <= geom2d::tolerance::LENGTH {
        return None;
    }
    let (mut c, mut s) = (dx / long, dy / long);
    // Read from the left to the right, and an upright one from below.
    if c < -geom2d::tolerance::ANGLE || (c.abs() <= geom2d::tolerance::ANGLE && s < 0.0) {
        (c, s) = (-c, -s);
    }
    let gap = GAP * height;
    let middle = [f64::midpoint(a[0], b[0]), f64::midpoint(a[1], b[1])];
    let slack = ((long - size[0]) / 2.0).max(0.0);
    let steps = (slack / height).min(STEPS).floor();
    for out in 0..=AWAY {
        let off = 1.01 * gap + size[1] / 2.0 + f64::from(out) * height;
        let mut step = 0.0;
        while step <= steps {
            for side in [step, -step] {
                let t = side * height;
                let q = Quad {
                    at: [
                        middle[0] + t * c - off * inward[0],
                        middle[1] + t * s - off * inward[1],
                    ],
                    half: [size[0] / 2.0, size[1] / 2.0],
                    turn: [c, s],
                };
                if near.clear(&q, gap, false, None) {
                    return Some(q);
                }
            }
            step += 1.0;
        }
    }
    None
}

/// A number for the item: inside it, near it, or along it.
fn numbered(near: &Near<'_>, item: &SheetItem, w: f64, height: f64) -> Option<Quad> {
    let size = boxed(w, 1, height);
    find(near, item, size, height).or_else(|| {
        // An element shut in by its neighbours carries its number itself.
        let b = bounds(&item.outline);
        let q = Quad {
            at: [f64::midpoint(b[0], b[1]), f64::midpoint(b[2], b[3])],
            half: [size[0] / 2.0, size[1] / 2.0],
            turn: [1.0, 0.0],
        };
        (item.place == Place::Below
            && inside(&item.outline, b, q.at)
            && near.clear(&q, 0.0, false, Some(&item.outline)))
        .then_some(q)
    })
}

/// Writes the labels of `items`, in their order. `lines` are the lines drawn besides the
/// elements' own, and `taken` are places no label may cover: a middle and a radius each.
#[must_use]
pub fn letter(
    items: &[SheetItem],
    lines: &[[[f64; 2]; 2]],
    taken: &[([f64; 2], f64)],
    text: &Type<'_>,
) -> Lettered {
    let mut sheet = Sheet {
        lines: lines.to_vec(),
        solids: Vec::new(),
        put: taken
            .iter()
            .map(|(at, r)| Quad {
                at: *at,
                half: [*r, *r],
                turn: [1.0, 0.0],
            })
            .collect(),
    };
    for i in items.iter().filter(|i| i.place == Place::Below) {
        let n = i.outline.len();
        sheet
            .lines
            .extend((0..n).map(|k| [i.outline[k], i.outline[(k + 1) % n]]));
        sheet.solids.push(Solid {
            around: bounds(&i.outline),
            ring: &i.outline,
        });
    }
    let mut out = Lettered::default();
    let mut next = 1;
    for i in items {
        let ways = blocks(i, text);
        if ways
            .iter()
            .all(|b| b.name.is_empty() && b.figures.is_empty())
        {
            continue;
        }
        // What is near is looked up once: as far as the largest way to write it can reach.
        let digits = (text.name)(&next.to_string());
        let most = ways
            .iter()
            .map(|b| b.size)
            .chain(text.heights.iter().map(|h| boxed(digits, 1, *h)))
            .fold(0.0, |m, size| f64::max(m, size[0] + size[1]))
            + text.heights.iter().copied().fold(0.0, f64::max) * f64::from(AWAY + 2);
        let own = bounds(&i.outline);
        let near = sheet.near([own[0] - most, own[1] + most, own[2] - most, own[3] + most]);
        let put = ways
            .into_iter()
            .find_map(|b| find(&near, i, b.size, b.height).map(|q| (q, b, None)))
            .or_else(|| {
                text.heights.iter().find_map(|h| {
                    numbered(&near, i, digits, *h).map(|q| {
                        let b = Block {
                            name: i.name.iter().cloned().collect(),
                            figures: i.figures.clone(),
                            height: *h,
                            size: [2.0 * q.half[0], 2.0 * q.half[1]],
                        };
                        (q, b, Some(next))
                    })
                })
            });
        let Some((q, b, marker)) = put else {
            out.left_out += 1;
            continue;
        };
        next += u32::from(marker.is_some());
        sheet.put.push(q);
        out.labels.push(SheetLabel {
            item: i.id.clone(),
            name: b.name,
            figures: b.figures,
            marker,
            height: b.height,
            at: q.at,
            size: b.size,
            angle: math::atan2(q.turn[1], q.turn[0]),
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every letter is 0.8 wide.
    #[allow(clippy::cast_precision_loss)]
    fn w(s: &str) -> f64 {
        s.chars().count() as f64 * 0.8
    }

    fn write(items: &[SheetItem], lines: &[[[f64; 2]; 2]], heights: &[f64]) -> Lettered {
        let t = Type {
            name: &w,
            figure: &w,
            heights,
        };
        letter(items, lines, &[], &t)
    }

    fn room(id: &str, b: Bx, name: &str, figures: &[&str]) -> SheetItem {
        SheetItem {
            id: id.into(),
            place: Place::Inside,
            outline: vec![[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]],
            name: Some(name.into()),
            figures: figures.iter().map(ToString::to_string).collect(),
        }
    }

    // At 2.5 mm, "MASTER BEDROOM" is 6 + 7 letters and a space: (13 × 0.8 + 0.4 + 0.7) × 2.5
    // = 28.75 mm wide on one line, and on two (7 × 0.8 + 0.7) × 2.5 = 15.75 mm. One line is
    // 4.25 mm high, two 8.625, three 13.
    #[test]
    fn a_name_is_broken_then_smaller_then_alone_and_then_a_number() {
        let of = |b: Bx, heights: &[f64]| {
            let l = write(
                &[room("a", b, "MASTER BEDROOM", &["4.00 m × 4.00 m"])],
                &[],
                heights,
            );
            assert_eq!(l.left_out, 0, "{b:?}");
            l.labels[0].clone()
        };
        // The figure is 15 letters: (12 + 0.7) × 2.5 = 31.75 mm.
        let whole = of([0.0, 40.0, 0.0, 40.0], &[2.5]);
        assert_eq!(whole.name, ["MASTER BEDROOM"]);
        assert_eq!(whole.at, [20.0, 20.0]);
        // At 3.5 mm the name is 40.25 mm on one line and 22.05 on two; the figure is 44.45.
        let smaller = of([0.0, 40.0, 0.0, 40.0], &[3.5, 2.5]);
        assert!((smaller.height - 2.5).abs() < 1e-9);
        let t = Type {
            name: &w,
            figure: &w,
            heights: &[3.5, 2.5],
        };
        let mut plain = room("a", [0.0, 30.0, 0.0, 40.0], "MASTER BEDROOM", &[]);
        let broken = letter(&[plain.clone()], &[], &[], &t).labels[0].clone();
        assert_eq!(broken.name, ["MASTER", "BEDROOM"]);
        assert!((broken.height - 3.5).abs() < 1e-9, "broken before smaller");
        plain.figures = vec!["4.00 m × 4.00 m".into()];
        let alone = letter(&[plain], &[], &[], &t).labels[0].clone();
        assert_eq!((alone.name.len(), alone.figures.len()), (2, 0));
        let number = of([0.0, 12.0, 0.0, 12.0], &[2.5]);
        assert_eq!(number.marker, Some(1));
        assert_eq!(number.name, ["MASTER BEDROOM"], "the key has it whole");
        let none = write(&[room("a", [0.0, 2.0, 0.0, 2.0], "WC", &[])], &[], &[2.5]);
        assert_eq!((none.labels.len(), none.left_out), (0, 1));
    }

    /// Every label is clear of every other, and of every line and element but its own.
    fn sound(items: &[SheetItem], l: &Lettered) {
        let of = |l: &SheetLabel| Quad {
            at: l.at,
            half: [l.size[0] / 2.0, l.size[1] / 2.0],
            turn: [math::cos(l.angle), math::sin(l.angle)],
        };
        for (n, a) in l.labels.iter().enumerate() {
            for b in &l.labels[n + 1..] {
                assert!(!of(a).meets(&of(b)), "{} over {}", a.item, b.item);
            }
            for e in items.iter().filter(|e| e.place == Place::Below) {
                for k in 0..e.outline.len() {
                    let side = [e.outline[k], e.outline[(k + 1) % e.outline.len()]];
                    assert!(!of(a).crossed(&side, 0.0), "{} on {}", a.item, e.id);
                }
                let over = inside(&e.outline, bounds(&e.outline), a.at);
                assert!(!over || a.item == e.id, "{} over {}", a.item, e.id);
            }
        }
    }

    #[test]
    fn numbers_of_shut_in_elements_never_meet() {
        // Six elements narrower than a number, side by side, with a podium beneath them.
        for gap in [0.0, 0.6, 3.0] {
            let mut items: Vec<SheetItem> = (0..6)
                .map(|k| {
                    let x = f64::from(k) * (3.0 + gap);
                    SheetItem {
                        place: Place::Below,
                        ..room(&format!("e{k}"), [x, x + 3.0, 0.0, 20.0], "TOWER", &[])
                    }
                })
                .collect();
            items.push(SheetItem {
                place: Place::Below,
                ..room("podium", [-40.0, 60.0, -40.0, 0.0], "PODIUM", &[])
            });
            sound(&items, &write(&items, &[], &[2.5]));
        }
    }

    #[test]
    fn a_very_long_name_and_a_very_wide_element_are_answered_at_once() {
        let name = "WORD ".repeat(20_000);
        let wide = SheetItem {
            place: Place::Below,
            ..room("wide", [0.0, 1e12, 0.0, 10.0], "HALL", &[])
        };
        let l = write(
            &[room("long", [0.0, 50.0, 20.0, 70.0], &name, &[]), wide],
            &[],
            &[2.5],
        );
        assert_eq!(l.labels.len(), 2);
        assert_eq!(l.labels[0].marker, Some(1));
    }

    #[test]
    fn no_label_meets_another_or_a_line_on_a_full_sheet() {
        // 100 elements of 30 × 20 mm, 6 mm apart, each named below itself, at two heights.
        let items: Vec<SheetItem> = (0..100)
            .map(|k| {
                let (x, y) = (f64::from(k % 10) * 36.0, f64::from(k / 10) * 26.0);
                SheetItem {
                    place: Place::Below,
                    ..room(
                        &format!("e{k}"),
                        [x, x + 30.0, y, y + 20.0],
                        "TOWER ONE EAST",
                        &["600.00 m²"],
                    )
                }
            })
            .collect();
        let l = write(&items, &[[[-10.0, 23.0], [400.0, 23.0]]], &[3.5, 2.5]);
        assert_eq!(l.labels.len() + l.left_out as usize, 100);
        assert_eq!(l.left_out, 0);
        let quads: Vec<Quad> = l
            .labels
            .iter()
            .map(|l| Quad {
                at: l.at,
                half: [l.size[0] / 2.0, l.size[1] / 2.0],
                turn: [math::cos(l.angle), math::sin(l.angle)],
            })
            .collect();
        for (i, a) in quads.iter().enumerate() {
            assert!(!a.crossed(&[[-10.0, 23.0], [400.0, 23.0]], 0.0), "{i}");
            assert!(quads[i + 1..].iter().all(|b| !a.meets(b)), "{i}");
        }
        sound(&items, &l);
        let numbers: Vec<u32> = l.labels.iter().filter_map(|l| l.marker).collect();
        assert!(numbers.iter().zip(1..).all(|(a, b)| *a == b), "{numbers:?}");
    }

    #[test]
    fn v19_a_side_is_named_along_itself_outside_and_never_upside_down() {
        let five = [
            [0.0, 0.0],
            [200.0, -20.0],
            [260.0, 120.0],
            [120.0, 220.0],
            [-30.0, 130.0],
        ];
        for turn in 0..24 {
            let a = f64::from(turn) * math::TAU / 24.0;
            let (c, s) = (math::cos(a), math::sin(a));
            let ring = five.map(|[x, y]| [x * c - y * s, x * s + y * c]);
            let sides: Vec<[[f64; 2]; 2]> = (0..5).map(|k| [ring[k], ring[(k + 1) % 5]]).collect();
            let items: Vec<SheetItem> = sides
                .iter()
                .enumerate()
                .map(|(k, [p, q])| {
                    let (dx, dy) = (q[0] - p[0], q[1] - p[1]);
                    let l = math::sqrt(dx * dx + dy * dy);
                    SheetItem {
                        id: format!("plot.edge.{}", k + 1),
                        place: Place::Side {
                            inward: [-dy / l, dx / l],
                        },
                        outline: vec![*p, *q],
                        name: Some((k + 1).to_string()),
                        figures: vec!["12.50 m".into()],
                    }
                })
                .collect();
            let l = write(&items, &sides, &[2.5]);
            assert_eq!(l.labels.len(), 5, "turned {turn}");
            for (label, [p, q]) in l.labels.iter().zip(&sides) {
                assert_eq!(label.marker, None);
                let side = math::atan2(q[1] - p[1], q[0] - p[0]);
                assert!(math::sin(label.angle - side).abs() < 1e-9, "along its side");
                assert!(math::cos(label.angle) > -1e-9, "not upside down");
                let q = Quad {
                    at: label.at,
                    half: [label.size[0] / 2.0, label.size[1] / 2.0],
                    turn: [math::cos(label.angle), math::sin(label.angle)],
                };
                let within = |p| inside(&ring, bounds(&ring), p);
                assert!(!q.corners().into_iter().any(within), "outside");
            }
        }
    }

    #[test]
    fn an_upright_side_reads_from_below_whichever_way_it_was_drawn() {
        for (p, q) in [([0.0, 0.0], [0.0, 90.0]), ([0.0, 90.0], [0.0, 0.0])] {
            let i = SheetItem {
                id: "s".into(),
                place: Place::Side { inward: [1.0, 0.0] },
                outline: vec![p, q],
                name: None,
                figures: vec!["9.00 m".into()],
            };
            let l = write(&[i], &[[p, q]], &[2.5]);
            assert!((l.labels[0].angle - math::PI / 2.0).abs() < 1e-9);
            assert!(l.labels[0].at[0] < 0.0);
        }
    }
}
