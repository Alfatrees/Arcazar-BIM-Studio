//! B0.11 module A5, check V11 (content part): one IDS 1.0 file per stage, listing what each kind
//! requires at that stage. Validity against the IDS 1.0 schema is checked in
//! `tests/catalogue/test_ids.py`.
//!
//! The expected names are written out by hand from the specification's required-from table
//! (block and wall, D-070) and their IFC names, not read from the code under test.

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

/// The `<ids:specification>` element for `identifier`, as text.
fn spec<'a>(ids: &'a str, identifier: &str) -> &'a str {
    let at = ids
        .find(&format!("identifier=\"{identifier}\""))
        .unwrap_or_else(|| panic!("no specification {identifier}"));
    let start = ids[..at].rfind("<ids:specification ").expect("its start");
    let end = at + ids[at..].find("</ids:specification>").expect("its end");
    &ids[start..end]
}

fn property(set: &str, name: &str) -> String {
    format!(
        "<ids:property cardinality=\"required\"><ids:propertySet><ids:simpleValue>{set}</ids:simpleValue></ids:propertySet><ids:baseName><ids:simpleValue>{name}</ids:simpleValue></ids:baseName></ids:property>"
    )
}

fn attribute(name: &str) -> String {
    format!(
        "<ids:attribute cardinality=\"required\"><ids:name><ids:simpleValue>{name}</ids:simpleValue></ids:name></ids:attribute>"
    )
}

#[test]
fn v11_a_block_at_lod100_requires_its_name_storeys_floor_height_and_occupancy() {
    let ids = catalogue().ids("lod100").expect("an IDS file");
    let block = spec(&ids, "block@lod100");
    assert!(block.contains("ifcVersion=\"IFC4X3_ADD2\""));
    assert!(block.contains(
        "<ids:applicability minOccurs=\"0\" maxOccurs=\"unbounded\"><ids:entity><ids:name><ids:simpleValue>IFCBUILDING</ids:simpleValue></ids:name></ids:entity></ids:applicability>"
    ));
    // arc.name, arc.block.floors, arc.block.occupancy_group, arc.block.floor_height.
    for wanted in [
        attribute("Name"),
        property("Pset_BuildingCommon", "NumberOfStoreys"),
        property("Pset_BuildingCommon", "OccupancyType"),
        property("Arcazar_Block", "FloorToFloorHeight"),
    ] {
        assert!(block.contains(&wanted), "missing {wanted}");
    }
    // Required only from lod200 (arc.block.base_level) and lod300 (arc.block.sprinklered).
    assert!(!block.contains("BaseLevel"));
    assert!(!block.contains("SprinklerProtection"));
}

#[test]
fn v11_stages_are_cumulative_in_the_files() {
    let at_200 = catalogue().ids("lod200").expect("an IDS file");
    let block = spec(&at_200, "block@lod200");
    for wanted in [
        property("Pset_BuildingCommon", "NumberOfStoreys"),
        property("Arcazar_Block", "BaseLevel"),
        property("Pset_BuildingCommon", "ConstructionMethod"),
        property("Arcazar_Block", "Basements"),
    ] {
        assert!(block.contains(&wanted), "missing {wanted}");
    }
    // A wall's fire rating is required from lod300, through Pset_WallCommon.
    let wall_200 = spec(&at_200, "wall@lod200");
    assert!(wall_200.contains(&property("Pset_WallCommon", "IsExternal")));
    assert!(!wall_200.contains("FireRating"));
    let at_300 = catalogue().ids("lod300").expect("an IDS file");
    let wall_300 = spec(&at_300, "wall@lod300");
    assert!(wall_300.contains(&property("Pset_WallCommon", "FireRating")));
    assert!(!wall_300.contains("ThermalTransmittance"));
}

#[test]
fn v11_the_file_names_the_catalogue_version_stage_and_attribution() {
    let ids = catalogue().ids("lod300").expect("an IDS file");
    assert!(ids.starts_with("<?xml version=\"1.0\" encoding=\"UTF-8\"?>"));
    assert!(ids.contains("<ids:version>2.4.1</ids:version>"));
    assert!(ids.contains("<ids:milestone>lod300</ids:milestone>"));
    assert!(ids.contains("buildingSMART"));
}

#[test]
fn v11_an_unknown_stage_is_refused_with_its_code() {
    let e = catalogue().ids("lod900").expect_err("refused");
    assert_eq!(e.module_code, Some("core.catalogue.unknown_stage"));
    assert!(e.message.contains("lod900"));
}
