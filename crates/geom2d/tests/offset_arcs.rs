//! V5: arc edges stay arcs through offsets, concentric with the original arc, and the areas
//! match table 8.2. Expected centres and radii come from the fixture file: the offset of a
//! circle of radius r by d is the circle of radius r + d about the same centre, and a round
//! corner is a circle of radius d about the original corner.

mod common;

use common::{close, close_point, fixtures, id, joins, num, pt, rows, shape};
use geom2d::tolerance::{AREA, LENGTH};

#[test]
fn offset_arcs_keep_their_centres_and_radii() {
    let f = fixtures();
    let mut checked = 0;
    for row in rows(&f, "offsets") {
        let Some(expected_arcs) = row["arcs"].as_array() else {
            continue;
        };
        let s = shape(&f, row["shape"].as_str().unwrap());
        for join in joins(row) {
            let what = format!("{} {join:?}", id(row));
            let out = geom2d::offset(&s, num(row, "distance"), join)
                .unwrap_or_else(|e| panic!("{what}: {e}"));
            assert!(!out.fallback, "{what}: no fallback");
            close(
                &format!("{what} area"),
                num(row, "area"),
                geom2d::area(&out.shape),
                AREA,
            );
            let arcs: Vec<_> = out.shape.edges().filter_map(|e| e.arc()).collect();
            for want in expected_arcs {
                let centre = pt(want, "centre");
                let radius = num(want, "radius");
                let found = arcs.iter().find(|a| {
                    geom2d::math::dist(a.centre, centre) <= LENGTH
                        && (a.radius - radius).abs() <= LENGTH
                });
                let found = found.unwrap_or_else(|| {
                    panic!("{what}: no arc about {centre:?} of radius {radius}: {arcs:?}")
                });
                close_point(&format!("{what} centre"), centre, found.centre, LENGTH);
            }
            // Every arc of the result is one of those expected: nothing else became an arc.
            for a in &arcs {
                assert!(
                    expected_arcs
                        .iter()
                        .any(|w| geom2d::math::dist(a.centre, pt(w, "centre")) <= LENGTH),
                    "{what}: unexpected arc {a:?}"
                );
            }
            checked += 1;
        }
    }
    assert!(checked >= 5, "rows with arcs checked: {checked}");
}
