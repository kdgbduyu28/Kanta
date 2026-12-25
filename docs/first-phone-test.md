# First test on a real phone

Kanta has never run on a phone. Go through these in order, about 40 minutes. Note the step number,
what you saw, the phone and its Android version for anything that differs.

Have ready: Spotify (Premium or free, note which), YouTube Music and, if you use it, Apple Music, all
signed in, plus at least five music files, two of them from one album.

## Set up

1. Install the APK and open Kanta. **You see** the Welcome screen, then "Connect your music apps".
2. Tap **Turn on** under "See and control what is playing", allow Kanta, go back. **The button turns
   into a check mark** without restarting. If Android says the setting is restricted: phone Settings →
   Apps → Kanta → ⋮ → Allow restricted settings, then try again.
3. Tap **Allow** under "On this phone". **The number of songs appears** shortly after you allow it.
4. Finish setup, close Kanta completely and open it again. **You land on Home**, not on Welcome.

## Now Playing

5. Play a song in Spotify, then open Kanta. **The mini player shows it** with the cover. Try pause,
   next and dragging the position. **Spotify follows** each one.
6. Repeat step 5 with YouTube Music, then Apple Music.
7. Swipe the music app away from recent apps. **The song leaves Kanta** within a few seconds. (Some
   apps keep playing when swiped away; then it may stay.)
8. Play something again, then turn Kanta's notification access off in Android settings. **Now Playing
   empties** instead of showing a frozen song. Turn it back on.

## Saving songs

9. In Spotify: Share → Kanta. **"Saved to Kanta: (song title)"** appears. Do the same from the others.
10. Turn on airplane mode and share another song. It is saved as "Spotify song". Go online, close Kanta
    completely, open it. **The real title appears.**
11. Play a song you have not saved and tap the heart on Now Playing. Then share the same song to
    Kanta. **It is in the library once**, liked, and can be played.

## The queue

12. Make a playlist: Spotify song, YouTube Music song, a music file, another Spotify song. Tap Play and
    jump close to the end of each song. **Each next song starts in its own app**, and none is skipped.
    Write down which app came to the front and whether Kanta came back.
13. Play it again and lock the phone near the end of a song. **Either** the next song starts (with
    "Display over other apps" allowed) **or** an "Up next" notification appears, and tapping it plays.
14. While a queue song plays, press next in the music app itself. **Kanta's queue moves on by one.**
15. Press play on a playlist and pause at once, within 3 seconds. **It stays paused.**
16. Put a song in the queue from an app that is not installed, with repeat on all. **It is skipped** with
    a message; Kanta does not close.

## Music files

17. Play five files in a row and turn Shuffle on during the first. **The playing song goes on**, and the
    song after it matches "Up next".
18. Use "Play next" on another file. **It comes next.**
19. Set Crossfade to 6 seconds and let one song run into the next. **One fades out while the other fades
    in**, with no gap, no jump in volume and no song heard twice. Pause during a fade: **both go quiet**.
20. Turn on the equalizer and push 60 Hz up. **You hear it**, also after a crossfade.
21. Get a phone call, or play a video in another app. **The music pauses.**
22. Delete a file with a file manager while it is in the queue. **It is skipped** with a message. After
    Sources → Rescan **it is gone** from the library. If the phone has an SD card with music: heart a song
    on it, take the card out, open Kanta, put it back and open Kanta again. **The heart is still there.**

## Lyrics, history and the rest

23. Open Lyrics on a well-known song. **The line being sung is highlighted**; tapping a line jumps to it.
24. Listen to a song for more than 30 seconds, then start another. **The first is in Recently Played.**
25. Settings → Language → Filipino. **Every screen changes** and nothing is cut off.
26. Android Settings → Display → largest font size. **All buttons can still be reached** on Now Playing,
    the song menu, Edit playlist and the Equalizer.
27. Turn on TalkBack. On Now Playing, swipe through everything. **Each control says what it is and its
    state** (Shuffle checked, Repeat: off). Swipe up and down on the position: **it moves 10 seconds**.
    Note whether TalkBack keeps reading the position aloud by itself; it should not.
28. In Edit playlist, type a new name, tap outside the dialog and open it again. **The text is still there.**

If Kanta closes by itself, connect the phone and save `adb logcat -d` right away.
