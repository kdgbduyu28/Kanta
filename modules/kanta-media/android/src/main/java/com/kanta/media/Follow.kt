package com.kanta.media

/**
 * Recognises the queued song in its app. Titles often differ: a song saved offline is only
 * "Spotify song", and YouTube shows the video's title. So the first new song that plays after the
 * start is taken to be ours, and nothing is judged ("ended", "skipped") before it was seen.
 */
class Follow(private val item: QueueItemK, before: SessionSnapshot?) {
    private val beforeTitle = before?.title?.let(QueueRules::normalizeTitle)
    private var alias: String? = null

    /** The song has shown up in the app. */
    var confirmed = false
        private set

    /** Albums and playlists play many songs, so a new title there doesn't mean ours is over. */
    val single = !isCollection(item.link)

    fun matches(s: SessionSnapshot): Boolean =
        QueueRules.isSameSong(item, s.title, s.artist) || (alias != null && s.title?.let(QueueRules::normalizeTitle) == alias)

    fun see(s: SessionSnapshot, allowAlias: Boolean = true) {
        if (confirmed) return
        if (matches(s)) {
            confirmed = true
            return
        }
        val title = s.title?.let(QueueRules::normalizeTitle)
        if (!allowAlias || !s.playing || title.isNullOrEmpty() || title == beforeTitle) return
        alias = title
        confirmed = true
    }

    /**
     * The app is already on the queue's next song (lined up in Spotify, or its autoplay matched).
     * When both fit ("Yellow", then "Yellow (Live)"), only an exact title decides.
     */
    fun movedTo(next: QueueItemK, s: SessionSnapshot): Boolean {
        if (!confirmed || !QueueRules.isSameSong(next, s.title, s.artist)) return false
        if (!matches(s)) return true
        val seen = QueueRules.normalizeTitle(s.title ?: "")
        return seen == QueueRules.normalizeTitle(next.title) && seen != QueueRules.normalizeTitle(item.title) && seen != alias
    }

    companion object {
        fun isCollection(link: String): Boolean =
            link.contains("/playlist") || link.contains("MPREb") || (link.contains("/album/") && !Regex("[?&]i=\\d").containsMatchIn(link))
    }
}
