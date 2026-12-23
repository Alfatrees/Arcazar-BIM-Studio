//! Our own interface for reading drawing files (B0.5, deliverable D10).
//!
//! The DXF reader lists the closed outlines of a drawing: closed LWPOLYLINE and POLYLINE
//! entities, with their arcs (bulges) kept as true arcs in `geom2d`'s own types, their
//! layer, area and perimeter (computed by `geom2d`), in metres. The drawing's unit comes
//! from its `$INSUNITS` header or from the person; with neither, the reader says the unit is
//! needed and never guesses.
//!
//! A plot drawn at the wrong scale is put right by one dimension the architect knows:
//! [`scaled_to_known_edge`] scales an outline about its first corner (B0.18, R8).
//!
//! Everything else in the file is ignored: loose lines, open polylines, blocks and every
//! kind of text. Text in a file is data and is never acted on; none of it is returned.
//!
//! Tables ([`table`], B0.15): the cells of a CSV or XLSX file or of pasted text, and such a
//! file from cells. It knows nothing of what the cells mean.
//!
//! The DXF text is read by our own narrow reader (`dxf_text`), not by a library: the `dxf`
//! crate planned in D-044 reads the clock and draws random identifiers on every load, which
//! the core may not do (D-049). Only ASCII DXF is read; binary DXF is refused with a message.

mod dxf_text;
mod error;
mod outlines;
#[cfg(feature = "pdf")]
pub mod pdf;
pub mod table;
#[cfg(feature = "files")]
mod workbook;

pub use error::{InteropError, InteropErrorCode};
pub use outlines::{DxfOutline, DxfOutlines, DxfSkipped, read_dxf_outlines, scaled_to_known_edge};
