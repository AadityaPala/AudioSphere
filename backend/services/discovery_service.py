import asyncio
import logging
import os
import re
import time
from difflib import SequenceMatcher
from urllib.parse import quote

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()

logger = logging.getLogger("audiosphere.discovery")

AUDIUS_API_KEY = os.getenv("AUDIUS_API_KEY")
YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")

AUDIUS_URL = "https://api.audius.co/v1"
YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"
YOUTUBE_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"

# Provider responses are cached briefly to reduce upstream requests. In particular,
# YouTube search.list has a small default daily quota.
_cache = {}
_cache_lock = asyncio.Lock()
CACHE_MAX_ENTRIES = 1000
SEARCH_TTL = 5 * 60
POPULAR_ARTISTS_TTL = 6 * 60 * 60
ARTIST_TRACKS_TTL = 30 * 60
YOUTUBE_RESOLVE_TTL = 24 * 60 * 60
YOUTUBE_REGION_CODE = os.getenv("YOUTUBE_REGION_CODE", "IN")


def cache_get(key):
    item = _cache.get(key)
    if item is None:
        return None

    value, expires_at = item
    if time.monotonic() >= expires_at:
        _cache.pop(key, None)
        return None

    return value


def cache_set(key, value, ttl):
    if len(_cache) >= CACHE_MAX_ENTRIES:
        now = time.monotonic()
        expired = [cache_key for cache_key, (_, expires_at) in _cache.items() if now >= expires_at]
        for cache_key in expired:
            _cache.pop(cache_key, None)
        if len(_cache) >= CACHE_MAX_ENTRIES:
            _cache.pop(next(iter(_cache)), None)

    _cache[key] = (value, time.monotonic() + ttl)


def normalize_name(value):
    value = str(value or "").lower()
    value = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", value)
    value = re.sub(r"\b(official audio|official video|lyrics|lyric video|hd|4k|visualizer|music video)\b", " ", value)
    return re.sub(r"[^a-z0-9]", "", value)


def _as_list(value):
    if isinstance(value, list):
        return value
    if isinstance(value, dict):
        for key in ("data", "items", "results", "tracks", "users"):
            candidate = value.get(key)
            if isinstance(candidate, list):
                return candidate
        return [value]
    return []


def _image_url(value):
    if isinstance(value, str):
        return value
    if not isinstance(value, dict):
        return None

    for key in ("1000x1000", "480x480", "150x150", "high", "medium", "default"):
        candidate = value.get(key)
        if isinstance(candidate, str) and candidate:
            return candidate
        if isinstance(candidate, dict) and candidate.get("url"):
            return candidate["url"]

    return next((item for item in value.values() if isinstance(item, str) and item.startswith("http")), None)


def _artist_name(user):
    if not isinstance(user, dict):
        return str(user or "Unknown artist")
    return user.get("name") or user.get("handle") or user.get("artist_name") or "Unknown artist"


def _normalize_artist(user):
    if not isinstance(user, dict):
        return None

    artist_id = user.get("id")
    name = _artist_name(user)
    if not artist_id or name == "Unknown artist":
        return None

    return {
        "id": "audius:" + str(artist_id),
        "name": name,
        "image": _image_url(user.get("profile_picture") or user.get("cover_photo")),
        "listeners": int(user.get("follower_count") or 0),
        "playcount": int(user.get("total_play_count") or 0),
        "source": "audius",
        "url": user.get("permalink") or (
            "https://audius.co/" + str(user.get("handle"))
            if user.get("handle") else None
        ),
    }


def _normalize_audius_track(track):
    if not isinstance(track, dict):
        return None

    track_id = track.get("id")
    title = track.get("title")
    if not track_id or not title:
        return None

    user = track.get("user") or track.get("artist") or {}
    artist = _artist_name(user)
    duration = track.get("duration")
    try:
        duration = int(float(duration)) if duration is not None else None
    except (TypeError, ValueError):
        duration = None

    handle = user.get("handle") if isinstance(user, dict) else None
    slug = track.get("slug")
    permalink = track.get("permalink")
    if not permalink and handle and slug:
        permalink = "https://audius.co/{}/{}".format(handle, slug)

    return {
        "id": "audius:" + str(track_id),
        "title": title,
        "artist": artist,
        "album": track.get("album_title") or track.get("release_title"),
        "artwork": _image_url(track.get("artwork")) or _image_url(
            user.get("profile_picture") if isinstance(user, dict) else None
        ),
        "duration": duration,
        "url": permalink,
        "streamUrl": AUDIUS_URL + "/tracks/{}/stream".format(quote(str(track_id), safe="")),
        "providerTrackId": str(track_id),
        "source": "audius",
        "youtubeVideoId": None,
        "playable": False,
    }


