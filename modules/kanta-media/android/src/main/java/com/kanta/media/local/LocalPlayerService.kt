package com.kanta.media.local

import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.widget.Toast
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Metadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.extractor.metadata.id3.TextInformationFrame
import androidx.media3.extractor.metadata.vorbis.VorbisComment
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.kanta.media.KantaCore
import com.kanta.media.TAG

/**
 * Plays music files on this phone. Owns the ExoPlayer(s), the audio effects and the crossfade;
 * LocalPlayback talks to it through a Media3 MediaController (so Android keeps it in the foreground).
 */
@OptIn(UnstableApi::class)
class LocalPlayerService : MediaSessionService() {

    companion object {
        @Volatile var instance: LocalPlayerService? = null
            private set

        /** Unplayable files in a row before giving up (the folder is probably gone). */
        private const val MAX_FAILURES = 25
    }

    private val main = Handler(Looper.getMainLooper())
    private var session: MediaSession? = null
    private lateinit var deck: Deck
    private val player: ExoPlayer get() = deck.player
    private var settings = AudioSettingsK()
    private var crossfader: Crossfader? = null

    /** The next song couldn't be loaded for a fade; let it fail in its own turn instead of retrying. */
    private var noFade = false
    private var failures = 0

    private val audioAttributes = AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build()

    /** The current player's playlist starts this many songs into LocalPlayback's run (after crossfades). */
    var runOffset = 0
        private set

    override fun onCreate() {
        super.onCreate()
        KantaCore.init(applicationContext)
        settings = AudioSettingsK.load(KantaCore.prefs)
        deck = buildDeck(audioFocus = true)
        session = MediaSession.Builder(this, player).setId("kanta-local").build()
        instance = this
        QualityMode.applyMixer(this, settings.quality)
        main.post(tick)
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        if (!player.playWhenReady || player.mediaItemCount == 0) stopSelf()
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        cancelFade()
        session?.release()
        deck.release()
        session = null
        instance = null
        super.onDestroy()
    }

    /**
     * `audioFocus`: only one player may hold it. Two in the same app take it from each other, so a
     * fading-in player would pause the one fading out; it gets the focus when it takes over.
     */
    private fun buildDeck(audioFocus: Boolean): Deck {
        val p = ExoPlayer.Builder(this, QualityMode.renderersFactory(this, settings.quality))
            .setAudioAttributes(audioAttributes, audioFocus)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_LOCAL)
            .build()
        val d = Deck(p, AudioFx(p.audioSessionId).also { it.apply(settings) })
        p.addListener(object : Player.Listener {
            override fun onMetadata(metadata: Metadata) = applyReplayGain(d, metadata)
            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                d.gain = 1f // ReplayGain of the new song arrives with its metadata.
                if (d === deck) noFade = false
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying && d === deck) failures = 0
            }

