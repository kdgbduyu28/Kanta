package com.kanta.media.local

import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer

/**
 * One player with its own sound effects. A crossfade has two of these, and each keeps its own
 * equalizer until it is released. Volume is loudness (ReplayGain) times fade, so neither undoes the other.
 */
@OptIn(UnstableApi::class)
class Deck(val player: ExoPlayer, val fx: AudioFx) {
    var gain = 1f
        set(v) { field = v; update() }
    var fade = 1f
        set(v) { field = v; update() }

    private fun update() {
        player.volume = (gain * fade).coerceIn(0f, 1f)
    }

    fun release() {
        fx.release()
        player.release()
    }
}
