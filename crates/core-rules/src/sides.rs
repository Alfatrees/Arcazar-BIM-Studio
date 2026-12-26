//! The sides of a plot as the rules and a person read them (B0.27 R1, R2): their letters, and
//! the role of each worked out from the front.

use crate::site::{Role, Site};
use geom2d::math::{add, dot, norm, scale, sub};
use geom2d::{ByHand, Outline, Point2, SIDE_LIMIT, Side, Vertex};

/// A rear faces away from the front: the cosine of about 105 degrees between the two.
const OPPOSITE: f64 = -0.25;
/// Another front this far opposite the front is the plot's far end, so it has no rear.
const FAR_END: f64 = -0.7;
/// Two sides less than about 8 degrees apart face the same way.
const SAME_WAY: f64 = 0.99;
/// Two sides that face the front within 15 degrees of each other, in radians: either may be the
/// rear, so a person says.
const RIVAL: f64 = geom2d::math::PI / 12.0;
/// A rear lies within 40 degrees of square to the plot's depth, in radians.
const SQUARE: f64 = geom2d::math::PI / 4.5;

pub(crate) fn outline(site: &Site) -> Outline {
    Outline::new(
        site.outline
            .iter()
            .map(|&[x, y, bulge]| Vertex::new(x, y, bulge))
            .collect(),
    )
}

/// The sides of the plot, with those a person split or joined.
#[must_use]
pub fn runs(site: &Site) -> Vec<Side> {
    let hand: Vec<ByHand> = site
        .bends
        .iter()
        .map(|b| ByHand {
            vertex: b.vertex,
            joined: b.joined,
        })
        .collect();
    geom2d::sides_by_hand(&outline(site), SIDE_LIMIT, &hand)
}

/// The direction of a side from its first corner to its last, of length one.
fn way(o: &Outline, s: &Side) -> Point2 {
    let v = o.vertices();
    let n = v.len();
    let d = sub(v[(s.first + s.count) % n].point(), v[s.first].point());
    let l = norm(d);
    if l > 0.0 { scale(d, 1.0 / l) } else { d }
}

/// The role of each side. `marked` holds a person's own, one for each side; `front` is the side
/// they marked as the front. The side that faces the front most squarely is the rear, with
/// those that face the same way as it; the rest are sides. `None` where the rear is not clear:
/// on a plot of three sides, when no side faces the front or only aslant, or when a second side
/// faces it almost as squarely.
#[must_use]
pub fn side_roles(
    o: &Outline,
    sides: &[Side],
    front: usize,
    marked: &[Option<Role>],
) -> Vec<Option<Role>> {
    let mut roles: Vec<Option<Role>> = marked.to_vec();
    if let Some(r) = roles.get_mut(front) {
        *r = Some(Role::Front);
    } else {
        return roles;
    }
    let ways: Vec<Point2> = sides.iter().map(|s| way(o, s)).collect();
    let cos = |a: usize, b: usize| dot(ways[a], ways[b]);
    let open: Vec<usize> = (0..sides.len()).filter(|&i| roles[i].is_none()).collect();
    let ended = (0..sides.len()).any(|i| {
        roles[i] == Some(Role::Rear)
            || (i != front && roles[i] == Some(Role::Front) && cos(i, front) < FAR_END)
    });
    let facing: Vec<usize> = open
        .iter()
        .copied()
        .filter(|&i| !ended && cos(i, front) < OPPOSITE)
        .collect();
    let best = facing
        .iter()
        .copied()
        .min_by(|&a, &b| cos(a, front).total_cmp(&cos(b, front)));
    let off = |i: usize| geom2d::math::PI - geom2d::math::acos(cos(i, front).clamp(-1.0, 1.0));
    for i in open {
        roles[i] = match best {
            // Nothing faces the front: only a plot that has its end already has no rear.
            None if ended => Some(Role::Side),
            None => None,
            Some(b) => {
                let same = |j: usize| cos(j, b) > SAME_WAY;
                let rival = |j: usize| !same(j) && off(j) - off(b) < RIVAL;
                // A plot of three sides comes to a point, or its longest side is no rear.
                let unclear =
                    sides.len() < 4 || off(b) > SQUARE || facing.iter().any(|&j| rival(j));
                if unclear && facing.contains(&i) {
                    None
                } else if !unclear && same(i) {
                    Some(Role::Rear)
                } else {
                    Some(Role::Side)
                }
            }
        };
    }
    roles
}

/// The letter of each side: A at the front, then anticlockwise as the plot is seen from above,
/// whichever way its corners were given; AA after Z.
#[must_use]
pub fn letters(o: &Outline, count: usize, front: usize) -> Vec<String> {
    let back = o.signed_area() < 0.0;
    (0..count)
        .map(|i| {
            let mut k = if back {
                (front + count - i) % count
            } else {
                (i + count - front) % count
            };
            let mut text = String::new();
            loop {
                let c = char::from(b'A' + u8::try_from(k % 26).unwrap_or(0));
                text.insert(0, c);
                if k < 26 {
                    return text;
                }
                k = k / 26 - 1;
            }
        })
        .collect()
}

/// The middle of a side along its edges, and its direction there, so that its letter can stand
/// beside it.
#[must_use]
pub fn middle(o: &Outline, s: &Side) -> (Point2, Point2) {
    let edges: Vec<geom2d::Edge> = o.edges().collect();
    let mut left = s.length / 2.0;
    for i in s.edges(edges.len()) {
        let e = &edges[i];
        let l = e.length();
        if left <= l && l > 0.0 {
            let at = e.point_at(left / l);
            let way = sub(e.end, e.start);
            return (at, scale(way, 1.0 / norm(way).max(f64::MIN_POSITIVE)));
        }
        left -= l;
    }
    let v = o.vertices();
    let (a, b) = (v[s.first].point(), v[(s.first + s.count) % v.len()].point());
    (scale(add(a, b), 0.5), way(o, s))
}
