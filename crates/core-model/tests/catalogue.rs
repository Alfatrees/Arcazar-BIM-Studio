//! B0.11 check V1, and the value checks of R3: the property catalogue (D-070).
//!
//! The expected lists below are written out by hand from the plan (5.1 and 5.2) and from the
//! specification, not read from the catalogue under test.

use std::collections::BTreeSet;

use core_model::catalogue::Catalogue;
use core_model::{ErrorCode, ModelError};
use serde_json::json;

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

/// Every kind: plan 5.1 (the model's levels), every category of plan 5.2 (the element library),
/// sketch objects, and the owner's review of 2026-12-10 (grids, shafts, cores, and building
/// services by discipline). Written out by hand from the specification (R13, D-072).
const PLAN_KINDS: &[&str] = &[
    // Plan 5.1 and sketch objects.
    "project",
    "site",
    "zone",
    "block",
    "level",
    "space",
    "sketch",
    // Grids, shafts and cores (owner's review).
    "grid",
    "grid_line",
    "shaft",
    "core",
    // Architecture and structure (plan 5.2).
    "wall",
    "curtain_wall",
    "column",
    "beam",
    "truss",
    "bracing",
    "slab",
    "projection",
    "roof",
    "ceiling",
    "foundation",
    "stair",
    "ramp",
    "lift",
    "escalator",
    "railing",
    "door",
    "window",
    "opening",
    "covering",
    "furniture",
    "casework",
    "specialty_equipment",
    // Site (plan 5.2).
    "site_work",
    "parking_bay",
    "planting",
    "terrain",
    // HVAC.
    "duct",
    "duct_fitting",
    "duct_accessory",
    "air_terminal",
    "mechanical_equipment",
    // Plumbing and drainage.
    "pipe",
    "pipe_fitting",
    "valve",
    "pump",
    "tank",
    "water_treatment",
    "sanitary_fixture",
    "floor_drain",
    "manhole",
    // Electrical and low-voltage.
    "cable_tray",
    "conduit",
    "cable",
    "electrical_panel",
    "power_source",
    "light_fixture",
    "electrical_device",
    "lv_device",
    "solar_pv",
    "earthing",
    // Fire protection.
    "sprinkler",
    "fire_hydrant",
    "fire_alarm_device",
    "fire_extinguisher",
];

/// The kinds the B0 core models today.
const MODELLED: [&str; 7] = [
    "project", "site", "zone", "block", "level", "space", "sketch",
];

fn c() -> &'static Catalogue {
    catalogue()
}

#[test]
fn v1_every_kind_of_the_plan_is_defined_and_only_those() {
    let kinds: BTreeSet<&str> = c().kinds.iter().map(|k| k.kind.as_str()).collect();
    assert_eq!(kinds, PLAN_KINDS.iter().copied().collect());
    let modelled: BTreeSet<&str> = c()
        .kinds
        .iter()
        .filter(|k| k.modelled)
        .map(|k| k.kind.as_str())
        .collect();
    assert_eq!(modelled, MODELLED.into_iter().collect());
}

#[test]
fn v1_the_catalogue_checks_itself_and_finds_nothing() {
    assert_eq!(c().problems(), Vec::<String>::new());
}

#[test]
fn v1_every_property_is_defined_once() {
    let mut seen = BTreeSet::new();
    for p in &c().properties {
        assert!(seen.insert(p.id.as_str()), "{} is defined twice", p.id);
    }
}

#[test]
fn v1_the_stages_are_the_five_of_d070_in_order() {
    assert_eq!(
        c().stages,
        ["brief", "lod100", "lod200", "lod300", "lod350"]
    );
}

#[test]
fn v1_units_are_si_only() {
    let si: BTreeSet<&str> = [
        "m", "m2", "m3", "deg", "min", "W/m2K", "dB", "kN/m2", "kg", "m/s",
        // Added with the building services (D-072): SI, or accepted for use with SI.
        "kN", "kW", "kVA", "A", "V", "l", "l/s", "m3/h", "Pa", "lx",
    ]
    .into_iter()
    .collect();
    for p in &c().properties {
        if let Some(u) = &p.unit {
            assert!(si.contains(u.as_str()), "{} has unit {u}", p.id);
        }
    }
}

#[test]
fn v1_our_own_sets_never_take_the_reserved_ifc_prefixes() {
    for p in &c().properties {
        if let Some(ifc) = &p.ifc {
            let set = ifc.set.as_str();
            let standard = set.starts_with("Pset_") || set.starts_with("Qto_");
            let ours = set.starts_with("Arcazar_");
            let relative = ["common", "attribute", "quantity", "type"].contains(&set);
            assert!(standard || ours || relative, "{}: set {set}", p.id);
        }
    }
}

