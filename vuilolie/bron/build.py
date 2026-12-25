"""Bouwt ../vuilolie_simulator.html (2D) en ../vuilolie_3d.html (3D).

Gedeeld: gegevens.js (inhouden), logica.js (stroming, stappenplan, meldingen)
en zijpaneel.html. Wijzig die bestanden, niet de gebouwde HTML.
"""
from pathlib import Path
here = Path(__file__).parent
rd = lambda f: (here / f).read_text(encoding="utf-8")
gedeeld = {
    "__GEGEVENS__": rd("gegevens.js").strip(),
    "__LOGICA__": rd("logica.js").strip(),
    "__MOTOR__": rd("motor.js").strip(),
    "__ONDERHOUD__": rd("onderhoud.js").strip(),
    "__EMS__": rd("ems.js").strip(),
    "__SCHADE__": rd("schade.js").strip(),
    "__GS3__": rd("gs3.js").strip(),
    "__GELUID__": rd("geluid.js").strip(),
    "__BEELD__": rd("beeld.js").strip().replace("__LICHT__", rd("licht.b64").strip() if (here / "licht.b64").exists() else ""),
    "__ZIJPANEEL__": rd("zijpaneel.html").rstrip(),
    "__IMG_CARTER__": rd("carter.b64").strip(),
    "__IMG_VSMBB__": rd("vsmBB.b64").strip(),
    "__IMG_VSMSB__": rd("vsmSB.b64").strip(),
    "__THREE__": rd("lib/three-r147.min.js").strip(),
    "__ORBIT__": rd("lib/OrbitControls-r147.js").strip(),
    "__ROOMENV__": rd("lib/RoomEnvironment-r147.js").strip(),
    "__RBOX__": rd("lib/RoundedBoxGeometry-r147.js").strip(),
    "__BGU__": rd("lib/BufferGeometryUtils-r147.js").strip(),
}
for tpl, out in (("sim_template.html", "vuilolie_simulator.html"), ("sim3d_template.html", "vuilolie_3d.html")):
    if not (here / tpl).exists():
        continue
    html = rd(tpl)
    for key, val in gedeeld.items():
        html = html.replace(key, val)
    (here.parent / out).write_text(html, encoding="utf-8")
    print(out + ":", len(html) // 1024, "kB")
