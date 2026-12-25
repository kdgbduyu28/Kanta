package com.kanta.media.local

import android.os.Handler
import android.os.SystemClock
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi

/**
 * Ramps from one deck to the other over `fadeMs` (equal-power), then calls `done`.
 * The listener still controls the outgoing song: when it is paused or moved back, the fade is
 * called off (`aborted`) and that song goes on at full volume.
 */
@OptIn(UnstableApi::class)
class Crossfader(
    private val handler: Handler,
    private val fadeMs: Long,
    private val outgoing: Deck,
    private val incoming: Deck,
    private val done: () -> Unit,
    private val aborted: () -> Unit,
) {
    private var startedAt = 0L
    private var over = false

    private val step = object : Runnable {
        override fun run() {
            if (over) return
            val p = outgoing.player
            val left = if (p.duration == C.TIME_UNSET) 0L else p.duration - p.currentPosition
            val atEnd = p.playbackState == Player.STATE_ENDED || left <= 200
            // Suppressed: a call or another app took the sound for a moment.
            val silenced = !p.playWhenReady || p.playbackSuppressionReason != Player.PLAYBACK_SUPPRESSION_REASON_NONE
            if (left > fadeMs + 1000 || (!atEnd && silenced)) {
                cancel()
                return aborted()
            }
            val elapsed = SystemClock.elapsedRealtime() - startedAt
            val (o, i) = AudioMath.crossfadeVolumes(elapsed, fadeMs)
            outgoing.fade = o
            incoming.fade = i
            if (elapsed >= fadeMs || (atEnd && !p.isPlaying)) {
                over = true
                incoming.fade = 1f
                done()
            } else handler.postDelayed(this, 50)
        }
    }

    fun start() {
        startedAt = SystemClock.elapsedRealtime()
        // Otherwise the outgoing player rolls on into the next song itself, and it is heard twice.
        outgoing.player.pauseAtEndOfMediaItems = true
        handler.post(step)
    }

    fun cancel() {
        if (over) return
        over = true
        handler.removeCallbacks(step)
        outgoing.player.pauseAtEndOfMediaItems = false
        outgoing.fade = 1f
        incoming.release()
    }
}
