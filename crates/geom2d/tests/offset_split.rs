//! V4: an offset that splits a region returns each piece, and one larger than the shape
//! returns an empty shape. Neither is an error.

mod common;

use common::{close, fixtures, shape};
use geom2d::Join;
use geom2d::tolerance::AREA;

#[test]
fn offset_split_dumbbell_gives_two_regions_of_49() {
    // F8 shrunk by 1.5 m: the 2 m neck vanishes, each 10 m square becomes a 7 m square.
    let f = fixtures();
    let out = geom2d::offset(&shape(&f, "F8"), -1.5, Join::Mitre).unwrap();
    assert_eq!(out.shape.regions().len(), 2);
    for region in out.shape.regions() {
        let one = geom2d::Shape::from_region(region.clone()).unwrap();
        close("piece area, 7 × 7", 49.0, geom2d::area(&one), AREA);
    }
}

#[test]
fn offset_split_square_shrunk_by_6_is_empty() {
    // F1 is 10 m across: shrunk by 6 m on each side, nothing remains.
    let f = fixtures();
    for join in [Join::Mitre, Join::Round] {
        let out = geom2d::offset(&shape(&f, "F1"), -6.0, join).unwrap();
        assert!(out.shape.is_empty(), "{join:?}");
        assert_eq!(geom2d::area(&out.shape), 0.0);
    }
}
