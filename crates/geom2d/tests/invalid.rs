//! V10, first part: each invalid fixture of table 8.5 gives its expected error code, both
//! from `validate` and from building a shape. A short random run of bad input through every
//! public function checks nothing panics; the long run is `fuzz.rs`.

mod common;

use common::{fixtures, id, rows};
use geom2d::testkit::{self, Rng};

#[test]
fn invalid_each_fixture_gives_its_error_code() {
    let f = fixtures();
    for row in rows(&f, "invalid") {
        let region = testkit::region(&row["region"]).unwrap();
        let want = row["error"].as_str().unwrap();
        let err = geom2d::validate(&region).expect_err(id(row));
        assert_eq!(
            format!("{:?}", err.code),
            want,
            "{}: {}",
            id(row),
            err.message
        );
        let err = geom2d::Shape::from_region(region).expect_err(id(row));
        assert_eq!(
            format!("{:?}", err.code),
            want,
            "{}: building a shape",
            id(row)
        );
    }
}

#[test]
fn invalid_valid_fixtures_pass() {
    let f = fixtures();
    for name in f["shapes"].as_object().unwrap().keys() {
        for region in f["shapes"][name].as_array().unwrap() {
            let region = testkit::region(region).unwrap();
            assert_eq!(geom2d::validate(&region), Ok(()), "{name}");
        }
    }
}

#[test]
fn invalid_arc_reaching_beyond_the_coordinate_limit() {
    use geom2d::{ErrorCode, Outline, Region, Vertex};
    // Defect found by the long random run (seed 184741922, case 1221): every vertex lies
    // inside 1e7 m, but an arc of bulge b on a chord c has radius c (1 + b²) / (4 |b|) and
    // swings out to about twice that. Chord 10 m, bulge 1e7: radius 2.5e7 m, so the arc
    // reaches about 5e7 m from the chord, beyond the 1e7 m limit. And the case found, bulge
    // 2e298 on a 58 m chord, reaching about 3e299 m.
    for (start, end, bulge) in [
        ((0.0, 0.0), (10.0, 0.0), 1e7),
        (
            (20.9378828079535, -14.079618389995943),
            (-37.52517705280813, -21.940474228486462),
            2.0000000000000002e298,
        ),
    ] {
        let region = Region::new(
            Outline::new(vec![
                Vertex::new(start.0, start.1, bulge),
                Vertex::line(end.0, end.1),
                Vertex::line(end.0, end.1 + 30.0),
            ]),
            vec![],
        );
        let err = geom2d::validate(&region).unwrap_err();
        assert_eq!(err.code, ErrorCode::Unsupported, "bulge {bulge}: {err}");
    }
}

#[test]
fn invalid_more_cases() {
    use geom2d::{ErrorCode, Outline, Region, Vertex};
    let square = || {
        Outline::new(vec![
            Vertex::line(0.0, 0.0),
            Vertex::line(10.0, 0.0),
            Vertex::line(10.0, 10.0),
            Vertex::line(0.0, 10.0),
        ])
    };
    let code = |r: Region| geom2d::validate(&r).unwrap_err().code;
    // A hole touching the outer outline at one point.
    let touching = Outline::new(vec![
        Vertex::line(0.0, 5.0),
        Vertex::line(3.0, 7.0),
        Vertex::line(3.0, 3.0),
    ]);
    assert_eq!(
        code(Region::new(square(), vec![touching])),
        ErrorCode::HoleOutside
    );
    // A hole inside another hole.
    let big = Outline::new(vec![
        Vertex::line(2.0, 2.0),
        Vertex::line(2.0, 8.0),
        Vertex::line(8.0, 8.0),
        Vertex::line(8.0, 2.0),
    ]);
    let small = Outline::new(vec![
        Vertex::line(4.0, 4.0),
        Vertex::line(4.0, 6.0),
        Vertex::line(6.0, 6.0),
        Vertex::line(6.0, 4.0),
    ]);
    assert_eq!(
        code(Region::new(square(), vec![big, small])),
        ErrorCode::HolesOverlap
    );
    // An edge going back along the one before it.
    let spike = Outline::new(vec![
        Vertex::line(0.0, 0.0),
        Vertex::line(10.0, 0.0),
        Vertex::line(5.0, 0.0),
        Vertex::line(5.0, 5.0),
    ]);
    assert_eq!(
        code(Region::new(spike, vec![])),
        ErrorCode::SelfIntersecting
    );
    // Two half circles over the same half: they overlap.
    let doubled = Outline::new(vec![
        Vertex::new(5.0, 0.0, 1.0),
        Vertex::new(-5.0, 0.0, -1.0),
    ]);
    assert_eq!(
        code(Region::new(doubled, vec![])),
        ErrorCode::SelfIntersecting
    );
    // A coordinate beyond 1e7 m.
    let far = Outline::new(vec![
        Vertex::line(0.0, 0.0),
        Vertex::line(2e7, 0.0),
        Vertex::line(0.0, 10.0),
    ]);
    assert_eq!(code(Region::new(far, vec![])), ErrorCode::Unsupported);
    // A bulge that is not finite.
    let nan_bulge = Outline::new(vec![
        Vertex::line(0.0, 0.0),
        Vertex::new(10.0, 0.0, f64::INFINITY),
        Vertex::line(0.0, 10.0),
    ]);
    assert_eq!(code(Region::new(nan_bulge, vec![])), ErrorCode::NotFinite);
    // One vertex, and none.
    assert_eq!(
        code(Region::new(
            Outline::new(vec![Vertex::line(1.0, 1.0)]),
            vec![]
        )),
        ErrorCode::TooFewVertices
    );
    assert_eq!(code(Region::default()), ErrorCode::TooFewVertices);
}

#[test]
fn invalid_short_random_run_does_not_panic() {
    let seed = testkit::seed("invalid_short_random_run_does_not_panic", 0xB02_0010);
    let mut rng = Rng::new(seed);
    for _ in 0..1_000 {
        testkit::hammer(&mut rng);
    }
}
