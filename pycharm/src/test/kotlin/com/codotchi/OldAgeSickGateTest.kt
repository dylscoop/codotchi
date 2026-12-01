package com.codotchi

import com.codotchi.engine.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

/** Mirrors the rollOldAgeDeath and wasSickToday tests in vscode/tests/unit/gameEngine.test.ts. */
class OldAgeSickGateTest {

    private val noCalls = DEFAULT_GAME_CONFIG.copy(attentionCallsEnabled = false)
    private val k = OLD_AGE_SICK_DAY_DEATH_MULTIPLIER

    private fun pet() = createPet("Pixel", "codeling", "neon")

    private fun perfectSenior(ageDays: Int, wasSickToday: Boolean = true) = pet().copy(
        stage = "senior", ageDays = ageDays, wasSickToday = wasSickToday,
        discipline = 100, weight = 40, careScoreHappinessSum = 10000, careScoreTicks = 100,
    )

    /** ticksAlive 59 → 60 is an aging tick; dayTimer crosses into the next whole day. */
    private fun atBoundary(wasSickToday: Boolean, sick: Boolean = false): PetState {
        val age = SENIOR_NATURAL_DEATH_AGE_DAYS + 10
        return perfectSenior(age, wasSickToday).copy(ticksAlive = 59, dayTimer = age + 0.99999, sick = sick)
    }

    @Test
    fun `never rolls when the pet was not sick at any point in the day`() {
        val pet = perfectSenior(OLD_AGE_DEATH_PEAK_AGE_DAYS, wasSickToday = false)
        assertSame(pet, rollOldAgeDeath(pet, 0.0))
    }

    @Test
    fun `death chance is K times the base chance after a sick day`() {
        val pet = perfectSenior(365)
        assertEquals(OLD_AGE_DEATH_BASE_CHANCE_PER_DAY, computeOldAgeDeathChance(pet), 1e-12)
        val chance = k * OLD_AGE_DEATH_BASE_CHANCE_PER_DAY
        assertFalse(rollOldAgeDeath(pet, chance - 0.0001).alive)
        assertSame(pet, rollOldAgeDeath(pet, chance + 0.0001))
    }

    @Test
    fun `peak worst care is capped at certain death`() {
        val worst = pet().copy(stage = "senior", ageDays = OLD_AGE_DEATH_PEAK_AGE_DAYS, wasSickToday = true,
            discipline = 0, weight = 1, careScoreHappinessSum = 0, careScoreTicks = 1,
            lifetimeCareMistakes = CARE_MISTAKE_OLD_AGE_SATURATE)
        assertFalse(rollOldAgeDeath(worst, 0.9999).alive)
    }

    @Test
    fun `perfect care survives from day 365 to day 730 about half the time`() {
        var survival = 1.0
        var sickChancePrevDay = 0.0
        for (day in 365 until 730) {
            val base = computeOldAgeDeathChance(perfectSenior(day))
            survival *= 1 - sickChancePrevDay * minOf(1.0, k * base)
            sickChancePrevDay = OLD_AGE_SICK_CHANCE_MULTIPLIER * base
        }
        assertEquals(0.5, survival, 0.01)
    }

    @Test
    fun `a tick while sick sets the flag`() {
        val next = tick(pet().copy(sick = true, wasSickToday = false, ticksAlive = 1), false, false, noCalls)
        assertTrue(next.wasSickToday)
    }

    @Test
    fun `snack sickness sets the flag`() {
        val next = consumeSnack(pet().copy(snacksOnFloor = 1, consecutiveSnacks = 100, wasSickToday = false))
        assertTrue(next.sick)
        assertTrue(next.wasSickToday)
    }

    @Test
    fun `the flag stays set after medicine cures the pet`() {
        var s = pet().copy(sick = true, wasSickToday = true)
        repeat(MEDICINE_DOSES_TO_CURE) { s = giveMedicine(s) }
        assertFalse(s.sick)
        assertTrue(s.wasSickToday)
    }

    @Test
    fun `a healthy day boundary resets the flag and an illness carries over`() {
        // Perfect care at day 375: base ≈ 0.0013, so a sickness roll is very unlikely
        // but possible; only assert what doesn't depend on it.
        val healthy = tick(atBoundary(wasSickToday = false), false, false, noCalls)
        assertTrue(healthy.alive)
        assertEquals(healthy.sick, healthy.wasSickToday)
        val stillSick = tick(atBoundary(wasSickToday = true, sick = true), false, false, noCalls)
        if (stillSick.alive) assertTrue(stillSick.wasSickToday)
    }

    @Test
    fun `an idle day boundary skips the rolls but still resets the flag`() {
        val next = tick(atBoundary(wasSickToday = true, sick = false), true, false, noCalls)
        assertTrue(next.alive)
        assertFalse(next.wasSickToday)
    }

    @Test
    fun `wasSickToday round-trips through save and load`() {
        val p = CodotchiPersistence()
        p.savePetState(pet().copy(wasSickToday = true, sick = false))
        assertTrue(p.loadPetState()!!.wasSickToday)
    }
}
