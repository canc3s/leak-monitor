import re
import math
from typing import List, Dict, Optional, Set
from app.schemas.rule import Rule, Allowlist

class RuleMatcher:
    def __init__(self, rules: List[Rule], global_allowlist: Optional[Allowlist] = None):
        self.rules = rules
        self.global_allowlist = global_allowlist or Allowlist()
        self._compile_rules()
        self._compile_global_allowlist()

    def update_rules(self, rules: List[Rule]):
        self.rules = rules
        self._compile_rules()
        print(f"RuleMatcher updated with {len(rules)} rules.")

    def _compile_global_allowlist(self):
        self.compiled_global_allowlist = {
            "regexes": [],
            "paths": []
        }
        for pattern in self.global_allowlist.regexes:
            try:
                self.compiled_global_allowlist["regexes"].append(re.compile(pattern, re.IGNORECASE))
            except re.error:
                pass
        for pattern in self.global_allowlist.paths:
            try:
                self.compiled_global_allowlist["paths"].append(re.compile(pattern, re.IGNORECASE))
            except re.error:
                pass

    def _sanitize_regex(self, regex: str) -> str:
        """
        Sanitize Gitleaks (Go) regex for Python compatibility.
        1. Remove inline global flags (?i) and (?m) as we use re.I and re.M.
           Python errors if these are not at the start.
        2. Replace \\z (end of text) with \\Z (Python equivalent).
        """
        if not regex:
            return regex
            
        # Remove standalone (?i) and (?m)
        regex = regex.replace("(?i)", "").replace("(?m)", "")
        
        # Replace \z with \Z
        regex = regex.replace(r"\z", r"\Z")
        
        # Replace POSIX character classes
        regex = regex.replace("[:alnum:]", "a-zA-Z0-9")
        regex = regex.replace("[:alpha:]", "a-zA-Z")
        regex = regex.replace("[:digit:]", "\\d")
        regex = regex.replace("[:xdigit:]", "a-fA-F0-9")
        
        return regex

    def _compile_rules(self):
        self.compiled_rules = []
        
        for rule in self.rules:
            compiled_rule = {
                "rule": rule,
                "regex": None,
                "path_regex": None,
                "allowlist_regexes": [],
                "allowlist_paths": [],
                "keywords_set": set(k.lower() for k in rule.keywords) if rule.keywords else None
            }
            
            # Compile Main Regex
            if rule.regex:
                try:
                    sanitized_regex = self._sanitize_regex(rule.regex)
                    compiled_rule["regex"] = re.compile(sanitized_regex, re.IGNORECASE | re.MULTILINE)
                except re.error as e:
                    print(f"Error compiling regex for rule {rule.id}: {e}")
                    continue # Skip invalid rules

            # Compile Path Regex
            if rule.path:
                try:
                    compiled_rule["path_regex"] = re.compile(rule.path, re.IGNORECASE)
                except re.error:
                    pass

            # Compile Allowlist Regexes
            for allowlist in rule.allowlists:
                for pattern in allowlist.regexes:
                    try:
                        compiled_rule["allowlist_regexes"].append(re.compile(pattern, re.IGNORECASE))
                    except re.error:
                        pass
                for pattern in allowlist.paths:
                    try:
                        compiled_rule["allowlist_paths"].append(re.compile(pattern, re.IGNORECASE))
                    except re.error:
                        pass
            
            self.compiled_rules.append(compiled_rule)

    def _calculate_shannon_entropy(self, text: str) -> float:
        if not text:
            return 0
        entropy = 0
        for x in range(256):
            p_x = float(text.count(chr(x))) / len(text)
            if p_x > 0:
                entropy += - p_x * math.log(p_x, 2)
        return entropy

    def match(self, content: str, file_path: str = "") -> List[Dict]:
        findings = []
        
        # Safety: Skip huge content to prevent memory/CPU spikes
        from app.core.config import settings
        
        # Safety: Skip huge content to prevent memory/CPU spikes
        if len(content) > settings.MAX_FILE_SIZE_BYTES:
            return []
        
        # 0. Global Allowlist Check (Path)
        if file_path:
            for path_regex in self.compiled_global_allowlist["paths"]:
                if path_regex.search(file_path):
                    return [] # Skip file entirely

        # Pre-compute lower content for keyword matching
        content_lower = content.lower()
        
        for item in self.compiled_rules:
            rule: Rule = item["rule"]
            
            # 1. Path Check (if rule applies to specific paths)
            if item["path_regex"]:
                if not item["path_regex"].search(file_path):
                    continue

            # 2. Keyword Pre-filter
            if item["keywords_set"]:
                found_keyword = False
                for keyword in item["keywords_set"]:
                    if keyword in content_lower:
                        found_keyword = True
                        break
                if not found_keyword:
                    continue

            # 3. Regex Match
            if item["regex"]:
                for match in item["regex"].finditer(content):
                    matched_text = match.group(0)
                    
                    # Extract secret group if specified
                    secret = matched_text
                    if rule.secretGroup and rule.secretGroup <= len(match.groups()):
                        secret = match.group(rule.secretGroup)

                    # 4. Entropy Check
                    if rule.entropy:
                        entropy = self._calculate_shannon_entropy(secret)
                        if entropy < rule.entropy:
                            continue

                    # 5. Allowlist Check (Rule Level)
                    if self._is_allowed(item, secret, file_path):
                        continue
                    
                    # 6. Global Allowlist Check (Regex/Secret Level)
                    if self._is_globally_allowed(secret):
                        continue

                    findings.append({
                        "rule_id": rule.id,
                        "description": rule.description,
                        "match": secret,
                        "start_line": content.count('\n', 0, match.start()) + 1,
                        "start_column": match.start() - content.rfind('\n', 0, match.start()),
                        "severity": rule.severity,
                        "save_context": rule.save_context,
                        "context": self._extract_context(content, match.start(), match.end()) if rule.save_context else None
                    })
                                
        return findings

    def _is_allowed(self, compiled_rule: Dict, secret: str, file_path: str) -> bool:
        # Check Rule Allowlist Regexes
        for regex in compiled_rule["allowlist_regexes"]:
            if regex.search(secret):
                return True
        
        # Check Rule Allowlist Paths
        if file_path:
            for path_regex in compiled_rule["allowlist_paths"]:
                if path_regex.search(file_path):
                    return True
                    
        return False

    def _is_globally_allowed(self, secret: str) -> bool:
        for regex in self.compiled_global_allowlist["regexes"]:
            if regex.search(secret):
                return True
        return False

    def _extract_context(self, content: str, start: int, end: int, context_chars: int = None) -> str:
        """Extract context around the match."""
        from app.core.config import settings
        if context_chars is None:
            context_chars = settings.CONTEXT_CHARS
            
        # Calculate start and end indices for context
        ctx_start = max(0, start - (context_chars // 2))
        ctx_end = min(len(content), end + (context_chars // 2))
        
        return content[ctx_start:ctx_end]
