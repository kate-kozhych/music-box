from __future__ import annotations

import datetime as dt
from dataclasses import dataclass

USERS = (
    "demo_mira",
    "demo_tomasz",
    "demo_noor",
    "demo_jonas",
    "demo_amara",
    "demo_kenji",
    "demo_sofia",
    "demo_liam",
    "demo_zainab",
    "demo_pavel",
    "demo_ines",
    "demo_oskar",
)

ALBUMS = {
    "homework": "00054665-89fa-33d5-a8f0-1728ea8c32c3",
    "discovery": "48117b90-a16e-34ca-a514-19c702df1158",
    "baduizm": "45536412-c62c-34fc-9524-0bac1d2542c1",
    "protection": "ded46e46-788d-3c1f-b21b-9f5e9c37b1bc",
    "mezzanine": "6f9f6899-c0d3-311d-ae87-a10ae6bc53a9",
    "blue_lines": "8b6f133a-2fdf-3cc2-b84d-1c889adc0939",
    "fantasma": "7ab5258c-d0d7-39f0-b1bb-383a4053c754",
    "michigan": "704a628d-949d-3799-b56c-6eb171901d81",
    "tago_mago": "13d08c0e-14e2-30b2-9ad7-5f501761a8ea",
    "ege_bamyasi": "a4b405a6-0577-3b77-b46d-06af1b98fbd2",
    "mars_audiac": "352b5875-2084-3b25-8663-6741efee6b34",
    "nevermind": "1b022e01-4da6-387b-8658-8678046e4cef",
    "bleach": "f1afec0b-26dd-3db5-9aa1-c91229a74a24",
    "section_80": "ceccd668-a928-4041-a3c3-99a5ce880de9",
    "good_kid": "499c19c8-0dab-4824-884b-6191d145e95b",
    "xy_zed": "67f0e032-a7d6-422e-9257-b7670e1c9e43",
}

FOLLOWS = (
    ("demo_mira", "demo_zainab"),
    ("demo_mira", "demo_amara"),
    ("demo_mira", "demo_noor"),
    ("demo_tomasz", "demo_pavel"),
    ("demo_tomasz", "demo_kenji"),
    ("demo_tomasz", "demo_mira"),
    ("demo_noor", "demo_mira"),
    ("demo_noor", "demo_zainab"),
    ("demo_jonas", "demo_tomasz"),
    ("demo_jonas", "demo_liam"),
    ("demo_amara", "demo_mira"),
    ("demo_amara", "demo_ines"),
    ("demo_kenji", "demo_tomasz"),
    ("demo_kenji", "demo_jonas"),
    ("demo_sofia", "demo_mira"),
    ("demo_liam", "demo_jonas"),
    ("demo_zainab", "demo_noor"),
    ("demo_zainab", "demo_mira"),
    ("demo_pavel", "demo_tomasz"),
    ("demo_pavel", "demo_zainab"),
    ("demo_ines", "demo_amara"),
    ("demo_ines", "demo_kenji"),
    *(("demo_oskar", user) for user in USERS if user != "demo_oskar"),
)

RATINGS = (
    ("demo_mira", "baduizm", 5),
    ("demo_mira", "homework", 3),
    ("demo_tomasz", "homework", 4),
    ("demo_tomasz", "discovery", 5),
    ("demo_tomasz", "mezzanine", 4),
    ("demo_noor", "section_80", 4),
    ("demo_noor", "xy_zed", 4),
    ("demo_jonas", "tago_mago", 5),
    ("demo_jonas", "ege_bamyasi", 4),
    ("demo_jonas", "mars_audiac", 4),
    ("demo_amara", "baduizm", 4),
    ("demo_kenji", "fantasma", 5),
    ("demo_kenji", "mars_audiac", 4),
    ("demo_liam", "bleach", 3),
    ("demo_liam", "nevermind", 5),
    ("demo_zainab", "baduizm", 5),
    ("demo_pavel", "protection", 4),
    ("demo_pavel", "blue_lines", 5),
    ("demo_ines", "fantasma", 4),
    ("demo_oskar", "nevermind", 3),
)


