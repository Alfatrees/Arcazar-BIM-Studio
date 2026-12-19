//! Reading a typed latitude or longitude (B0.5 T13): decimal degrees ("26.8467", "-33.5",
//! "33.5 S") or degrees, minutes and seconds ("26° 50′ 48.12″ N", `26°50'48.12"N`,
//! "26 50 48.12 N"). The screen passes the text unchanged; a problem comes back as an
//! `InvalidArgument` error whose message is the plain words the person sees.

use model::{ErrorCode, ModelError};

use crate::shapes::{Axis, CoordinateAnswer, CoordinateRequest};
use crate::{read, respond};

fn problem(message: String) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
}

/// Digits, with an optional decimal part: `12`, `12.5`. No sign, no exponent.
fn is_number(p: &str) -> bool {
    let (whole, fraction) = match p.split_once('.') {
        Some((w, f)) => (w, Some(f)),
        None => (p, None),
    };
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    digits(whole) && fraction.is_none_or(digits)
}

/// One coordinate in degrees, or the plain-words problem with it.
fn parse(text: &str, axis: Axis) -> Result<f64, ModelError> {
    let (name, plus, minus, limit) = match axis {
        Axis::Latitude => ("latitude", 'N', 'S', 90.0),
        Axis::Longitude => ("longitude", 'E', 'W', 180.0),
    };
    let typed = text.trim();
    let upper = typed.to_uppercase();
    let mut rest = upper.as_str();
    if rest.is_empty() {
        return Err(problem(format!("Type the {name}.")));
    }
    let example = match axis {
        Axis::Latitude => "such as 26.8467 or 26° 50′ 48″ N",
        Axis::Longitude => "such as 80.9462 or 80° 56′ 46″ E",
    };
    let not_one = || {
        problem(format!(
            "“{typed}” is not a {name}. Type degrees, {example}."
        ))
    };

    // A hemisphere letter at the start, or else at the end.
    let hemisphere = |c: char| matches!(c, 'N' | 'S' | 'E' | 'W');
    let mut sign = 1.0;
    let letter = match (rest.chars().next(), rest.chars().next_back()) {
        (Some(c), _) if hemisphere(c) => {
            rest = &rest[c.len_utf8()..];
            Some(c)
        }
        (_, Some(c)) if hemisphere(c) => {
            rest = &rest[..rest.len() - c.len_utf8()];
            Some(c)
        }
        _ => None,
    };
    if let Some(l) = letter {
        if l != plus && l != minus {
            return Err(problem(format!(
                "A {name} ends in {plus} or {minus}, not {l}."
            )));
        }
        if l == minus {
            sign = -1.0;
        }
        rest = rest.trim();
    }
    if let Some(r) = rest.strip_prefix('-') {
        if letter.is_some() {
            return Err(problem(format!(
                "Use either a minus sign or {minus}, not both."
            )));
        }
        sign = -1.0;
        rest = r.trim();
    } else if let Some(r) = rest.strip_prefix('+') {
        rest = r.trim();
    }

    let spaced: String = rest
        .chars()
        .map(|c| match c {
            '°' | '\'' | '′' | '"' | '″' => ' ',
            c => c,
        })
        .collect();
    let parts: Vec<&str> = spaced.split_whitespace().collect();
    if parts.is_empty() || parts.len() > 3 || !parts.iter().all(|p| is_number(p)) {
        return Err(not_one());
    }
    let n: Vec<f64> = parts
        .iter()
        .map(|p| p.parse::<f64>().map_err(|_| not_one()))
        .collect::<Result<_, _>>()?;
    let d = n[0];
    let m = n.get(1).copied().unwrap_or(0.0);
    let s = n.get(2).copied().unwrap_or(0.0);
    if parts.len() > 1 && d.fract() != 0.0 {
        return Err(problem(
            "With minutes, the degrees are a whole number.".into(),
        ));
    }
    if m >= 60.0 || (parts.len() > 2 && m.fract() != 0.0) {
        return Err(problem(
            "The minutes are a whole number from 0 to 59.".into(),
        ));
    }
    if s >= 60.0 {
        return Err(problem("The seconds run from 0 to less than 60.".into()));
    }

    let degrees = sign * (d + m / 60.0 + s / 3600.0);
    if degrees.abs() > limit {
        return Err(problem(format!(
            "A {name} is between -{limit} and {limit} degrees."
        )));
    }
    Ok(degrees)
}

/// `read_coordinate`: [`crate::shapes::CoordinateRequest`] →
/// [`crate::shapes::CoordinateAnswer`], degrees. Errors `InvalidArgument`, with the plain
/// words the person sees, for text that is not a latitude or longitude.
#[must_use]
pub fn read_coordinate(request: &str) -> String {
    respond(
        read::<CoordinateRequest>("read_coordinate", request).and_then(|r| {
            Ok(CoordinateAnswer {
                degrees: parse(&r.text, r.axis)?,
            })
        }),
    )
}
