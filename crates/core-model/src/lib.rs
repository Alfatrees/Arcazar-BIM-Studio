//! The project model of B0.3: objects from project down to space and sketch objects, with
//! permanent identities and a dependency graph, changed only through versioned commands
//! kept in an append-only history that gives undo, redo, saved states and options.
//!
//! Units: lengths in metres, areas in m², angles in radians, latitude and longitude in
//! degrees, time in milliseconds since 1970 (UTC) as supplied by the caller. The model never
//! reads a clock or draws a random number. All geometry comes from `geom2d`.

mod answer;
pub mod audit;
mod bundle;
mod canon;
pub mod catalogue;
mod change;
mod command;
mod context;
mod derived;
mod entry;
mod error;
mod geom;
pub mod grid;
mod id;
pub mod kept;
mod layout;
mod levels;
pub mod links;
pub mod lod;
mod marks;
mod object;
pub mod planning;
pub mod programme;
mod property;
mod registry;
pub mod rules;
pub mod scale;
#[cfg(feature = "schema")]
pub mod schema;
mod session;
pub mod sides;
mod stacks;
pub mod templates;
mod texts;
mod undo;
pub mod views;

pub use answer::{ShownProperty, show};
pub use bundle::Bundle;
pub use canon::{canonical, sha256_hex};
pub use change::{Change, ObjectChange};
pub use command::{BoxArg, Command, FootprintArg};
pub use context::Context;
pub use derived::{Counters, SITE};
pub use entry::{Base, Entry, EntryKind, RawCommand};
pub use error::{ErrorCode, ModelError};
pub use geom::{COORDINATE_LIMIT, box_outline, bubble_radius, object_shape, outline_shape};
pub use id::{
    AgentRunId, Author, BlockId, BranchId, ClientId, GridId, GroupId, Id, LevelId, ObjectId,
    PersonId, ProjectId, SketchId, SpaceId, ViewId, ZoneId, kind,
};
pub use layout::{GridSet, SpaceInfo, SpacePlace, SpaceReshape};
pub use object::{
    Body, BoxShape, EntryMethod, Footprint, Given, GivenBy, Location, Model, Object, Parent, Plot,
    PlotClosing, PlotEntry, ProjectDef, ProjectInfo, PropRecord, Props, Role, SiteInfo,
    SketchShape, SourceUnits, Units, VertexArr,
};
pub use property::{
    Confirm, ConfirmLine, Define, LineSource, PropertyLine, PropertyReading, Retire, SetProperties,
    SetTarget,
};
#[cfg(feature = "schema")]
pub use registry::argument_schemas;
pub use registry::{COMMANDS, REBASABLE, Registry};
pub use session::{
    Applied, ENGINE, FIRST_EPOCH, ObjectInfo, Opening, OptionRecord, Pin, SAVE_EVERY, SavedState,
    Session,
};
pub use stacks::{StackEffect, StackOp, Stacks, Step, UNDO_LIMIT, actor_of};
pub use texts::{TextRef, Texts};
