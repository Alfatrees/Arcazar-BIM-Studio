//! One function, reachable from Rust, from the browser and from Python.
//!
//! This crate exists to prove the three routes into the core. It holds no product logic.
//! Each binding is a thin wrapper in its own module and only passes the value through.

#[cfg(feature = "python")]
mod python;
#[cfg(feature = "wasm")]
mod wasm;

/// Returns the fixed value every caller must see.
///
/// The value has no unit. It cannot fail. The expected value is held once, in
/// `tests/fixtures/core-hello.json`, and checked by the Rust, browser and Python tests.
#[must_use]
pub const fn hello_value() -> u32 {
    42
}

#[cfg(test)]
mod tests {
    use super::hello_value;

    /// Reads `"value": <number>` from the shared fixture without a JSON library.
    fn expected() -> u32 {
        let text = include_str!("../../../tests/fixtures/core-hello.json");
        let after = text
            .split("\"value\":")
            .nth(1)
            .expect("the fixture names a value");
        let digits: String = after
            .trim_start()
            .chars()
            .take_while(char::is_ascii_digit)
            .collect();
        digits.parse().expect("the value is a whole number")
    }

    #[test]
    #[ignore]
    fn returns_the_value_in_the_shared_fixture() {
        let actual = hello_value();
        println!("core-hello from Rust: {actual}");
        assert_eq!(actual, expected());
    }
}
