/**
 * Zod-skeema program.json:n RAA'ALLE muodolle + domain-validointi.
 * Yksi skeema = runtime-validointi + TS-tyyppi (RawProgram).
 *
 * Validointi palauttaa KAIKKI virheet kerralla suomeksi (superRefine),
 * jotta program.json:n käsin muokkaaminen on turvallista.
 */
import { z } from 'zod'

const RawExercise = z.object({
  id: z.string().min(1),
  nimi: z.string().min(1),
  tyyppi: z.enum(['paalliike', 'lisaliike']),
  raskas_kg: z.number().nullable(),
  // Hyväksy sekä "lisapaino" että "lisäpaino" (vanha kirjoitusasu)
  lisapaino: z.boolean().optional(),
  'lisäpaino': z.boolean().optional(),
  toistot_min: z.number().int().nonnegative(),
  toistot_max: z.number().int().nonnegative(),
  setteja: z.number().int().positive(),
  superset_pari: z.string().nullable().optional(),
})

const RawDay = z.object({
  nimi: z.string().optional(),
  liikkeet: z.array(RawExercise).min(1),
})

export const RawProgramSchema = z
  .object({
    meso: z.string().min(1),
    viikot: z.number().int().positive(),
    paivat_per_viikko: z.number().int().positive(),
    rir_per_viikko: z.array(z.number()),
    setteja_per_viikko: z.array(z.number().int().positive()).optional(),
    paivat: z.record(z.string(), RawDay),
  })
  .superRefine((p, ctx) => {
    const add = (message: string) => ctx.addIssue({ code: 'custom', message })

    if (p.rir_per_viikko.length !== p.viikot) {
      add(`rir_per_viikko pituus (${p.rir_per_viikko.length}) ≠ viikot (${p.viikot})`)
    }
    if (p.setteja_per_viikko && p.setteja_per_viikko.length !== p.viikot) {
      add(`setteja_per_viikko pituus (${p.setteja_per_viikko.length}) ≠ viikot (${p.viikot})`)
    }

    const dayKeys = Object.keys(p.paivat)
    if (dayKeys.length !== p.paivat_per_viikko) {
      add(`päiviä on ${dayKeys.length}, mutta paivat_per_viikko = ${p.paivat_per_viikko}`)
    }

    // id-uniikkius globaalisti + reps-järjestys
    const seenIds = new Map<string, string>() // id → "D1/penkki"
    for (const dk of dayKeys) {
      const day = p.paivat[dk]
      if (!day) continue
      for (const ex of day.liikkeet) {
        const where = `${dk}/${ex.id}`
        if (seenIds.has(ex.id)) {
          add(`id "${ex.id}" toistuu (${seenIds.get(ex.id)} ja ${where}) — id:n on oltava uniikki`)
        } else {
          seenIds.set(ex.id, where)
        }
        if (ex.toistot_min > ex.toistot_max) {
          add(`${where}: toistot_min (${ex.toistot_min}) > toistot_max (${ex.toistot_max})`)
        }
      }
    }

    // superset_pari: molemminpuolisuus + sama päivä + peräkkäisyys
    for (const dk of dayKeys) {
      const day = p.paivat[dk]
      if (!day) continue
      const liikkeet = day.liikkeet
      liikkeet.forEach((ex, i) => {
        const partnerId = ex.superset_pari
        if (partnerId == null) return
        const partnerIdx = liikkeet.findIndex(e => e.id === partnerId)
        if (partnerIdx === -1) {
          add(`${dk}/${ex.id}: superset_pari "${partnerId}" ei löydy samasta päivästä`)
          return
        }
        const partner = liikkeet[partnerIdx]!
        if (partner.superset_pari !== ex.id) {
          add(`${dk}/${ex.id}: superset_pari "${partnerId}" ei viittaa takaisin (molemminpuolisuus puuttuu)`)
        }
        if (Math.abs(partnerIdx - i) !== 1) {
          add(`${dk}/${ex.id}: superset-pari "${partnerId}" ei ole vieressä (superset vaatii peräkkäisyyden)`)
        }
      })
    }
  })

export type RawProgram = z.infer<typeof RawProgramSchema>
export type RawExerciseT = z.infer<typeof RawExercise>

/**
 * Validoi raaka data. Palauttaa joko ohjelman tai luettavan virhelistan.
 */
export function parseProgram(data: unknown):
  | { ok: true; raw: RawProgram }
  | { ok: false; errors: string[] } {
  const res = RawProgramSchema.safeParse(data)
  if (res.success) return { ok: true, raw: res.data }
  const errors = res.error.issues.map(iss => {
    const path = iss.path.length ? `${iss.path.join('.')}: ` : ''
    return `${path}${iss.message}`
  })
  return { ok: false, errors }
}