def _parse_youtube_duration(value):
    if not isinstance(value, str):
        return None
    match = re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", value)
    if not match:
        return None
    hours, minutes, seconds = (int(part or 0) for part in match.groups())
    return hours * 3600 + minutes * 60 + seconds


def _normalize_youtube_video(item, details=None):
    if not isinstance(item, dict):
        return None

    video_id = (item.get("id") or {}).get("videoId") or item.get("videoId")
    snippet = item.get("snippet") or {}
    title = snippet.get("title")
    if not video_id or not title:
        return None

    details = details or {}
    status = details.get("status") or {}
    # Search is already filtered with videoEmbeddable=true. Re-check when
    # videos.list returns an explicit status value.
    if status.get("embeddable") is False:
        return None

    thumbnails = snippet.get("thumbnails") or {}
    thumbnail = (
        (thumbnails.get("high") or {}).get("url")
        or (thumbnails.get("medium") or {}).get("url")
        or (thumbnails.get("default") or {}).get("url")
    )
    content_details = details.get("contentDetails") or {}

    return {
        "id": "youtube:" + str(video_id),
        "title": title,
        "artist": snippet.get("channelTitle") or "Unknown artist",
        "album": None,
        "artwork": thumbnail,
        "duration": _parse_youtube_duration(content_details.get("duration")),
        "url": "https://www.youtube.com/watch?v=" + str(video_id),
        "videoId": str(video_id),
        "youtubeVideoId": str(video_id),
        "source": "youtube",
        "playable": True,
    }


async def audius_request(client, path, **params):
    if not AUDIUS_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Audius is not configured: AUDIUS_API_KEY is missing",
        )

    try:
        response = await client.get(
            AUDIUS_URL + path,
            params=params,
            headers={
                "x-api-key": AUDIUS_API_KEY,
                "Accept": "application/json",
            },
        )
        response.raise_for_status()
        payload = response.json()
    except httpx.TimeoutException as exc:
        logger.warning("Audius request timed out for %s", path)
        raise HTTPException(status_code=504, detail="Audius request timed out") from exc
    except httpx.HTTPStatusError as exc:
        logger.warning("Audius returned HTTP %s for %s", exc.response.status_code, path)
        raise HTTPException(status_code=502, detail="Audius discovery request failed") from exc
    except (httpx.RequestError, ValueError) as exc:
        logger.warning("Audius request failed for %s: %s", path, exc)
        raise HTTPException(status_code=502, detail="Could not retrieve data from Audius") from exc

    if not isinstance(payload, dict) or payload.get("data") is None:
        logger.warning("Audius returned an unexpected response for %s", path)
        raise HTTPException(status_code=502, detail="Audius returned an unexpected response")

    return payload["data"]


async def youtube_request(client, url, **params):
    if not YOUTUBE_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="YouTube is not configured: YOUTUBE_API_KEY is missing",
        )

    params["key"] = YOUTUBE_API_KEY

    try:
        response = await client.get(url, params=params)
        response.raise_for_status()
        payload = response.json()
    except httpx.TimeoutException as exc:
        logger.warning("YouTube request timed out")
        raise HTTPException(status_code=504, detail="YouTube request timed out") from exc
    except httpx.HTTPStatusError as exc:
        logger.warning("YouTube returned HTTP %s", exc.response.status_code)
        raise HTTPException(status_code=502, detail="YouTube discovery request failed") from exc
    except (httpx.RequestError, ValueError) as exc:
        logger.warning("YouTube request failed: %s", exc)
        raise HTTPException(status_code=502, detail="Could not retrieve data from YouTube") from exc

    if not isinstance(payload, dict):
        raise HTTPException(status_code=502, detail="YouTube returned an unexpected response")
    if payload.get("error"):
        logger.warning("YouTube API returned an error response")
        raise HTTPException(status_code=502, detail="YouTube discovery request failed")

    return payload


