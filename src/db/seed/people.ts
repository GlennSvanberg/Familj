import type {
  Branch,
  Gender,
  VerificationStatus,
} from '../../lib/types.ts'

export type SeedPerson = {
  slug: string
  firstName: string
  middleNames?: string
  lastName?: string
  birthSurname?: string
  displayName: string
  gender: Gender
  generation: number
  branch: Branch
  birthDate?: string
  birthYear?: number
  birthPlace?: string
  deathDate?: string
  deathYear?: number
  deathPlace?: string
  burialPlace?: string
  graveCode?: string
  occupation?: string
  summary?: string
  biographyMd?: string
  openLeadsMd?: string
  verificationStatus: VerificationStatus
  isLiving: boolean
  sourceSlugs?: string[]
}

export const seedPeople: SeedPerson[] = [
  {
    slug: 'glenn-tomas-svanberg',
    firstName: 'Glenn',
    middleNames: 'Tomas',
    lastName: 'Svanberg',
    displayName: 'Glenn Tomas Svanberg',
    gender: 'male',
    generation: 1,
    branch: 'probant',
    birthDate: '1988-07-02',
    birthYear: 1988,
    birthPlace: 'Fjällbacka, Tanums kommun',
    occupation: undefined,
    summary:
      'Probant. Uppvuxen i Fjällbacka, har bott i Uddevalla och bor i Länsmansgården, Göteborg.',
    biographyMd: `Glenn är utgångspunkten för hela släktforskningen och den vars fråga — *"Vad kommer jag från egentligen?"* — startade arbetet.

Han växte upp i **Fjällbacka** i Tanums kommun. Senare bodde han på Norra Hamngatan 11 och Göteborgsvägen 8 i **Uddevalla**, innan han bosatte sig i **Länsmansgården i Göteborg**.

Gift med Weronika Monika Dobrzycka; far till Leia Svanberg.`,
    openLeadsMd:
      'Förväxlingsvarning: Glenn Erik Svanberg (f. 1965, Ödsmål, Stenungsund) är en annan person och inte släkt.',
    verificationStatus: 'verified',
    isLiving: true,
    sourceSlugs: ['glenn-familj'],
  },
  {
    slug: 'weronika-monika-dobrzycka',
    firstName: 'Weronika',
    middleNames: 'Monika',
    lastName: 'Dobrzycka',
    displayName: 'Weronika Monika Dobrzycka',
    gender: 'female',
    generation: 1,
    branch: 'partner',
    birthPlace: 'Poznań, Polen',
    summary: 'Hustru till Glenn. Kommer från Poznań i Polen. Mor till Leia.',
    biographyMd: `Weronika kommer från **Poznań i Polen** och för in den polska grenen i familjens berättelse. Gift med Glenn Tomas Svanberg; mor till Leia Svanberg.`,
    openLeadsMd:
      'Öppna spår: För ett framtida kapitel om den polska grenen kan Weronikas föräldrar, mor- och farföräldrar samt orter kring Poznań dokumenteras framöver.',
    verificationStatus: 'verified',
    isLiving: true,
    sourceSlugs: ['glenn-familj'],
  },
  {
    slug: 'leia-svanberg',
    firstName: 'Leia',
    lastName: 'Svanberg',
    displayName: 'Leia Svanberg',
    gender: 'female',
    generation: 0,
    branch: 'probant',
    summary: 'Dotter till Glenn och Weronika. 7 år i december 2026.',
    biographyMd: `Leia är dotter till Glenn Tomas Svanberg och Weronika Monika Dobrzycka och var 7 år i december 2026. Hon bär vidare arv från Bohuslän, Finland och Polen.`,
    verificationStatus: 'verified',
    isLiving: true,
    sourceSlugs: ['glenn-familj'],
  },
  {
    slug: 'tomas-stefan-svanberg',
    firstName: 'Tomas',
    middleNames: 'Stefan',
    lastName: 'Svanberg',
    birthSurname: 'Antilla',
    displayName: 'Tomas Stefan Svanberg',
    gender: 'male',
    generation: 2,
    branch: 'far_antilla',
    birthDate: '1959-01-07',
    birthYear: 1959,
    summary:
      'Far till Glenn. Född Antilla. Tog efternamnet Svanberg från moderns släkt. Bosatt i Vänersborg.',
    biographyMd: `Tomas föddes som **Tomas Stefan Antilla** den 7 januari 1959, knappt tre veckor efter att hans mor Doris fyllt 18 år. Son till Osmo Antilla och Doris Marianne Petersen (f. Svanberg, tidigare Antilla). Far till Glenn.

Senare tog han efternamnet **Svanberg** från sin mors släkt. Från 3 juli 1981 var han bosatt på Torp Sörgården 1 i Fjällbacka, har även bott i Hunnebostrand och bor numera i **Vänersborg**.`,
    openLeadsMd:
      'Exakt födelseförsamling samt när namnbytet från Antilla till Svanberg skedde kan kompletteras, liksom minnen från uppväxten och kontakten med Osmo i Finland.',
    verificationStatus: 'verified',
    isLiving: true,
    sourceSlugs: ['glenn-familj'],
  },
  {
    slug: 'gunilla-agnes-linnea-svanberg',
    firstName: 'Gunilla',
    middleNames: 'Agnes Linnéa',
    lastName: 'Svanberg',
    birthSurname: 'Johansson',
    displayName: 'Gunilla Agnes Linnéa Svanberg',
    gender: 'female',
    generation: 2,
    branch: 'mor_morfar',
    birthDate: '1961-03-30',
    birthYear: 1961,
    birthPlace: 'Kville / Fjällbacka',
    summary:
      'Mor till Glenn. Född Johansson. Bor på Torp Sörgården 3, Fjällbacka.',
    biographyMd: `Gunilla är dotter till Gustav Ingemar Johansson och Britt Linnéa Johansson (f. Larsson) och mor till Glenn. Hon bär mellannamnen *Agnes* efter farmor Agnes Martina och *Linnéa* efter modern Britt Linnéa.

Hon bor på **Torp Sörgården 3 i Fjällbacka** (Kville församling, Tanums kommun), mer än 135 år efter att farmor Agnes Martina föddes där 1890.`,
    openLeadsMd:
      'Familjeminnen från uppväxten kring Träsvall, Duesgård och Torp Sörgården.',
    verificationStatus: 'verified',
    isLiving: true,
    sourceSlugs: ['glenn-familj'],
  },
  {
    slug: 'osmo-antilla',
    firstName: 'Osmo',
    lastName: 'Antilla',
    displayName: 'Osmo Antilla',
    gender: 'male',
    generation: 3,
    branch: 'far_antilla',
    deathDate: 'ca 2009–2013',
    deathYear: 2011,
    birthPlace: 'Finland (Glenn tror Vasa / Vaasa, Österbotten)',
    summary:
      'Farfar. Födelseår och exakt ort saknas. Finsk stavning ofta Anttila/Antila. Uppgivet av Glenn.',
    biographyMd: `Osmo representerar den finska grenen. Han bodde mycket i Finland — Glenn tror att han kom från **Vasa (Vaasa)** i Österbotten. Avled omkring 2009–2013. Far till Tomas Stefan tillsammans med Doris Marianne Svanberg. Gravplats ännu ej lokaliserad.

Efternamnet **Antilla** är ett traditionellt finskt gårds- och efternamn; vanlig finsk stavning är **Anttila**.`,
    openLeadsMd: `Uppgivet av Glenn — födelseår och exakt ort saknas.

Sökningar i december 2026 utan säker träff i Hautahaku.fi (Vasa nya/gamla och Lillkyro), SvenskaGravar.se, Gravar.se, FinnGraven.se, BillionGraves, Find a Grave, Familjesidan.se, Geni, MyHeritage och WikiTree.

Nästa steg: födelseår/mellannamn via familjen, samt vid behov Vaasan seurakuntayhtymä (+358 6 326 1471).

Förväxlingsvarningar (ej släkt): Osmo Anttila (1926–1992, Hyvinge) och Osmo Antero Anttila (1934–2016, Huddinge).`,
    verificationStatus: 'lead',
    isLiving: false,
    sourceSlugs: ['glenn-familj', 'hautahaku'],
  },
  {
    slug: 'doris-marianne-petersen',
    firstName: 'Doris',
    middleNames: 'Marianne',
    lastName: 'Petersen',
    birthSurname: 'Svanberg',
    displayName: 'Doris Marianne Petersen',
    gender: 'female',
    generation: 3,
    branch: 'far_svanberg_warn',
    birthDate: '1940-12-18',
    birthYear: 1940,
    deathDate: '2020-09-29',
    deathYear: 2020,
    burialPlace: 'Kville minneslund',
    summary:
      'Farmor. Född Svanberg, tidigare Antilla, senare Petersen. Gravsatt 2021-04-13 i Kville minneslund.',
    biographyMd: `Doris föddes 1940-12-18 i Svanberg-släkten med rötter i Uddevalla och Herrestad. Hon var 18 år när sonen Tomas föddes i januari 1959. Dotter till John Valfrid Svanberg och Hanna Margareta Svanberg.

Senare gifte hon om sig och tog efternamnet **Petersen** och bodde i **Rabbalshede**. Avled 2020-09-29. Gravsatt 2021-04-13 i Kville minneslund.`,
    openLeadsMd:
      'Exakt födelseförsamling (troligen Uddevalla), eventuella syskon samt mer om livet i Uddevalla och Rabbalshede.',
    verificationStatus: 'verified',
    isLiving: false,
    sourceSlugs: ['glenn-familj', 'doris-petersen-grav'],
  },
  {
    slug: 'gustav-ingemar-johansson',
    firstName: 'Gustav',
    middleNames: 'Ingemar',
    lastName: 'Johansson',
    displayName: 'Gustav Ingemar Johansson',
    gender: 'male',
    generation: 3,
    branch: 'mor_morfar',
    birthDate: '1920-10-04',
    birthYear: 1920,
    deathDate: '1991-02-02',
    deathYear: 1991,
    burialPlace: 'Kville norra kyrkogård',
    graveCode: 'KN 04 705, 706',
    occupation: 'Hemmansägare på Träsvall',
    summary: 'Morfar. Hemmansägare på Träsvall, Kville. Gravsatt 1991-02-10.',
    biographyMd: `Gustav Ingemar var hemmansägare på **Träsvall** i Kville socken / Fjällbacka. Son till Andreas Johansson och Agnes Martina Johansson (f. Svensson). Gift med Britt Linnéa Johansson (f. Larsson). Far till Gunilla.

Gravsatt 1991-02-10 på Kville norra kyrkogård tillsammans med hustrun och svärfadern John Valerius Larsson.`,
    openLeadsMd:
      'Vigseldatum med Britt Linnéa, eventuella syskon samt familjeminnen från Träsvall.',
    verificationStatus: 'verified',
    isLiving: false,
    sourceSlugs: ['glenn-familj', 'gustav-ingemar-grav'],
  },
  {
    slug: 'britt-linnea-johansson',
    firstName: 'Britt',
    middleNames: 'Linnéa',
    lastName: 'Johansson',
    birthSurname: 'Larsson',
    displayName: 'Britt Linnéa Johansson',
    gender: 'female',
    generation: 3,
    branch: 'mor_mormor',
    birthDate: '1930-06-28',
    birthYear: 1930,
    birthPlace: 'Duesgård, Kville församling / Fjällbacka',
    deathDate: '2022-11-20',
    deathYear: 2022,
    burialPlace: 'Kville norra kyrkogård',
    graveCode: 'KN 04 705, 706',
    summary:
      'Mormor. Född på Duesgård på moderns 25-årsdag. Flyttade enligt Glenn aldrig längre än ca 2 km.',
    biographyMd: `Britt Linnéa föddes 1930-06-28 på **Duesgård** — på sin mammas 25-årsdag. Dotter till John Valerius Larsson och Ellen Kristina Larsson. Yngre syster: Eivor Marianne (f. 1933-02-05).

Som sexåring miste hon fadern 1936. Enligt Glenn flyttade hon aldrig längre än cirka 2 km i hela sitt liv. Gift med Gustav Ingemar Johansson på Träsvall. Avled 2022-11-20. Gravsatt 2022-12-15 i familjegraven KN 04 705, 706.`,
    openLeadsMd: 'Vigseldatum med Gustav Ingemar samt personliga minnen.',
    verificationStatus: 'verified',
    isLiving: false,
    sourceSlugs: ['glenn-familj', 'britt-linnea-grav', 'kville-aiia9'],
  },
  {
    slug: 'eivor-marianne',
    firstName: 'Eivor',
    middleNames: 'Marianne',
    displayName: 'Eivor Marianne',
    gender: 'female',
    generation: 3,
    branch: 'mor_mormor',
    birthDate: '1933-02-05',
    birthYear: 1933,
    birthPlace: 'Duesgård, Kville församling',
    summary: 'Mormors syster. Född på Duesgård. Senare efternamn ej belagt i underlaget.',
    biographyMd: `Eivor Marianne föddes 1933-02-05 på Duesgård, dotter till John Valerius Larsson och Ellen Kristina Larsson och yngre syster till Britt Linnéa. Hon var tre år när fadern gick bort 1936.`,
    openLeadsMd:
      'Eventuellt senare efternamn, vuxenliv, bosättningsort och familj — ett spår att fråga Gunilla om.',
    verificationStatus: 'verified',
    isLiving: false,
    sourceSlugs: ['kville-aiia9'],
  },
]
