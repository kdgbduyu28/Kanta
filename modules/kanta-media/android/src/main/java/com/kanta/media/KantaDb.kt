package com.kanta.media

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.util.Log
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors

/**
 * The same kanta.db that JS opens with expo-sqlite (filesDir/SQLite/kanta.db, WAL).
 * JS owns the schema; Kotlin only writes plays, queue and queue_state.
 *
 * Everything runs on one background thread, in order: JS may hold the file for a moment, and
 * waiting for it on the main thread would freeze the screen and the lock-screen controls.
 */
class KantaDb(private val context: Context) {
    private val io = Executors.newSingleThreadExecutor()
    private var db: SQLiteDatabase? = null // only touched on `io`

    private fun open(): SQLiteDatabase? {
        db?.let { if (it.isOpen) return it }
        val file = File(context.filesDir, "SQLite/kanta.db")
        if (!file.exists()) return null // JS has not created it yet (app never opened).
        return try {
            // WAL, like JS: without the flag Android tries to switch the shared file back to another
            // journal mode. (Android itself waits 2.5 s for a busy file.)
            val flags = SQLiteDatabase.OPEN_READWRITE or
                SQLiteDatabase.ENABLE_WRITE_AHEAD_LOGGING or
                SQLiteDatabase.NO_LOCALIZED_COLLATORS
            SQLiteDatabase.openDatabase(file.path, null, flags).also { db = it }
        } catch (e: Exception) {
            Log.w(TAG, "open kanta.db failed", e)
            null
        }
    }

    private inline fun <T> use(fallback: T, block: (SQLiteDatabase) -> T): T {
        val d = open() ?: return fallback
        return try {
            block(d)
        } catch (e: Exception) {
            Log.w(TAG, "kanta.db query failed", e)
            fallback
        }
    }

    /** Stores a play, linked to the saved song when there is one. `done` runs on the database thread. */
    fun logPlay(p: HeardSong, done: () -> Unit) = io.execute {
        val trackId = findTrackId(p.source, SessionPick.sourceIdFromMediaId(p.source, p.mediaId), p.title, p.artist)
        insertPlay(trackId, p)
        done()
    }

    private fun insertPlay(trackId: String?, p: HeardSong) = use(Unit) {
        it.insert("plays", null, ContentValues().apply {
            put("id", UUID.randomUUID().toString())
            if (trackId != null) put("track_id", trackId) else putNull("track_id")
            put("source", p.source)
            put("title", p.title)
            put("artist", p.artist)
            put("started_at", p.startedAt)
            put("listened_ms", p.listenedMs)
        })
    }

    /** Finds a saved song for a session: by source id first, then by normalized title + artist. */
    private fun findTrackId(source: String, sourceId: String?, title: String, artist: String): String? = use(null) find@{ d ->
        if (sourceId != null) {
            d.rawQuery("SELECT id FROM tracks WHERE source = ? AND source_id = ?", arrayOf(source, sourceId)).use { c ->
                if (c.moveToFirst()) return@find c.getString(0)
            }
        }
        val nt = QueueRules.normalizeTitle(title)
        val na = QueueRules.normalizeArtist(artist)
        d.rawQuery("SELECT id, title, artist FROM tracks WHERE source = ? AND kind = 'track'", arrayOf(source)).use { c ->
            while (c.moveToNext()) {
                if (QueueRules.normalizeTitle(c.getString(1)) == nt && QueueRules.normalizeArtist(c.getString(2)) == na) {
                    return@find c.getString(0)
                }
            }
        }
        null
    }

    /** Pass copies: the lists are read later, on the database thread. */
    fun saveQueue(q: SavedQueue) = io.execute { writeQueue(q) }

    private fun writeQueue(q: SavedQueue) = use(Unit) { d ->
        d.beginTransactionNonExclusive()
        try {
            d.delete("queue", null, null)
            q.items.forEachIndexed { i, x ->
                d.insert("queue", null, ContentValues().apply {
                    put("position", i)
                    put("track_id", x.trackId)
                    put("source", x.source)
                    put("link", x.link)
                    put("title", x.title)
                    put("artist", x.artist)
                    put("duration_ms", x.durationMs)
                })
            }
            d.insertWithOnConflict("queue_state", null, ContentValues().apply {
                put("id", 1)
                put("cursor", q.cursor)
                put("shuffle", if (q.shuffle) 1 else 0)
                put("repeat", q.repeat.js)
                put("order_json", q.order.joinToString(",", "[", "]"))
            }, SQLiteDatabase.CONFLICT_REPLACE)
            d.setTransactionSuccessful()
        } finally {
            d.endTransaction()
        }
    }

    class SavedQueue(val items: List<QueueItemK>, val order: IntArray, val cursor: Int, val shuffle: Boolean, val repeat: Repeat)

    /** Reads the queue in the background; `done` runs on the database thread. */
    fun loadQueue(done: (SavedQueue?) -> Unit) = io.execute { done(readQueue()) }

    private fun readQueue(): SavedQueue? = use(null) load@{ d ->
        val items = mutableListOf<QueueItemK>()
        d.rawQuery("SELECT track_id, source, link, title, artist, duration_ms FROM queue ORDER BY position", null).use { c ->
            while (c.moveToNext()) {
                items += QueueItemK(c.getString(0), c.getString(1), c.getString(2), c.getString(3), c.getString(4), c.getLong(5))
            }
        }
        d.rawQuery("SELECT cursor, shuffle, repeat, order_json FROM queue_state WHERE id = 1", null).use { c ->
            if (!c.moveToFirst() || items.isEmpty()) return@load null
            val order = c.getString(3).trim('[', ']').split(',').mapNotNull { it.trim().toIntOrNull() }.toIntArray()
            SavedQueue(items, if (order.size == items.size) order else IntArray(items.size) { it }, c.getInt(0), c.getInt(1) == 1, Repeat.from(c.getString(2)))
        }
    }
}