async def search_youtube_videos(client, query, limit=10):
    query = (query or "").strip()
    limit = max(1, min(int(limit), 20))
    if len(query) < 2 or not YOUTUBE_API_KEY:
        return []

    cache_key = "youtube:search:{}:{}".format(normalize_name(query), limit)
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    search_data = await youtube_request(
        client,
        YOUTUBE_SEARCH_URL,
        part="snippet",
        q=query,
        type="video",
        videoCategoryId="10",
        videoEmbeddable="true",
        videoSyndicated="true",
        order="relevance",
        regionCode=YOUTUBE_REGION_CODE,
        maxResults=limit,
    )

    raw_items = search_data.get("items") or []
    video_ids = []
    for item in raw_items:
        video_id = (item.get("id") or {}).get("videoId")
        if video_id and video_id not in video_ids:
            video_ids.append(video_id)

    details_by_id = {}
    if video_ids:
        try:
            details_data = await youtube_request(
                client,
                YOUTUBE_VIDEOS_URL,
                part="contentDetails,status",
                id=",".join(video_ids[:50]),
            )
            details_by_id = {
                item.get("id"): item
                for item in details_data.get("items", [])
                if item.get("id")
            }
        except HTTPException:
            # Search results already requested embeddable videos. Keep usable
            # snippets when the optional duration/status lookup is unavailable.
            logger.info("YouTube video details lookup was unavailable")

    videos = []
    for item in raw_items:
        video_id = (item.get("id") or {}).get("videoId")
        video = _normalize_youtube_video(item, details_by_id.get(video_id))
        if video:
            videos.append(video)

    cache_set(cache_key, videos, SEARCH_TTL)
    return videos


def _youtube_match_score(track, video):
    track_title = normalize_name(track.get("title"))
    video_title = normalize_name(video.get("title"))
    artist = normalize_name(track.get("artist"))
    channel = normalize_name(video.get("artist"))

    if not track_title or not video_title:
        return 0

    if track_title == video_title:
        score = 5
    elif track_title in video_title or video_title in track_title:
        score = 3
    else:
        similarity = SequenceMatcher(None, track_title, video_title).ratio()
        score = 3 if similarity >= 0.88 else 0

    if artist and (artist in video_title or artist in channel):
        score += 3

    if "official" in video_title or "vevo" in channel or "topic" in channel:
        score += 1

    if any(word in video_title for word in ("live", "cover", "karaoke", "reaction")):
        score -= 2

    return score


async def _find_audius_artist(client, artist_reference):
    reference = str(artist_reference or "").strip()
    if not reference:
        raise HTTPException(status_code=400, detail="Artist is required")

    if reference.startswith("audius:"):
        artist_id = reference.split(":", 1)[1]
        data = await audius_request(client, "/users/{}".format(quote(artist_id, safe="")))
        items = _as_list(data)
        if items:
            return items[0]
        raise HTTPException(status_code=404, detail="Audius artist not found")

    cached = cache_get("audius:artist:{}".format(normalize_name(reference)))
    if cached is not None:
        return cached

    data = await audius_request(
        client,
        "/users/search",
        query=reference,
        limit=10,
        sort_method="relevant",
    )
    users = _as_list(data)
    if not users:
        raise HTTPException(status_code=404, detail="Artist not found on Audius")

    normalized = normalize_name(reference)
    exact = next(
        (
            user for user in users
            if normalize_name(_artist_name(user)) == normalized
            or normalize_name(user.get("handle")) == normalized
        ),
        None,
    )
    selected = exact or users[0]
    cache_set("audius:artist:{}".format(normalize_name(reference)), selected, POPULAR_ARTISTS_TTL)
    return selected


async def get_popular_artists(limit=12):
    limit = max(1, min(int(limit), 30))
    cache_key = "audius:popular_artists:{}".format(limit)
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=httpx.Timeout(15.0, connect=5.0)) as client:
        data = await audius_request(
            client,
            "/users/top",
            limit=limit,
            offset=0,
        )

    artists = [
        artist for artist in (_normalize_artist(user) for user in _as_list(data))
        if artist
    ]
    cache_set(cache_key, artists, POPULAR_ARTISTS_TTL)
    return artists


async def get_artist_details(artist_reference):
    async with httpx.AsyncClient(timeout=httpx.Timeout(15.0, connect=5.0)) as client:
        user = await _find_audius_artist(client, artist_reference)

    artist = _normalize_artist(user)
    if not artist:
        raise HTTPException(status_code=404, detail="Artist not found on Audius")
    return artist


async def get_artist_top_tracks(artist_reference, limit=10):
    limit = max(1, min(int(limit), 30))
    cache_key = "audius:artist_tracks:{}:{}".format(normalize_name(artist_reference), limit)
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=httpx.Timeout(20.0, connect=5.0)) as client:
        user = await _find_audius_artist(client, artist_reference)
        user_id = user.get("id")
        if not user_id:
            raise HTTPException(status_code=404, detail="Artist not found on Audius")

        data = await audius_request(
            client,
            "/users/{}/tracks".format(quote(str(user_id), safe="")),
            limit=limit,
            offset=0,
            sort_method="plays",
            sort_direction="desc",
            filter_tracks="public",
        )

    tracks = [
        track for track in (_normalize_audius_track(item) for item in _as_list(data))
        if track
    ]
    cache_set(cache_key, tracks, ARTIST_TRACKS_TTL)
    return tracks


