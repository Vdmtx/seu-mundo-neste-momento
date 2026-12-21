"""Drive the signed APK's actual screens with Android UIAutomator via ADB."""
import re
import shlex
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

def adb(*args,binary=False):
    return subprocess.check_output(("adb",*args),timeout=30,text=not binary)

def nodes():
    adb("shell","uiautomator","dump","/sdcard/smnm.xml")
    return list(ET.fromstring(adb("shell","cat","/sdcard/smnm.xml")).iter("node"))

def find(text, desc=False):
    last=[]
    for i in range(5):
        last=nodes()
        for n in last:
            v=n.get("content-desc" if desc else "text","")
            if re.search(text,v,re.I):return n
        time.sleep(.5)
    raise AssertionError(f"not found {text!r}: "+repr([(n.get("text"),n.get("content-desc")) for n in last]))

def tap(n):
    x1,y1,x2,y2=map(int,re.findall(r"\d+",n.attrib["bounds"]))
    adb("shell","input","tap",str((x1+x2)//2),str((y1+y2)//2))
    time.sleep(.3)

def shot(n):
    Path(f"smoke/{n}.png").write_bytes(adb("exec-out","screencap","-p",binary=True))

find(r"[1-9][0-9]* ocorrências na seleção")
tap(find(r"^Ocorrências$"))
tap(find(r"^(Terremoto|Incêndio|Inundação|Tempestade|Vulcão|Outro evento) · [\s\S]*UTC"))
find(r"^Ver no site")
assert not any("Baixar ficha" in n.get("text","") for n in nodes()),"Citizen displayed a Specialist export action"
shot("01-citizen-summary")
tap(find(r"^Fechar$"))
tap(find(r"^Modo Cidadão",True))
tap(find(r"^Especialista$"))
find(r"ESPECIALISTA · DEMO")
find(r"[1-9][0-9]* ocorrências na seleção")
shot("02-expert-map")
tap(find(r"^Globo 3D$"))
globe=find(r"^Globo 3D\. Arraste",True)
find(r"^Mapa 2D$")
time.sleep(1)
shot("03-expert-globe")
x1,y1,x2,y2=map(int,re.findall(r"\d+",globe.attrib["bounds"]))
y=(y1+y2)//2
adb("shell","input","swipe",str(x1+60),str(y),str(x2-60),str(y), "360")
time.sleep(.7)
shot("04-rotated")
assert Path("smoke/03-expert-globe.png").read_bytes()!=Path("smoke/04-rotated.png").read_bytes()
tap(find(r"^Ocorrências$"))
tap(find(r"^(Terremoto|Incêndio|Inundação|Tempestade|Vulcão|Outro evento) · [\s\S]*UTC"))
find(r"^DADOS DA OCORRÊNCIA$")
tap(find(r"^Baixar ficha"))
name=find(r"SMNM-.+\.txt").get("text")
shot("05-export-picker")
tap(find(r"^Save$"))
find(r"^Baixar ficha")
files=adb("shell","find /sdcard/Download /sdcard/Documents -maxdepth 2 -name "+shlex.quote(name)+" 2>/dev/null || true").splitlines()
assert files, "The export file never appeared in Downloads or Documents"
saved=adb("shell","cat",files[0])
assert "SEU MUNDO NESTE MOMENTO" in saved and "Coordenadas:" in saved
print("PASS: APK installed, both modes start with records, globe rotates, and export writes a readable file.")
