package com.codotchi

import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

/** Live leaderboard push interval — mirrors vscode/tests/unit/livePushInterval.test.ts. */
class LivePushIntervalTest {

    @Test
    fun `keeps 10, 30 and 60 minutes`() {
        assertEquals(listOf(10, 30, 60), listOf(10, 30, 60).map { CodotchiSettings.normalizeLivePushMinutes(it) })
    }

    @Test
    fun `falls back to 30 minutes for other values`() {
        assertEquals(30, CodotchiSettings.normalizeLivePushMinutes(15))
        assertEquals(30, CodotchiSettings.normalizeLivePushMinutes(0))
        assertEquals(30, CodotchiSettings.State().livePushIntervalMinutes)
    }

    @Test
    fun `settings store only allowed values`() {
        val settings = CodotchiSettings()
        settings.livePushIntervalMinutes = 10
        assertEquals(10, settings.livePushIntervalMinutes)
        settings.livePushIntervalMinutes = 45
        assertEquals(30, settings.livePushIntervalMinutes)
    }
}