#[test]
fn v1_every_modelled_kind_maps_computed_properties_to_core_measures() {
    for k in c().kinds.iter().filter(|k| k.modelled) {
        for use_ in &k.properties {
            let def = c().property(&use_.id).expect("defined");
            if def.source == "computed" {
                let maps = use_.maps_to.as_deref().unwrap_or_default();
                assert!(
                    maps.starts_with("measure:"),
                    "{}.{} is computed but maps to {maps:?}",
                    k.kind,
                    use_.id
                );
            }
        }
    }
}

#[test]
fn v1_milestones_d1_to_d6_set_targets_for_the_project() {
    let names: Vec<&str> = c().milestones.keys().map(String::as_str).collect();
    assert_eq!(names, ["D1", "D2", "D3", "D4", "D5", "D6"]);
    for (name, m) in &c().milestones {
        assert!(m.targets.contains_key("project"), "{name}");
    }
    // D3 holds India's approval drawings: site, blocks, levels and spaces at lod300 (D-070).
    let d3 = &c().milestones["D3"].targets;
    for k in ["site", "block", "level", "space"] {
        assert_eq!(d3[k], "lod300", "{k}");
    }
}

#[test]
fn v1_every_kind_with_a_layer_names_a_discipline_of_the_plan() {
    // Plan 7.1's disciplines, written out by hand.
    let disciplines = [
        "Architecture",
        "Structure",
        "Services: Mechanical",
        "Services: Electrical",
        "Services: Plumbing",
        "Services: Fire",
        "Site and landscape",
        "Context",
        "Annotation and sketches",
    ];
    for k in &c().kinds {
        if let Some(layer) = &k.layer {
            let top = layer.split('/').next().unwrap_or_default();
            assert!(disciplines.contains(&top), "{}: {layer}", k.kind);
        }
    }
}

// --- The block's stages, written out by hand from the specification (V7 uses the same). ---

#[test]
fn v1_a_block_needs_name_floors_floor_height_and_occupancy_at_lod100() {
    let mut at_100: Vec<&str> = c().required("block", "lod100").collect();
    at_100.sort_unstable();
    assert_eq!(
        at_100,
        [
            "arc.block.floor_height",
            "arc.block.floors",
            "arc.block.occupancy_group",
            "arc.name"
        ]
    );
}

#[test]
fn v1_stages_are_cumulative() {
    let at_100: BTreeSet<&str> = c().required("block", "lod100").collect();
    let at_200: BTreeSet<&str> = c().required("block", "lod200").collect();
    assert!(at_100.is_subset(&at_200));
    for extra in [
        "arc.block.base_level",
        "arc.block.structural_system",
        "arc.block.basements",
    ] {
        assert!(at_200.contains(extra), "{extra}");
    }
}

// --- R3: values are checked; nothing is ignored. ---

fn refused(r: Result<(), ModelError>) -> String {
    let e = r.expect_err("refused");
    assert_eq!(e.code, ErrorCode::InvalidArgument);
    e.message
}

#[test]
fn r3_an_unknown_property_is_refused() {
    let m = refused(c().check_value("block", "arc.block.colour", &json!("red")));
    assert!(m.contains("arc.block.colour"), "{m}");
}

#[test]
fn r3_a_property_that_does_not_apply_to_the_kind_is_refused() {
    let m = refused(c().check_value("level", "arc.block.floors", &json!(3)));
    assert!(m.contains("level"), "{m}");
}

#[test]
fn r3_a_computed_property_cannot_be_typed() {
    let m = refused(c().check_value("block", "arc.footprint_area", &json!(120.0)));
    assert!(m.to_lowercase().contains("computed"), "{m}");
}

#[test]
fn r3_wrong_types_are_refused() {
    refused(c().check_value("block", "arc.block.floors", &json!("three")));
    refused(c().check_value("block", "arc.block.floors", &json!(2.5)));
    refused(c().check_value("block", "arc.block.sprinklered", &json!("yes")));
    refused(c().check_value("block", "arc.name", &json!(7)));
}

#[test]
fn r3_values_out_of_range_or_not_in_the_list_are_refused() {
    // D-100: only impossible values are refused: a negative fire resistance, zero floors.
    refused(c().check_value("block", "arc.fire_rating", &json!(-30)));
    refused(c().check_value("block", "arc.block.occupancy_group", &json!("R-3")));
    refused(c().check_value("block", "arc.block.floors", &json!(0)));
}

