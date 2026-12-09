"""Rebuild the Garmin Connect IQ device database from Garmin's developer pages.

    python3 ~/.claude/skills/garmin-devices/scripts/update_devices.py [--out PATH]

Writes to PATH, or by default to the shared cache at ../resources/devices.json. A project whose build reads the
device list passes its own committed file as --out. Leaves the file unchanged if the refresh is incomplete or invalid.
"""
import argparse
import re
import urllib.request
import json
import concurrent.futures
import os
from datetime import datetime

INDEX_URL = "https://developer.garmin.com/connect-iq/device-reference/"
COMPATIBLE_URL = "https://developer.garmin.com/connect-iq/compatible-devices/"

def fetch_url(url):
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'}
    )
    with urllib.request.urlopen(req) as response:
        return response.read().decode('utf-8')

def main():
    parser = argparse.ArgumentParser(description="Rebuild the Garmin Connect IQ device database.")
    parser.add_argument("--out", help="file to write (default: the shared cache next to this script)")
    args = parser.parse_args()
    print("Fetching index page...")
    try:
        index_html = fetch_url(INDEX_URL)
    except Exception as e:
        raise SystemExit(f"Error fetching index page: {e}; devices.json left unchanged.")

    matches = re.findall(r'href="/connect-iq/device-reference/([^/]+)/"[^>]*>([^<]+)</a>', index_html)

    id_to_name = {}
    seen = set()
    for identifier, name in matches:
        if identifier == "device-reference" or identifier in seen:
            continue
        seen.add(identifier)
        clean_name = name.replace("®", "").replace("™", "").strip()
        id_to_name[identifier] = clean_name

    print("Fetching compatible devices page...")
    try:
        compat_html = fetch_url(COMPATIBLE_URL)
    except Exception as e:
        raise SystemExit(f"Error fetching compatible devices page: {e}; devices.json left unchanged.")

    tr_blocks = re.findall(r'<tr>(.*?)</tr>', compat_html, re.DOTALL)

    name_to_compat = {}
    for tr in tr_blocks:
        name_match = re.search(r'<div class="c\d{2,4}">([^<]+)</div>', tr)
        if not name_match:
            continue
        name = name_match.group(1).replace("®", "").replace("™", "").strip()
        
        tds = re.findall(r'<td class="c\d{2,4}">(.*?)</td>', tr)
        if len(tds) >= 4:
            resolution = re.sub(r'<!--.*?-->', '', tds[0]).replace(' ', '').replace('x', ' x ').strip()
            shape = tds[1].strip()
            tech = tds[2].strip()
            api = tds[3].strip()
            
            name_to_compat[name] = {
                "resolution": resolution,
                "shape": shape,
                "tech": tech,
                "api_level": api
            }

    # Helper to parse single device HTML
    def parse_device_details(identifier, display_name):
        page_data_url = f"https://developer.garmin.com/page-data/connect-iq/device-reference/{identifier}/page-data.json"
        try:
            page_data_str = fetch_url(page_data_url)
            page_data = json.loads(page_data_str)
            file_name = page_data["result"]["pageContext"]["fileName"]
        except Exception as e:
            return identifier, {"error": f"Failed to fetch page-data.json: {e}"}
            
        url = f"https://developer.garmin.com/connect-iq/articles/{file_name}"
        try:
            html = fetch_url(url)
        except Exception as e:
            return identifier, {"error": f"Failed to fetch static HTML: {e}"}
        
        tbody_match = re.search(r'<tbody[^>]*>(.*?)</tbody>', html, re.DOTALL)
        attrs = {}
        if tbody_match:
            tbody = tbody_match.group(1)
            rows = re.findall(r'<tr[^>]*>(.*?)</tr>', tbody, re.DOTALL)
            for row in rows:
                tds = re.findall(r'<td[^>]*>(.*?)</td>', row, re.DOTALL)
                if len(tds) == 2:
                    k = re.sub(r'<[^>]+>', '', tds[0]).strip()
                    v = re.sub(r'<[^>]+>', '', tds[1]).strip()
                    attrs[k] = v
                    
        mem_limits = {}
        rows = re.findall(r'<tr[^>]*>(.*?)</tr>', html, re.DOTALL)
        for row in rows:
            tds = re.findall(r'<td[^>]*>(.*?)</td>', row, re.DOTALL)
            if len(tds) == 3:
                app_type = re.sub(r'<[^>]+>', '', tds[0]).strip()
                limit_str = re.sub(r'<[^>]+>', '', tds[1]).strip()
                if limit_str.isdigit():
                    mem_limits[app_type] = int(limit_str)
                    
        details = {
            "id": identifier,
            "name": display_name,
            "screen_shape": attrs.get("Screen Shape", ""),
            "screen_resolution": attrs.get("Screen Size", ""),
            "display_colors": attrs.get("Display Colors", ""),
            "touch": attrs.get("Touch", "") == "True",
            "buttons": [b.strip() for b in attrs.get("Buttons", "").split(",") if b.strip()] if attrs.get("Buttons") else [],
            "launcher_icon_size": attrs.get("Launcher Icon Size", ""),
            "memory_limits": mem_limits
        }
        return identifier, details

    device_details = {}
    print("Downloading and parsing device details in parallel...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=30) as executor:
        futures = {
            executor.submit(parse_device_details, identifier, name): identifier 
            for identifier, name in id_to_name.items()
        }
        for future in concurrent.futures.as_completed(futures):
            identifier = futures[future]
            try:
                ident, details = future.result()
                if "error" not in details:
                    device_details[ident] = details
                else:
                    print(f"Error fetching details for {identifier}: {details['error']}")
            except Exception as e:
                print(f"Exception for {identifier}: {e}")

    merged_devices = []
    for identifier, name in id_to_name.items():
        details = device_details.get(identifier, {})
        if not details:
            continue
        
        compat = name_to_compat.get(name, {})
        if not compat:
            normalized_name = re.sub(r'[^a-zA-Z0-9]', '', name).lower()
            for k, v in name_to_compat.items():
                if re.sub(r'[^a-zA-Z0-9]', '', k).lower() == normalized_name:
                    compat = v
                    break
                    
        details["api_level"] = compat.get("api_level", "")
        details["screen_technology"] = compat.get("tech", "")
        if not details["screen_resolution"] and compat.get("resolution"):
            details["screen_resolution"] = compat["resolution"]
        if not details["screen_shape"] and compat.get("shape"):
            details["screen_shape"] = compat["shape"]
            
        merged_devices.append(details)

    missing = len(id_to_name) - len(merged_devices)
    if not merged_devices or missing:
        raise SystemExit(f"Incomplete refresh ({missing} devices missing); devices.json left unchanged.")

    invalid = {d.get("id", "?"): problems for d in merged_devices if (problems := device_problems(d))}
    if invalid:
        for ident, problems in sorted(invalid.items()):
            print(f"Invalid record for {ident}: {', '.join(problems)}")
        raise SystemExit(f"{len(invalid)} invalid device records; devices.json left unchanged.")

    output_data = {
        "last_updated": datetime.utcnow().isoformat() + "Z",
        "devices": merged_devices
    }

    script_dir = os.path.dirname(os.path.abspath(__file__))
    filepath = os.path.abspath(args.out) if args.out else os.path.join(script_dir, "..", "resources", "devices.json")
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    
    with open(filepath, 'w') as f:
        json.dump(output_data, f, indent=2)

    print(f"Successfully updated {filepath} with {len(merged_devices)} devices.")

SIZE_PATTERN = re.compile(r"\d+ x \d+")
API_PATTERN = re.compile(r"\d+(\.\d+)*")


def device_problems(device):
    """Returns what is wrong with a merged device record (empty when valid).

    Guards the cache against an error page or an unmatched compatibility row
    replacing good data with records that build generation cannot use.
    """
    problems = [key for key in ("id", "name", "screen_shape") if not device.get(key)]
    for key in ("screen_resolution", "launcher_icon_size"):
        if not SIZE_PATTERN.fullmatch(str(device.get(key) or "")):
            problems.append(key)
    if not API_PATTERN.fullmatch(str(device.get("api_level") or "")):
        problems.append("api_level")
    if not device.get("memory_limits"):
        problems.append("memory_limits")
    return problems


if __name__ == "__main__":
    main()
