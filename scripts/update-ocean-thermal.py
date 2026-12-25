#!/usr/bin/env python3
"""Publish NOAA OISST v2.1 daily temperatures/anomalies as shared int16 grids."""
from __future__ import annotations
import argparse
import gzip
import hashlib
import json
import os
from pathlib import Path
import tempfile
import time
from datetime import datetime, timedelta, timezone
import urllib.error
import urllib.request

import numpy as np
from netCDF4 import Dataset

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
MANIFEST = "ocean-thermal.json"
BASE = "https://www.ncei.noaa.gov/data/sea-surface-temperature-optimum-interpolation/v2.1/access/avhrr"
SOURCE = "https://www.ncei.noaa.gov/products/optimum-interpolation-sst"
MISSING = -32768
GRID = {"rows": 720, "columns": 1440, "lat0": 89.875, "lon0": -179.875, "latStep": -.25, "lonStep": .25, "scale": .01, "missing": MISSING, "encoding": "int16-le-gzip"}

def iso(value):
    return value.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

def candidates(now):
    for offset in range(1, 8):
        day = (now - timedelta(days=offset)).strftime("%Y%m%d")
        for pre in [True, False]:
            suffix = "_preliminary" if pre else ""
            yield day, pre, f"{BASE}/{day[:6]}/oisst-avhrr-v02r01.{day}{suffix}.nc"

