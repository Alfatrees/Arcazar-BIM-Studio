//! Units of length found in drawing files (B0.5). The core stores metres; a drawing's own
//! unit is converted once, when it is read.

/// A unit of length a drawing can be in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum LengthUnit {
    /// Millimetres, `mm`.
    Millimetres,
    /// Centimetres, `cm`.
    Centimetres,
    /// Decimetres, `dm`.
    Decimetres,
    /// Metres, `m`.
    Metres,
    /// Kilometres, `km`.
    Kilometres,
    /// International inches, `in`: 0.0254 m exactly.
    Inches,
    /// International feet, `ft`: 0.3048 m exactly.
    Feet,
    /// US survey feet, `us_ft`: 1200/3937 m exactly.
    UsSurveyFeet,
    /// International yards, `yd`: 0.9144 m exactly.
    Yards,
}

impl LengthUnit {
    /// Every unit, in the order above.
    pub const ALL: [Self; 9] = [
        Self::Millimetres,
        Self::Centimetres,
        Self::Decimetres,
        Self::Metres,
        Self::Kilometres,
        Self::Inches,
        Self::Feet,
        Self::UsSurveyFeet,
        Self::Yards,
    ];

    /// The short name used across the core's boundary: `mm`, `cm`, `dm`, `m`, `km`, `in`,
    /// `ft`, `us_ft` or `yd`.
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Self::Millimetres => "mm",
            Self::Centimetres => "cm",
            Self::Decimetres => "dm",
            Self::Metres => "m",
            Self::Kilometres => "km",
            Self::Inches => "in",
            Self::Feet => "ft",
            Self::UsSurveyFeet => "us_ft",
            Self::Yards => "yd",
        }
    }

    /// The unit with this short name, if there is one.
    #[must_use]
    pub fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|u| u.name() == name)
    }

    /// Metres in one of this unit, by definition.
    #[must_use]
    pub fn metres(self) -> f64 {
        match self {
            Self::Millimetres => 0.001,
            Self::Centimetres => 0.01,
            Self::Decimetres => 0.1,
            Self::Metres => 1.0,
            Self::Kilometres => 1000.0,
            Self::Inches => 0.0254,
            Self::Feet => 0.3048,
            Self::UsSurveyFeet => 1200.0 / 3937.0,
            Self::Yards => 0.9144,
        }
    }
}
