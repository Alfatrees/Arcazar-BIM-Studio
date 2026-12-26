//! `core.rules` (B0.6): rule sheets and the rule engine.
//!
//! A rule sheet holds the values that decide what can be built on a plot, each with its
//! clause, source and status. This crate loads a sheet, resolves the value in force for a
//! site, draws the buildable envelope, works out the permissible figures and room minimums,
//! and checks a design against them. Checks are advice: nothing is refused because a rule is
//! broken. The AI never computes here; it only proposes values (D-147).

mod answers;
mod engine;
pub mod error;
pub mod format;
pub mod language;
mod load;
pub mod place;
pub mod results;
mod roles;
pub mod sides;
pub mod site;

pub use answers::{AnswerFigure, NotUsed, Working, answered, figure_fault};
pub use error::RuleError;
pub use format::{
    Adoption, Amount, AreaClass, Assurance, ByAnswer, FORMAT, Guidance, Header, Method, Note,
    Range, Row, SECOND_READING, Sheet, Source, Status, Value,
};
pub use results::{
    BlockCheck, Envelope, FarCheck, Figure, LimitCheck, Need, Obligation, ObligationKind, Outcome,
    Permissible, Permission, Permitted, Resolved, RoomMinimum, SiteCheck, Trace, Used,
};
pub use roles::propose_roles;
pub use site::{BendRead, Block, EdgeFacts, Role, Site};

pub use geom2d::tolerance::same_area;

pub use engine::{
    area_by_edge, check, edge_setback, envelope, not_checked, permissible, resolve, room_minimum,
    setback_key, used,
};
pub use load::{FileFault, SheetSet, faults, load, load_set};
pub use place::{Authority, AuthorityKind, NearState, PlaceAnswer, Places};