def download(url,timeout=20):
    req=urllib.request.Request(url, headers={"User-Agent":"SeuMundoMonitor/4.0 (public-data visualization)"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        payload=response.read(8_000_001)
    if len(payload)>8_000_000 or not payload.startswith(b"\x89HDF\r\n\x1a\n"):
        raise ValueError("Unexpected NOAA NetCDF4 response")
    return payload

def raw_field(ds, name):
    v=ds.variables[name]
    if tuple(v.dimensions)!=("time","zlev","lat","lon") or tuple(v.shape)!=(1,1,720,1440) or str(v.dtype)!="int16":
        raise ValueError(f"{name}: unexpected grid")
    if abs(float(v.scale_factor)-.01)>1e-6 or float(v.add_offset)!=0:
        raise ValueError(f"{name}: unexpected scale/offset")
    v.set_auto_maskandscale(False)
    values=np.asarray(v[0,0])
    mask=(values == int(v._FillValue)) | (values < int(v.valid_min)) | (values > int(v.valid_max))
    return values, mask

def extract(path, day, pre, source_file, now):
    with Dataset(path, "r") as ds:
        if ds.id != f"oisst-avhrr-v02r01.{day}{'_preliminary' if pre else ''}.nc" or ds.product_version!="Version v02r01":
            raise ValueError("Unexpected NOAA product or date")
        valid=datetime.strptime(day,"%Y%m%d").replace(tzinfo=timezone.utc)
        if ds.time_coverage_start != iso(valid) or ds.time_coverage_end != iso(valid+timedelta(days=1,seconds=-1)):
            raise ValueError("NOAA coverage date mismatch")
        published=datetime.fromisoformat(ds.date_created.replace("Z","+00:00"))
        if published < valid or published > now+timedelta(minutes=5):
            raise ValueError("Invalid source publication timestamp")
        if not np.allclose(ds["lat"][:], np.arange(-89.875,90,.25)) or not np.allclose(ds["lon"][:],np.arange(.125,360,.25)) or ds["zlev"][0]!=0:
            raise ValueError("Unexpected NOAA grid centres")
        if "1971-2000" not in ds.references:
            raise ValueError("Unknown anomaly climatology")
        ice, ice_missing = raw_field(ds,"ice")
        ice_mask=(~ice_missing)&(ice>0)
        products={}
        counts={}
        for name, var in [("sst","sst"),("anomaly","anom")]:
            values, missing=raw_field(ds,var)
            missing|=ice_mask
            packed=np.where(missing,MISSING,values)
            # NOAA row order south to north and longitude 0..360; convert to
            # centres -179.875..179.875, rows north to south, signed LE.
            packed=np.concatenate((packed[::-1,720:],packed[::-1,:720]),axis=1).astype("<i2")
            valid_values=packed[packed!=MISSING]
            if not 300_000 < valid_values.size < 850_000:
                raise ValueError(f"{name}: implausible coverage {valid_values.size}")
            payload=gzip.compress(packed.tobytes(),compresslevel=7,mtime=0)
            digest=hashlib.sha256(payload).hexdigest()
            filename=f"ocean-{name}-{day}-{digest[:12]}.i16.gz"
            products[name]=(filename,payload,{"path":filename,"unit":"°C","sha256":digest,"validCells":int(valid_values.size),"min":round(float(valid_values.min())*.01,2),"max":round(float(valid_values.max())*.01,2)})
            counts[name]=int(valid_values.size)
    manifest={"schemaVersion":1,"source":"NOAA/NCEI OISST v2.1","sourceUrl":SOURCE,"sourceFileUrl":source_file,"observedAt":iso(valid),"sourcePublishedAt":iso(published),"generatedAt":iso(now),"preliminary":pre,"climatology":"1971–2000","kind":"observation-based-interpolated-daily-analysis","icePolicy":"exclude-positive-NOAA-sea-ice-concentration","grid":GRID,"layers":{key:value[2] for key,value in products.items()}}
    return manifest, products

def atomic_write(path, payload):
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as handle:
        handle.write(payload)
        temporary=Path(handle.name)
    try:
        os.chmod(temporary,0o644)
        os.replace(temporary,path)
    finally:
        temporary.unlink(missing_ok=True)

def write_products(output, manifest, products):
    output.mkdir(parents=True,exist_ok=True)
    for filename,payload,_ in products.values():
        atomic_write(output/filename,payload)
    # Manifest switches atomically AFTER both referenced layers exist.
    atomic_write(output/MANIFEST,(json.dumps(manifest,ensure_ascii=False,separators=(",",":"))+"\n").encode())
    # Keep older immutable assets for seven days to tolerate CDN-cached manifests.
    oldest=(datetime.fromisoformat(manifest["observedAt"].replace("Z","+00:00"))-timedelta(days=7)).strftime("%Y%m%d")
    for candidate in output.glob("ocean-*.i16.gz"):
        parts=candidate.name.split("-")
        if len(parts)==4 and parts[2].isdigit() and parts[2]<oldest:
            candidate.unlink()
    print(f"OISST {manifest['observedAt']} {'preliminary' if manifest['preliminary'] else 'final'}", [(key, data[2]["validCells"],len(data[1])) for key,data in products.items()])

def previous_valid(output):
    try:
        prior=json.loads((output/MANIFEST).read_text())
        if prior["schemaVersion"]!=1 or prior["grid"]!=GRID: return None
        for item in prior["layers"].values():
            path=output/item["path"]
            if path.parent!=output or hashlib.sha256(path.read_bytes()).hexdigest()!=item["sha256"]: return None
        return prior
    except (ValueError,OSError,TypeError,KeyError):
        return None

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--input", type=Path)
    parser.add_argument("--day")
    parser.add_argument("--final",action="store_true")
    parser.add_argument("--output", type=Path,default=DATA)
    args=parser.parse_args()
    now=datetime.now(timezone.utc)
    if args.input:
        day=datetime.strptime(args.day,"%Y%m%d").strftime("%Y%m%d")
        pre=not args.final
        url=f"{BASE}/{day[:6]}/oisst-avhrr-v02r01.{day}{'_preliminary' if pre else ''}.nc"
        manifest,products=extract(args.input,day,pre,url,now)
        write_products(args.output,manifest,products)
        return 0
    prior=previous_valid(args.output)
    prior_day=prior["observedAt"][:10].replace("-","") if prior else ""
    deadline=time.monotonic()+100
    for day,pre,url in candidates(now):
        remaining=deadline-time.monotonic()
        if remaining<=1:break
        if prior and day<=prior_day:
            print("OISST: mantendo última leitura íntegra; sem dado mais recente")
            return 0
        try:
            payload=download(url,min(20,remaining))
            with tempfile.NamedTemporaryFile(suffix=".nc") as f:
                f.write(payload);f.flush()
                manifest,products=extract(f.name,day,pre,url,now)
            write_products(args.output,manifest,products)
            return 0
        except (urllib.error.URLError,TimeoutError,OSError,KeyError,ValueError,RuntimeError) as exc:
            print(f"OISST {day} {'preliminar' if pre else 'final'}: {type(exc).__name__} {exc}")
    print("OISST indisponível; não criar dados fictícios ou substituir a última leitura.")
    return 0

if __name__=="__main__":
    raise SystemExit(main())
