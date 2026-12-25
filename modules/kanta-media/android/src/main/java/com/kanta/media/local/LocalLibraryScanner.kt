package com.kanta.media.local

import android.content.ContentUris
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore

/** Reads the phone's music files from MediaStore ("On this phone"). */
object LocalLibraryScanner {
    private val ALBUM_ART = Uri.parse("content://media/external/audio/albumart")

    /**
     * The storage Android can read right now: the phone itself and any SD card. Android hides the songs
     * of a card that is out, so they look deleted. Empty when Android can't tell (before Android 10).
     */
    fun volumes(context: Context): List<String> =
        if (Build.VERSION.SDK_INT >= 29) MediaStore.getExternalVolumeNames(context).sorted() else emptyList()

    fun scan(context: Context): List<Map<String, Any?>> {
        val out = mutableListOf<Map<String, Any?>>()
        val cols = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.ALBUM_ID,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.DISPLAY_NAME,
        )
        val found = context.contentResolver.query(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
            cols,
            "${MediaStore.Audio.Media.IS_MUSIC} != 0",
            null,
            "${MediaStore.Audio.Media.TITLE} COLLATE NOCASE",
        ) ?: throw IllegalStateException("Android's media library didn't answer") // not the same as "no songs"
        found.use { c ->
            while (c.moveToNext()) {
                val id = c.getLong(0)
                val fileName = c.getString(7) ?: ""
                val artist = c.getString(2)?.takeUnless { it.isBlank() || it == "<unknown>" } ?: "Unknown artist"
                out += mapOf(
                    "uri" to ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id).toString(),
                    "mediaStoreId" to id.toString(),
                    "title" to (c.getString(1)?.takeUnless { it.isBlank() } ?: fileName.substringBeforeLast('.')),
                    "artist" to artist,
                    "album" to (c.getString(3) ?: ""),
                    "durationMs" to c.getLong(5).toDouble(),
                    "artworkUri" to ContentUris.withAppendedId(ALBUM_ART, c.getLong(4)).toString(),
                    "format" to AudioMath.formatLabel(c.getString(6), null, null),
                )
            }
        }
        return out
    }
}