@dataclass(frozen=True, slots=True)
class DemoReview:
    author: str
    album: str
    rating: int
    body: str


REVIEWS = (
    DemoReview(
        "demo_noor",
        "good_kid",
        5,
        "A concept record that actually works as one. The sequencing does half the "
        "storytelling, and the skits never outstay their welcome.",
    ),
    DemoReview(
        "demo_mira",
        "baduizm",
        5,
        "Warm, patient and very sure of itself. The bass sits exactly where it should.",
    ),
    DemoReview(
        "demo_tomasz",
        "homework",
        4,
        "Rough around the edges in the best way. Side one is still a party starter.",
    ),
    DemoReview(
        "demo_jonas",
        "tago_mago",
        5,
        "The rhythm section could carry any record. Best heard loud, start to finish.",
    ),
    DemoReview(
        "demo_pavel",
        "mezzanine",
        5,
        "Dark, heavy and slow. Headphones required, daylight optional.",
    ),
    DemoReview(
        "demo_kenji",
        "fantasma",
        5,
        "A sampler's playground that still hangs together as an album.",
    ),
    DemoReview(
        "demo_liam",
        "bleach",
        3,
        "Sludgier than I remembered. Some great songs hiding under the fuzz.",
    ),
    DemoReview(
        "demo_zainab",
        "xy_zed",
        4,
        "Sharp writing and a confident voice. Short enough to replay straight away.",
    ),
)


@dataclass(frozen=True, slots=True)
class DemoListen:
    user: str
    album: str
    listened_on: dt.date
    rating: int | None
    note: str
    private: bool = False


LISTENS = (
    DemoListen("demo_mira", "baduizm", dt.date(2026, 10, 4), 5, "Sunday morning record."),
    DemoListen("demo_mira", "baduizm", dt.date(2026, 11, 8), None, "Re-listen. Still perfect."),
    DemoListen("demo_mira", "homework", dt.date(2026, 11, 12), None, "", private=True),
    DemoListen("demo_tomasz", "discovery", dt.date(2026, 10, 18), 5, "Train ride listen."),
    DemoListen("demo_tomasz", "homework", dt.date(2026, 11, 2), None, "Re-listen."),
    DemoListen("demo_jonas", "tago_mago", dt.date(2026, 10, 21), 5, "Side two at full volume."),
    DemoListen(
        "demo_jonas", "ege_bamyasi", dt.date(2026, 11, 3), None, "Not sure yet.", private=True
    ),
    DemoListen("demo_kenji", "fantasma", dt.date(2026, 10, 9), 5, ""),
    DemoListen("demo_kenji", "fantasma", dt.date(2026, 11, 14), None, "Third time this month."),
    DemoListen(
        "demo_sofia",
        "blue_lines",
        dt.date(2026, 10, 30),
        None,
        "Late night, lights off.",
        private=True,
    ),
    DemoListen("demo_sofia", "michigan", dt.date(2026, 11, 6), None, "", private=True),
    DemoListen("demo_sofia", "protection", dt.date(2026, 11, 20), 5, "Finally clicked."),
    DemoListen("demo_amara", "baduizm", dt.date(2026, 11, 1), 4, "Recommended by Mira."),
    DemoListen("demo_ines", "fantasma", dt.date(2026, 11, 11), 4, ""),
    DemoListen("demo_liam", "nevermind", dt.date(2026, 11, 15), 5, "Thirty-five years on."),
    DemoListen("demo_pavel", "protection", dt.date(2026, 11, 19), 4, "Rainy day again."),
)


@dataclass(frozen=True, slots=True)
class DemoPost:
    key: str
    author: str
    body: str
    album: str | None = None