#[test]
fn r3_good_values_pass() {
    for (k, id, v) in [
        ("block", "arc.block.floors", json!(4)),
        ("block", "arc.fire_rating", json!(120)),
        ("block", "arc.block.occupancy_group", json!("A")),
        ("block", "arc.block.sprinklered", json!(true)),
        ("space", "arc.space.floor_finish", json!("Vitrified tiles")),
        ("project", "arc.project.milestone", json!("D3")),
    ] {
        c().check_value(k, id, &v)
            .unwrap_or_else(|e| panic!("{k} {id}: {e}"));
    }
}

#[test]
fn r3_a_value_may_be_cleared_with_null() {
    c().check_value("block", "arc.fire_rating", &json!(null))
        .expect("clearing is allowed");
}

// --- The self-check catches each fault, shown on deliberately broken copies. ---

fn broken(change: impl FnOnce(&mut Catalogue)) -> Vec<String> {
    let mut copy = c().clone();
    change(&mut copy);
    copy.problems()
}

#[test]
fn v1_the_self_check_finds_a_property_defined_twice() {
    let p = broken(|k| {
        let first = k.properties[0].clone();
        k.properties.push(first);
    });
    assert!(p.iter().any(|m| m.contains("defined twice")), "{p:?}");
}

#[test]
fn v1_the_self_check_finds_a_kind_using_an_undefined_property() {
    let p = broken(|k| k.properties.retain(|d| d.id != "arc.block.floors"));
    assert!(
        p.iter()
            .any(|m| m.contains("arc.block.floors, which is not defined")),
        "{p:?}"
    );
}

#[test]
fn v1_the_self_check_finds_a_unit_that_is_not_si() {
    let p = broken(|k| {
        if let Some(d) = k.properties.iter_mut().find(|d| d.id == "arc.width") {
            d.unit = Some("ft".to_string());
        }
    });
    assert!(
        p.iter().any(|m| m.contains("ft is not an SI unit")),
        "{p:?}"
    );
}

#[test]
fn v1_the_self_check_finds_an_unknown_stage_and_a_reserved_prefix() {
    let p = broken(|k| {
        k.kinds[3].properties[0].required_from = Some("lod250".to_string());
        if let Some(d) = k.properties.iter_mut().find(|d| d.id == "arc.layer")
            && let Some(ifc) = d.ifc.as_mut()
        {
            ifc.set = "Ours_Presentation".to_string();
        }
    });
    assert!(
        p.iter().any(|m| m.contains("unknown stage lod250")),
        "{p:?}"
    );
    assert!(p.iter().any(|m| m.contains("Ours_Presentation")), "{p:?}");
}

// --- V13: completeness against plan 5.2, family variants, grids, shafts and services. ---

/// Plan 5.2's families, read from the plan itself: each table row whose first cell is bold and
/// whose second cell (where it is used) is filled. Group rows have their other cells empty.
fn plan_families() -> Vec<String> {
    let plan = include_str!("../../../docs/core-build-plan/05-model-and-library.md");
    let start = plan.find("## 5.2 Element library").expect("5.2");
    let end = plan.find("## 5.3").expect("5.3");
    plan[start..end]
        .lines()
        .filter_map(|line| {
            let cells: Vec<&str> = line.split('|').map(str::trim).collect();
            let name = cells.get(1)?.strip_prefix("**")?.strip_suffix("**")?;
            (!cells.get(2)?.is_empty()).then(|| name.to_string())
        })
        .collect()
}

