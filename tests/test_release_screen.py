"""Exercise the release shell probe with deterministic adb responses, no emulator."""
import os
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("scenario,success", [("ready", True), ("transient", True), ("empty", False), ("wrong-copy", False), ("wrong-package", False), ("stale", False)])
def test_release_hierarchy_probe(tmp_path, scenario, success):
    tools = tmp_path / "bin"
    tools.mkdir()
    adb = tools / "adb"
    adb.write_text("""#!/usr/bin/env python3
import os, pathlib, sys
state = pathlib.Path(os.environ['STATE'])
args = ' '.join(sys.argv[1:])
if 'uiautomator dump' in args:
    n = int(state.read_text()) + 1 if state.exists() else 1
    state.write_text(str(n))
    if os.environ['SCENARIO'] in ('empty', 'stale') or (os.environ['SCENARIO'] == 'transient' and n < 3):
        print('ERROR: null root node returned by UiTestAutomationBridge.', file=sys.stderr)
        sys.exit(1)
elif 'cat /sdcard/moreum-release.xml' in args:
    n = int(state.read_text()) if state.exists() else 0
    scenario = os.environ['SCENARIO']
    if scenario in ('empty', 'stale') or (scenario == 'transient' and n < 3):
        sys.exit(1)
    package = 'other.app' if scenario == 'wrong-package' else 'app.moreum.note'
    text = 'loading' if scenario == 'wrong-copy' else '몰라도 괜찮아요.'
    print(f'<hierarchy><node package="{package}" text="{text}"/></hierarchy>')
else:
    print('ok')
""")
    adb.chmod(0o755)
    sleep = tools / "sleep"
    sleep.write_text("#!/bin/sh\nexit 0\n")
    sleep.chmod(0o755)
    out = tmp_path / "shots"
    out.mkdir()
    # A previous successful run must not be reused when adb returns no tree.
    (out / "release-ui.xml").write_text('<hierarchy><node package="app.moreum.note" text="몰라도 괜찮아요"/></hierarchy>')
    state = tmp_path / "attempts"
    env = {**os.environ, "PATH": str(tools) + os.pathsep + os.environ["PATH"], "STATE": str(state), "SCENARIO": scenario}
    result = subprocess.run(["bash", str(ROOT / "android/test/release-screen.sh"), str(out)], check=False, env=env, capture_output=True, text=True, timeout=30)
    assert (result.returncode == 0) == success, result.stderr
    assert int(state.read_text()) == (1 if scenario == "ready" else 3 if scenario == "transient" else 12)
    if scenario == "transient":
        assert "null root node" in (out / "release-dump.txt").read_text()
    if not success:
        assert (out / "release-window.txt").exists()
    if scenario == "stale":
        assert not (out / "release-ui.xml").read_text()
