package com.kanta.media

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FollowTest {
    private fun item(title: String, artist: String = "Coldplay", link: String = "https://open.spotify.com/track/x") =
        QueueItemK("t", "spotify", link, title, artist, 266_000)

    private fun snap(title: String?, artist: String = "Coldplay", state: Int = PS.PLAYING) =
        SessionSnapshot(SessionPick.SPOTIFY, state, title, artist, null, 266_000, 0, 0, null)

    @Test fun waitsWhileTheAppStillShowsTheSongBefore() {
        val f = Follow(item("Yellow"), snap("Fix You"))
        f.see(snap("Fix You"))
        assertFalse(f.confirmed)
        f.see(snap("Yellow - Remastered 2021"))
        assertTrue(f.confirmed)
    }

    @Test fun takesAnUnknownTitleAsTheSongThatWasStarted() {
        val f = Follow(item("Spotify song", ""), snap("Fix You"))
        f.see(snap("Paradise", state = PS.PAUSED))
        assertFalse(f.confirmed)
        f.see(snap("Paradise"))
        assertTrue(f.confirmed)
        assertTrue(f.matches(snap("Paradise")))
        assertFalse(f.matches(snap("Clocks")))
    }

    @Test fun autoplayIsNotTakenForASongThatStillWaitsForATap() {
        val f = Follow(item("Yellow"), snap("Fix You"))
        f.see(snap("Clocks"), allowAlias = false)
        assertFalse(f.confirmed)
    }

    @Test fun movedToNext() {
        val f = Follow(item("Yellow"), null)
        f.see(snap("Yellow"))
        assertTrue(f.movedTo(item("Clocks"), snap("Clocks")))
        assertFalse(f.movedTo(item("Clocks"), snap("Yellow")))
        // The same song twice in a row, or one that only starts the same.
        assertFalse(f.movedTo(item("Yellow"), snap("Yellow")))
        assertFalse(f.movedTo(item("Yellow Live"), snap("Yellow")))
        assertTrue(f.movedTo(item("Yellow Live"), snap("Yellow Live")))
    }

    @Test fun notMovedBeforeTheSongWasSeen() {
        // Queue Fix You, Yellow, Fix You: Yellow is loading and the app still shows Fix You.
        val f = Follow(item("Yellow"), snap("Fix You"))
        f.see(snap("Fix You"))
        assertFalse(f.movedTo(item("Fix You"), snap("Fix You")))
    }

    @Test fun collections() {
        for (l in listOf(
            "https://open.spotify.com/album/a", "https://open.spotify.com/playlist/a",
            "https://music.youtube.com/playlist?list=a", "https://music.youtube.com/browse/MPREb_a", "https://music.apple.com/ph/album/a/1",
        )) assertTrue(l, Follow.isCollection(l))
        for (l in listOf(
            "https://open.spotify.com/track/a", "https://music.youtube.com/watch?v=a",
            "https://music.apple.com/ph/song/1", "https://music.apple.com/ph/album/a/1?i=2",
        )) assertFalse(l, Follow.isCollection(l))
    }
}
