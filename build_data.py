"""Fetch hero matchup data from STRATZ into data/*.json. Needs STRATZ_TOKEN."""
import json, os, sys, time, urllib.error, urllib.request

URL = "https://api.stratz.com/graphql"
BRACKETS = ["HERALD_GUARDIAN", "CRUSADER_ARCHON", "LEGEND_ANCIENT", "DIVINE_IMMORTAL"]
HEROES = "{ constants { heroes { id displayName shortName roles { roleId } } } }"
MATCHUP = """query($h: Short!, $br: [RankBracketBasicEnum]) {
  heroStats { matchUp(heroId: $h, bracketBasicIds: $br, take: 200) {
    vs { heroId2 matchCount winCount }
    with { heroId2 matchCount winCount }
  } } }"""

def query(q, variables=None):
    req = urllib.request.Request(URL, json.dumps({"query": q, "variables": variables or {}}).encode(), {
        "Authorization": "Bearer " + os.environ["STRATZ_TOKEN"],
        "Content-Type": "application/json",
        "User-Agent": "STRATZ_API",  # other agents tend to get a 403
    })
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                body = json.load(res)
            if body.get("errors"):
                sys.exit(f"STRATZ query error: {body['errors']}")
            return body["data"]
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500:
                sys.exit(f"STRATZ returned HTTP {e.code}: {e.read()[:300]!r}")
        except urllib.error.URLError as e:
            print("network error:", e)
        time.sleep(15 * (attempt + 1))
    sys.exit("STRATZ kept failing, giving up")

def pairs(rows):
    return {r["heroId2"]: [r["winCount"], r["matchCount"]] for r in rows if r["matchCount"]}

def save_portraits(heroes):
    """Copy portraits next to the site: screen scanning can only read same-site images."""
    for h in heroes:
        try:
            with urllib.request.urlopen(h["img"], timeout=30) as res:
                image = res.read()
        except urllib.error.URLError as e:
            print("no portrait for", h["name"], e)
            continue
        with open(f"data/img/{h['id']}.png", "wb") as f:
            f.write(image)

def main():
    heroes = [{
        "id": h["id"], "name": h["displayName"],
        "img": f"https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/{h['shortName']}.png",
        "roles": [r["roleId"].title() for r in h["roles"] or []],
    } for h in query(HEROES)["constants"]["heroes"] if h["shortName"]]
    os.makedirs("data/img", exist_ok=True)
    save_portraits(heroes)
    for bracket in BRACKETS:
        stats = {}
        for h in heroes:
            found = query(MATCHUP, {"h": h["id"], "br": [bracket]})["heroStats"]["matchUp"]
            if found:
                stats[h["id"]] = {"vs": pairs(found[0]["vs"]), "with": pairs(found[0]["with"])}
            time.sleep(0.5)
        if len(stats) < len(heroes) * 0.9:
            sys.exit(f"{bracket}: only {len(stats)}/{len(heroes)} heroes had data")
        with open(f"data/{bracket}.json", "w") as f:
            json.dump(stats, f, separators=(",", ":"))
        print(bracket, len(stats), "heroes")
    with open("data/heroes.json", "w") as f:
        json.dump({"updated": time.strftime("%Y-%m-%d", time.gmtime()), "heroes": heroes}, f)

if __name__ == "__main__":
    main()