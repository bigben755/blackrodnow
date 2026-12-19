# Iteration 29: Org hide/restore/delete, admin-reviewed claims, follow->digest sync, past events
import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_EMAIL = "admin@blackrodnow.co.uk"
ADMIN_PASSWORD = "BlackrodAdmin!2026"
LEGACY_CODE = "Blackr0dN0w!&"

RUN = uuid.uuid4().hex[:6]
SLUG = f"test-iter29-{RUN}"
ORG_NAME = f"TEST_Iter29 Org {RUN}"


def _mongo():
    url = os.environ.get("MONGO_URL") or "mongodb://localhost:27017"
    return MongoClient(url)[os.environ.get("DB_NAME") or "test_database"]


@pytest.fixture(scope="module")
def admin_headers():
    r = requests.post(f"{API}/auth/admin/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=30)
    if r.status_code != 200:
        pytest.skip(f"admin login failed {r.status_code}")
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture(scope="module")
def throwaway_org(admin_headers):
    """Create an approved throwaway org with 1 future + 1 past event; deleted at module end."""
    r = requests.post(f"{API}/admin/organisations", headers=admin_headers, json={
        "slug": SLUG, "name": ORG_NAME, "category": "Community", "email": f"owner-{RUN}@example.com",
        "short": "TEST_ throwaway org",
    }, timeout=30)
    assert r.status_code in (200, 201), r.text
    now = datetime.now(timezone.utc)
    ev_ids = []
    for title, delta in (("TEST_future", 5), ("TEST_past", -5)):
        s = (now + timedelta(days=delta)).isoformat()
        e = (now + timedelta(days=delta, hours=2)).isoformat()
        er = requests.post(f"{API}/events", headers={"X-Admin-Code": LEGACY_CODE}, json={
            "title": f"{title}_{RUN}", "orgSlug": SLUG, "category": "Community", "start": s, "end": e,
            "status": "approved",
        }, timeout=30)
        assert er.status_code in (200, 201), er.text
        ev_ids.append(er.json()["id"])
    yield {"slug": SLUG, "events": ev_ids}
    # cleanup (cascade). Ignore 404 if test already deleted it.
    requests.delete(f"{API}/admin/organisations/{SLUG}", headers=admin_headers, timeout=30)


# --- Hide / Restore ---
class TestHideRestore:
    def test_hide_requires_admin(self, throwaway_org):
        r = requests.post(f"{API}/admin/organisations/{SLUG}/hide", timeout=30)
        assert r.status_code == 403

    def test_hide_removes_from_public(self, admin_headers, throwaway_org):
        ev_future = throwaway_org["events"][0]
        assert any(e.get("orgSlug") == SLUG for e in requests.get(f"{API}/events", timeout=30).json())
        assert any(o["slug"] == SLUG for o in requests.get(f"{API}/organisations", timeout=30).json())
        r = requests.post(f"{API}/admin/organisations/{SLUG}/hide", headers=admin_headers, timeout=30)
        assert r.status_code == 200 and r.json()["status"] == "hidden"
        assert r.json().get("hidden_from_status") == "approved"
        assert not any(o["slug"] == SLUG for o in requests.get(f"{API}/organisations", timeout=30).json())
        assert not any(e.get("orgSlug") == SLUG for e in requests.get(f"{API}/events", timeout=30).json())
        assert not any(p.get("orgSlug") == SLUG for p in requests.get(f"{API}/feed", timeout=30).json())
        ics = requests.get(f"{API}/calendar.ics", timeout=30)
        assert ics.status_code == 200
        assert ev_future not in ics.text and f"TEST_future_{RUN}" not in ics.text

    def test_restore_brings_back(self, admin_headers, throwaway_org):
        r = requests.post(f"{API}/admin/organisations/{SLUG}/restore", headers=admin_headers, timeout=30)
        assert r.status_code == 200 and r.json()["status"] == "approved"
        assert "hidden_from_status" not in r.json()
        assert any(o["slug"] == SLUG for o in requests.get(f"{API}/organisations", timeout=30).json())
        assert any(e.get("orgSlug") == SLUG for e in requests.get(f"{API}/events", timeout=30).json())
        assert f"TEST_future_{RUN}" in requests.get(f"{API}/calendar.ics", timeout=30).text

    def test_delete_requires_admin(self, throwaway_org):
        r = requests.delete(f"{API}/admin/organisations/{SLUG}", timeout=30)
        assert r.status_code == 403


# --- Claims ---
class TestClaims:
    email = f"test-claim-{RUN}@example.com"

    def test_claim_short_message_rejected(self, throwaway_org):
        r = requests.post(f"{API}/organisations/{SLUG}/claim", json={
            "contact_name": "TEST_Claimant", "contact_email": self.email, "message": "short"}, timeout=30)
        assert r.status_code == 400

    def test_claim_flow_approve_redeem_login(self, admin_headers, throwaway_org):
        r = requests.post(f"{API}/organisations/{SLUG}/claim", json={
            "contact_name": "TEST_Claimant", "contact_email": self.email, "contact_phone": "07000000000",
            "message": "I am the secretary of this club"}, timeout=30)
        assert r.status_code == 200, r.text
        claim = r.json()
        assert claim["status"] == "pending" and claim["request_type"] == "claim"
        assert claim["contact_phone"] == "07000000000"
        # duplicate
        d = requests.post(f"{API}/organisations/{SLUG}/claim", json={
            "contact_name": "TEST_Claimant", "contact_email": self.email.upper(),
            "message": "I am the secretary of this club"}, timeout=30)
        assert d.status_code == 409
        assert "already" in d.json()["detail"].lower()
        # unauth review
        u = requests.post(f"{API}/admin/org-edit-requests/{claim['id']}/status", json={"status": "approved"}, timeout=30)
        assert u.status_code == 403
        # approve
        a = requests.post(f"{API}/admin/org-edit-requests/{claim['id']}/status", headers=admin_headers,
                          json={"status": "approved", "reviewer_notes": ""}, timeout=30)
        assert a.status_code == 200, a.text
        assert a.json()["status"] == "approved"
        db = _mongo()
        inv = db.org_member_invites.find_one({"claim_request_id": claim["id"]}, {"_id": 0})
        assert inv and inv["role"] == "owner" and inv["status"] == "pending"
        exp = datetime.fromisoformat(inv["expires_at"])
        assert timedelta(days=6, hours=23) < exp - datetime.now(timezone.utc) <= timedelta(days=7)
        org = db.orgs.find_one({"slug": SLUG}, {"_id": 0})
        assert org.get("managed_by_org") is True
        # redeem
        rd = requests.post(f"{API}/organisations/member-invites/redeem",
                           json={"token": inv["token"], "password": "TestPass123!", "name": "TEST_Claimant"}, timeout=30)
        assert rd.status_code == 200, rd.text
        assert rd.json()["email"] == self.email
        rd2 = requests.post(f"{API}/organisations/member-invites/redeem",
                            json={"token": inv["token"], "password": "TestPass123!", "name": "x"}, timeout=30)
        assert rd2.status_code == 400
        lg = requests.post(f"{API}/organisations/member/login",
                           json={"org_slug": SLUG, "email": self.email, "password": "TestPass123!"}, timeout=30)
        assert lg.status_code == 200, lg.text
        assert lg.json()["member"]["role"] == "owner"
        bad = requests.post(f"{API}/organisations/member/login",
                            json={"org_slug": SLUG, "email": self.email, "password": "wrong-pass"}, timeout=30)
        assert bad.status_code == 401

    def test_claim_decline(self, admin_headers, throwaway_org):
        em = f"test-decline-{RUN}@example.com"
        r = requests.post(f"{API}/organisations/{SLUG}/claim", json={
            "contact_name": "TEST_Decliner", "contact_email": em, "message": "I help run this group sometimes"}, timeout=30)
        assert r.status_code == 200
        cid = r.json()["id"]
        a = requests.post(f"{API}/admin/org-edit-requests/{cid}/status", headers=admin_headers,
                          json={"status": "rejected", "reviewer_notes": "Need more info"}, timeout=30)
        assert a.status_code == 200 and a.json()["status"] == "rejected"
        assert _mongo().org_member_invites.count_documents({"claim_request_id": cid}) == 0
        # after decline, a new pending claim is allowed
        r2 = requests.post(f"{API}/organisations/{SLUG}/claim", json={
            "contact_name": "TEST_Decliner", "contact_email": em, "message": "Second try with more detail"}, timeout=30)
        assert r2.status_code == 200


# --- Follow sync ---
class TestFollowSync:
    def test_follow_after_subscribe_syncs(self, admin_headers, throwaway_org):
        email = f"test-follow-{RUN}@example.com"
        device = f"TEST_dev_{RUN}"
        try:
            s = requests.post(f"{API}/subscribe", json={"email": email, "device_id": device}, timeout=30)
            assert s.status_code == 200 and s.json()["ok"]
            f = requests.post(f"{API}/follows", json={"device_id": device, "kind": "org", "value": SLUG, "action": "add"}, timeout=30)
            assert f.status_code == 200 and SLUG in f.json().get("orgs", [])
            subs = requests.get(f"{API}/admin/subscribers", params={"q": email}, headers=admin_headers, timeout=30).json()
            rows = subs if isinstance(subs, list) else (subs.get("subscribers") or subs.get("items") or [])
            row = next(x for x in rows if x["email"] == email)
            assert SLUG in row.get("followed_orgs", [])
            f2 = requests.post(f"{API}/follows", json={"device_id": device, "kind": "org", "value": SLUG, "action": "remove"}, timeout=30)
            assert f2.status_code == 200 and SLUG not in f2.json().get("orgs", [])
            sub = _mongo().subscribers.find_one({"email": email}, {"_id": 0})
            assert SLUG not in (sub.get("followed_orgs") or [])
        finally:
            db = _mongo()
            db.subscribers.delete_one({"email": email})
            db.follows.delete_one({"device_id": device})


# --- Delete cascade (last) ---
class TestZDelete:
    def test_delete_cascade(self, admin_headers, throwaway_org):
        r = requests.delete(f"{API}/admin/organisations/{SLUG}", headers=admin_headers, timeout=30)
        assert r.status_code == 200, r.text
        assert r.json()["deleted"] is True and r.json()["events_removed"] == 2
        assert requests.get(f"{API}/organisations/{SLUG}", timeout=30).status_code == 404
        db = _mongo()
        assert db.events.count_documents({"orgSlug": SLUG}) == 0
        assert db.org_edit_requests.count_documents({"org_slug": SLUG}) == 0
        assert db.org_members.count_documents({"org_slug": SLUG}) == 0
        assert db.org_member_invites.count_documents({"org_slug": SLUG}) == 0