POSTS = (
    DemoPost("mira_sunday", "demo_mira", "What is everyone's go-to Sunday morning album?"),
    DemoPost(
        "tomasz_discovery",
        "demo_tomasz",
        "Discovery still sounds like the future to me.",
        "discovery",
    ),
    DemoPost(
        "noor_kendrick",
        "demo_noor",
        "Section.80 deserves more love than it gets.",
        "section_80",
    ),
    DemoPost("jonas_krautrock", "demo_jonas", "Starting a krautrock deep dive. Suggestions?"),
    DemoPost(
        "kenji_cornelius",
        "demo_kenji",
        "Fantasma on vinyl arrived today.",
        "fantasma",
    ),
    DemoPost(
        "pavel_bristol",
        "demo_pavel",
        "Blue Lines or Mezzanine? I can't decide.",
        "blue_lines",
    ),
    DemoPost("liam_first", "demo_liam", "First post. Mostly here for nineties guitar records."),
    DemoPost(
        "zainab_badu",
        "demo_zainab",
        "Baduizm came out almost thirty years ago and still sounds fresh.",
        "baduizm",
    ),
    DemoPost("ines_tropicalia", "demo_ines", "Who else is on a Tom Zé kick this week?"),
    DemoPost("oskar_hello", "demo_oskar", "Hello! Followed everyone, send recommendations."),
)


@dataclass(frozen=True, slots=True)
class DemoComment:
    author: str
    target: tuple[str, str]
    body: str


COMMENTS = (
    DemoComment("demo_zainab", ("post", "mira_sunday"), "Baduizm, obviously."),
    DemoComment("demo_amara", ("post", "mira_sunday"), "Anything by Fela."),
    DemoComment("demo_kenji", ("post", "tomasz_discovery"), "Agreed, and Homework too."),
    DemoComment("demo_liam", ("post", "jonas_krautrock"), "Start with Tago Mago."),
    DemoComment(
        "demo_tomasz", ("post", "jonas_krautrock"), "Then the rest of Can's early records."
    ),
    DemoComment("demo_tomasz", ("post", "pavel_bristol"), "Mezzanine, no contest."),
    DemoComment("demo_mira", ("post", "zainab_badu"), "It really does."),
    DemoComment("demo_mira", ("post", "oskar_hello"), "Welcome! Try Baduizm."),
    DemoComment("demo_mira", ("review", "demo_noor:good_kid"), "Great review."),
    DemoComment("demo_zainab", ("review", "demo_mira:baduizm"), "Couldn't agree more."),
    DemoComment("demo_kenji", ("review", "demo_jonas:tago_mago"), "Now I need to hear it."),
)

LIKES = (
    ("demo_zainab", ("post", "mira_sunday")),
    ("demo_noor", ("post", "mira_sunday")),
    ("demo_sofia", ("post", "mira_sunday")),
    ("demo_oskar", ("post", "mira_sunday")),
    ("demo_kenji", ("post", "tomasz_discovery")),
    ("demo_pavel", ("post", "tomasz_discovery")),
    ("demo_mira", ("post", "noor_kendrick")),
    ("demo_liam", ("post", "jonas_krautrock")),
    ("demo_ines", ("post", "kenji_cornelius")),
    ("demo_tomasz", ("post", "pavel_bristol")),
    ("demo_mira", ("post", "zainab_badu")),
    ("demo_amara", ("post", "ines_tropicalia")),
    ("demo_mira", ("post", "oskar_hello")),
    ("demo_mira", ("review", "demo_noor:good_kid")),
    ("demo_zainab", ("review", "demo_noor:good_kid")),
    ("demo_amara", ("review", "demo_mira:baduizm")),
    ("demo_zainab", ("review", "demo_mira:baduizm")),
    ("demo_kenji", ("review", "demo_tomasz:homework")),
    ("demo_tomasz", ("review", "demo_pavel:mezzanine")),
    ("demo_noor", ("comment", "demo_zainab:mira_sunday")),
    ("demo_mira", ("comment", "demo_amara:mira_sunday")),
)
