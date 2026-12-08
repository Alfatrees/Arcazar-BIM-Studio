//! V6: every row of table 8.4. Straight-edged rows within 1e-6 m². B7, where the circle's
//! arcs are flattened at 1e-4 m, within 1e-3 m².

mod common;

use common::{close, fixtures, id, num, rows, shape};
use serde_json::Value;

fn run(row: &Value, a: &geom2d::Shape, b: &geom2d::Shape) -> geom2d::Shape {
    let result = match row["op"].as_str().unwrap() {
        "union" => geom2d::union(a, b),
        "intersection" => geom2d::intersection(a, b),
        _ => geom2d::difference(a, b),
    };
    result.unwrap_or_else(|e| panic!("{}: {e}", id(row)))
}

#[test]
fn booleans_every_row_of_table_8_4() {
    let f = fixtures();
    let tol = &f["tolerance"];
    for row in rows(&f, "booleans") {
        let a = shape(&f, row["a"].as_str().unwrap());
        let b = shape(&f, row["b"].as_str().unwrap());
        let out = run(row, &a, &b);
        let t = if row["flattened"].as_bool() == Some(true) {
            num(tol, "flattened_area")
        } else {
            num(tol, "area")
        };
        close(
            &format!("{} area", id(row)),
            num(row, "area"),
            geom2d::area(&out),
            t,
        );
        assert_eq!(
            out.regions().len() as f64,
            num(row, "regions"),
            "{}: regions",
            id(row)
        );
        let holes: usize = out.regions().iter().map(|r| r.holes().len()).sum();
        assert_eq!(holes as f64, num(row, "holes"), "{}: holes", id(row));
        for region in out.regions() {
            assert_eq!(
                geom2d::validate(region),
                Ok(()),
                "{}: result is valid",
                id(row)
            );
        }
    }
}

#[test]
fn booleans_with_an_empty_shape() {
    let f = fixtures();
    let a = shape(&f, "A");
    let empty = geom2d::Shape::empty();
    assert_eq!(geom2d::union(&a, &empty).unwrap(), a);
    assert!(geom2d::intersection(&a, &empty).unwrap().is_empty());
    assert_eq!(geom2d::difference(&a, &empty).unwrap(), a);
    assert!(geom2d::difference(&empty, &a).unwrap().is_empty());
}
