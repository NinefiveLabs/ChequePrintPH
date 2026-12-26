"""Reconcile owner-only Approved changes against bot receipts on the original request."""
import hashlib, json, os, re, sys
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError

PUBLIC = "NinefiveLabs/ChequePrintPH"
PRIVATE = "NinefiveLabsPro/ChequePrintPH-Pro"
OWNER = 371788851
TITLE = "[Pro Access] ChequePrintPH Pro"
LABELS = {"Pro Access": "0969da", "Approved": "1a7f37", "Access processed": "6e7781", "Revoked": "b42318"}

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
        sep = "&" if "?" in path else "?"
        _, rows = api(repo, f"{path}{sep}per_page=100&page={page}")
        yield from rows
        if len(rows) < 100:
            return
    sys.exit("Too many pages. Review manually.")

def setup():
    existing = {l["name"] for l in pages(PUBLIC, "/labels")}
    for name, color in LABELS.items():
        if name not in existing:
            api(PUBLIC, "/labels", "POST", {"name": name, "color": color}, (201,))
    print("Labels ready.")

BOT = "github-actions[bot]"
READ = {"pull", "read"}
MARK = "<!-- pro-access-v1 "
def fingerprint(inv):
    return hashlib.sha256(str(int(inv["id"])).encode()).hexdigest()

def receipt(path, issue_id, uid):
    last = None
    for c in pages(PUBLIC, path + "/comments"):
        if c["user"]["login"] != BOT or c["user"]["type"] != "Bot":
            continue
        line = (c.get("body") or "").partition("\n")[0]
        if not line.startswith(MARK):
            continue
        match = re.fullmatch(r"<!-- pro-access-v1 (\d+) (\d+) (issued|revoked) ([0-9a-f]{64}) -->", line)
        if not match or (int(match[1]), int(match[2])) != (issue_id, uid):
            sys.exit("Invalid access receipt. Review manually.")
        last = (match[3],match[4])
    return last

def pending_for(uid):
    matches = [i for i in pages(PRIVATE, "/invitations") if (i.get("invitee") or {}).get("id")==uid]
    if len(matches)>1:
        sys.exit("Ambiguous invitations. Review manually.")
    return matches[0] if matches else None

def reconcile(e):
    action = e["action"]
    if (e["repository"]["full_name"] != PUBLIC or e["sender"]["id"] != OWNER
            or action not in ("labeled","unlabeled") or e["label"]["name"] != "Approved"):
        return
    issue = e["issue"]
    uid = int(issue["user"]["id"])
    if uid == OWNER or issue["user"]["type"] != "User" or "pull_request" in issue:
        return
    path = "/issues/" + str(int(issue["number"]))
    grant = action=="labeled"
    def check():
        _, cur = api(PUBLIC,path)
        names = {l["name"] for l in cur["labels"]}
        if (cur["id"] != issue["id"] or cur["user"]["id"] != uid or "pull_request" in cur
                or ("Approved" in names) != grant):
            return None
        if grant and (cur["title"] != TITLE or "Pro Access" not in names):
            return None
        events = [v for v in pages(PUBLIC,path+"/events") if v["event"] in ("labeled","unlabeled")
                  and v.get("label",{}).get("name")=="Approved"]
        if not events or events[-1]["event"]!=action or (events[-1].get("actor") or {}).get("id")!=OWNER:
            sys.exit("Latest label transition is not verified. Retry or review manually.")
        return cur
    current = check()
    if not current:
        return
    last = receipt(path,issue["id"],uid)
    active = bool(last and last[0]=="issued")
    if not grant and not last:
        sys.exit("No bot-issued invitation on this issue. Nothing revoked.")
    login = current["user"]["login"]
    if not re.fullmatch("[A-Za-z0-9-]{1,39}",login):
        sys.exit("Invalid login.")
    _, repo = api(PRIVATE)
    if repo["id"]!=1506536858 or not repo["private"] or repo["full_name"]!=PRIVATE or repo["owner"]["id"]!=372130308:
        sys.exit("Unexpected repository.")
    target = "/collaborators/"+login
    def fresh():
        cur = check()
        return cur and cur["user"]["login"]==login
    def record(state,digest):
        body = MARK + f"{issue['id']} {uid} {state} {digest} -->\n"
        body += ("Read-only invitation issued. / 已发送只读邀请。" if state=="issued"
                 else "Pro access revoked. / 已撤销本次 Pro 授权。")
        api(PUBLIC,path+"/comments","POST",{"body":body},(201,))
    if active != grant:
        pending = pending_for(uid)
        status,_ = api(PRIVATE,target,allowed=(204,404))
        if grant:
            if pending or status==204:
                sys.exit("Pre-existing access or invitation. Not managed by this request.")
            if not fresh():
                return
            _,inv = api(PRIVATE,target,"PUT",{"permission":"pull"},(201,))
            if inv["invitee"]["id"]!=uid or inv["permissions"] not in READ:
                sys.exit("Unexpected invitation response. Review manually.")
            record("issued",fingerprint(inv))
        else:
            if pending:
                if status==204 or fingerprint(pending)!=last[1] or pending["permissions"] not in READ:
                    sys.exit("Different invitation or access. Left untouched.")
                if not fresh():
                    return
                api(PRIVATE,"/invitations/"+str(int(pending["id"])),"DELETE",allowed=(204,))
            elif status==204:
                outside = next((u for u in pages(PRIVATE,"/collaborators?affiliation=outside")
                                if u["id"]==uid and u["login"]==login),None)
                if not outside or outside.get("role_name")!="read":
                    sys.exit("Not a read-only outside collaborator. Left untouched.")
                if not fresh():
                    return
                _, info = api(PRIVATE,target+"/permission")
                if info["user"]["id"]!=uid or info["role_name"]!="read":
                    sys.exit("Role or account changed. Left untouched.")
                api(PRIVATE,target,"DELETE",allowed=(204,))
            if api(PRIVATE,target,allowed=(204,404))[0]!=404 or pending_for(uid):
                sys.exit("Removal is not confirmed. Retry after GitHub finishes processing.")
            record("revoked",last[1])
    if not fresh():
        return
    _, latest = api(PUBLIC,path)
    names = {l["name"] for l in latest["labels"]}
    add, remove = ("Access processed","Revoked") if grant else ("Revoked","Access processed")
    if remove in names:
        api(PUBLIC,path+"/labels/"+remove.replace(" ","%20"),"DELETE",allowed=(200,404))
    if add not in names:
        api(PUBLIC,path+"/labels","POST",{"labels":[add]})
    if latest["state"]=="open":
        api(PUBLIC,path,"PATCH",{"state":"closed"})
    print("Access state reconciled.")

