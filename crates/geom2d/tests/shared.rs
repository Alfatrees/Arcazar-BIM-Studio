//! B0.12: the length of boundary two shapes share (`shared_boundary`), against hand values.
#![allow(clippy::disallowed_methods)]

use geom2d::{Outline, Region, Shape, Vertex, shared_boundary};

fn rect(x0: f64, y0: f64, x1: f64, y1: f64) -> Shape {
    Shape::from_region(Region::new(
        Outline::new(vec![
            Vertex::line(x0, y0),
            Vertex::line(x1, y0),
            Vertex::line(x1, y1),
            Vertex::line(x0, y1),
        ]),
        vec![],
    ))
    .unwrap()
}

fn near(a: f64, b: f64) -> bool {
    (a - b).abs() <= 1e-9
}

#[test]
fn two_rooms_sharing_part_of_a_wall() {
    // A is 3 m by 3 m; B stands against its right side from y = 1.0 to y = 2.2: 1.2 m.
    let a = rect(0.0, 0.0, 3.0, 3.0);
    let b = rect(3.0, 1.0, 5.0, 2.2);
    assert!(near(shared_boundary(&a, &b), 1.2));
    assert!(near(shared_boundary(&b, &a), 1.2));
}

#[test]
fn a_whole_side_and_a_longer_neighbour() {
    // B runs from y = -1 to y = 4 against A's 3 m side: they share A's whole side, 3.0 m.
    let a = rect(0.0, 0.0, 3.0, 3.0);
    let b = rect(3.0, -1.0, 4.0, 4.0);
    assert!(near(shared_boundary(&a, &b), 3.0));
}

#[test]
fn touching_at_a_corner_or_apart_shares_nothing() {
    let a = rect(0.0, 0.0, 3.0, 3.0);
    assert!(near(shared_boundary(&a, &rect(3.0, 3.0, 4.0, 4.0)), 0.0));
    assert!(near(shared_boundary(&a, &rect(3.1, 0.0, 4.0, 3.0)), 0.0));
}

#[test]
fn two_sides_shared() {
    // B wraps A's top and right: the top 3.0 m from x 0 to 3, the right 3.0 m. 6.0 m.
    let a = rect(0.0, 0.0, 3.0, 3.0);
    let b = Shape::from_region(Region::new(
        Outline::new(vec![
            Vertex::line(3.0, 0.0),
            Vertex::line(5.0, 0.0),
            Vertex::line(5.0, 5.0),
            Vertex::line(0.0, 5.0),
            Vertex::line(0.0, 3.0),
            Vertex::line(3.0, 3.0),
        ]),
        vec![],
    ))
    .unwrap();
    assert!(near(shared_boundary(&a, &b), 6.0));
}