/// Families of plan 5.2 that the catalogue holds as a property of a kind, or spreads over
/// several kinds, rather than as one family. Written by hand: (family, kinds, property).
const OTHERWISE: &[(&str, &[&str], &str)] = &[
    (
        "Straight, dog-leg and open-well",
        &["stair"],
        "arc.stair.layout",
    ),
    (
        "Quarter-turn, half-turn and winder",
        &["stair"],
        "arc.stair.layout",
    ),
    ("Spiral and helical", &["stair"], "arc.stair.layout"),
    ("Timber", &["window"], "arc.opening.frame_material"),
    ("Steel section", &["window"], "arc.opening.frame_material"),
    ("Aluminium", &["window"], "arc.opening.frame_material"),
    ("uPVC", &["window"], "arc.opening.frame_material"),
    (
        "Fibreglass and composite",
        &["window"],
        "arc.opening.frame_material",
    ),
    ("Glazing", &["window"], "arc.opening.glazing"),
    ("Sill and reveals", &["window"], "arc.window.sill"),
    ("Safety grille", &["window"], "arc.window.grille"),
    ("Insect mesh shutter", &["window"], "arc.window.mesh"),
    (
        "Flashing, sill pan and trim",
        &["window"],
        "arc.window.flashing",
    ),
    (
        "Flexible duct, grilles and diffusers",
        &["duct", "air_terminal"],
        "arc.family",
    ),
    ("Equipment", &["mechanical_equipment"], "arc.family"),
    (
        "Sanitary fixtures",
        &["sanitary_fixture", "floor_drain"],
        "arc.family",
    ),
    (
        "Tanks, pumps and treatment",
        &["tank", "pump", "water_treatment"],
        "arc.family",
    ),
    (
        "Conduit and wiring",
        &["conduit", "cable", "electrical_device"],
        "arc.family",
    ),
    (
        "Cable tray, ladder and trunking",
        &["cable_tray"],
        "arc.family",
    ),
    ("Cables and bus ducts", &["cable"], "arc.family"),
    (
        "Panels, transformers and generators",
        &["electrical_panel", "power_source"],
        "arc.family",
    ),
    ("Lighting", &["light_fixture"], "arc.family"),
    ("Low-voltage systems", &["lv_device"], "arc.family"),
    (
        "Earthing and lightning protection",
        &["earthing"],
        "arc.family",
    ),
    (
        "Hydrant and sprinkler system",
        &["pipe", "sprinkler", "fire_hydrant"],
        "arc.family",
    ),
    ("Detection and alarm", &["fire_alarm_device"], "arc.family"),
];

#[test]
fn v13_every_family_of_plan_5_2_is_covered_once() {
    let families = plan_families();
    // Plan 5.2 states its counts: 28 + 13 + 13 + 14 + 10 + 10 + 12 + 15 + 22 + 19 + 18 + 9 = 183.
    assert_eq!(families.len(), 183);
    for name in &families {
        let holders: Vec<&str> = c()
            .kinds
            .iter()
            .filter(|k| k.families.iter().any(|f| &f.label == name))
            .map(|k| k.kind.as_str())
            .collect();
        let other = OTHERWISE.iter().find(|(n, _, _)| n == name);
        match (holders.len(), other) {
            (1, None) => {}
            (0, Some((_, kinds, property))) => {
                for k in *kinds {
                    let kd = c().kind(k).unwrap_or_else(|| panic!("{name}: kind {k}"));
                    assert!(
                        kd.properties.iter().any(|u| u.id == *property),
                        "{name}: {k} does not use {property}"
                    );
                }
            }
            _ => panic!("{name}: held by {holders:?} and listed otherwise: {other:?}"),
        }
    }
}

#[test]
fn v13_every_kind_states_how_it_is_placed() {
    let placements = [
        "none", "point", "path", "outline", "hosted", "system", "datum",
    ];
    for k in &c().kinds {
        assert!(
            placements.contains(&k.placement.as_str()),
            "{}: {}",
            k.kind,
            k.placement
        );
    }
    for k in [
        "wall",
        "beam",
        "duct",
        "pipe",
        "cable_tray",
        "conduit",
        "cable",
        "grid_line",
    ] {
        assert_eq!(c().kind(k).expect(k).placement, "path", "{k}");
    }
}

#[test]
fn v13_service_runs_are_drawn_as_a_path_at_a_set_height() {
    for k in c().kinds.iter().filter(|k| {
        k.placement == "path"
            && k.layer
                .as_deref()
                .is_some_and(|l| l.starts_with("Services:"))
    }) {
        assert!(
            k.properties.iter().any(|u| u.id == "arc.elevation_offset"),
            "{}",
            k.kind
        );
    }
}

/// The plan's layer tree (plan 7.1): every kind's layer, to its last part, is in it.
#[test]
fn v13_every_layer_is_in_the_plans_layer_tree() {
    let tree = include_str!("../../../docs/core-build-plan/07-layers-and-review.md");
    for k in &c().kinds {
        if let Some(layer) = &k.layer {
            let last = layer.rsplit('/').next().unwrap_or_default();
            assert!(tree.contains(last), "{}: {layer}", k.kind);
        }
    }
}

fn need(kind: &str, stage: &str, family: Option<&str>) -> BTreeSet<String> {
    c().required_for(kind, stage, |id| {
        (id == "arc.family")
            .then(|| family.map(str::to_string))
            .flatten()
    })
    .into_iter()
    .map(str::to_string)
    .collect()
}

