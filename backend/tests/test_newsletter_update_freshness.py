"""Exercise the production newsletter helper without a live DB or mailer."""

import ast
import asyncio
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Dict, List, Optional
import unittest


class FeedCollection:
    def __init__(self, posts):
        self.posts = posts

    async def find(self, query, projection):
        assert projection == {"_id": 0}
        allowed = query.get("orgSlug", {}).get("$in")
        for post in self.posts:
            if allowed is None or post["orgSlug"] in allowed:
                yield {key: value for key, value in post.items() if key != "_id"}


def get_updates(posts, sub=None):
    path = Path(__file__).resolve().parents[1] / "server.py"
    # Import just this helper so the test cannot open production connections.
    module = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    func = next(node for node in module.body if isinstance(node, ast.AsyncFunctionDef)
                and node.name == "_updates_for_sub")
    env = {
        "db": SimpleNamespace(feed=FeedCollection(posts)),
        "datetime": datetime,
        "timedelta": timedelta,
        "timezone": timezone,
        "Optional": Optional,
        "Any": Any,
        "Dict": Dict,
        "List": List,
    }
    exec(compile(ast.Module(body=[func], type_ignores=[]), str(path), "exec"), env)
    now = datetime(2026, 12, 4, 8, 0, tzinfo=timezone.utc)
    return asyncio.run(env["_updates_for_sub"](sub or {}, now=now))


def post(title, time, org="council"):
    return {"_id": title, "title": title, "time": time, "orgSlug": org}


class NewsletterUpdateFreshnessTest(unittest.TestCase):
    def test_general_digest_uses_actual_instants_and_excludes_stale_posts(self):
        posts = [
            post("Summer Fair", "2026-07-16T14:05:19.164061+00:00"),
            post("Future post", "2026-12-05T12:00:00Z"),
            post("No usable date", "not-a-date"),
            post("Just outside the cutoff", "2026-11-20T07:59:59Z"),
            post("At the cutoff", "2026-11-20T09:00:00+01:00"),
            post("Offset earlier", "2026-12-03T23:00:00+02:00"),
            post("UTC later", "2026-12-03T22:00:00Z", "library"),
            post("Naive legacy timestamp", "2026-12-04T06:00:00"),
        ]
        self.assertEqual([r["title"] for r in get_updates(posts)], [
            "Naive legacy timestamp", "UTC later", "Offset earlier", "At the cutoff",
        ])
        self.assertEqual(posts[0]["title"], "Summer Fair")  # Archive data is unchanged.

    def test_followed_organisations_and_latest_twenty_are_preserved(self):
        posts = [post(f"Council update {minute}", f"2026-12-03T20:{minute:02d}:00Z")
                 for minute in range(25)]
        posts.append(post("Library update", "2026-12-04T06:00:00Z", "library"))
        actual = get_updates(posts, {"followed_orgs": ["council"]})
        self.assertEqual([r["title"] for r in actual],
                         [f"Council update {minute}" for minute in range(24, 4, -1)])
        self.assertEqual(get_updates(posts, {"followed_orgs": ["no-updates"]}), [])
