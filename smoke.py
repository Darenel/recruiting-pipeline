import json, urllib.request, urllib.error, uuid, time
def call(path, body=None, key=None, token=None):
    headers={"Accept":"application/json"}
    if body is not None: headers["Content-Type"]="application/json"
    if key: headers["Idempotency-Key"]=key
    if token: headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(BASE+path, data=None if body is None else json.dumps(body).encode(),headers=headers)
    with urllib.request.urlopen(req,timeout=10) as res:
        return json.load(res)
def wait(fn, seconds=60):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        try:
            value=fn()
            if value: return value
        except (urllib.error.URLError, TimeoutError): pass
        time.sleep(2)
    raise AssertionError("Timed out waiting for backend state")
BASE="http://localhost:8095/api/v1"
login=wait(lambda:call("/auth/login",{"email":"admin@recruiting.local","password":"demo1234"}))
token=login["accessToken"]
assert call("/auth/me",token=token)
assert call("/dashboard/summary",token=token)
assert call("/applications/board",token=token)
assert isinstance(call("/activity",token=token),list)
print("PASS: JWT login, dashboard, board and new activity endpoint")
