//! The IDS writer (B0.11 module A5, R11): one Information Delivery Specification 1.0 file per
//! stage, listing what each kind requires at that stage, so another tool can check an exported
//! IFC file against it.
//!
//! Each kind with levels and with requirements at the stage gets one specification: it applies
//! to the kind's IFC class, and requires its attributes, then its properties. Properties without an IFC name, quantities and type names are not
//! listed: IDS 1.0 cannot name them reliably here (D-087).

use std::fmt::Write as _;

use super::Catalogue;
use crate::error::{ErrorCode, ModelError};

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

impl Catalogue {
    /// The IDS 1.0 file for `stage`, as XML text.
    ///
    /// # Errors
    /// `invalid_argument` with `core.catalogue.unknown_stage` when the stage is not one of the
    /// catalogue's.
    pub fn ids(&self, stage: &str) -> Result<String, ModelError> {
        if self.stage_index(stage).is_none() {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!(
                    "{stage} is not a stage of the catalogue; the stages are {}",
                    self.stages.join(", ")
                ),
            )
            .with_module_code("core.catalogue.unknown_stage"));
        }
        let mut specs = String::new();
        for k in self.kinds.iter().filter(|k| k.levels) {
            let (mut attributes, mut properties) = (String::new(), String::new());
            for id in self.required(&k.kind, stage) {
                let Some(ifc) = self.property(id).and_then(|p| p.ifc.as_ref()) else {
                    continue;
                };
                let name = escape(&ifc.name);
                let set = match ifc.set.as_str() {
                    "attribute" => {
                        let _ = write!(
                            attributes,
                            "<ids:attribute cardinality=\"required\"><ids:name><ids:simpleValue>{name}</ids:simpleValue></ids:name></ids:attribute>"
                        );
                        continue;
                    }
                    "common" => match &k.ifc_common_set {
                        Some(s) => s.as_str(),
                        None => continue,
                    },
                    "quantity" | "type" => continue,
                    other => other,
                };
                let _ = write!(
                    properties,
                    "<ids:property cardinality=\"required\"><ids:propertySet><ids:simpleValue>{}</ids:simpleValue></ids:propertySet><ids:baseName><ids:simpleValue>{name}</ids:simpleValue></ids:baseName></ids:property>",
                    escape(set)
                );
            }
            if attributes.is_empty() && properties.is_empty() {
                continue;
            }
            let _ = write!(
                specs,
                "\n    <ids:specification name=\"{label} at {stage}\" identifier=\"{kind}@{stage}\" ifcVersion=\"IFC4X3_ADD2\"><ids:applicability minOccurs=\"0\" maxOccurs=\"unbounded\"><ids:entity><ids:name><ids:simpleValue>{class}</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements>{attributes}{properties}</ids:requirements></ids:specification>",
                label = escape(&k.label),
                kind = escape(&k.kind),
                class = escape(&k.ifc_class.to_uppercase()),
            );
        }
        if specs.is_empty() {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!("nothing is required at {stage}, so there is no IDS file for it"),
            )
            .with_module_code("core.catalogue.unknown_stage"));
        }
        Ok(format!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<ids:ids xmlns:ids=\"http://standards.buildingsmart.org/IDS\" xmlns:xs=\"http://www.w3.org/2001/XMLSchema\">\n  <ids:info>\n    <ids:title>Arcazar catalogue {version}: what each kind requires at {stage}</ids:title>\n    <ids:version>{version}</ids:version>\n    <ids:description>{about}</ids:description>\n    <ids:milestone>{stage}</ids:milestone>\n  </ids:info>\n  <ids:specifications>{specs}\n  </ids:specifications>\n</ids:ids>\n",
            version = escape(&self.catalogue_version),
            about = escape(&self.about),
        ))
    }
}