#[test]
fn v13_a_pile_needs_its_own_properties_and_a_raft_does_not() {
    // Written from IS 2911 practice: a pile is described by diameter, length, cut-off level.
    let pile = need("foundation", "lod300", Some("bored_pile"));
    for id in [
        "arc.pile.diameter",
        "arc.pile.length",
        "arc.pile.cut_off_level",
    ] {
        assert!(pile.contains(id), "{id}");
    }
    let raft = need("foundation", "lod300", Some("raft"));
    assert!(raft.contains("arc.thickness"));
    assert!(
        raft.iter().all(|id| !id.starts_with("arc.pile.")),
        "{raft:?}"
    );
    let reamed = need("foundation", "lod300", Some("under_reamed_pile"));
    assert!(reamed.contains("arc.pile.bulbs") && reamed.contains("arc.pile.diameter"));
    // Without a family chosen, only the shared requirements apply, and the family is asked.
    let none = need("foundation", "lod300", None);
    assert!(none.contains("arc.family"));
    assert!(none.iter().all(|id| !id.starts_with("arc.pile.")));
}

#[test]
fn v13_a_variant_may_bring_a_requirement_earlier() {
    // A fire door needs its fire rating from LOD 200; other doors list it without a stage.
    let fire = need("door", "lod200", Some("fire_door"));
    assert!(fire.contains("arc.fire_rating"));
    assert!(!need("door", "lod350", Some("flush_door")).contains("arc.fire_rating"));
}

#[test]
fn v13_the_grid_asks_for_what_its_form_needs() {
    let grid = |form: &str| -> BTreeSet<String> {
        c().required_for("grid", "lod200", |id| {
            (id == "arc.grid.form").then(|| form.to_string())
        })
        .into_iter()
        .map(str::to_string)
        .collect()
    };
    let rect = grid("rectangular");
    assert!(rect.contains("arc.grid.spacing_across") && rect.contains("arc.grid.spacing_along"));
    assert!(!rect.contains("arc.grid.ring_radii"));
    let radial = grid("radial");
    assert!(radial.contains("arc.grid.ring_radii") && radial.contains("arc.grid.ray_angles"));
    assert!(grid("skewed").contains("arc.grid.skew_angle"));
    for id in [
        "arc.grid.labels_across",
        "arc.grid.labels_along",
        "arc.grid.first_along",
    ] {
        assert!(rect.contains(id), "{id}");
    }
}

#[test]
fn v13_shafts_cut_slabs_and_carry_something() {
    let shaft = need("shaft", "lod200", None);
    for id in [
        "arc.shaft.carries",
        "arc.from_level",
        "arc.to_level",
        "arc.shaft.cuts_slabs",
    ] {
        assert!(shaft.contains(id), "{id}");
    }
}

#[test]
fn v13_each_services_discipline_has_its_kinds() {
    let discipline = |top: &str| {
        c().kinds
            .iter()
            .filter(|k| k.layer.as_deref().is_some_and(|l| l.starts_with(top)))
            .count()
    };
    assert!(discipline("Services: Mechanical") >= 5);
    assert!(discipline("Services: Plumbing") >= 9);
    assert!(discipline("Services: Electrical") >= 10);
    assert!(discipline("Services: Fire") >= 4);
}

#[test]
fn v13_family_and_list_values_are_checked() {
    assert!(
        c().check_value("foundation", "arc.family", &json!("bored_pile"))
            .is_ok()
    );
    let m = refused(c().check_value("foundation", "arc.family", &json!("flush_door")));
    assert!(m.contains("flush_door"), "{m}");
    assert!(
        c().check_value("grid", "arc.grid.spacing_across", &json!([6.0, 7.5, 6.0]))
            .is_ok()
    );
    for bad in [
        json!([]),
        json!([6.0, -1.0]),
        json!("6, 7"),
        json!([6.0, "x"]),
    ] {
        refused(c().check_value("grid", "arc.grid.spacing_across", &bad));
    }
    // A variant's property belongs to the kind.
    assert!(
        c().check_value("foundation", "arc.pile.diameter", &json!(0.45))
            .is_ok()
    );
}

#[test]
fn v13_the_self_check_finds_a_variant_on_an_unknown_value() {
    let p = broken(|c| {
        let k = c
            .kinds
            .iter_mut()
            .find(|k| k.kind == "foundation")
            .expect("foundation");
        k.variants[0].when.values.push("not_a_family".to_string());
    });
    assert!(p.iter().any(|m| m.contains("not_a_family")), "{p:?}");
}

#[test]
fn v14_units_are_asked_at_the_brief() {
    let brief: BTreeSet<&str> = c().required("project", "brief").collect();
    for id in ["arc.project.unit_system", "arc.project.length_unit"] {
        assert!(brief.contains(id), "{id}");
    }
    // Areas follow the system and are never chosen, so they are never asked (D-127 item 3,
    // B0.18 R46, T22).
    for id in ["arc.project.area_unit", "arc.project.plot_area_unit"] {
        assert!(!brief.contains(id), "{id}");
    }
}

