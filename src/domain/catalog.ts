/** Pysyvä liikepankki. Historia seuraa liikkeen id:tä mesosta toiseen. */
export const GROUPS = ['Rinta', 'Selkä', 'Jalat', 'Olkapäät', 'Kädet', 'Keskivartalo'] as const
export type Group = (typeof GROUPS)[number]

/** external = ulkoinen kuorma, plus = lisäpaino kehon päälle, body = pelkkä oma paino */
export type LoadType = 'external' | 'plus' | 'body'

export interface CatalogExercise {
  id: string
  name: string
  group: Group
  step: number
  load: LoadType
  main: boolean
  /** Vanhojen Sheets-välilehtien nimet tälle liikkeelle */
  old?: string[]
}

const x = (id: string, name: string, group: Group, step: number, opt: Partial<CatalogExercise> = {}): CatalogExercise => ({
  id, name, group, step, load: step ? 'external' : 'body', main: false, ...opt,
})
const main = { main: true }

export const CATALOG: CatalogExercise[] = [
  x('penkki', 'Penkki', 'Rinta', 2.5, main),
  x('incline', 'Yläviisto penkki', 'Rinta', 2.5, main),
  x('lahiote', 'Penkki lähiotteella', 'Rinta', 2.5, main),
  x('kp_penkki', 'Käsipainopenkki', 'Rinta', 2, main),
  x('kp_incline', 'Käsipainopenkki, yläviisto', 'Rinta', 2, main),
  x('cable_fly', 'Cable fly', 'Rinta', 2.5),
  x('flye', 'Käsipainoflye', 'Rinta', 2),
  x('leuat', 'Leuat', 'Selkä', 2.5, { main: true, load: 'plus' }),
  x('kaapelisoutu', 'Kaapelisoutu', 'Selkä', 2.5, main),
  x('ylakaapelisoutu', 'Yläkaapelisoutu', 'Selkä', 2.5, main),
  x('kp_soutu', 'Käsipainosoutu', 'Selkä', 2),
  x('ylatalja', 'Ylätalja', 'Selkä', 2.5),
  x('selkapenkki', 'Selkäpenkki', 'Selkä', 0),
  x('kyykky', 'Kyykky', 'Jalat', 2.5, main),
  x('maastaveto', 'Maastaveto', 'Jalat', 2.5, main),
  x('hip_thrust', 'Lantionnosto', 'Jalat', 2.5, main),
  x('romanialainen', 'Romanialainen maastaveto', 'Jalat', 2.5),
  x('jalkaprassi', 'Jalkaprässi', 'Jalat', 5),
  x('askelkyykky', 'Askelkyykky', 'Jalat', 2),
  x('leg_curl', 'Reiden koukistus', 'Jalat', 2.5),
  x('leg_extension', 'Reiden ojennus', 'Jalat', 2.5),
  x('pohkeet', 'Pohkeet käsipainolla', 'Jalat', 2, { old: ['Pohkeet käsipainokädessä'] }),
  x('olkapaaprassi', 'Olkapääprässi', 'Olkapäät', 2),
  x('sivunosto', 'Sivunosto', 'Olkapäät', 2, { old: ['Sivunosto käsipainoilla', 'Olkapäät'] }),
  x('olka_kaapeli', 'Olkapäät kaapelilla', 'Olkapäät', 2.5, { old: ['Olkapääkaapeli'] }),
  x('takaolka', 'Takaolkapäät käsipainoilla', 'Olkapäät', 2),
  x('etunosto', 'Etunosto', 'Olkapäät', 2),
  x('hauis_kp', 'Hauiskäännöt käsipainoilla', 'Kädet', 2, { old: ['Hauiskäännöt käsipainolla'] }),
  x('hauis_tanko', 'Hauiskäännöt tangolla', 'Kädet', 2.5, { old: ['Hauiskäännöt'] }),
  x('hauis_kaapeli', 'Hauiskäännöt kaapelilla', 'Kädet', 2.5),
  x('vasara', 'Vasarakäännöt', 'Kädet', 2),
  x('ojentajat', 'Ojentajat kaapelilla', 'Kädet', 2.5, { old: ['Ojentajat'] }),
  x('ojentajat_kp', 'Ojentajat käsipainolla', 'Kädet', 2),
  x('jalannosto', 'Jalannosto', 'Keskivartalo', 0, { old: ['Leg raise'] }),
  x('rutistus', 'Rutistus', 'Keskivartalo', 0, { old: ['Crunch'] }),
  x('kaapelirutistus', 'Rutistus kaapelilla', 'Keskivartalo', 2.5),
  x('russian_twist', 'Venäläinen kierto', 'Keskivartalo', 0),
]

/** Omat liikkeet: id sisältää nimen, joten ne palautuvat myös Sheetsistä. */
export function customExercise(name: string, group: Group): CatalogExercise {
  return x(`oma:${name.trim()}`, name.trim(), group, 2.5)
}

const byId = new Map(CATALOG.map(e => [e.id, e]))
export function lookup(id: string, custom: CatalogExercise[] = []): CatalogExercise {
  return byId.get(id) ?? custom.find(c => c.id === id) ?? customExercise(id.replace(/^oma:/, ''), 'Keskivartalo')
}

/** Vanhan Sheetsin liikenimi → id */
export function idForOldName(name: string): string {
  const n = name.trim().toLowerCase()
  const hit = CATALOG.find(e => e.name.toLowerCase() === n || e.old?.some(o => o.toLowerCase() === n))
  return hit?.id ?? `oma:${name.trim()}`
}
