//! The files of a programme (B0.15): `read_table` and `write_table`. They run where the person
//! is, in the browser's worker, so no file reaches the server (D-183 item 1).

use interop::table::{csv, read_text, read_xlsx, sheets, text_of, xlsx};
use model::ModelError;
use model::planning::SETTINGS_SHEET;

use crate::plot::interop_error;
use crate::shapes::{TableAnswer, TableFile, TableRequest, WriteTableRequest};
use crate::{read, respond};

/// `read_table`: a file's bytes, or pasted text as UTF-8, and a [`TableRequest`] →
/// [`TableAnswer`]. Errors `core.interop.table_unreadable` and `core.interop.table_too_large`.
#[must_use]
pub fn read_table(bytes: &[u8], request: &str) -> String {
    respond(read::<TableRequest>("read_table", request).and_then(|r| {
        if !bytes.starts_with(b"PK") {
            let text = text_of(bytes).map_err(interop_error)?;
            return Ok(TableAnswer {
                sheets: Vec::new(),
                sheet: None,
                table: read_text(&text).map_err(interop_error)?,
                settings: None,
            });
        }
        let all = sheets(bytes).map_err(interop_error)?;
        let read = |name: &str| read_xlsx(bytes, name).map_err(interop_error);
        let rooms: Vec<String> = all
            .iter()
            .filter(|s| *s != SETTINGS_SHEET)
            .cloned()
            .collect();
        // Settings belong to the sheet this application wrote beside them, the first.
        let settings = (rooms.len() < all.len()).then(|| read(SETTINGS_SHEET));
        let first = rooms.first().or(all.first()).cloned();
        let sheet = r.sheet.or_else(|| first.clone()).unwrap_or_default();
        let settings = settings.filter(|_| Some(&sheet) == first.as_ref());
        Ok(TableAnswer {
            table: read(&sheet)?,
            sheets: rooms,
            sheet: Some(sheet),
            settings: settings.transpose()?,
        })
    }))
}

/// `write_table`: a [`WriteTableRequest`] → the bytes of the file.
///
/// # Errors
///
/// `InvalidArgument` for a request that cannot be read.
pub fn write_table(request: &str) -> Result<Vec<u8>, ModelError> {
    let r: WriteTableRequest = read("write_table", request)?;
    match r.kind {
        TableFile::Csv => Ok(csv(&r.tables.rows)),
        TableFile::Xlsx => {
            let both = [
                ("Programme", &r.tables.rows),
                (SETTINGS_SHEET, &r.tables.settings),
            ];
            xlsx(&both).map_err(interop_error)
        }
    }
}
