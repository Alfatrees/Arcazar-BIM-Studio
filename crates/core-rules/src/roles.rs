//! The roles proposed for a plot's edges (B0.6 section 5, B0.22 R2). A proposal only: the
//! person accepts it or marks the edges.

use crate::site::{Role, Site};

/// The rear faces away from the front within about 75°; a side of a square plot does not.
const OPPOSITE: f64 = -0.25;
/// Another front this far opposite the longest one is the plot's far end, so it has no rear.
const FAR_END: f64 = -0.7;
/// Two edges less than about 8° apart face the same way.
const SAME_WAY: f64 = 0.99;

/// The roles the edges would have, one per edge: an edge with a road width is a front; the
/// edge most nearly opposite the longest front is the rear, unless a rear is already marked or
/// the plot has a road at its far end; sides that face the same way as the rear join it; the
/// rest stay as they are. With no front known, every role stays.
#[must_use]
pub fn propose_roles(site: &Site) -> Vec<Role> {
    let mut roles: Vec<Role> = site
        .edges
        .iter()
        .map(|e| {
            if e.road_width.is_some() {
                Role::Front
            } else {
                e.role
            }
        })
        .collect();
    let n = site.outline.len();
    if roles.len() != n {
        return roles;
    }
    // Each edge's direction and length, corner to corner.
    let ways: Vec<(f64, f64, f64)> = (0..n)
        .map(|i| {
            let ([x0, y0, _], [x1, y1, _]) = (site.outline[i], site.outline[(i + 1) % n]);
            let (dx, dy) = (x1 - x0, y1 - y0);
            let l = geom2d::math::norm(geom2d::Point2::new(dx, dy));
            if l > 0.0 {
                (dx / l, dy / l, l)
            } else {
                (0.0, 0.0, 0.0)
            }
        })
        .collect();
    let longest = (0..n)
        .filter(|&i| roles[i] == Role::Front)
        .max_by(|&a, &b| ways[a].2.total_cmp(&ways[b].2).then(b.cmp(&a)));
    let Some(front) = longest else { return roles };
    let cos = |a: usize, b: usize| ways[a].0 * ways[b].0 + ways[a].1 * ways[b].1;
    let of = |role: Role| (0..n).filter(|&i| roles[i] == role).collect::<Vec<_>>();
    let mut rears = of(Role::Rear);
    if rears.is_empty() {
        if of(Role::Front).iter().any(|&i| cos(i, front) < FAR_END) {
            return roles;
        }
        // Of edges equally opposite, the longer; then the first.
        let best = of(Role::Side).into_iter().min_by(|&a, &b| {
            let gap = cos(a, front) - cos(b, front);
            if gap.abs() > geom2d::tolerance::DIRECTION {
                gap.total_cmp(&0.0)
            } else {
                ways[b].2.total_cmp(&ways[a].2).then(a.cmp(&b))
            }
        });
        rears.extend(best.filter(|&i| cos(i, front) < OPPOSITE));
    }
    for i in of(Role::Side) {
        if rears.iter().any(|&r| r == i || cos(i, r) > SAME_WAY) {
            roles[i] = Role::Rear;
        }
    }
    roles
}
