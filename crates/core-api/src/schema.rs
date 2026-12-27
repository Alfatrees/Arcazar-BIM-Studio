//! One JSON Schema for the whole entry point (D8, check V10): every request and answer in
//! [`crate::shapes`], every command's arguments, the names of the questions and the error
//! answer. `core-cli schema`
//! writes it to `crates/core-api/schema/core-api.schema.json`, and `typegen.py` generates the
//! TypeScript and Python types from it.

use std::collections::BTreeMap;

use schemars::{JsonSchema, Schema, SchemaGenerator};
use serde_json::{Value, json};

use crate::QUERIES;
use crate::shapes::{
    AngleAnswer, AngleRequest, ApplyAnswer, ApplyRequest, BearingsRequest, BranchAnswer,
    BranchRequest, ChildInfo, CloseAnswer, CloseRequest, CoordinateAnswer, CoordinateRequest,
    DisplayIndex, DxfAnswer, DxfRequest, HistoryArgs, IdArgs, LayersAnswer, LayersRequest,
    MeasureAnswer, MeasureRequest, NorthAngleAnswer, NorthAngleRequest, ObjectAnswer, OpenAnswer,
    OpenRequest, OptionsAnswer, QuantityAnswer, QuantityRequest, QueryRequest, ScriptAnswer,
    ScriptRequest, SidesAnglesRequest, SiteAnswer, StepRequest, StepsAnswer, ToGeoAnswer,
    ToGeoRequest, ToLocalAnswer, ToLocalRequest, TranslateAnswer, TranslateRequest, TraverseAnswer,
};

fn add<T: JsonSchema>(g: &mut SchemaGenerator, shapes: &mut BTreeMap<String, Schema>) {
    shapes.insert(T::schema_name().into_owned(), g.subschema_for::<T>());
}

