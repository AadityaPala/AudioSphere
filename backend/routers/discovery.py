import asyncio

from fastapi import APIRouter, HTTPException, Query

from services.discovery_service import (
    get_home_discovery,
    get_popular_artists,
    get_trending_tracks,
    get_artist_details,
    get_artist_top_tracks,
    search_discovery,
    resolve_discovery_video,
)

router = APIRouter(
    prefix="/discovery",
    tags=["Music Discovery"],
)


@router.get("/home")
async def home_discovery():
    try:
        return await get_home_discovery()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Music discovery service failed",
        ) from exc


@router.get("/artists")
async def popular_artists(
    limit: int = Query(12, ge=1, le=30),
):
    try:
        return await get_popular_artists(limit)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not retrieve artists",
        ) from exc


@router.get("/tracks")
async def trending_tracks(
    limit: int = Query(12, ge=1, le=30),
):
    # Kept for API compatibility. The AudioSphere chart is served by the
    # authenticated Java library API and is calculated from saved tracks.
    return await get_trending_tracks(limit)


@router.get("/artists/{artist_id}")
async def artist_details(artist_id: str):
    try:
        return await get_artist_details(artist_id)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not retrieve artist",
        ) from exc


@router.get("/artists/{artist_id}/tracks")
async def artist_tracks(
    artist_id: str,
    limit: int = Query(12, ge=1, le=30),
):
    try:
        artist = await get_artist_details(artist_id)
        tracks = await get_artist_top_tracks(artist_id, limit)
        return {
            "artist": artist,
            "tracks": tracks,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not retrieve artist tracks",
        ) from exc


@router.get("/search")
async def discovery_search(
    q: str = Query(..., min_length=2),
    limit: int = Query(10, ge=1, le=20),
):
    try:
        return await search_discovery(q, limit)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Music search failed",
        ) from exc


@router.get("/resolve")
async def resolve_track(
    artist: str = Query(..., min_length=1),
    title: str = Query(..., min_length=1),
    exclude_video_id: str | None = Query(None, alias="excludeVideoId"),
):
    try:
        video_id = await resolve_discovery_video(
            artist,
            title,
            exclude_video_id,
        )
        return {"videoId": video_id}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Could not resolve track",
        ) from exc