            override fun onPlayerError(error: PlaybackException) {
                Log.w(TAG, "can't play ${p.currentMediaItem?.mediaId}", error)
                // Not from inside the player's own callback.
                main.post { if (d === deck) skipBroken() else if (crossfader != null) { cancelFade(); noFade = true } }
            }
        })
        return d
    }

    /** The file is gone or damaged: go on with the next song instead of falling silent. */
    private fun skipBroken() {
        if (player.playerError == null) return // already moved on
        cancelFade()
        if (failures++ == 0) {
            val title = player.currentMediaItem?.mediaMetadata?.title ?: ""
            Toast.makeText(this, "Skipped $title: this file can't be played", Toast.LENGTH_SHORT).show()
        }
        if (failures > MAX_FAILURES) return
        if (player.hasNextMediaItem()) {
            player.seekToNextMediaItem()
            player.prepare()
            player.play()
        } else KantaCore.engine.onLocalRunEnded()
    }

    fun cancelFade() {
        crossfader?.cancel()
        crossfader = null
    }

    /** A new run of songs is starting: forget the crossfade offset. */
    fun resetRun() {
        cancelFade()
        noFade = false
        runOffset = 0
    }

    // ---- Settings ----

    fun applySettings(s: AudioSettingsK) {
        val qualityChanged = s.quality != settings.quality
        settings = s
        if (qualityChanged) {
            QualityMode.applyMixer(this, s.quality)
            rebuildPlayer()
        } else {
            deck.fx.apply(s)
        }
    }

    /** New renderers are needed for a new quality: rebuild and carry on where we were. */
    private fun rebuildPlayer() {
        cancelFade()
        val items = (0 until player.mediaItemCount).map { player.getMediaItemAt(it) }
        val index = player.currentMediaItemIndex
        val pos = player.currentPosition
        val playing = player.playWhenReady
        val repeat = player.repeatMode
        val old = deck
        old.player.pause() // gives the audio focus back before the new player asks for it
        deck = buildDeck(audioFocus = true)
        player.repeatMode = repeat
        if (items.isNotEmpty()) {
            player.setMediaItems(items, index, pos)
            player.prepare()
            player.playWhenReady = playing
        }
        session?.player = player
        old.release()
    }

    // ---- Crossfade ----

    private val tick = object : Runnable {
        override fun run() {
            maybeStartCrossfade()
            main.postDelayed(this, 200)
        }
    }

    private fun maybeStartCrossfade() {
        val wantedMs = settings.crossfadeSec * 1000L
        if (wantedMs <= 0 || crossfader != null || noFade || !player.isPlaying) return
        val next = player.nextMediaItemIndex
        if (next == C.INDEX_UNSET || player.repeatMode == Player.REPEAT_MODE_ONE) return
        val dur = player.duration
        if (dur == C.TIME_UNSET || dur < wantedMs * 2) return
        // Less than the setting when someone jumped close to the end.
        val fadeMs = dur - player.currentPosition
        if (fadeMs > wantedMs || fadeMs < 500) return
        // Gapless wins between songs of the same album.
        val a = player.currentMediaItem?.mediaMetadata?.albumTitle
        val b = player.getMediaItemAt(next).mediaMetadata.albumTitle
        if (settings.gapless && a != null && a == b) return

        val rest = (next until player.mediaItemCount).map { player.getMediaItemAt(it) }
        val outgoing = deck
        val incoming = buildDeck(audioFocus = false)
        incoming.fade = 0f
        incoming.player.apply {
            repeatMode = outgoing.player.repeatMode
            setMediaItems(rest, 0, 0)
            prepare()
            play()
        }
        crossfader = Crossfader(main, fadeMs, outgoing, incoming, done = {
            // Swap: the session now drives the incoming player; indices shift by `next`.
            crossfader = null
            runOffset += next
            deck = incoming
            incoming.player.repeatMode = outgoing.player.repeatMode // may have changed during the fade
            session?.player = incoming.player
            outgoing.release()
            incoming.player.setAudioAttributes(audioAttributes, /* handleAudioFocus */ true)
            KantaCore.local.onPlayerSwapped()
        }, aborted = { crossfader = null }).also { it.start() }
    }

    // ---- ReplayGain ----

    private fun applyReplayGain(d: Deck, metadata: Metadata) {
        if (!settings.normalize) return
        var gain: Float? = null
        var peak = 1f
        for (i in 0 until metadata.length()) {
            when (val e = metadata[i]) {
                is VorbisComment -> when (e.key.uppercase()) {
                    "REPLAYGAIN_TRACK_GAIN" -> gain = parseDb(e.value)
                    "REPLAYGAIN_TRACK_PEAK" -> peak = e.value.trim().toFloatOrNull() ?: 1f
                }
                is TextInformationFrame -> when (e.description?.uppercase()) {
                    "REPLAYGAIN_TRACK_GAIN" -> gain = parseDb(e.values.firstOrNull())
                    "REPLAYGAIN_TRACK_PEAK" -> peak = e.values.firstOrNull()?.trim()?.toFloatOrNull() ?: 1f
                }
            }
        }
        gain?.let { d.gain = AudioMath.replayGainToLinear(it, peak).coerceAtMost(1f) }
    }

    private fun parseDb(s: String?): Float? = s?.lowercase()?.replace("db", "")?.trim()?.toFloatOrNull()
}
