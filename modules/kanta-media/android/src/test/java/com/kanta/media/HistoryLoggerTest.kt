package com.kanta.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class HistoryLoggerTest {
    private val heard = mutableListOf<HeardSong>()
    private val log = HistoryLogger("com.kanta.app") { heard += it }

    private fun snap(title: String, state: Int = PS.PLAYING, pkg: String = SessionPick.SPOTIFY) =
        SessionSnapshot(pkg, state, title, "Coldplay", null, 266_000, 0, 0, null)

    @Test fun logsASongOnceTheNextOneStarts() {
        log.onSnapshot(snap("Yellow"), now = 0)
        log.onSnapshot(snap("Clocks"), now = 40_000)
        assertEquals(listOf("Yellow" to 40_000L), heard.map { it.title to it.listenedMs })
    }

    @Test fun shortListensAreNotLogged() {
        log.onSnapshot(snap("Yellow"), now = 0)
        log.onSnapshot(snap("Clocks"), now = 29_999)
        assertTrue(heard.isEmpty())
    }

    @Test fun pausesAndBufferingDoNotCount() {
        log.onSnapshot(snap("Yellow"), now = 0)
        log.onSnapshot(snap("Yellow", PS.PAUSED), now = 20_000)
        log.onSnapshot(snap("Yellow"), now = 100_000)
        log.onSnapshot(snap("Yellow", PS.BUFFERING), now = 115_000)
        log.onSnapshot(snap("Yellow", PS.STOPPED), now = 900_000)
        assertEquals(35_000L, heard.single().listenedMs)
    }

    @Test fun aClosedAppStopsCounting() {
        log.onSnapshot(snap("Yellow"), now = 0)
        log.onGone(SessionPick.SPOTIFY, now = 60_000)
        log.flush(now = 9_000_000)
        assertEquals(60_000L, heard.single().listenedMs)
    }

    @Test fun kantasOwnPlayerCountsAndOtherAppsDoNot() {
        log.onSnapshot(snap("Mine", pkg = "com.kanta.app"), now = 0)
        log.onSnapshot(snap("Podcast", pkg = "com.other.app"), now = 0)
        log.flush(now = 50_000)
        assertEquals(listOf("local"), heard.map { it.source })
    }
}
