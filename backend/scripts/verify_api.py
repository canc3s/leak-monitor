import urllib.request
import urllib.parse
import json
import sys

BASE_URL = "http://localhost:8000/api"

def make_request(method, url, data=None):
    try:
        req = urllib.request.Request(url, method=method)
        if data:
            req.add_header('Content-Type', 'application/json')
            req.data = json.dumps(data).encode()
        
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        print(f"HTTP Error {e.code} {method} {url}: {e.read().decode()}")
        return None
    except Exception as e:
        print(f"Error {method} {url}: {e}")
        return None

def verify_api():
    print("--- Verifying API ---")

    # 1. Sync Rules (to ensure we have data)
    print("\n1. Syncing rules...")
    sync_res = make_request("POST", f"{BASE_URL}/rules/sync")
    if sync_res:
        print("✅ Rules synced")
    else:
        print("❌ Failed to sync rules")

    # 2. Fetch Findings
    print("\n2. Fetching findings...")
    findings = make_request("GET", f"{BASE_URL}/findings?limit=10")
    if findings is not None:
        print(f"✅ Fetched {len(findings)} findings")
    else:
        print("❌ Failed to fetch findings")
        return

    if not findings:
        print("⚠️ No findings to test delete with. Skipping delete tests.")
        return

    # 3. Test Single Delete
    finding_to_delete = findings[0]
    f_id = finding_to_delete['id']
    print(f"\n3. Testing Single Delete (ID: {f_id})...")
    
    del_res = make_request("DELETE", f"{BASE_URL}/findings/{f_id}")
    if del_res and "message" in del_res:
        print("✅ Delete request successful")
    else:
        print("❌ Delete request failed")

    # Verify it's gone
    check_res = make_request("GET", f"{BASE_URL}/findings?limit=5000")
    ids = [f['id'] for f in check_res] if check_res else []
    if f_id not in ids:
        print("✅ Finding verified deleted from list")
    else:
        print("❌ Finding still present in list")

    # 4. Test Bulk Delete
    if len(findings) > 1:
        # Refresh findings list to get current valid IDs
        findings = make_request("GET", f"{BASE_URL}/findings?limit=10")
        if len(findings) >= 2:
            ids_to_delete = [f['id'] for f in findings[:2]]
            print(f"\n4. Testing Bulk Delete (IDs: {ids_to_delete})...")
            
            bulk_del_res = make_request("DELETE", f"{BASE_URL}/findings/", data={"ids": ids_to_delete})
            if bulk_del_res and "message" in bulk_del_res:
                print(f"✅ Bulk delete request successful: {bulk_del_res['message']}")
            else:
                print("❌ Bulk delete request failed")

            # Verify they are gone
            check_res_2 = make_request("GET", f"{BASE_URL}/findings?limit=5000")
            current_ids = [f['id'] for f in check_res_2] if check_res_2 else []
            if all(i not in current_ids for i in ids_to_delete):
                print("✅ All bulk deleted findings verified gone")
            else:
                print("❌ Some bulk deleted findings still present")
        else:
            print("⚠️ Not enough findings for bulk delete test")
    else:
        print("⚠️ Not enough findings for bulk delete test")

if __name__ == "__main__":
    verify_api()