def test():
    global api
    real = api
    author = dict(id=22,login="applicant",type="User")
    ticket = dict(id=100,number=7,title=TITLE,user=author,state="open",body="@other")
    labels = {"Pro Access"}
    comments, writes = [], []
    pending = None
    role = None
    outside = True
    serial = 0
    actor = OWNER
    def mock(repo,path="",method="GET",data=None,allowed=(200,)):
        nonlocal serial,pending,role
        path = path.split("&per_page")[0].split("?per_page")[0]
        if repo==PUBLIC:
            if path.endswith("/events"):
                return 200,[dict(event="labeled" if "Approved" in labels else "unlabeled",
                                 label={"name":"Approved"},actor={"id":actor})]
            if path.endswith("/comments"):
                if method=="POST":
                    comments.append(dict(user=dict(type="Bot",login=BOT),body=data["body"]))
                    return 201,{}
                return 200,comments
            if method=="PATCH":
                ticket.update(data)
            if method=="POST":
                labels.update(data["labels"])
            if method=="DELETE":
                labels.discard(path.split("/")[-1].replace("%20"," "))
            return 200,dict(ticket,labels=[{"name":n} for n in labels])
        assert repo==PRIVATE
        if method!="GET":
            writes.append((method,path,data))
            if method=="PUT":
                assert path=="/collaborators/applicant" and data=={"permission":"pull"}
                serial+=1
                pending=dict(id=serial,invitee=author,permissions="read")
                return 201,pending
            assert method=="DELETE"
            if path.startswith("/invitations/"):
                assert path=="/invitations/"+str(pending["id"])
                pending=None
            else:
                assert path=="/collaborators/applicant" and role=="read"
                role=None
            return 204,None
        if not path:
            return 200,dict(id=1506536858,full_name=PRIVATE,private=True,owner={"id":372130308})
        if path=="/invitations":
            return 200,[pending] if pending else []
        if path.endswith("affiliation=outside"):
            return 200,[dict(author,role_name=role)] if outside else []
        if path.endswith("/permission"):
            return 200,dict(user=author,role_name=role)
        assert path=="/collaborators/applicant"
        return (204 if role else 404),None
    def run(on,blocked=False,sender=OWNER,stale=False):
        if not stale:
            (labels.add if on else labels.discard)("Approved")
        event=dict(action="labeled" if on else "unlabeled",sender=dict(id=sender),label=dict(name="Approved"),
                   issue=dict(ticket),repository=dict(full_name=PUBLIC))
        before=len(writes)
        try:
            reconcile(event)
        except SystemExit:
            assert blocked and len(writes)==before
        else:
            assert not blocked
    api=mock
    try:
        run(True,sender=123)
        run(False,blocked=True)
        actor=9
        run(True,blocked=True)
        actor=OWNER
        run(False,stale=True)
        role="admin"
        run(True,blocked=True)
        role=None
        pending=dict(id=91,invitee=author,permissions="read")
        run(True,blocked=True)
        pending=None
        assert not writes
        run(True)
        assert pending and ticket["state"]=="closed" and "Access processed" in labels
        run(True)
        assert len(writes)==1
        pending["id"]=98
        run(False,blocked=True)
        pending["id"]=1
        run(False)
        assert not pending and "Revoked" in labels and "Access processed" not in labels
        run(False)
        assert len(writes)==2
        run(True)
        assert pending and pending["id"]==2 and "Revoked" not in labels
        pending=None
        for role in ("write","admin","maintain","triage"):
            run(False,blocked=True)
        role="read"
        outside=False
        run(False,blocked=True)
        outside=True
        ticket["title"]="Changed after approval"
        run(False)
        assert not role and "Revoked" in labels
        ticket["title"]=TITLE
        run(True)
        assert pending and "Access processed" in labels and "Revoked" not in labels
        assert [w[0] for w in writes]==["PUT","DELETE","PUT","DELETE","PUT"]
        comments.clear()
        comments.append(dict(user=author,body="<!-- pro-access-v1 100 22 issued "+fingerprint(pending)+" -->"))
        run(False,blocked=True)
        print("PASS: owner, stale events, duplicates, pending cancellation, accepted Read removal, closed reapproval, unrelated and elevated access, forged receipts. Mock only.")
    finally:
        api=real

if __name__=="__main__":
    if sys.argv[1]=="test": test()
    elif sys.argv[1]=="setup": setup()
    elif sys.argv[1]=="reconcile":
        with open(os.environ["GITHUB_EVENT_PATH"]) as f:
            reconcile(json.load(f))
