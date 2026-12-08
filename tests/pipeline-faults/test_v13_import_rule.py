"""V13 of B0.2: a geometry library may be used only by its wrapper crate, and geo not at all.

The rule is cargo-deny's `[bans]` list in `deny.toml`, run by `just licences`. Each test
builds a small workspace with the real `deny.toml`: a crate named like the wrapper, which may
use the library, and a crate that must not. The control workspace has only the wrapper.
"""

import shutil

import pytest

VERSIONS = {
    "i_overlay": "=9.2.1",
    "i_float": "=5.0.0",
    "cavalier_contours": "=0.9.0",
    "earcut": "=0.4.12",
    "clipper2": "=0.6.1",
    "rstar": "=0.14.0",
    "geo": "=0.34.0",
}


def _workspace(root, tmp_path, crates):
    """A workspace of the given crates: name -> list of libraries it depends on."""
    shutil.copy(root / "deny.toml", tmp_path / "deny.toml")
    members = ", ".join(f'"{name}"' for name in crates)
    (tmp_path / "Cargo.toml").write_text(
        f'[workspace]\nresolver = "3"\nmembers = [{members}]\n', newline="\n"
    )
    for name, libraries in crates.items():
        (tmp_path / name / "src").mkdir(parents=True)
        (tmp_path / name / "src" / "lib.rs").write_text("", newline="\n")
        deps = "".join(
            f'{lib} = {{ version = "{VERSIONS[lib]}", default-features = false }}\n'
            for lib in libraries
        )
        (tmp_path / name / "Cargo.toml").write_text(
            f'[package]\nname = "{name}"\nversion = "0.0.0"\nedition = "2024"\n'
            f"publish = false\n\n[dependencies]\n{deps}",
            newline="\n",
        )


def _bans(run, tmp_path):
    result = run("cargo", "deny", "check", "bans", cwd=tmp_path)
    return result.returncode, result.stdout + result.stderr


@pytest.mark.slow
def test_wrappers_alone_pass(root, run, tmp_path):
    geom2d = ["i_overlay", "cavalier_contours", "earcut", "clipper2"]
    _workspace(root, tmp_path, {"geom2d": geom2d, "spatial": ["rstar"]})
    code, output = _bans(run, tmp_path)
    assert code == 0, output


@pytest.mark.slow
@pytest.mark.parametrize(
    ("library", "wrapper"),
    [
        ("i_overlay", "geom2d"),
        ("i_float", "geom2d"),
        ("cavalier_contours", "geom2d"),
        ("earcut", "geom2d"),
        ("clipper2", "geom2d"),
        ("rstar", "spatial"),
    ],
)
def test_library_outside_its_wrapper_is_refused(root, run, tmp_path, library, wrapper):
    _workspace(root, tmp_path, {wrapper: [library], "model": [library]})
    code, output = _bans(run, tmp_path)
    assert code != 0, output
    assert "banned" in output and library in output and "model" in output, output


@pytest.mark.slow
def test_geo_is_refused_even_in_a_wrapper(root, run, tmp_path):
    _workspace(root, tmp_path, {"geom2d": ["geo"]})
    code, output = _bans(run, tmp_path)
    assert code != 0, output
    assert "banned" in output and "geo" in output, output
