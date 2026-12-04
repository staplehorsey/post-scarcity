// Madrid green-space reference data for Megacity Sim.
// Every number carries a `src` id (see MADRID.sources) or a comment saying how it was derived.
// "measured" = taken from an official count/area; "estimated" = derived here (see notes).
// Research date: 2026-12-04. Write-up: docs/research/madrid-parks.md

export const MADRID = {
  city: {
    areaKm2: 604.46,        // src: cifras2021 (60,445.51 ha municipal term)
    urbanAreaKm2: 416.2,    // ESTIMATE: 604.46 - 158.21 (Monte de El Pardo, src guia) - ~30 (Soto de Viñuelas, src soto).
                            // Still contains Casa de Campo (17.2 km2), Barajas airport and undeveloped SE land,
                            // so it overstates the built fabric; per-km2 densities below are therefore lower bounds.
    population: 3497277,    // src: padron2026 (municipal register, 1 Jan 2026; 3,527,924 on 1 Jan 2025)
    year: 2026,
  },

  green: {
    // incl = municipally maintained green (5,779.9 ha, src ficha) + Monte de El Pardo (15,821 ha, src guia)
    //        + Soto de Viñuelas (~3,000 ha, src soto, approximate)
    totalHa_incl: 24601,
    // excl = municipally maintained green minus Casa de Campo (5,779.9 - 1,722.6, src ficha + memoria2013).
    // El Pardo and Soto de Viñuelas are not in the municipal figure to begin with.
    totalHa_excl: 4057,
    share_incl: 0.407,      // 24,601 ha / 60,445.5 ha (municipality). The city's own "all public+private green" figure is 0.463 (src diag)
    share_excl: 0.102,      // 4,057 ha / 39,900 ha (urbanAreaKm2 minus Casa de Campo). Over the whole municipality it is 0.067
    share_municipalOfficial: 0.096, // src: ficha (5,779.9 ha / municipality, official indicator)
    m2PerPerson_incl: 70.3, // 24,601 ha / 3,497,277
    m2PerPerson_excl: 11.6, // 4,057 ha / 3,497,277
    m2PerPerson_official: 18.26,    // src: ficha (5,779.9 ha incl. Casa de Campo, 2017 population)
    totalHa_municipal: 5779.9,      // src: ficha (2017 inventory, maintained by the city)
    totalHa_exclAllForestParks: 3374.4, // 5,779.9 - 2,405.5 "parques forestales" (src ficha); stricter variant of excl
    greenSpaceCount: 3800,  // src: guia ("around 3,800 green spaces"); 3,239 in the 2013 size table (src memoria2013)
    treeCanopyShare: 0.26,  // src: guia (canopy cover of city surface, city-reported)
  },

  // Counts: 2013 official size histogram of maintained green zones (src memoria2013), regrouped:
  //   0-400 m2: 639, 400-1,500: 842, 1,500-5,000: 879  -> pocket (2,360)
  //   5,000-20,000: 617, 20,000-50,000: 188            -> neighborhood (805)
  //   >50,000 m2: 74                                   -> district 64 / urban 9 / metropolitan 1 (+Valdebebas, opened 2015 = 2)
  // The source gives NO area per class. Areas: pocket/neighborhood = count x bin midpoint (estimated);
  // district = 64 x mean of 42 named parks (18.5 ha); urban/metropolitan = sum of named parks (measured).
  // countPerKm2Urban = count / 416.2. shareOfGreenArea = class ha / 5,797 ha (sum of classes; official total 5,779.9, residual -0.3%).
  classes: [
    { id: 'pocket', label: 'Pocket gardens and planted plazas', minHa: 0, maxHa: 0.5,
      typicalHa: 0.16, count: 2360, areaHa: 378, countPerKm2Urban: 5.67, shareOfGreenArea: 0.065,
      meanSpacingKm: 0.42, measured: false, src: 'memoria2013' }, // count measured, area estimated
    { id: 'neighborhood', label: 'Neighborhood parks', minHa: 0.5, maxHa: 5,
      typicalHa: 1.6, count: 805, areaHa: 1280, countPerKm2Urban: 1.93, shareOfGreenArea: 0.221,
      meanSpacingKm: 0.72, measured: false, src: 'memoria2013' }, // count measured, area estimated
    { id: 'district', label: 'District parks', minHa: 5, maxHa: 50,
      typicalHa: 18.5, count: 64, areaHa: 1187, countPerKm2Urban: 0.154, shareOfGreenArea: 0.205,
      meanSpacingKm: 2.55, measured: false, src: 'memoria2013' }, // count = 74 - 10 named larger parks; typicalHa = mean of 42 named
    { id: 'urban', label: 'Large urban parks', minHa: 50, maxHa: 200,
      typicalHa: 84, count: 9, areaHa: 760, countPerKm2Urban: 0.0216, shareOfGreenArea: 0.131,
      meanSpacingKm: 6.8, measured: true, src: 'memoria2013' },   // 9 named parks, areas summed
    { id: 'metropolitan', label: 'Metropolitan / forest parks', minHa: 200, maxHa: 2000,
      typicalHa: 1096, count: 2, areaHa: 2193, countPerKm2Urban: 0.0048, shareOfGreenArea: 0.378,
      meanSpacingKm: 14.4, measured: true, src: 'memoria2013' },  // Casa de Campo 1,722.6 + Valdebebas 470; El Pardo excluded
  ],

  // Areas in ha. src memoria2013 unless a comment says otherwise. kind = class id, 'linear', or 'forest' (outside the urban fabric).
  namedParks: [
    { name: 'Monte de El Pardo', areaHa: 15821, kind: 'forest' },            // src: guia (Patrimonio Nacional, mostly closed)
    { name: 'Soto de Viñuelas', areaHa: 3000, kind: 'forest' },              // src: soto (approximate, fenced estate)
    { name: 'Casa de Campo', areaHa: 1722.6, kind: 'metropolitan' },
    { name: 'Parque Forestal de Valdebebas-Felipe VI', areaHa: 470, kind: 'metropolitan' }, // src: guia (548 with Parque Princesa Leonor)
    { name: 'Parque Juan Carlos I', areaHa: 160, kind: 'urban' },            // src: memoria2013 (150.1 in guia)
    { name: 'Jardines del Buen Retiro', areaHa: 118, kind: 'urban' },        // src: memoria2013, anuario2015 (113.79 in guia)
    { name: 'Madrid Río', areaHa: 121.1, kind: 'linear' },                   // src: rio (101 in memoria2013, 105.71 in guia)
    { name: 'Parque del Oeste', areaHa: 69.6, kind: 'urban' },               // 75.65 in guia
    { name: 'Parque Cuña Verde de O\'Donnell', areaHa: 65.01, kind: 'urban' },
    { name: 'Dehesa de la Villa', areaHa: 64.5, kind: 'urban' },
    { name: 'Parque Emperatriz María de Austria', areaHa: 62.32, kind: 'urban' },
    { name: 'Parque Cuña Verde de Latina', areaHa: 59.75, kind: 'urban' },
    { name: 'Parque de Pradolongo', areaHa: 59.5, kind: 'urban' },
    { name: 'Parque de Las Cruces', areaHa: 49.5, kind: 'district' },
    { name: 'Parque Enrique Tierno Galván', areaHa: 42.27, kind: 'district' },
    { name: 'Parque Lineal del Manzanares', areaHa: 41.25, kind: 'linear' },
    { name: 'Parque Lineal de Palomeras', areaHa: 39.54, kind: 'linear' },
    { name: 'Parque Forestal de Villaverde', areaHa: 32.74, kind: 'district' },
    { name: 'Parque de la Cuña Verde de Vicálvaro', areaHa: 32.07, kind: 'district' },
    { name: 'Parque Forestal de Vicálvaro', areaHa: 30.91, kind: 'district' },
    { name: 'Parque Norte', areaHa: 30.5, kind: 'district' },
    { name: 'Parque Juan Pablo II', areaHa: 30.4, kind: 'district' },
    { name: 'Parque de San Isidro', areaHa: 26.29, kind: 'district' },
    { name: 'Parque Forestal Fuente Carrantona', areaHa: 22.57, kind: 'district' }, // src: anexo
    { name: 'Parque Plata y Castañar', areaHa: 21.79, kind: 'district' },
    { name: 'Quinta de los Molinos', areaHa: 21.2, kind: 'district' },
    { name: 'Pinar de Barajas', areaHa: 20, kind: 'district' },
    { name: 'Parque Arroyo de Pozuelo', areaHa: 19.62, kind: 'district' },
    { name: 'Parque de la Gavia', areaHa: 19.48, kind: 'district' },
    { name: 'Parque Rodríguez Sahagún', areaHa: 18.5, kind: 'district' },
    { name: 'Parque Cerro Almodóvar', areaHa: 18.05, kind: 'district' },
    { name: 'Parque Alcazaba', areaHa: 18, kind: 'district' },
    { name: 'Pinar de la Elipa', areaHa: 17.76, kind: 'district' },
    { name: 'El Capricho de la Alameda de Osuna', areaHa: 17.1, kind: 'district' },
    { name: 'Quinta de Torre Arias', areaHa: 17, kind: 'district' },         // src: anexo
    { name: 'Parque El Cerro del Tío Pío', areaHa: 15.97, kind: 'district' },
    { name: 'Parque de Aluche', areaHa: 15.96, kind: 'district' },
    { name: 'Parque de San Blas (El Paraíso)', areaHa: 15.11, kind: 'district' },
    { name: 'Parque Huerta del Obispo', areaHa: 14.71, kind: 'district' },
    { name: 'Parque de la Bombilla', areaHa: 12.84, kind: 'district' },
    { name: 'Parque Dehesa Boyal', areaHa: 12.66, kind: 'district' },
    { name: 'Parque de Entrevías', areaHa: 12.11, kind: 'district' },
    { name: 'Parque de Roma', areaHa: 11.2, kind: 'district' },
    { name: 'Parque de Los Llanos', areaHa: 8.07, kind: 'district' },
    { name: 'Parque de Arganzuela', areaHa: 8.04, kind: 'district' },
    { name: 'Ciudad Pegaso', areaHa: 7.9, kind: 'district' },
    { name: 'Alameda de Osuna', areaHa: 7.61, kind: 'district' },
    { name: 'Quinta de la Fuente del Berro', areaHa: 7.4, kind: 'district' },
    { name: 'Parque de El Calero', areaHa: 6.88, kind: 'district' },
    { name: 'Parque de Caramuel', areaHa: 6.68, kind: 'district' },
    { name: 'Calle de Arturo Soria (planted boulevard)', areaHa: 6.5, kind: 'linear' },
    { name: 'Parque de Vandel', areaHa: 5.88, kind: 'district' },
    { name: 'Parque Alfredo Kraus', areaHa: 5.63, kind: 'district' },
    { name: 'Los Coronales', areaHa: 5.49, kind: 'district' },
    { name: 'Parque de Villa-Rosa', areaHa: 5.46, kind: 'district' },
    { name: 'Parque Berlín', areaHa: 4.91, kind: 'neighborhood' },
    { name: 'Parque de las Avenidas', areaHa: 4.7, kind: 'neighborhood' },
    { name: 'Parque Atenas', areaHa: 4.64, kind: 'neighborhood' },
    { name: 'Paseo del Prado', areaHa: 3.85, kind: 'linear' },
    { name: 'Jardines de Sabatini', areaHa: 2.6, kind: 'neighborhood' },
    { name: 'Paseo de Recoletos', areaHa: 1.94, kind: 'linear' },
    { name: 'Jardines de Las Vistillas', areaHa: 1.28, kind: 'neighborhood' },
    { name: 'Plaza de Olavide', areaHa: 0.57, kind: 'neighborhood' },
    { name: 'Bulevar Juan Bravo', areaHa: 0.38, kind: 'pocket' },
    { name: 'Plaza de Dalí', areaHa: 0.11, kind: 'pocket' },
  ],

  linear: {
    madridRioKm: 10,              // src: rio (pedestrian/cycle promenade length)
    madridRioHa: 121.1,           // src: rio (1,210,881 m2 total works area; ~102 ha of it green; city guide says 105.71 ha)
    madridRioTrees: 35963,        // src: rio
    streetTrees: 295010,          // src: anuario2015 (trees in public streets under municipal care, 2014).
                                  // Other official counts: 293,356 (2013, memoria2013); 254,836 positions / 230,242 trees
                                  // (2017 street-tree plan, src diag + arbolado); "around 300,000" (src guia)
    streetTreesPerKm2Urban: 709,  // 295,010 / 416.2 (553 using the 230,242 count)
    streetsWithTreesShare: 0.54,  // src: diag (share of streets, by count)
    treeLinedStreetKm: 1120,      // src: diag (vs 2,612 km without trees -> 0.30 by length)
    treesPerKmOfTreeLinedStreet: 206, // 230,242 / 1,120 -> about one tree every 10 m of street, both sides counted
    streetTreesPer100People: 8.05,    // src: diag (city target: 11)
    plantedStreetAndInfrastructureHa: 308.4, // src: ficha (green streets 59.1 + landscaped infrastructure 246.9 + rail 2.4)
  },

  access: {
    // City's own network-walk indicators, 2017 (src diag):
    within200mOf0_1ha: 0.8412,
    within750mOf0_5ha: 0.9887,
    within1kmOf1ha: 0.99,
    within2kmByTransitOf1ha: 0.997,
    within4kmByTransitOf10ha: 0.997,
    // Stricter 3-30-300 test: about 2 million residents lack a park of >=1 ha within a 300 m walk
    // (Amigas de la Tierra + UPM, reported in the press, src ae300). 1 - 2.0M/3.5M; rough, secondary source.
    within300mOf1ha: 0.43,
  },

  // Recommended parameters for a sim copying Madrid's urban fabric (El Pardo and Soto de Viñuelas excluded).
  targets: {
    parkShareOfCity: 0.10,        // = green.share_excl (Casa de Campo also excluded). Use 0.14 to keep one Casa-de-Campo-scale park per ~400 km2
    parkShareOfCity_withForestPark: 0.14, // 5,779.9 ha / 41,620 ha
    streetTreesPerKm2: 700,       // = linear.streetTreesPerKm2Urban, rounded (lower bound; denominator includes non-built land)
    streetsWithTreesShare: 0.54,  // src: diag
    // Share of urban land by class (class ha / 39,900 ha; metropolitan here = Valdebebas only). Sums to 0.102.
    classShareOfCity: { pocket: 0.0095, neighborhood: 0.032, district: 0.030, urban: 0.019, metropolitan: 0.012 },
    // Parks per km2 of urban land, from classes[].countPerKm2Urban
    classCountPerKm2: { pocket: 5.7, neighborhood: 1.9, district: 0.15, urban: 0.022, metropolitan: 0.005 },
    // Mean centre-to-centre spacing if evenly spread = 1/sqrt(count per km2)
    classSpacingKm: { pocket: 0.42, neighborhood: 0.72, district: 2.5, urban: 6.8, metropolitan: 14 },
    anyParkSpacingKm: 0.36,       // pocket + neighborhood together: 1/sqrt(3,165 / 416.2)
    accessGoal: { shareWithin200mOf0_1ha: 0.84, shareWithin750mOf0_5ha: 0.99 }, // src: diag
    linearParkKmPerMillionPeople: 2.9, // Madrid Río 10 km / 3.5 M people
  },

  sources: [
    { id: 'ficha', title: 'Ayuntamiento de Madrid, Plan de Infraestructura Verde y Biodiversidad: Ficha Madrid zonas verdes (2017 inventory)', url: 'https://transparencia.madrid.es/UnidadesDescentralizadas/ZonasVerdes/TodoSobre/PlanInfraestructuraVerdeYBiodiversidad/ResultadosCiudadMadrid/Ficha Madrid zonas verdes.pdf', accessed: '2026-12-04' },
    { id: 'diag', title: 'Ayuntamiento de Madrid, Plan de Infraestructura Verde y Biodiversidad: Resumen ejecutivo del diagnóstico de situación', url: 'https://transparencia.madrid.es/UnidadesDescentralizadas/ZonasVerdes/TodoSobre/PlanInfraestructuraVerdeYBiodiversidad/DocumentacionAsociada/Resumen%20ejecutivo%20del%20diagn%C3%B3stico%20de%20situaci%C3%B3n.pdf', accessed: '2026-12-04' },
    { id: 'arbolado', title: 'Ayuntamiento de Madrid, Ficha Madrid arbolado viario', url: 'https://transparencia.madrid.es/UnidadesDescentralizadas/ZonasVerdes/TodoSobre/PlanInfraestructuraVerdeYBiodiversidad/ResultadosCiudadMadrid/Ficha Madrid arbolado viario.pdf', accessed: '2026-12-04' },
    { id: 'memoria2013', title: 'Ayuntamiento de Madrid, Memoria de Medio Ambiente 2013, cap. 4 Zonas Verdes (size histogram, park areas, district table)', url: 'https://www.madrid.es/UnidadWeb/Contenidos/Publicaciones/TemaMedioAmbiente/Memoria2013/Ficheros/04ZonasVerdes.pdf', accessed: '2026-12-04' },
    { id: 'anuario2015', title: 'Ayuntamiento de Madrid, Anuario Estadístico 2015, cap. 1 (territory, green zones, trees)', url: 'https://www.madrid.es/UnidadesDescentralizadas/UDCEstadistica/Nuevaweb/Publicaciones/anuesta/nuevos/Anuario%20Estad%C3%ADstico%20Municipal/Anuario%20Estad%C3%ADstico%202015/C01.pdf', accessed: '2026-12-04' },
    { id: 'cifras2021', title: 'Ayuntamiento de Madrid, Madrid en cifras 2021 (municipal surface 60,445.51 ha)', url: 'https://www.Madrid.es/UnidadesDescentralizadas/UDCEstadistica/Nuevaweb/Publicaciones/Madrid%20en%20Cifras/Madrid%20en%20cifras%202021.pdf', accessed: '2026-12-04' },
    { id: 'padron2026', title: 'Ayuntamiento de Madrid, Padrón Municipal de Habitantes: primeros resultados a 1 de enero de 2026', url: 'https://www.madrid.es/UnidadesDescentralizadas/UDCEstadistica/Nuevaweb/Demograf%C3%ADa%20y%20poblaci%C3%B3n/Cifras%20de%20poblaci%C3%B3n/PMH/Avance/Primeros_resultados_2026.pdf', accessed: '2026-12-04' },
    { id: 'guia', title: 'Ayuntamiento de Madrid, Guía Verde de Madrid (park areas, El Pardo 15,821 ha, ~3,800 green spaces, ~300,000 street trees)', url: 'https://www.madrid.es/UnidadesDescentralizadas/ZonasVerdes/TodoSobre/Gu%C3%ADa%20Verde/GVM%20DIGITAL_17x24_300%20compressed.pdf', accessed: '2026-12-04' },
    { id: 'rio', title: 'Ayuntamiento de Madrid, Madrid Río: vegetación (project data sheet)', url: 'https://www.madrid.es/UnidadesDescentralizadas/ProyectosSingularesUrbanismo/MadridR%C3%ADo/A3_Madrid%20R%C3%ADo/vegetaci%C3%B3n.pdf', accessed: '2026-12-04' },
    { id: 'anexo', title: 'Ayuntamiento de Madrid, Plan de Biodiversidad, Anexo I: Zonas verdes principales', url: 'https://madrid.es/UnidadesDescentralizadas/ZonasVerdes/TodoSobre/PlanBiodiversidad/01.%20Anexo%20I.%20Zonas%20verdes%20principales.pdf', accessed: '2026-12-04' },
    { id: 'soto', title: 'Wikipedia (es), Soto de Viñuelas ("unas 3.000 hectáreas"; not cross-checked)', url: 'https://es.wikipedia.org/wiki/Soto_de_Vi%C3%B1uelas', accessed: '2026-12-04' },
    { id: 'pardo', title: 'Wikipedia (en), Monte de El Pardo (15,289 ha; cross-check for the guide\'s 15,821 ha)', url: 'https://en.wikipedia.org/wiki/Monte_de_El_Pardo', accessed: '2026-12-04' },
    { id: 'ae300', title: 'El Español, 19 Jun 2026: Amigas de la Tierra / UPM study on the 3-30-300 rule in Madrid', url: 'https://www.elespanol.com/madrid/capital/20260619/oms-advierte-madrid-no-cumple-reglas-millones-personas-zonas-verdes-metros/1003744289497_0.html', accessed: '2026-12-04' },
    { id: 'inventario', title: 'Ayuntamiento de Madrid open data, Inventario de zonas verdes (per-zone CSV 2017-2025; could not be downloaded from this environment)', url: 'https://datos.gob.es/catalogo/l01280796-inventario-de-zonas-verdes1', accessed: '2026-12-04' },
  ],

  notes: [
    'Vintages are mixed: size histogram 2013, green totals and access 2017, street trees 2014, population 2026. Madrid\'s green inventory has changed slowly, but counts are not strictly comparable.',
    'urbanAreaKm2 is an estimate (municipality minus El Pardo and Soto de Viñuelas); no official built-up figure was found. All per-km2 densities are lower bounds for the built fabric.',
    'Class areas for pocket and neighborhood parks are counts x bin midpoints (0.02, 0.095, 0.325, 1.1, 3.2 ha); the official table has no areas. Sum of class areas is 5,797 ha vs the official 5,779.9 ha (residual -0.3%), but the official total also holds ~360 ha of street/infrastructure green and nurseries, so against parks alone (~5,420 ha) the classes overshoot by about 7%.',
    'The 2013 histogram (3,239 zones) predates Valdebebas (opened 2015); it is added to the metropolitan class by hand. The city guide now cites about 3,800 green spaces.',
    'Official green totals disagree by year and scope: 6,483.6 ha (2013, incl. 228.6 ha Finca de Tres Cantos outside the municipality), 6,029.8 ha (2014), 5,779.9 ha (2017), 4,027.2 ha (2018, Madrid en cifras, narrower scope).',
    'Park areas differ between city documents (Retiro 118 vs 113.79 ha; Juan Carlos I 160 vs 150.1; Madrid Río 101 / 105.71 / 121.1). No official source gives 125 ha for El Retiro.',
    'Street-tree share is 54% of streets by count but 30% by length (1,120 of 3,732 km) in the same document.',
    'access.within300mOf1ha comes from a press report of an NGO/university study, not a primary source.',
  ],
};
