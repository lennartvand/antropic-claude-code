"""Bouwt ../vuilolie_simulator.html uit sim_template.html + de pompplaatjes."""
from pathlib import Path
here = Path(__file__).parent
html = (here / "sim_template.html").read_text(encoding="utf-8")
for key, f in (("__IMG_CARTER__", "carter.b64"), ("__IMG_VSMBB__", "vsmBB.b64"), ("__IMG_VSMSB__", "vsmSB.b64")):
    html = html.replace(key, (here / f).read_text(encoding="utf-8").strip())
(here.parent / "vuilolie_simulator.html").write_text(html, encoding="utf-8")
print("vuilolie_simulator.html:", len(html) // 1024, "kB")
