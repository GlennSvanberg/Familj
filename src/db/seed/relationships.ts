import type { RelationshipType, VerificationStatus } from '../../lib/types.ts'

export type SeedRelationship = {
  from: string
  to: string
  type: RelationshipType
  startDate?: string
  place?: string
  notes?: string
  verificationStatus?: VerificationStatus
}

const parent = (
  parentSlug: string,
  childSlug: string,
  extra?: Partial<SeedRelationship>,
): SeedRelationship => ({
  from: parentSlug,
  to: childSlug,
  type: 'parent_of',
  verificationStatus: extra?.verificationStatus ?? 'verified',
  ...extra,
})

const spouse = (
  a: string,
  b: string,
  extra?: Partial<SeedRelationship>,
): SeedRelationship => ({
  from: a,
  to: b,
  type: 'spouse_of',
  verificationStatus: extra?.verificationStatus ?? 'verified',
  ...extra,
})

const siblings = (slugs: string[]): SeedRelationship[] => {
  const rels: SeedRelationship[] = []
  for (let i = 0; i < slugs.length; i += 1) {
    for (let j = i + 1; j < slugs.length; j += 1) {
      rels.push({
        from: slugs[i],
        to: slugs[j],
        type: 'sibling_of',
        verificationStatus: 'verified',
      })
    }
  }
  return rels
}