// --- V16: the catalogue is modular (D-074). ---

#[test]
fn v16_every_file_in_the_catalogue_folder_is_loaded() {
    fn walk(dir: &std::path::Path, base: &std::path::Path, out: &mut Vec<String>) {
        for e in std::fs::read_dir(dir).expect("folder") {
            let p = e.expect("entry").path();
            if p.is_dir() {
                walk(&p, base, out);
            } else {
                let rel = p.strip_prefix(base).expect("inside");
                out.push(rel.to_string_lossy().replace('\\', "/"));
            }
        }
    }
    let base = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("catalogue");
    let mut on_disk = Vec::new();
    walk(&base, &base, &mut on_disk);
    on_disk.sort();
    let mut loaded: Vec<String> = core_model::catalogue::SOURCES
        .iter()
        .map(|(name, _)| (*name).to_string())
        .collect();
    loaded.sort();
    assert_eq!(loaded, on_disk);
}

#[test]
fn v16_every_kind_belongs_to_one_module_of_its_discipline() {
    // The modules, written out by hand (D-074).
    let modules = [
        "model",
        "grids-and-cores",
        "structure",
        "architecture",
        "site",
        "services-hvac",
        "services-plumbing",
        "services-electrical",
        "services-fire",
    ];
    let ids: Vec<&str> = c().modules.iter().map(|m| m.id.as_str()).collect();
    assert_eq!(ids, modules);
    for k in &c().kinds {
        assert!(
            modules.contains(&k.module.as_str()),
            "{}: {}",
            k.kind,
            k.module
        );
        let layer = k.layer.as_deref().unwrap_or_default();
        if layer.starts_with("Services:") {
            assert!(k.module.starts_with("services-"), "{}", k.kind);
        }
    }
    assert_eq!(c().kind("space").expect("space").module, "model");
    assert_eq!(
        c().kind("foundation").expect("foundation").module,
        "structure"
    );
    assert_eq!(c().kind("grid").expect("grid").module, "grids-and-cores");
    assert_eq!(c().kind("duct").expect("duct").module, "services-hvac");
}

#[test]
fn d100_a_value_outside_its_usual_range_is_kept() {
    // Fire resistance is usually 0 to 480 minutes (properties.json); 600 is unusual, not
    // impossible, so it is kept and the panel notes it (D-100).
    c().check_value("block", "arc.fire_rating", &json!(600))
        .expect("600 minutes is kept");
    c().check_value("wall", "arc.thickness", &json!(12.0))
        .expect("a 12 m thick element is unusual, not impossible");
    let d = c().property("arc.fire_rating").unwrap();
    assert_eq!((d.usual_min, d.usual_max), (Some(0.0), Some(480.0)));
    assert_eq!((d.min, d.max), (Some(0.0), None));
}

#[test]
fn d100_impossible_values_are_still_refused() {
    for (kind, id, v) in [
        ("wall", "arc.thickness", json!(-0.1)),
        ("block", "arc.block.floors", json!(0)),
        ("site", "arc.site.latitude", json!(95.0)),
    ] {
        let e = c().check_value(kind, id, &v).expect_err(id);
        assert_eq!(e.module_code, Some("core.catalogue.out_of_range"), "{e:?}");
    }
}

#[test]
fn d100_the_usual_range_is_never_outside_what_is_possible() {
    for d in &c().properties {
        if let (Some(lo), Some(m)) = (d.usual_min, d.min) {
            assert!(lo >= m, "{}: usual {lo} below possible {m}", d.id);
        }
        if let (Some(hi), Some(m)) = (d.usual_max, d.max) {
            assert!(hi <= m, "{}: usual {hi} above possible {m}", d.id);
        }
    }
}

// --- B0.18: the owner's floor-to-floor range, occupancy names and inch fractions. ---

#[test]
fn b018_v9_the_usual_floor_to_floor_is_2_7_to_4_5_m() {
    // D-121 item 3: the owner's usual 3.0 m, usual from 2.7 m to 4.5 m. What is possible is
    // unchanged: more than nothing (min 0), no upper limit in the catalogue.
    let d = c().property("arc.block.floor_height").unwrap();
    assert_eq!((d.usual_min, d.usual_max), (Some(2.7), Some(4.5)));
    assert_eq!((d.min, d.max), (Some(0.0), None));
    // 3.0 m is usual: no note. 4.6 m and 2.6 m are unusual: kept, with a note (D-100).
    for (x, unusual) in [(3.0, false), (4.6, true), (2.6, true)] {
        c().check_value("block", "arc.block.floor_height", &json!(x))
            .unwrap_or_else(|e| panic!("{x} m is refused: {e:?}"));
        assert_eq!(Catalogue::unusual(d, x), unusual, "{x} m");
    }
}

