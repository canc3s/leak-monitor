try:
    import tomllib
except ImportError:
    import tomli as tomllib

from typing import List, Tuple
from app.schemas.rule import Rule, Allowlist

def load_rules_from_toml(file_path: str) -> Tuple[List[Rule], Allowlist]:
    try:
        with open(file_path, "rb") as f:
            data = tomllib.load(f)
    except Exception as e:
        print(f"Error loading TOML file: {e}")
        return [], Allowlist()

    # Parse Global Allowlist
    global_allowlist = Allowlist()
    if "allowlist" in data:
        al_data = data["allowlist"]
        global_allowlist = Allowlist(
            description=al_data.get("description"),
            regexes=al_data.get("regexes", []),
            paths=al_data.get("paths", []),
            commits=al_data.get("commits", []),
            stopwords=al_data.get("stopwords", [])
        )

    rules = []
    for rule_data in data.get("rules", []):
        try:
            # Map fields
            allowlists = []
            if "allowlists" in rule_data:
                for al in rule_data["allowlists"]:
                    allowlists.append(Allowlist(
                        description=al.get("description"),
                        regexes=al.get("regexes", []),
                        paths=al.get("paths", []),
                        commits=al.get("commits", []),
                        stopwords=al.get("stopwords", [])
                    ))

            rule = Rule(
                id=rule_data["id"],
                description=rule_data.get("description"),
                regex=rule_data.get("regex", ""),
                keywords=rule_data.get("keywords", []),
                entropy=float(rule_data["entropy"]) if "entropy" in rule_data else None,
                secretGroup=rule_data.get("secretGroup"),
                path=rule_data.get("path"),
                allowlists=allowlists,
                tags=rule_data.get("tags", [])
            )
            rules.append(rule)
        except Exception as e:
            print(f"Error parsing rule {rule_data.get('id', 'unknown')}: {e}")
            continue
            
    return rules, global_allowlist