export const seedRelationships: SeedRelationship[] = [
  spouse('glenn-tomas-svanberg', 'weronika-monika-dobrzycka'),
  parent('glenn-tomas-svanberg', 'leia-svanberg'),
  parent('weronika-monika-dobrzycka', 'leia-svanberg'),
  parent('tomas-stefan-svanberg', 'glenn-tomas-svanberg'),
  parent('gunilla-agnes-linnea-svanberg', 'glenn-tomas-svanberg'),
  spouse('tomas-stefan-svanberg', 'gunilla-agnes-linnea-svanberg'),

  parent('osmo-antilla', 'tomas-stefan-svanberg', { verificationStatus: 'lead' }),
  parent('doris-marianne-petersen', 'tomas-stefan-svanberg'),
  spouse('osmo-antilla', 'doris-marianne-petersen', {
    verificationStatus: 'partial',
    notes: 'Föräldrar till Tomas enligt Glenn. Osmo är i övrigt ett öppet spår.',
  }),

  parent('gustav-ingemar-johansson', 'gunilla-agnes-linnea-svanberg'),
  parent('britt-linnea-johansson', 'gunilla-agnes-linnea-svanberg'),
  spouse('gustav-ingemar-johansson', 'britt-linnea-johansson'),

  parent('john-valfrid-svanberg', 'doris-marianne-petersen'),
  parent('hanna-margareta-svanberg', 'doris-marianne-petersen'),
  spouse('john-valfrid-svanberg', 'hanna-margareta-svanberg'),
  parent('karl-ahl', 'hanna-margareta-svanberg', {
    verificationStatus: 'lead',
    notes: 'Starkt spår i Svarteborg F1, ej bekräftat mot vigselbok.',
  }),
  parent('ida-viktoria-olsson', 'hanna-margareta-svanberg', {
    verificationStatus: 'lead',
    notes: 'Starkt spår i Svarteborg F1, ej bekräftat mot vigselbok.',
  }),
  spouse('karl-ahl', 'ida-viktoria-olsson', { verificationStatus: 'lead' }),

  parent('karl-johan-svanberg', 'john-valfrid-svanberg'),
  parent('anna-emilia-warn', 'john-valfrid-svanberg'),
  parent('karl-johan-svanberg', 'erik-valdemar-svanberg'),
  parent('anna-emilia-warn', 'erik-valdemar-svanberg'),
  parent('karl-johan-svanberg', 'karl-gunnar-svanberg'),
  parent('anna-emilia-warn', 'karl-gunnar-svanberg'),
  spouse('karl-johan-svanberg', 'anna-emilia-warn', {
    startDate: '1907-04-26',
  }),
  ...siblings([
    'erik-valdemar-svanberg',
    'karl-gunnar-svanberg',
    'john-valfrid-svanberg',
  ]),

  parent('alfred-niklasson-svanberg', 'karl-johan-svanberg'),
  parent('charlotta-carolina-johansdotter', 'karl-johan-svanberg'),
  spouse('alfred-niklasson-svanberg', 'charlotta-carolina-johansdotter', {
    startDate: '1882-11-04',
  }),
  parent('niklas-andersson', 'alfred-niklasson-svanberg'),
  parent('brita-olsdotter', 'alfred-niklasson-svanberg'),
  parent('niklas-andersson', 'joseph-niklasson'),
  parent('brita-olsdotter', 'joseph-niklasson'),
  parent('niklas-andersson', 'hilmer'),
  parent('brita-olsdotter', 'hilmer'),
  parent('niklas-andersson', 'carolina-1860'),
  parent('brita-olsdotter', 'carolina-1860'),
  spouse('niklas-andersson', 'brita-olsdotter', {
    startDate: '1846-02-27',
    place: 'Myrarne u. Röd, Herrestad',
  }),
  ...siblings(['joseph-niklasson', 'hilmer', 'carolina-1860', 'alfred-niklasson-svanberg']),

  parent('johannes-hansson-sjoman', 'charlotta-carolina-johansdotter'),
  parent('johanna-christensdotter', 'charlotta-carolina-johansdotter'),
  spouse('johannes-hansson-sjoman', 'johanna-christensdotter', {
    startDate: '1849-11-01',
    place: 'Skredsvik',
  }),
  parent('hans-olsson', 'johannes-hansson-sjoman'),
  parent('annika-hansdotter', 'johannes-hansson-sjoman'),
  spouse('hans-olsson', 'annika-hansdotter', {
    startDate: '1811-01-06',
    place: 'Skredsvik',
  }),

  parent('johannes-pettersson-warn', 'anna-emilia-warn'),
  parent('beata-sofia-larsdotter', 'anna-emilia-warn'),
  spouse('johannes-pettersson-warn', 'beata-sofia-larsdotter', {
    startDate: '1868-01-19',
    place: 'Torps socken, Dalsland',
  }),
  parent('lars-andersson-elleno', 'beata-sofia-larsdotter'),
  parent('anna-maria-jacobsdotter', 'beata-sofia-larsdotter'),
  spouse('lars-andersson-elleno', 'anna-maria-jacobsdotter'),

  parent('andreas-johansson', 'gustav-ingemar-johansson'),
  parent('agnes-martina-johansson', 'gustav-ingemar-johansson'),
  spouse('andreas-johansson', 'agnes-martina-johansson'),
  parent('johan-peter-andreasson', 'andreas-johansson', {
    notes: 'HFL 1900: mannens son i 1:a giftet.',
  }),
  parent('josefina-carolina-christensdotter', 'andreas-johansson'),
  spouse('johan-peter-andreasson', 'josefina-carolina-christensdotter'),
  parent('august-martin-svensson', 'agnes-martina-johansson'),
  parent('carolina-carlsdotter', 'agnes-martina-johansson'),
  spouse('august-martin-svensson', 'carolina-carlsdotter'),
  parent('august-martin-svensson', 'hilda-constantia-svensson'),
  parent('carolina-carlsdotter', 'hilda-constantia-svensson'),
  parent('august-martin-svensson', 'karl-arthur-svensson'),
  parent('carolina-carlsdotter', 'karl-arthur-svensson'),
  parent('august-martin-svensson', 'sven-birger-svensson'),
  parent('carolina-carlsdotter', 'sven-birger-svensson'),
  parent('august-martin-svensson', 'hanna-maria-svensson'),
  parent('carolina-carlsdotter', 'hanna-maria-svensson'),
  ...siblings([
    'agnes-martina-johansson',
    'hilda-constantia-svensson',
    'karl-arthur-svensson',
    'sven-birger-svensson',
    'hanna-maria-svensson',
  ]),

  parent('john-valerius-larsson', 'britt-linnea-johansson'),
  parent('ellen-kristina-larsson', 'britt-linnea-johansson'),
  parent('john-valerius-larsson', 'eivor-marianne'),
  parent('ellen-kristina-larsson', 'eivor-marianne'),
  spouse('john-valerius-larsson', 'ellen-kristina-larsson', {
    startDate: '1929-06-07',
    place: 'Duesgård, Kville',
  }),
  spouse('ellen-kristina-larsson', 'anders-berthold-larsson', {
    startDate: '1938',
    place: 'Duesgård, Kville',
    notes: 'Lysn 3/1938. Andra giftet.',
  }),
  ...siblings(['britt-linnea-johansson', 'eivor-marianne']),

  parent('johan-larsson', 'john-valerius-larsson'),
  parent('katharina-josefina-persson', 'john-valerius-larsson'),
  parent('johan-larsson', 'gustaf-einar-larsson'),
  parent('katharina-josefina-persson', 'gustaf-einar-larsson'),
  parent('johan-larsson', 'hulda-carola-olivia-larsson'),
  parent('katharina-josefina-persson', 'hulda-carola-olivia-larsson'),
  parent('johan-larsson', 'karl-birger-larsson'),
  parent('katharina-josefina-persson', 'karl-birger-larsson'),
  spouse('johan-larsson', 'katharina-josefina-persson'),
  spouse('gustaf-einar-larsson', 'agnes-maria-larsson', {
    notes: 'Gravsatta tillsammans på Tanums nya kyrkogård.',
  }),
  ...siblings([
    'gustaf-einar-larsson',
    'hulda-carola-olivia-larsson',
    'karl-birger-larsson',
    'john-valerius-larsson',
  ]),

  parent('benjamin-larsson', 'johan-larsson'),
  parent('carolina-elisabet-jonasdotter', 'johan-larsson'),
  parent('benjamin-larsson', 'lars-larsson-flyg'),
  parent('carolina-elisabet-jonasdotter', 'lars-larsson-flyg'),
  parent('benjamin-larsson', 'carl-larsson-flyg'),
  parent('carolina-elisabet-jonasdotter', 'carl-larsson-flyg'),
  parent('benjamin-larsson', 'oskar-larsson-flyg'),
  parent('carolina-elisabet-jonasdotter', 'oskar-larsson-flyg'),
  parent('benjamin-larsson', 'gustaf-larsson-flyg'),
  parent('carolina-elisabet-jonasdotter', 'gustaf-larsson-flyg'),
  parent('benjamin-larsson', 'adolf-larsson-flyg'),
  parent('carolina-elisabet-jonasdotter', 'adolf-larsson-flyg'),
  parent('benjamin-larsson', 'rickard-larsson-flyg'),
  parent('carolina-elisabet-jonasdotter', 'rickard-larsson-flyg'),
  parent('benjamin-larsson', 'anders-vilhelm-larsson'),
  parent('carolina-elisabet-jonasdotter', 'anders-vilhelm-larsson'),
  parent('benjamin-larsson', 'hulda-olivia-larsson'),
  parent('carolina-elisabet-jonasdotter', 'hulda-olivia-larsson'),
  spouse('benjamin-larsson', 'carolina-elisabet-jonasdotter'),
  ...siblings([
    'lars-larsson-flyg',
    'johan-larsson',
    'carl-larsson-flyg',
    'oskar-larsson-flyg',
    'gustaf-larsson-flyg',
    'adolf-larsson-flyg',
    'rickard-larsson-flyg',
    'anders-vilhelm-larsson',
    'hulda-olivia-larsson',
  ]),

  parent('israel-persson', 'katharina-josefina-persson'),
  parent('olena-carlsdotter', 'katharina-josefina-persson'),
  spouse('israel-persson', 'olena-carlsdotter', {
    startDate: '1868-12-18',
    place: 'Tanum',
  }),
  parent('pehr-hansson', 'israel-persson'),
  parent('johanna-stina-jansdotter', 'israel-persson'),
  spouse('pehr-hansson', 'johanna-stina-jansdotter', {
    startDate: '1811-01-06',
    place: 'Tanum',
  }),
  parent('karl-nilsson', 'olena-carlsdotter'),
  parent('anna-katrina-engstrom', 'olena-carlsdotter'),
  spouse('karl-nilsson', 'anna-katrina-engstrom'),
  parent('hans-pehrsson', 'pehr-hansson'),
  parent('helena-ericsdotter', 'pehr-hansson'),
  spouse('hans-pehrsson', 'helena-ericsdotter', {
    startDate: '1773-11-14',
    place: 'Tanum',
  }),
  parent('johannes-johannesson', 'johanna-stina-jansdotter'),
  parent('helena-hansdotter', 'johanna-stina-jansdotter'),
  spouse('johannes-johannesson', 'helena-hansdotter', {
    startDate: '1793-01-13',
    place: 'Tanum',
  }),
  parent('per-rasmusson', 'hans-pehrsson'),
  parent('catharina-jonsdotter', 'hans-pehrsson'),
  spouse('per-rasmusson', 'catharina-jonsdotter', {
    startDate: '1743-10-23',
    place: 'Tegneby, Tanum',
  }),
  parent('erik-olufsson', 'helena-ericsdotter'),
  parent('kerstin-jacobsdotter', 'helena-ericsdotter'),
  spouse('erik-olufsson', 'kerstin-jacobsdotter'),
  parent('rasmus-christensson', 'per-rasmusson', {
    verificationStatus: 'lead',
    notes: 'Obekräftat Generation 10-spår i Tanum F1, Bro 1720-10-01.',
  }),
  parent('barbro-persdotter', 'per-rasmusson', {
    verificationStatus: 'lead',
    notes: 'Obekräftat Generation 10-spår i Tanum F1, Bro 1720-10-01.',
  }),
  spouse('rasmus-christensson', 'barbro-persdotter', { verificationStatus: 'lead' }),

  parent('johan-robert-andersson', 'ellen-kristina-larsson'),
  parent('adolfina-johannesdotter', 'ellen-kristina-larsson'),
  parent('johan-robert-andersson', 'johan-arcadius-andersson'),
  parent('adolfina-johannesdotter', 'johan-arcadius-andersson'),
  parent('johan-robert-andersson', 'carl-henning-andersson'),
  parent('adolfina-johannesdotter', 'carl-henning-andersson'),
  parent('johan-robert-andersson', 'gustaf-adolf-andersson'),
  parent('adolfina-johannesdotter', 'gustaf-adolf-andersson'),
  parent('johan-robert-andersson', 'anders-rudolf-andersson'),
  parent('adolfina-johannesdotter', 'anders-rudolf-andersson'),
  parent('johan-robert-andersson', 'torsten-valfrid-andersson'),
  parent('adolfina-johannesdotter', 'torsten-valfrid-andersson'),
  spouse('johan-robert-andersson', 'adolfina-johannesdotter', {
    startDate: '1884-07-04',
    place: 'Svarteborg',
  }),
  ...siblings([
    'johan-arcadius-andersson',
    'carl-henning-andersson',
    'gustaf-adolf-andersson',
    'anders-rudolf-andersson',
    'torsten-valfrid-andersson',
    'ellen-kristina-larsson',
  ]),

  parent('anders-lorentsson', 'johan-robert-andersson'),
  parent('jakobina-eliasdotter', 'johan-robert-andersson'),
  spouse('anders-lorentsson', 'jakobina-eliasdotter', {
    startDate: '1844-06-19',
    place: 'Svarteborg',
  }),
  parent('lorentz-andersson', 'anders-lorentsson'),
  parent('anna-greta-christophersdotter', 'anders-lorentsson'),
  spouse('lorentz-andersson', 'anna-greta-christophersdotter'),
  parent('elias-andersson', 'jakobina-eliasdotter'),
  parent('kajsa-olsdotter', 'jakobina-eliasdotter'),
  spouse('elias-andersson', 'kajsa-olsdotter'),

  parent('johannes-jonsson', 'adolfina-johannesdotter'),
  parent('kristina-johannesdotter', 'adolfina-johannesdotter'),
  spouse('johannes-jonsson', 'kristina-johannesdotter', {
    startDate: '1849-04-16',
    place: 'Svarteborg',
  }),
  parent('johannes-carlsson', 'kristina-johannesdotter', {
    verificationStatus: 'lead',
    notes: 'Starkt Generation 7-spår i Svarteborg F3, ej slutligt bekräftat.',
  }),
  parent('maria-borgesdotter', 'kristina-johannesdotter', {
    verificationStatus: 'lead',
    notes: 'Starkt Generation 7-spår i Svarteborg F3, ej slutligt bekräftat.',
  }),
  spouse('johannes-carlsson', 'maria-borgesdotter', { verificationStatus: 'lead' }),
]