/// The NBC groups by letter, written out by hand (R28).
const OCCUPANCY: &[(&str, &str)] = &[
    ("A", "A Residential"),
    ("B", "B Educational"),
    ("C", "C Institutional"),
    ("D", "D Assembly"),
    ("E", "E Business"),
    ("F", "F Mercantile"),
    ("G", "G Industrial"),
    ("H", "H Storage"),
    ("J", "J Hazardous"),
];

#[test]
fn b018_v9_each_occupancy_group_has_a_plain_name_and_the_letter_is_stored() {
    let resolved = core_model::catalogue::resolve(c(), None, None);
    let d = resolved
        .catalogue
        .property("arc.block.occupancy_group")
        .unwrap();
    let values: Vec<&str> = OCCUPANCY.iter().map(|(v, _)| *v).collect();
    assert_eq!(d.values.as_deref().unwrap(), values.as_slice());
    let labels = d.labels.as_ref().expect("occupancy has labels");
    let got: Vec<(&str, &str)> = labels
        .iter()
        .map(|(k, v)| (k.as_str(), v.as_str()))
        .collect();
    assert_eq!(got, OCCUPANCY);
    // The stored value stays the letter: the name is not a value.
    c().check_value("block", "arc.block.occupancy_group", &json!("B"))
        .unwrap();
    refused(c().check_value(
        "block",
        "arc.block.occupancy_group",
        &json!("B Educational"),
    ));
}

/// B0.18 T22 (try-out faults F10 and F20): the grid's form, the design phase and the principal
/// use are offered by plain names, and the stored value stays the code. A phase is named by
/// its letter and number and the phase's own name in the catalogue's milestones ("D2 Concept");
/// a principal use as an occupancy group ("A Residential").
#[test]
fn b018_t22_grid_form_design_phase_and_principal_use_have_plain_names() {
    let names = |id: &str| -> Vec<(String, String)> {
        let d = c().property(id).unwrap();
        let labels = d
            .labels
            .as_ref()
            .unwrap_or_else(|| panic!("{id} has names"));
        d.values
            .iter()
            .flatten()
            .map(|v| (v.clone(), labels.get(v).cloned().unwrap_or_default()))
            .collect()
    };
    let pairs = |p: &[(&str, &str)]| -> Vec<(String, String)> {
        p.iter()
            .map(|(a, b)| ((*a).to_string(), (*b).to_string()))
            .collect()
    };
    assert_eq!(
        names("arc.grid.form"),
        pairs(&[
            ("rectangular", "Rectangular"),
            ("radial", "Radial"),
            ("skewed", "Skewed"),
            ("irregular", "Irregular"),
        ])
    );
    let phases: Vec<(String, String)> = c()
        .milestones
        .iter()
        .map(|(k, m)| (k.clone(), format!("{k} {}", m.label)))
        .collect();
    assert_eq!(names("arc.project.milestone"), phases);
    assert_eq!(names("arc.project.principal_use"), pairs(OCCUPANCY));
    c().check_value("project", "arc.project.milestone", &json!("D2"))
        .unwrap();
    refused(c().check_value("project", "arc.project.milestone", &json!("D2 Concept")));
}

/// B0.18 T22 (try-out fault F10, decided for the owner in D-130): no choice is offered by its
/// codes. Every value of every choice in the catalogue has a plain name, which is not empty
/// and is not the code itself when the code is written with an underscore.
#[test]
fn b018_t22_every_value_of_every_choice_has_a_plain_name() {
    let mut missing = Vec::new();
    for d in c().properties.iter().filter(|d| d.data_type == "choice") {
        for v in d.values.iter().flatten() {
            let name = d.labels.as_ref().and_then(|l| l.get(v));
            if name.is_none_or(|n| n.trim().is_empty() || (v.contains('_') && n == v)) {
                missing.push(format!("{} {v}", d.id));
            }
        }
    }
    assert!(missing.is_empty(), "values without a name: {missing:?}");
}

/// The catalogue's sources with `change` applied to properties.json.
fn sources_with(change: impl Fn(&mut serde_json::Value)) -> Vec<(&'static str, String)> {
    core_model::catalogue::SOURCES
        .iter()
        .map(|(name, text)| {
            let mut text = (*text).to_string();
            if *name == "properties.json" {
                let mut v: serde_json::Value = serde_json::from_str(&text).unwrap();
                change(&mut v);
                text = v.to_string();
            }
            (*name, text)
        })
        .collect()
}

