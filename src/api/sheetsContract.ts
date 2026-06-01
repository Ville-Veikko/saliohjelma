/**
 * Zod-skeemat Apps Scriptin RAAOILLE vastauksille. Validointi tekee
 * "luetaan väärää polkua" -bugin mahdottomaksi: vastaus joko vastaa skeemaa
 * tai heitetään selkeä virhe.
 */
import { z } from 'zod'

const num = z.number().nullable()

/** Yksi tulos-rivi historiavastauksessa. Tuntemattomat kentät jätetään huomiotta. */
export const RawTulos = z.object({
  liike: z.string(),
  raskas_kg: num.optional(),
  suun_toistot: num.optional(),
  set1: num.optional(),
  set2: num.optional(),
  set3: num.optional(),
  set4: num.optional(),
  set5: num.optional(),
  set1_kg: num.optional(),
  set2_kg: num.optional(),
  set3_kg: num.optional(),
  set4_kg: num.optional(),
  set5_kg: num.optional(),
  bo: num.optional(),
  bo_kg: num.optional(),
  epley_max: num.optional(),
})
export type RawTulosT = z.infer<typeof RawTulos>

export const HistoryResponse = z.object({
  ok: z.literal(true),
  historia: z.record(z.string(), z.object({ tulokset: z.array(RawTulos) })),
})

export const EpleyResponse = z.object({
  ok: z.literal(true),
  liikkeet: z.array(
    z.object({
      nimi: z.string(),
      data: z.array(
        z.object({
          meso: z.string(),
          // viikko voi olla numero (M3/26+) tai "" (vanhat välilehdet)
          viikko: z.union([z.number(), z.string()]),
          kg: num,
          epley_max: num,
        }),
      ),
    }),
  ),
})

export const KehoResponse = z.object({
  ok: z.literal(true),
  // rivit ovat otsikkoavaimisia objekteja — normalisoidaan myöhemmin leniently
  rows: z.array(z.record(z.string(), z.unknown())),
})

export type HistoryResponseT = z.infer<typeof HistoryResponse>
export type EpleyResponseT = z.infer<typeof EpleyResponse>
export type KehoResponseT = z.infer<typeof KehoResponse>
