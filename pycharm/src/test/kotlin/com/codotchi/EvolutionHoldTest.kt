package com.codotchi

import com.codotchi.engine.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

/** Mirrors the "tick — evolution held while unwell" tests in vscode/tests/unit/gameEngine.test.ts. */
class EvolutionHoldTest {

    private val noCalls = DEFAULT_GAME_CONFIG.copy(attentionCallsEnabled = false)

    /** A baby past its threshold (5.988) on an ordinary active tick. */
    private fun ready() = createPet("Pixel", "codeling", "neon").copy(stage = "baby", ticksAlive = 100, dayTimer = 6.5)

    @Test
    fun `evolutionBlocked covers sickness and every stat at 0, never the egg`() {
        val well = ready().copy(sick = false, hunger = 50, happiness = 50, energy = 50, health = 50)
        assertFalse(evolutionBlocked(well))
        assertTrue(evolutionBlocked(well.copy(sick = true)))
        assertTrue(evolutionBlocked(well.copy(hunger = 0)))
        assertTrue(evolutionBlocked(well.copy(happiness = 0)))
        assertTrue(evolutionBlocked(well.copy(energy = 0)))
        assertTrue(evolutionBlocked(well.copy(health = 0)))
        assertFalse(evolutionBlocked(well.copy(stage = "egg", sick = true, hunger = 0)))
    }

    @Test
    fun `a sick pet does not evolve and is held until the next whole day`() {
        val next = tick(ready().copy(sick = true), config = noCalls)
        assertEquals("baby", next.stage)
        assertEquals(7.0, next.evolutionHeldUntilDay)
        assertTrue("evolution_held" in next.events)
        assertFalse(next.events.any { it.startsWith("evolved_to_") })
    }

    @Test
    fun `a starving pet does not evolve`() {
        val next = tick(ready().copy(hunger = 0), config = noCalls)
        assertEquals("baby", next.stage)
        assertEquals(7.0, next.evolutionHeldUntilDay)
    }

    @Test
    fun `recovering the same day is not enough`() {
        val next = tick(ready().copy(dayTimer = 6.6, evolutionHeldUntilDay = 7.0), config = noCalls)
        assertEquals("baby", next.stage)
        assertFalse("evolution_held" in next.events)
    }

    @Test
    fun `evolves at the next day once well and clears the hold`() {
        val next = tick(ready().copy(dayTimer = 7.0, evolutionHeldUntilDay = 7.0), config = noCalls)
        assertEquals("child", next.stage)
        assertNull(next.evolutionHeldUntilDay)
    }

    @Test
    fun `still unwell at the next day is held one more day`() {
        val next = tick(ready().copy(dayTimer = 7.0, evolutionHeldUntilDay = 7.0, sick = true), config = noCalls)
        assertEquals("baby", next.stage)
        assertEquals(8.0, next.evolutionHeldUntilDay)
    }
}