fn read_with(change: impl Fn(&mut serde_json::Value)) -> Result<Catalogue, String> {
    let owned = sources_with(change);
    let borrowed: Vec<(&str, &str)> = owned.iter().map(|(n, t)| (*n, t.as_str())).collect();
    core_model::catalogue::read(&borrowed).map_err(|e| format!("{}: {}", e.code(), e.message))
}

fn occupancy(v: &mut serde_json::Value) -> &mut serde_json::Value {
    v.as_array_mut()
        .unwrap()
        .iter_mut()
        .find(|p| p["id"] == "arc.block.occupancy_group")
        .unwrap()
}

#[test]
fn b018_d127_labels_for_some_values_are_accepted() {
    let c = read_with(|v| {
        occupancy(v)["labels"] = json!({"A": "A Homes", "B": "B Schools"});
    })
    .expect("labels for its own values are accepted");
    let d = c.property("arc.block.occupancy_group").unwrap();
    assert_eq!(d.labels.as_ref().unwrap()["B"], "B Schools");
    assert_eq!(d.labels.as_ref().unwrap().len(), 2);
}

#[test]
fn b018_d127_a_label_for_a_value_not_in_values_is_refused_when_read() {
    let e = read_with(|v| {
        occupancy(v)["labels"] = json!({"A": "A Residential", "K": "K Unknown"});
    })
    .expect_err("K is not one of its values");
    assert_eq!(
        e,
        "core.catalogue.invalid: Occupancy (NBC group) has a name for K, which is not one of its values"
    );
}

#[test]
fn b018_v42_the_inch_fractions_offered_are_1_1_2_1_4_1_8() {
    // D-125 item 1: never finer than 1/8 inch; 1/16 is not offered.
    let d = c().property("arc.project.inch_fraction").unwrap();
    assert_eq!(d.values.as_deref().unwrap(), ["1", "1/2", "1/4", "1/8"]);
}

#[test]
fn b018_d129_a_retired_inch_fraction_still_reads_but_is_not_offered() {
    let d = c().property("arc.project.inch_fraction").unwrap();
    assert_eq!(d.retired_values.as_deref().unwrap(), ["1/16"]);
    // A project that saved 1/16 still opens: the value check accepts it (D-129). The same
    // check runs for a new command, so a new 1/16 is accepted too; screens never offer it.
    c().check_value("project", "arc.project.inch_fraction", &json!("1/16"))
        .expect("a retired value is accepted");
    // The refusal names only what is offered.
    let m = refused(c().check_value("project", "arc.project.inch_fraction", &json!("1/32")));
    assert!(m.contains("one of 1, 1/2, 1/4, 1/8, not"), "{m}");
}

#[test]
fn b018_d129_a_value_both_offered_and_retired_is_refused_when_read() {
    let e = read_with(|v| {
        let p = v
            .as_array_mut()
            .unwrap()
            .iter_mut()
            .find(|p| p["id"] == "arc.project.inch_fraction")
            .unwrap();
        p["retired_values"] = json!(["1/8"]);
    })
    .expect_err("1/8 cannot be both");
    assert_eq!(
        e,
        "core.catalogue.invalid: Feet and inches rounded to offers 1/8 and also lists it as no longer offered"
    );
}

/// The kinds and families without an IFC class, or with one that is no class's name.
fn without_ifc_class(c: &Catalogue) -> Vec<String> {
    let named = |s: &str| {
        s.strip_prefix("Ifc").is_some_and(|n| {
            n.starts_with(|c: char| c.is_ascii_uppercase())
                && n.bytes().all(|b| b.is_ascii_alphanumeric())
        })
    };
    let mut out = Vec::new();
    for k in &c.kinds {
        if !named(&k.ifc_class) {
            out.push(k.kind.clone());
        }
        for f in &k.families {
            if !f.ifc_class.as_deref().is_some_and(named) {
                out.push(format!("{}/{}", k.kind, f.id));
            }
        }
    }
    out
}

/// B0.15 V14 (IMP-070, IMP-073).
#[test]
fn v14_every_shipped_kind_and_family_has_an_ifc_class() {
    let mut c = catalogue().clone();
    assert_eq!(without_ifc_class(&c), Vec::<String>::new());
    let k = c.kinds.iter_mut().find(|k| k.kind == "foundation").unwrap();
    let pile = k
        .families
        .iter_mut()
        .find(|f| f.id == "bored_pile")
        .unwrap();
    assert_eq!(pile.ifc_class.as_deref(), Some("IfcPile"));
    pile.ifc_class = None;
    assert_eq!(without_ifc_class(&c), ["foundation/bored_pile"]);
}