/// The schema as JSON text, ending with a new line.
///
/// # Errors
///
/// The serializer's message if the schema cannot be written.
pub fn schema() -> Result<String, String> {
    let mut g = SchemaGenerator::default();
    let mut shapes = BTreeMap::new();
    add::<OpenRequest>(&mut g, &mut shapes);
    add::<OpenAnswer>(&mut g, &mut shapes);
    add::<ApplyRequest>(&mut g, &mut shapes);
    add::<StepRequest>(&mut g, &mut shapes);
    add::<ApplyAnswer>(&mut g, &mut shapes);
    add::<QueryRequest>(&mut g, &mut shapes);
    add::<IdArgs>(&mut g, &mut shapes);
    add::<HistoryArgs>(&mut g, &mut shapes);
    add::<ObjectAnswer>(&mut g, &mut shapes);
    add::<ChildInfo>(&mut g, &mut shapes);
    add::<OptionsAnswer>(&mut g, &mut shapes);
    add::<BranchRequest>(&mut g, &mut shapes);
    add::<BranchAnswer>(&mut g, &mut shapes);
    add::<LayersRequest>(&mut g, &mut shapes);
    add::<LayersAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::StandardBundle>(&mut g, &mut shapes);
    add::<crate::shapes::PinAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::PreviewRequest>(&mut g, &mut shapes);
    add::<crate::shapes::PreviewAnswer>(&mut g, &mut shapes);
    add::<ScriptRequest>(&mut g, &mut shapes);
    // B0.6 module D: the rule questions' arguments and answers.
    add::<crate::shapes::SheetArgs>(&mut g, &mut shapes);
    add::<crate::shapes::LoadArgs>(&mut g, &mut shapes);
    add::<crate::shapes::PackArgs>(&mut g, &mut shapes);
    add::<crate::shapes::PlaceArgs>(&mut g, &mut shapes);
    add::<core_rules::PlaceAnswer>(&mut g, &mut shapes);
    add::<crate::governing::GoverningAnswer>(&mut g, &mut shapes);
    add::<core_rules::Resolved>(&mut g, &mut shapes);
    // B0.8 module C: the report's figures and drawings.
    add::<crate::report::ReportArgs>(&mut g, &mut shapes);
    add::<crate::report::ReportData>(&mut g, &mut shapes);
    add::<crate::report::DrawingArgs>(&mut g, &mut shapes);
    add::<drawing::Drawing>(&mut g, &mut shapes);
    // B0.28: the views, and the drawing of one.
    add::<model::views::View>(&mut g, &mut shapes);
    add::<model::kept::Layers>(&mut g, &mut shapes);
    add::<model::kept::KeptView>(&mut g, &mut shapes);
    add::<crate::view_drawing::ViewDrawingArgs>(&mut g, &mut shapes);
    add::<crate::view_drawing::ViewDrawing>(&mut g, &mut shapes);
    add::<crate::view_drawing::ViewPlanArgs>(&mut g, &mut shapes);
    add::<crate::view_drawing::ViewPlan>(&mut g, &mut shapes);
    // B0.21: the plan's labels.
    add::<crate::annotations::PlanLabelsArgs>(&mut g, &mut shapes);
    add::<crate::annotations::PlanLabels>(&mut g, &mut shapes);
    // B0.24: the text of the drawing.
    // B0.7: the massing proposed.
    add::<crate::massing::MassingArgs>(&mut g, &mut shapes);
    add::<crate::massing::MassingAnswer>(&mut g, &mut shapes);
    add::<crate::massing::MetArgs>(&mut g, &mut shapes);
    add::<crate::massing::MetAnswer>(&mut g, &mut shapes);
    add::<crate::look::LookAnswer>(&mut g, &mut shapes);
    // B0.27 R17: an agent's proposal as a ghost.
    add::<crate::proposal::ProposalShapes>(&mut g, &mut shapes);
    add::<crate::proposal::ProposalDifferenceArgs>(&mut g, &mut shapes);
    add::<crate::proposal::ProposalDifference>(&mut g, &mut shapes);
    add::<core_rules::Envelope>(&mut g, &mut shapes);
    add::<core_rules::Permissible>(&mut g, &mut shapes);
    add::<core_rules::SiteCheck>(&mut g, &mut shapes);
    add::<core_rules::RoomMinimum>(&mut g, &mut shapes);
    add::<core_rules::language::Evaluation>(&mut g, &mut shapes);
    add::<core_rules::language::TestRun>(&mut g, &mut shapes);
    add::<model::rules::RuleResults>(&mut g, &mut shapes);
    add::<crate::governing::SheetChange>(&mut g, &mut shapes);
    add::<ScriptAnswer>(&mut g, &mut shapes);
    add::<ToLocalRequest>(&mut g, &mut shapes);
    add::<ToLocalAnswer>(&mut g, &mut shapes);
    add::<ToGeoRequest>(&mut g, &mut shapes);
    add::<ToGeoAnswer>(&mut g, &mut shapes);
    add::<SidesAnglesRequest>(&mut g, &mut shapes);
    add::<BearingsRequest>(&mut g, &mut shapes);
    add::<TraverseAnswer>(&mut g, &mut shapes);
    add::<CloseRequest>(&mut g, &mut shapes);
    add::<CloseAnswer>(&mut g, &mut shapes);
    add::<TranslateRequest>(&mut g, &mut shapes);
    add::<TranslateAnswer>(&mut g, &mut shapes);
    add::<DxfRequest>(&mut g, &mut shapes);
    add::<DxfAnswer>(&mut g, &mut shapes);
    add::<DisplayIndex>(&mut g, &mut shapes);
    add::<CoordinateRequest>(&mut g, &mut shapes);
    add::<CoordinateAnswer>(&mut g, &mut shapes);
    add::<NorthAngleRequest>(&mut g, &mut shapes);
    add::<NorthAngleAnswer>(&mut g, &mut shapes);
    add::<SiteAnswer>(&mut g, &mut shapes);
    add::<model::sides::PlotSides>(&mut g, &mut shapes);
    add::<MeasureRequest>(&mut g, &mut shapes);
    add::<MeasureAnswer>(&mut g, &mut shapes);
    add::<AngleRequest>(&mut g, &mut shapes);
    add::<AngleAnswer>(&mut g, &mut shapes);
    add::<QuantityRequest>(&mut g, &mut shapes);
    add::<QuantityAnswer>(&mut g, &mut shapes);
    add::<StepsAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::ElementsArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ReadinessArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ShowArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ShowAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::ReadArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ElementArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ElementPropertiesAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::ReadPropertyArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ValueAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::FromTemplateArgs>(&mut g, &mut shapes);
    add::<crate::shapes::TotalsArgs>(&mut g, &mut shapes);
    add::<crate::shapes::LayoutArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ConflictsArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ProposeArgs>(&mut g, &mut shapes);
    add::<crate::shapes::SnapArgs>(&mut g, &mut shapes);
    add::<crate::shapes::SnapMoveArgs>(&mut g, &mut shapes);
    add::<crate::shapes::GridStartArgs>(&mut g, &mut shapes);
    add::<crate::shapes::GridAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::TotalsAnswer>(&mut g, &mut shapes);
    add::<model::planning::ComparisonArgs>(&mut g, &mut shapes);
    add::<crate::shapes::ComparisonAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::TableRequest>(&mut g, &mut shapes);
    add::<crate::shapes::TableAnswer>(&mut g, &mut shapes);
    add::<crate::shapes::WriteTableRequest>(&mut g, &mut shapes);
    add::<crate::shapes::DifferenceArgs>(&mut g, &mut shapes);
    add::<model::planning::ReadTableArgs>(&mut g, &mut shapes);
    add::<model::planning::ReadTable>(&mut g, &mut shapes);
    add::<model::planning::Difference>(&mut g, &mut shapes);
    add::<model::planning::ProgrammeTable>(&mut g, &mut shapes);
    add::<crate::shapes::TemplateInfo>(&mut g, &mut shapes);
    add::<crate::shapes::SpaceTypeInfo>(&mut g, &mut shapes);
    add::<model::programme::PairRule>(&mut g, &mut shapes);
    add::<model::SpaceInfo>(&mut g, &mut shapes);
    add::<model::planning::ProgrammeOut>(&mut g, &mut shapes);
    add::<model::planning::Score>(&mut g, &mut shapes);
    add::<model::planning::Conflict>(&mut g, &mut shapes);
    add::<model::planning::Proposal>(&mut g, &mut shapes);
    add::<model::planning::Snapped>(&mut g, &mut shapes);
    add::<crate::shapes::SnapMoveAnswer>(&mut g, &mut shapes);
    add::<model::planning::DragHandle>(&mut g, &mut shapes);
    add::<model::planning::GridStart>(&mut g, &mut shapes);
    add::<model::planning::Finding>(&mut g, &mut shapes);
    add::<crate::register::Row>(&mut g, &mut shapes);
    add::<model::lod::Readiness>(&mut g, &mut shapes);
    add::<model::ProjectInfo>(&mut g, &mut shapes);
    add::<model::ErrorCode>(&mut g, &mut shapes);
    // The project's units, as `formatQuantity` and `parseQuantity` take them (B0.18).
    add::<units::UnitChoice>(&mut g, &mut shapes);
    // After the coordinates, so that the two kinds of `Axis` keep their names in the types.
    add::<crate::annotations_sheet::SheetTextArgs>(&mut g, &mut shapes);
    add::<crate::annotations_sheet::SheetText>(&mut g, &mut shapes);
    let commands = model::argument_schemas(&mut g);
    let defs: BTreeMap<String, Value> = g.take_definitions(true).into_iter().collect();
    let doc = json!({
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "title": "core-api",
        "description": "Every request and answer of the core's entry point. Every call answers {\"ok\": <answer>} or {\"error\": ErrorAnswer}. Generated by `core-cli schema`; do not edit.",
        "shapes": shapes,
        "commands": commands,
        "queries": QUERIES,
        "error": {
            "type": "object",
            "properties": {
                "code": {"$ref": "#/$defs/ErrorCode"},
                "message": {"type": "string"},
                "module": {"type": "string", "description": "The module's own code, such as core.model.stale_value or core.api.bad_request, when there is one (D-091)."},
                "detail": {"type": "object", "properties": {
                    "quantity": {"type": "string", "description": "The kind of quantity, such as length."},
                    "value": {"type": "number", "description": "The value given, metres."},
                    "above": {"type": "number", "description": "The value must be more than this, metres."},
                    "at_most": {"type": "number", "description": "The value must be at most this, metres."}
                }, "required": ["quantity", "value", "above", "at_most"], "additionalProperties": false, "description": "The numbers behind the message, in metres, when a screen may need to write them in the project's units, such as {quantity, value, above, at_most} of a floor-to-floor height (B0.18, D-127 item 2)."}
            },
            "required": ["code", "message"],
            "additionalProperties": false
        },
        "$defs": defs,
    });
    let mut text = serde_json::to_string_pretty(&doc).map_err(|e| e.to_string())?;
    text.push('\n');
    Ok(text)
}