async def get_trending_tracks(limit=12):
    # AudioSphere's own chart is served by the Java library API, which can
    # aggregate saved tracks across users. Do not substitute a provider chart.
    return []


async def search_discovery(query, limit=10):
    query = (query or "").strip()
    if len(query) < 2:
        return {"artists": [], "tracks": []}

    limit = max(1, min(int(limit), 20))
    cache_key = "discovery:search:{}:{}".format(normalize_name(query), limit)
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    async with httpx.AsyncClient(timeout=httpx.Timeout(20.0, connect=5.0)) as client:
        results = await asyncio.gather(
            audius_request(
                client,
                "/users/search",
                query=query,
                limit=limit,
                sort_method="relevant",
            ),
            audius_request(
                client,
                "/tracks/search",
                query=query,
                limit=limit,
                sort_method="relevant",
            ),
            search_youtube_videos(client, query, limit),
            return_exceptions=True,
        )

    raw_artists, raw_tracks, youtube_videos = results
    provider_errors = []
    if isinstance(raw_artists, Exception):
        provider_errors.append(raw_artists)
        raw_artists = []
    if isinstance(raw_tracks, Exception):
        provider_errors.append(raw_tracks)
        raw_tracks = []
    if isinstance(youtube_videos, Exception):
        provider_errors.append(youtube_videos)
        youtube_videos = []

    artists = [
        artist for artist in (_normalize_artist(user) for user in _as_list(raw_artists))
        if artist
    ]
    audius_tracks = [
        track for track in (_normalize_audius_track(item) for item in _as_list(raw_tracks))
        if track
    ]

    matched_video_ids = set()
    for track in audius_tracks:
        best_video = max(
            youtube_videos,
            key=lambda video: _youtube_match_score(track, video),
            default=None,
        )
        if best_video and _youtube_match_score(track, best_video) >= 7:
            track["youtubeVideoId"] = best_video["youtubeVideoId"]
            track["videoId"] = best_video["videoId"]
            track["playable"] = True
            matched_video_ids.add(best_video["youtubeVideoId"])

    # Keep unmatched YouTube search results as independent playable results.
    # Matched results are represented by the Audius catalogue entry to avoid
    # showing the same recording twice when provider metadata agrees.
    youtube_tracks = [
        video for video in youtube_videos
        if video.get("youtubeVideoId") not in matched_video_ids
    ]

    tracks = audius_tracks + youtube_tracks
    if not artists and not tracks and provider_errors:
        logger.warning("All music discovery providers failed for a search request")
        raise HTTPException(status_code=502, detail="Music search providers are temporarily unavailable")

    payload = {"artists": artists, "tracks": tracks}
    cache_set(cache_key, payload, SEARCH_TTL)
    return payload


async def resolve_youtube_video(client, title, artist, exclude_video_id=None):
    title = (title or "").strip()
    artist = (artist or "").strip()
    if not title or not artist:
        return None
    if not YOUTUBE_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="YouTube is not configured: YOUTUBE_API_KEY is missing",
        )

    cache_key = "youtube:resolve:{}:{}:{}".format(
        normalize_name(artist),
        normalize_name(title),
        exclude_video_id or "",
    )
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    videos = await search_youtube_videos(
        client,
        "{} {}".format(artist, title),
        limit=10,
    )
    if exclude_video_id:
        videos = [video for video in videos if video.get("youtubeVideoId") != exclude_video_id]

    if not videos:
        return None

    best_video = max(videos, key=lambda video: _youtube_match_score(
        {"title": title, "artist": artist},
        video,
    ))
    score = _youtube_match_score({"title": title, "artist": artist}, best_video)

    # Avoid resolving an unrelated video just because it ranked first.
    if score < 6:
        return None

    video_id = best_video.get("youtubeVideoId")
    cache_set(cache_key, video_id, YOUTUBE_RESOLVE_TTL)
    return video_id


async def resolve_discovery_video(artist, title, exclude_video_id=None):
    async with httpx.AsyncClient(timeout=httpx.Timeout(20.0, connect=5.0)) as client:
        return await resolve_youtube_video(client, title, artist, exclude_video_id)


async def get_home_discovery():
    artists = await get_popular_artists(12)
    return {
        "artists": artists,
        "trendingTracks": [],
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
