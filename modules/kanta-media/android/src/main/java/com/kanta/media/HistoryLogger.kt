package com.kanta.media

/** One song that was listened to, ready to be stored. */
data class HeardSong(
    val source: String,
    val title: String,
    val artist: String,
    val mediaId: String?,
    val startedAt: Long,
    val listenedMs: Long,
)

/**
 * Adds up how long each song is heard, in any of the apps, even while Kanta's screens are closed.
 * Songs heard for 30 s or more go to `log`.
 */
class HistoryLogger(private val ownPkg: String, private val log: (HeardSong) -> Unit) {
    private data class Current(
        val source: String,
        val title: String,
        val artist: String,
        val mediaId: String?,
        val startedAt: Long,
        var listenedMs: Long = 0,
        var playingSince: Long? = null,
    )

    private val current = mutableMapOf<String, Current>()

    companion object {
        const val MIN_LISTEN_MS = 30_000L
        fun shouldLog(listenedMs: Long) = listenedMs >= MIN_LISTEN_MS
    }

    fun onSnapshot(s: SessionSnapshot, now: Long = System.currentTimeMillis()) {
        val source = SessionPick.sourceFor(s.pkg, ownPkg) ?: return
        val title = s.title ?: return
        val artist = s.artist ?: ""
        var c = current[s.pkg]
        if (c != null && (c.title != title || c.artist != artist)) {
            finish(s.pkg, now)
            c = null
        }
        if (c == null) {
            c = Current(source, title, artist, s.mediaId, now)
            current[s.pkg] = c
        }
        // Buffering is silence: a song stuck without a connection isn't being listened to.
        if (s.state == PS.PLAYING) {
            if (c.playingSince == null) c.playingSince = now
        } else {
            settle(c, now)
            if (s.state == PS.STOPPED || s.state == PS.NONE) finish(s.pkg, now)
        }
    }

    /** The app closed or its session ended. Without this its last song would count on forever. */
    fun onGone(pkg: String, now: Long = System.currentTimeMillis()) = finish(pkg, now)

    /** Finish everything (notification access lost, service shutting down). */
    fun flush(now: Long = System.currentTimeMillis()) = current.keys.toList().forEach { finish(it, now) }

    private fun settle(c: Current, now: Long) {
        c.playingSince?.let { c.listenedMs += now - it }
        c.playingSince = null
    }

    private fun finish(pkg: String, now: Long) {
        val c = current.remove(pkg) ?: return
        settle(c, now)
        if (shouldLog(c.listenedMs)) log(HeardSong(c.source, c.title, c.artist, c.mediaId, c.startedAt, c.listenedMs))
    }
}
