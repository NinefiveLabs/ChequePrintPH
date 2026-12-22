"""Only the public repository owner can approve an invitation. No user-supplied target."""
import json, os, re, sys
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError

PUBLIC = "NinefiveLabs/ChequePrintPH"
PRIVATE = "NinefiveLabsPro/ChequePrintPH-Pro"
OWNER = 371788851
TITLE = "[Pro Access] ChequePrintPH Pro"
LABELS = {"Pro Access": "0969da", "Approved": "1a7f37", "Access processed": "6e7781"}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def api(repo, path="", method="GET", data=None, allowed=(200,)):
    token = os.environ.get("PRO_INVITE_TOKEN" if repo == PRIVATE else "GH_TOKEN")
    if not token:
        sys.exit("Missing repository secret PRO_INVITE_TOKEN or workflow token. No request sent.")
    req = Request("https://api.github.com/repos/" + repo + path,
        headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json"},
        data=json.dumps(data).encode() if data is not None else None, method=method)
    try:
        with build_opener(NoRedirect).open(req, timeout=20) as response:
            code, body = response.status, response.read()
    except HTTPError as err:
        code, body = err.code, b""
    if code not in allowed:
        sys.exit(f"GitHub {method} failed with HTTP {code}. Check permissions and organization policies.")
    return code, json.loads(body) if body else None

def pages(repo, path):
    for page in range(1, 21):
        _, rows = api(repo, f"{path}?per_page=100&page={page}")
        yield from rows
        if len(rows) < 100:
            return
    sys.exit("Too many pages. Review manually.")

def eligible(issue, uid):
    labels = {l["name"] for l in issue["labels"]}
    return (issue["state"] == "open" and not issue.get("pull_request")
        and issue["title"] == TITLE and issue["user"]["type"] == "User"
        and issue["user"]["id"] == uid and uid != OWNER
        and {"Pro Access", "Approved"} <= labels and "Access processed" not in labels)

def approve(e):
    if (e["repository"]["full_name"] != PUBLIC or e["sender"]["id"] != OWNER
        or e["action"] != "labeled" or e["label"]["name"] != "Approved"):
        return
    issue = e["issue"]
    uid = issue["user"]["id"]
    if not eligible(issue, uid):
        return
    path = "/issues/" + str(int(issue["number"]))
    events = [v for v in pages(PUBLIC, path + "/events")
              if v["event"] in ("labeled", "unlabeled") and v.get("label", {}).get("name") == "Approved"]
    if not events or events[-1]["event"] != "labeled" or events[-1]["actor"]["id"] != OWNER:
        sys.exit("Cannot verify owner approval.")
    _, repo = api(PRIVATE)
    if not repo["private"] or repo["full_name"] != PRIVATE or repo["owner"]["id"] != 372130308:
        sys.exit("Unexpected target repository.")
    _, current = api(PUBLIC, path)
    if current["id"] != issue["id"] or not eligible(current, uid):
        return
    login = current["user"]["login"]
    if not re.fullmatch("[A-Za-z0-9-]{1,39}", login):
        sys.exit("Invalid account.")
    target = "/collaborators/" + login
    status, _ = api(PRIVATE, target, allowed=(204, 404))
    if status == 204:
        _, info = api(PRIVATE, target + "/permission")
        if info["role_name"] != "read":
            sys.exit("Existing role is not Read. Left unchanged.")
    else:
        pending = next((x for x in pages(PRIVATE, "/invitations")
                        if (x.get("invitee") or {}).get("id") == uid), None)
        if pending:
            if pending["permissions"] not in ("read", "pull"):
                sys.exit("Existing invitation is not Read. Left unchanged.")
        else:
            _, latest = api(PUBLIC, path)
            if latest["id"] != issue["id"] or not eligible(latest, uid) or latest["user"]["login"] != login:
                return
            _, invitation = api(PRIVATE, target, "PUT", {"permission": "pull"}, (201,))
            if invitation["invitee"]["id"] != uid or invitation["permissions"] not in ("read", "pull"):
                sys.exit("Unexpected invitation response. Review immediately.")
    api(PUBLIC, path + "/labels", "POST", {"labels": ["Access processed"]})
    api(PUBLIC, path, "PATCH", {"state": "closed"})

def setup():
    existing = {l["name"] for l in pages(PUBLIC, "/labels")}
    for name, color in LABELS.items():
        if name not in existing:
            api(PUBLIC, "/labels", "POST", {"name": name, "color": color}, (201,))
    print("Labels ready.")

def test():
    global api
    original = api
    for case in ["valid", "outsider", "wrong label", "closed", "processed", "removed", "wrong actor",
                 "pending", "existing", "unrelated", "changed author", "public target", "write"]:
        issue = dict(id=10, number=7, state="closed" if case=="closed" else "open",
            title="other" if case=="unrelated" else TITLE, body="invite @someone-else",
            user=dict(type="User", id=22, login="test-author"),
            labels=[dict(name=n) for n in (list(LABELS) if case=="processed" else list(LABELS)[:2])])
        writes = []
        def mock(repo, path="", method="GET", data=None, allowed=None):
            if method != "GET":
                writes.append((repo,path,method,data))
                return 201, dict(invitee=dict(id=22),permissions="read")
            if path.startswith("/issues/7/events"):
                return 200,[dict(event="labeled", label=dict(name="Approved"),actor=dict(id=1 if case=="wrong actor" else OWNER))]
            if repo == PUBLIC:
                if case=="removed": return 200,dict(issue,labels=[])
                if case=="changed author": return 200,dict(issue,user=dict(id=5,type="User"))
                return 200,issue
            if not path: return 200,dict(private=case!="public target",full_name=PRIVATE,owner=dict(id=372130308))
            if path.startswith("/invitations"):
                return 200,[dict(invitee=dict(id=22),permissions="read")] if case=="pending" else []
            if path.endswith("/permission"): return 200,dict(role_name="write" if case=="write" else "read")
            return (204 if case in ("existing","write") else 404),None
        api = mock
        try:
            approve(dict(repository=dict(full_name=PUBLIC),sender=dict(id=2 if case=="outsider" else OWNER),
                action="labeled",label=dict(name="other" if case=="wrong label" else "Approved"),issue=issue))
        except SystemExit:
            assert case in ("wrong actor","public target","write")
        finally:
            api = original
        assert [w for w in writes if w[0]==PRIVATE] == ([(PRIVATE,"/collaborators/test-author","PUT",{"permission":"pull"})] if case=="valid" else []),case
        assert len(writes)==(3 if case=="valid" else 2 if case in ("pending","existing") else 0),case
    print("13 simulated cases passed. No invitations sent.")

if __name__ == "__main__":
    if sys.argv[1]=="test": test()
    elif sys.argv[1]=="setup": setup()
    elif sys.argv[1]=="approve":
        with open(os.environ["GITHUB_EVENT_PATH"]) as f:
            approve(json.load(f))
