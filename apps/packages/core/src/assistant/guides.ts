import type { AssistantGuide } from './index'

/**
 * Offline knowledge base for the Lab Assistant. Every guide mirrors what the
 * bench can actually do (same apparatus names, same buttons), so a student can
 * follow the steps without leaving the lab. Video ids were checked against
 * YouTube's oEmbed endpoint; if a video is ever removed the UI falls back to
 * the search link built from `video.searchQuery`.
 */
export const assistantGuides: AssistantGuide[] = [
  {
    id: 'neutralisation',
    subject: 'chemistry',
    demo: 'neutralisation',
    keywords: [
      'neutralisation',
      'neutralization',
      'neutralise',
      'neutralize',
      'neutralising',
      'neutralizing',
      'acid base',
      'acid-base',
      'acid and base',
      'acid plus base',
      'hcl naoh',
      'hcl + naoh',
      'salt and water',
      'kurenganura',
      'kurengana',
      'aside na base',
      'neutralisation acide base',
      'neutralisation acide-base',
      'acide base',
      'acide et base',
      'neutraliser',
    ],
    content: {
      en: {
        title: 'Acid–base neutralisation',
        summary: 'Mix an acid with a base until the solution is neither acidic nor basic (pH ≈ 7).',
        materials: [
          'Beaker or conical flask',
          'Hydrochloric acid (HCl)',
          'Sodium hydroxide (NaOH)',
          'Phenolphthalein or litmus indicator (optional)',
        ],
        steps: [
          {
            title: 'Place a beaker on the bench',
            body: 'Drag a beaker from the Library onto the bench, or press “Load neutralisation demo” to set up the acid and base straight away.',
          },
          {
            title: 'Add the acid',
            body: 'Select the beaker and, in Hands-on actions, choose Hydrochloric acid, set 50 ml and press Pour. The acid turns the indicator red.',
          },
          {
            title: 'Add the base slowly',
            body: 'Pour Sodium hydroxide into the acid in small amounts (for example 10 ml at a time). Watch the colour and the temperature.',
          },
          {
            title: 'Watch the indicator change',
            body: 'Phenolphthalein goes from colourless (acid) to pink (base); near the end point the pink flashes and fades — that is neutralisation.',
          },
          {
            title: 'Start the reaction',
            body: 'Press “Start reaction”. The results panel shows the final pH and the temperature rise. pH 7 means the solution is neutral.',
          },
          {
            title: 'Record your observation',
            body: 'Acid + base → salt + water: HCl + NaOH → NaCl + H₂O. The reaction releases heat (exothermic), so the mixture gets warmer.',
          },
        ],
        tip: 'Equal amounts of 0.1 M HCl and 0.1 M NaOH cancel out: 50 ml of acid needs 50 ml of base to reach pH 7.',
      },
      fr: {
        title: 'Neutralisation acide–base',
        summary: 'Mélangez un acide et une base jusqu’à ce que la solution ne soit ni acide ni basique (pH ≈ 7).',
        materials: [
          'Bécher ou fiole conique',
          'Acide chlorhydrique (HCl)',
          'Hydroxyde de sodium (NaOH)',
          'Phénolphtaléine ou tournesol (facultatif)',
        ],
        steps: [
          {
            title: 'Placez un bécher sur la paillasse',
            body: 'Glissez un bécher depuis la Bibliothèque sur la paillasse, ou appuyez sur « Charger la démo de neutralisation » pour préparer l’acide et la base automatiquement.',
          },
          {
            title: 'Ajoutez l’acide',
            body: 'Sélectionnez le bécher puis, dans Actions pratiques, choisissez Acide chlorhydrique, réglez 50 ml et appuyez sur Verser. L’acide colore l’indicateur en rouge.',
          },
          {
            title: 'Ajoutez la base lentement',
            body: 'Versez l’Hydroxyde de sodium dans l’acide par petites quantités (par exemple 10 ml à la fois). Observez la couleur et la température.',
          },
          {
            title: 'Observez l’indicateur',
            body: 'La phénolphtaléine passe de l’incolore (acide) au rose (base) ; près du point d’équivalence le rose apparaît puis disparaît : c’est la neutralisation.',
          },
          {
            title: 'Lancez la réaction',
            body: 'Appuyez sur « Démarrer la réaction ». Le panneau des résultats affiche le pH final et l’élévation de température. Un pH de 7 signifie que la solution est neutre.',
          },
          {
            title: 'Notez votre observation',
            body: 'Acide + base → sel + eau : HCl + NaOH → NaCl + H₂O. La réaction est exothermique : le mélange se réchauffe.',
          },
        ],
        tip: 'Des volumes égaux de HCl 0,1 M et de NaOH 0,1 M se neutralisent : 50 ml d’acide demandent 50 ml de base pour un pH de 7.',
      },
      rw: {
        title: 'Kurenganura aside na base',
        summary: 'Vanga aside na base kugeza umuti utakiri aside cyangwa base (pH ≈ 7).',
        materials: [
          'Ikombe (beaker) cyangwa flask',
          'Aside idurumbanyuma (HCl)',
          'Sodium hydroxide (NaOH)',
          'Indikateri (phenolphthalein cyangwa litmus)',
        ],
        steps: [
          {
            title: 'Shyira ikombe ku meza',
            body: 'Kurura ikombe uvuye mu Bubiko (Library) ujye ku meza, cyangwa ukande “Shyiraho icyitegererezo cyo kurenganura” ngo aside na base bishyirweho ako kanya.',
          },
          {
            title: 'Ongeraho aside',
            body: 'Hitamo ikombe, mu Bikorwa (Hands-on actions) hitamo Aside idurumbanyuma (Hydrochloric acid), shyiramo 50 ml hanyuma ukande “Suka”. Aside ihindura indikateri umutuku.',
          },
          {
            title: 'Ongeraho base buhoro',
            body: 'Suka Sodium hydroxide mu aside mu ntambwe nto (urugero 10 ml buri gihe). Reba ibara n’ubushyuhe.',
          },
          {
            title: 'Reba impinduka y’indikateri',
            body: 'Phenolphthalein ihinduka itari ibara (aside) ijya kuba umuyobera (base); hafi y’aho bingana umuyobera ugaragara noneho ukazimira — ni ho kurenganura.',
          },
          {
            title: 'Tangiza reaction',
            body: 'Kanda “Tangiza reaction”. Ibisubizo werekana pH y’umwishyurwe n’ubushyuhe bwazamutse. pH 7 bisobanura ko umuti uringaniye.',
          },
          {
            title: 'Andika icyo wabonye',
            body: 'Aside + base → munyu + amazi: HCl + NaOH → NaCl + H₂O. Iyi reaction irekura ubushyuhe, ni yo mpamvu umuti ushyushya.',
          },
        ],
        tip: 'Ingano zingana za HCl 0,1 M na NaOH 0,1 M zirangana: 50 ml za aside zisaba 50 ml za base kugira pH ibe 7.',
      },
    },
    video: {
      youtubeId: '5a48BaZQY5Q',
      title: 'Acid–base neutralisation reaction experiment',
      channel: 'Science fun Lab',
      searchQuery: 'acid base neutralisation experiment shorts',
    },
  },
  {
    id: 'titration',
    subject: 'chemistry',
    keywords: [
      'titration',
      'titrate',
      'titrating',
      'titrage',
      'titrer',
      'burette',
      'buret',
      'acid base titration',
      'titration acide base',
      'volumetric analysis',
      'analyse volumetrique',
      'end point',
      'point d equivalence',
    ],
    content: {
      en: {
        title: 'Acid–base titration',
        summary: 'Find the exact volume of sodium hydroxide that neutralises a measured volume of hydrochloric acid using an indicator.',
        materials: [
          'Burette and stand',
          'Pipette (25 ml)',
          'Conical flask',
          'Hydrochloric acid',
          'Sodium hydroxide',
          'Phenolphthalein',
        ],
        steps: [
          {
            title: 'Rinse and fill the burette',
            body: 'Rinse the burette with the sodium hydroxide solution, fill it and record the starting reading at eye level.',
          },
          {
            title: 'Measure the acid',
            body: 'Use a pipette to transfer 25 ml of hydrochloric acid into a clean conical flask.',
          },
          {
            title: 'Add the indicator',
            body: 'Add 2–3 drops of phenolphthalein. The acidic solution stays colourless.',
          },
          {
            title: 'Titrate slowly',
            body: 'Open the tap and run the base in while swirling the flask. Near the end point add it drop by drop.',
          },
          {
            title: 'Stop at the end point',
            body: 'Stop when a pale pink colour appears and stays for about 30 seconds. Record the final burette reading.',
          },
          {
            title: 'Repeat and calculate',
            body: 'Repeat to get concordant titres and average them. At the end point, moles of acid = moles of base.',
          },
        ],
        tip: 'Read the burette at eye level from the bottom of the meniscus.',
      },
      fr: {
        title: 'Titrage acide–base',
        summary: 'Déterminez le volume exact d’hydroxyde de sodium qui neutralise un volume mesuré d’acide chlorhydrique, à l’aide d’un indicateur.',
        materials: [
          'Burette et support',
          'Pipette (25 ml)',
          'Fiole conique',
          'Acide chlorhydrique',
          'Hydroxyde de sodium',
          'Phénolphtaléine',
        ],
        steps: [
          {
            title: 'Rincez et remplissez la burette',
            body: 'Rincez la burette avec la solution d’hydroxyde de sodium, remplissez-la et notez la lecture initiale à hauteur des yeux.',
          },
          {
            title: 'Mesurez l’acide',
            body: 'À la pipette, versez 25 ml d’acide chlorhydrique dans une fiole conique propre.',
          },
          {
            title: 'Ajoutez l’indicateur',
            body: 'Ajoutez 2 à 3 gouttes de phénolphtaléine. La solution acide reste incolore.',
          },
          {
            title: 'Titrez lentement',
            body: 'Ouvrez le robinet et laissez couler la base en agitant la fiole. Près de l’équivalence, ajoutez goutte à goutte.',
          },
          {
            title: 'Arrêtez au point d’équivalence',
            body: 'Arrêtez dès qu’une couleur rose pâle persiste environ 30 secondes. Notez la lecture finale de la burette.',
          },
          {
            title: 'Répétez et calculez',
            body: 'Répétez pour obtenir des volumes concordants puis faites la moyenne. À l’équivalence, moles d’acide = moles de base.',
          },
        ],
        tip: 'Lisez la burette à hauteur des yeux, au bas du ménisque.',
      },
      rw: {
        title: 'Titration ya aside na base',
        summary: 'Shakisha ingano nyayo ya sodium hydroxide irenganura ingano y’aside idurumbanyuma (hydrochloric acid), ukoresheje indikateri.',
        materials: [
          'Burette n’igitereko cyayo',
          'Pipette (25 ml)',
          'Fiole conique',
          'Aside idurumbanyuma (HCl)',
          'Sodium hydroxide (NaOH)',
          'Phenolphthalein',
        ],
        steps: [
          {
            title: 'Oza burette uyuzuze',
            body: 'Oza burette n’umuti wa sodium hydroxide, uyuzuze, hanyuma wandike igipimo cya mbere ureba ku rwego rw’amaso.',
          },
          {
            title: 'Pima aside',
            body: 'Koresheje pipette, shyiramo 25 ml za hydrochloric acid mu fiole conique isukuye.',
          },
          {
            title: 'Ongeraho indikateri',
            body: 'Ongeraho amatonyi 2–3 ya phenolphthalein. Umuti w’aside uguma utari ibara.',
          },
          {
            title: 'Titration buhoro',
            body: 'Fungura robinet ureke base igende mu gihe uzunguza fiole. Hafi y’aho bingana, yongeremo itonyanga ku itonyanga.',
          },
          {
            title: 'Hagarara aho bingana',
            body: 'Hagarara iyo ibara ry’umuyobera ryoroshye rigaragara rikumara nk’amasegonda 30. Andika igipimo cya burette gisoza.',
          },
          {
            title: 'Subiramo ubarize',
            body: 'Subiramo kugira ubone ingano zihura, hanyuma ubare impuzandengo. Aho bingana, moles z’aside = moles za base.',
          },
        ],
        tip: 'Soma burette ureba ku rwego rw’amaso, uhereye hasi y’umurongo w’amazi (meniscus).',
      },
    },
    video: {
      youtubeId: '1U3CamQOfWo',
      title: 'Acid–Base Titrations – Method and Calculation',
      channel: 'Science Workshop',
      searchQuery: 'acid base titration experiment',
    },
  },
  {
    id: 'fractional-distillation',
    subject: 'chemistry',
    keywords: [
      'fractional distillation',
      'distillation',
      'distill',
      'distiller',
      'distillation fractionnee',
      'fractionating column',
      'separation of liquid mixtures',
      'separating liquids',
      'boiling point',
      'condenser',
      'distillation fractionnee',
    ],
    content: {
      en: {
        title: 'Fractional distillation',
        summary: 'Separate two liquids with different boiling points and collect the more volatile one first.',
        materials: [
          'Round-bottom flask',
          'Heating mantle',
          'Fractionating column with packing',
          'Thermometer',
          'Liebig condenser',
          'Receiving flask',
        ],
        steps: [
          {
            title: 'Set up the flask and heat source',
            body: 'Stand the round-bottom flask on the heating mantle and add boiling chips.',
          },
          {
            title: 'Fit the column and thermometer',
            body: 'Connect the fractionating column above the flask, then the distillation head and thermometer so the bulb sits in the vapour path.',
          },
          {
            title: 'Connect the condenser',
            body: 'Join the side arm to the Liebig condenser, sloping it slightly downwards towards the receiving flask.',
          },
          {
            title: 'Circulate the cooling water',
            body: 'Connect water to the lower port (in) and the upper port (out). Water must flow through the jacket, never through the vapour tube.',
          },
          {
            title: 'Heat slowly and watch the thermometer',
            body: 'Raise the temperature gradually. The thermometer stays near the boiling point of the more volatile liquid (≈ 60 °C) while it distils.',
          },
          {
            title: 'Collect the fractions',
            body: 'Swap the receiving flask when the temperature starts to climb (above ≈ 80 °C) to collect the second liquid.',
          },
        ],
        tip: 'The packing beads give repeated condensation and evaporation, so the vapour gets purer as it rises.',
      },
      fr: {
        title: 'Distillation fractionnée',
        summary: 'Séparez deux liquides de points d’ébullition différents et recueillez d’abord le plus volatil.',
        materials: [
          'Ballon à fond rond',
          'Chauffe-ballon',
          'Colonne à fractionner avec garnissage',
          'Thermomètre',
          'Réfrigérant de Liebig',
          'Ballon récepteur',
        ],
        steps: [
          {
            title: 'Installez le ballon et le chauffage',
            body: 'Placez le ballon à fond rond sur le chauffe-ballon et ajoutez des grains de pierre ponce.',
          },
          {
            title: 'Montez la colonne et le thermomètre',
            body: 'Reliez la colonne à fractionner au-dessus du ballon, puis la tête de distillation et le thermomètre dont le bulbe se trouve dans le trajet des vapeurs.',
          },
          {
            title: 'Raccordez le réfrigérant',
            body: 'Reliez le bras latéral au réfrigérant de Liebig, légèrement incliné vers le ballon récepteur.',
          },
          {
            title: 'Faites circuler l’eau de refroidissement',
            body: 'Branchez l’eau à l’orifice inférieur (entrée) et l’orifice supérieur (sortie). L’eau circule dans la jaquette, jamais dans le tube à vapeur.',
          },
          {
            title: 'Chauffez doucement et surveillez le thermomètre',
            body: 'Élevez la température progressivement. Le thermomètre reste proche du point d’ébullition du liquide le plus volatil (≈ 60 °C) pendant sa distillation.',
          },
          {
            title: 'Recueillez les fractions',
            body: 'Changez le ballon récepteur lorsque la température commence à monter (au-dessus de ≈ 80 °C) pour recueillir le second liquide.',
          },
        ],
        tip: 'Le garnissage de la colonne multiplie les condensations et évaporations : la vapeur devient plus pure en montant.',
      },
      rw: {
        title: 'Distillation y’ibice (fractional distillation)',
        summary: 'Tandukanya amazi abiri afite ubushyuhe bwo guteka butandukanye, ubanze ukure ibyuka byihuse (volatile).',
        materials: [
          'Ballon à fond rond',
          'Igikoresho gishyusha (heating mantle)',
          'Colonne à fractionner',
          'Thermomètre',
          'Réfrigérant de Liebig',
          'Ballon récepteur',
        ],
        steps: [
          {
            title: 'Shyira ballon n’ishyushya',
            body: 'Shyira ballon à fond rond ku ishyushya (heating mantle), hanyuma wongeremo utubuye two gutuma amazi atekeka neza.',
          },
          {
            title: 'Shyiraho colonne na thermomètre',
            body: 'Huza colonne à fractionner hejuru ya ballon, hanyuma ushyireho distillation head na thermomètre ku buryo bulbe yayo iri mu nzira y’ibyuka.',
          },
          {
            title: 'Huza réfrigérant',
            body: 'Huza umuyoboro w’urubavu na réfrigérant de Liebig, uyigorora gato werekeza ku ballon récepteur.',
          },
          {
            title: 'Gezesha amazi akonje',
            body: 'Huza amazi ku mwobo wo hasi (arinjira) n’uwo hejuru (asohoka). Amazi agomba kunyura mu jaketi, atari mu muyoboro w’ibyuka.',
          },
          {
            title: 'Shyusha buhoro urebe thermomètre',
            body: 'Zamura ubushyuhe buhoro buhoro. Thermomètre iguma hafi y’ubushyuhe amazi yihuse atekeramo (≈ 60 °C) igihe akiri kujugunywa.',
          },
          {
            title: 'Kusanya ibice (fractions)',
            body: 'Hindura ballon récepteur iyo ubushyuhe butangiye kuzamuka (hejuru ya ≈ 80 °C) kugira ukusanye amazi ya kabiri.',
          },
        ],
        tip: 'Utubuye turi muri colonne dutuma amazi ahinduka umwuka incuro nyinshi, bityo umwuka ujya uba isukuye uko uzamuka.',
      },
    },
    video: {
      youtubeId: 'Ag9Dym0Fwd0',
      title: 'Fractional Distillation – MeitY OLabs',
      channel: 'amritacreate',
      searchQuery: 'fractional distillation experiment',
    },
  },
  {
    id: 'pendulum',
    subject: 'physics',
    keywords: [
      'pendulum',
      'simple pendulum',
      'pendule',
      'pendule simple',
      'oscillation',
      'oscillations',
      'time period',
      'period of oscillation',
      'swing',
      'ikibaho',
    ],
    content: {
      en: {
        title: 'Simple pendulum',
        summary: 'Measure how the length of a pendulum affects its period of oscillation.',
        materials: ['Pendulum (bob and string)', 'Retort stand', 'Metre rule', 'Stopwatch'],
        steps: [
          {
            title: 'Hang the pendulum',
            body: 'Drag a pendulum from the Library onto the bench and attach it to a stand.',
          },
          {
            title: 'Set the length',
            body: 'Select the pendulum and set its length (for example 0.5 m) in the Properties panel.',
          },
          {
            title: 'Displace it slightly',
            body: 'Pull the bob to a small angle (less than 10°) and release it.',
          },
          {
            title: 'Time several swings',
            body: 'Measure the time for 10 complete oscillations and divide by 10 to get the period T.',
          },
          {
            title: 'Repeat for other lengths',
            body: 'Change the length and repeat. Plot T² against L.',
          },
          {
            title: 'Calculate g',
            body: 'The gradient of T² against L is 4π²/g, so g = 4π² ÷ gradient. You should get close to 9.8 m/s².',
          },
        ],
        tip: 'Keep the angle small: a simple pendulum only obeys T = 2π√(L/g) for small swings.',
      },
      fr: {
        title: 'Pendule simple',
        summary: 'Mesurez comment la longueur d’un pendule influence sa période d’oscillation.',
        materials: ['Pendule (masse et fil)', 'Support', 'Règle graduée', 'Chronomètre'],
        steps: [
          {
            title: 'Suspendez le pendule',
            body: 'Glissez un pendule depuis la Bibliothèque sur la paillasse et fixez-le à un support.',
          },
          {
            title: 'Réglez la longueur',
            body: 'Sélectionnez le pendule et réglez sa longueur (par exemple 0,5 m) dans le panneau Propriétés.',
          },
          {
            title: 'Écartez-le légèrement',
            body: 'Tirez la masse à un petit angle (moins de 10°) puis lâchez-la.',
          },
          {
            title: 'Chronométrez plusieurs oscillations',
            body: 'Mesurez la durée de 10 oscillations complètes et divisez par 10 pour obtenir la période T.',
          },
          {
            title: 'Répétez pour d’autres longueurs',
            body: 'Changez la longueur et répétez. Tracez T² en fonction de L.',
          },
          {
            title: 'Calculez g',
            body: 'La pente de T² en fonction de L vaut 4π²/g, donc g = 4π² ÷ pente. Vous devez trouver environ 9,8 m/s².',
          },
        ],
        tip: 'Gardez un petit angle : un pendule simple ne suit T = 2π√(L/g) que pour de petites oscillations.',
      },
      rw: {
        title: 'Pendule yoroshye (simple pendulum)',
        summary: 'Pima uko uburebure bwa pendule bugira ingaruka ku gihe cyayo cyo kuzunguruka.',
        materials: ['Pendule (umubumburu n’umugozi)', 'Igishyigikira (stand)', 'Igitabo cyo gupima (metre rule)', 'Chronomètre'],
        steps: [
          {
            title: 'Manike pendule',
            body: 'Kurura pendule uvuye mu Bubiko ujye ku meza, hanyuma uyimanike ku gishyigikira.',
          },
          {
            title: 'Shyiraho uburebure',
            body: 'Hitamo pendule hanyuma ushyiremo uburebure bwayo (urugero 0,5 m) mu Ibyiza (Properties).',
          },
          {
            title: 'Yimure gato',
            body: 'Kurura umubumburu ku ntambwe nto (munsi ya 10°) hanyuma urekure.',
          },
          {
            title: 'Pima igihe cy’inzunguruko nyinshi',
            body: 'Pima igihe cy’inzunguruko 10 zuzuye, hanyuma ugabanye kuri 10 ubone igihe T.',
          },
          {
            title: 'Subiramo ku buringanye',
            body: 'Hindura uburebure hanyuma usubiremo. Shushanya T² ku ruhande rwa L.',
          },
          {
            title: 'Bara g',
            body: 'Imbere (gradient) ya T² kuri L ni 4π²/g, bityo g = 4π² ÷ gradient. Ugomba kubona hafi 9,8 m/s².',
          },
        ],
        tip: 'Komeza ikigero gito: pendule yoroshye ikurikiza T = 2π√(L/g) gusa iyo izunguruka nkeya.',
      },
    },
    video: {
      youtubeId: '02w9lSii_Hs',
      title: 'Time period of a pendulum depends on its length',
      channel: 'KClassScienceChannel',
      searchQuery: 'simple pendulum experiment',
    },
  },
  {
    id: 'hookes-law',
    subject: 'physics',
    keywords: [
      'hooke',
      'hookes law',
      "hooke's law",
      'hooke law',
      'spring',
      'springs',
      'spring constant',
      'extension',
      'elastic',
      'elasticity',
      'ressort',
      'loi de hooke',
      'allongement',
    ],
    content: {
      en: {
        title: 'Hooke’s law (spring)',
        summary: 'Measure how a spring stretches when different masses hang from it.',
        materials: ['Spring', 'Known masses', 'Metre rule', 'Retort stand'],
        steps: [
          {
            title: 'Hang the spring',
            body: 'Drag a spring from the Library onto the bench and fix it to a stand.',
          },
          {
            title: 'Record the original length',
            body: 'Note the position of the bottom of the spring without any mass.',
          },
          {
            title: 'Add a known mass',
            body: 'Hang a known mass from the spring and record the new length. Extension e = new length − original length.',
          },
          {
            title: 'Increase the load',
            body: 'Add more masses one at a time and record the extension each time.',
          },
          {
            title: 'Plot force against extension',
            body: 'Plot F (in N) against e (in m). A straight line through the origin shows Hooke’s law: F = ke.',
          },
          {
            title: 'Find the spring constant',
            body: 'The gradient of the straight part is the spring constant k in N/m. Stop before the spring passes its elastic limit.',
          },
        ],
        tip: 'Weight F = mg, with g ≈ 9.8 N/kg. Always measure extension from the unloaded length.',
      },
      fr: {
        title: 'Loi de Hooke (ressort)',
        summary: 'Mesurez comment un ressort s’allonge lorsque différentes masses y sont suspendues.',
        materials: ['Ressort', 'Masses connues', 'Règle graduée', 'Support'],
        steps: [
          {
            title: 'Suspendez le ressort',
            body: 'Glissez un ressort depuis la Bibliothèque sur la paillasse et fixez-le à un support.',
          },
          {
            title: 'Notez la longueur initiale',
            body: 'Repérez la position du bas du ressort sans aucune masse.',
          },
          {
            title: 'Ajoutez une masse connue',
            body: 'Suspendez une masse connue et notez la nouvelle longueur. Allongement e = nouvelle longueur − longueur initiale.',
          },
          {
            title: 'Augmentez la charge',
            body: 'Ajoutez les masses une à une et notez chaque allongement.',
          },
          {
            title: 'Tracez la force en fonction de l’allongement',
            body: 'Tracez F (en N) en fonction de e (en m). Une droite passant par l’origine vérifie la loi de Hooke : F = ke.',
          },
          {
            title: 'Déterminez la constante de raideur',
            body: 'La pente de la partie droite donne la constante k en N/m. Arrêtez avant la limite d’élasticité.',
          },
        ],
        tip: 'Poids F = mg, avec g ≈ 9,8 N/kg. Mesurez toujours l’allongement à partir de la longueur à vide.',
      },
      rw: {
        title: 'Itegeko rya Hooke (spring)',
        summary: 'Pima uko ressort iranguka iyo iminzani itandukanye imanitsweho.',
        materials: ['Ressort', 'Iminzani izwi', 'Igitabo cyo gupima', 'Igishyigikira'],
        steps: [
          {
            title: 'Manike ressort',
            body: 'Kurura ressort uvuye mu Bubiko ujye ku meza, hanyuma uyimanike ku gishyigikira.',
          },
          {
            title: 'Andika uburebure bwa mbere',
            body: 'Reba aho hasi ya ressort igereye idafite iminzani yose.',
          },
          {
            title: 'Ongeraho iminzani izwi',
            body: 'Manika iminzani izwi kuri ressort hanyuma wandike uburebure bushya. Kwaguka e = uburebure bushya − uburebure bwa mbere.',
          },
          {
            title: 'Ongera umutwaro',
            body: 'Ongeraho iminzani imwe imwe hanyuma wandike kwaguka buri gihe.',
          },
          {
            title: 'Shushanya imbaraga ku kwaguka',
            body: 'Shushanya F (mu N) ku e (mu m). Umurongo ugororotse unyura aho 0 werekana itegeko rya Hooke: F = ke.',
          },
          {
            title: 'Shakisha spring constant',
            body: 'Imbere (gradient) y’igice kigororotse ni spring constant k mu N/m. Hagarara ressort itararenza elastic limit.',
          },
        ],
        tip: 'Umutwaro F = mg, aho g ≈ 9,8 N/kg. Buri gihe pima kwaguka uhereye ku burebure ressort idafite umutwaro.',
      },
    },
    video: {
      youtubeId: 'GHjTC7J1zV8',
      title: 'Hooke’s law experiment',
      channel: 'funlearners',
      searchQuery: "hooke's law spring experiment",
    },
  },
  {
    id: 'ohms-law',
    subject: 'physics',
    keywords: [
      'ohm',
      'ohms law',
      "ohm's law",
      'ohm law',
      'circuit',
      'electric circuit',
      'resistor',
      'resistance',
      'voltage',
      'current',
      'ammeter',
      'voltmeter',
      'battery',
      'loi d ohm',
      "loi d'ohm",
      'circuit electrique',
      'tension',
      'intensite',
      'amashanyarazi',
    ],
    content: {
      en: {
        title: 'Ohm’s law circuit',
        summary: 'Build a simple circuit and check that current is proportional to voltage.',
        materials: ['Battery or DC supply', 'Switch', 'Resistor (or bulb)', 'Ammeter', 'Voltmeter', 'Connecting wires'],
        steps: [
          {
            title: 'Place the components',
            body: 'Drag a battery, a switch, a resistor (or bulb), an ammeter and a voltmeter from the Library onto the bench.',
          },
          {
            title: 'Wire the main loop in series',
            body: 'Connect the battery, switch, ammeter and resistor in one loop. The ammeter goes in series.',
          },
          {
            title: 'Connect the voltmeter in parallel',
            body: 'Connect the voltmeter across the resistor, not in the main loop.',
          },
          {
            title: 'Close the switch',
            body: 'Turn the switch on so current flows through the circuit.',
          },
          {
            title: 'Read the meters',
            body: 'Record the current I from the ammeter and the voltage V from the voltmeter.',
          },
          {
            title: 'Change the voltage and repeat',
            body: 'Increase the supply voltage in steps and record V and I each time. V ÷ I should stay constant: R = V / I.',
          },
        ],
        tip: 'An ammeter has very low resistance and goes in series; a voltmeter has very high resistance and goes in parallel.',
      },
      fr: {
        title: 'Circuit : loi d’Ohm',
        summary: 'Construisez un circuit simple et vérifiez que l’intensité est proportionnelle à la tension.',
        materials: ['Pile ou alimentation', 'Interrupteur', 'Résistance (ou lampe)', 'Ampèremètre', 'Voltmètre', 'Fils de connexion'],
        steps: [
          {
            title: 'Placez les composants',
            body: 'Glissez une pile, un interrupteur, une résistance (ou une lampe), un ampèremètre et un voltmètre depuis la Bibliothèque sur la paillasse.',
          },
          {
            title: 'Câblez la boucle principale en série',
            body: 'Reliez la pile, l’interrupteur, l’ampèremètre et la résistance en une seule boucle. L’ampèremètre se branche en série.',
          },
          {
            title: 'Branchez le voltmètre en parallèle',
            body: 'Branchez le voltmètre aux bornes de la résistance, pas dans la boucle principale.',
          },
          {
            title: 'Fermez l’interrupteur',
            body: 'Fermez l’interrupteur pour que le courant circule dans le circuit.',
          },
          {
            title: 'Lisez les appareils',
            body: 'Notez l’intensité I sur l’ampèremètre et la tension V sur le voltmètre.',
          },
          {
            title: 'Variez la tension et répétez',
            body: 'Augmentez la tension par paliers et notez V et I à chaque fois. V ÷ I doit rester constant : R = V / I.',
          },
        ],
        tip: 'Un ampèremètre a une très faible résistance et se branche en série ; un voltmètre a une très grande résistance et se branche en parallèle.',
      },
      rw: {
        title: 'Umuzunguruko: itegeko rya Ohm',
        summary: 'Kora umuzunguruko woroshye urebe ko umuyoboro w’amashanyarazi uhwanye n’umuvuduko w’amashanyarazi (voltage).',
        materials: ['Battery cyangwa DC supply', 'Interrupteur', 'Resistor (cyangwa bulb)', 'Ammeter', 'Voltmeter', 'Insinga zo guhuza'],
        steps: [
          {
            title: 'Shyira ibikoresho',
            body: 'Kurura battery, interrupteur, resistor (cyangwa bulb), ammeter na voltmeter uvuye mu Bubiko ujye ku meza.',
          },
          {
            title: 'Huza uruziga rukuru mu buryo bwa series',
            body: 'Huza battery, interrupteur, ammeter na resistor mu muzunguruko umwe. Ammeter ishyirwa mu buryo bwa series.',
          },
          {
            title: 'Huza voltmeter mu buryo bwa parallel',
            body: 'Huza voltmeter ku mpande za resistor, atari mu muzunguruko rukuru.',
          },
          {
            title: 'Funga interrupteur',
            body: 'Fungura interrupteur kugira umuyoboro w’amashanyarazi unyure mu muzunguruko.',
          },
          {
            title: 'Soma ibipimo',
            body: 'Andika umuyoboro I uva kuri ammeter n’umuvuduko V uva kuri voltmeter.',
          },
          {
            title: 'Hindura voltage usubiremo',
            body: 'Zamura voltage buhoro buhoro wandike V na I buri gihe. V ÷ I igomba kuguma ihoraho: R = V / I.',
          },
        ],
        tip: 'Ammeter ifite resistance nkeya cyane ishyirwa muri series; voltmeter ifite resistance nyinshi cyane ishyirwa muri parallel.',
      },
    },
    video: {
      youtubeId: 'sDuXPYHywYk',
      title: 'Resistors Obey Ohm’s Law (Experiment)',
      channel: 'vt.physics',
      searchQuery: "ohm's law circuit experiment",
    },
  },
  {
    id: 'microscope',
    subject: 'biology',
    keywords: [
      'microscope',
      'light microscope',
      'microscopy',
      'microscopie',
      'microscope optique',
      'cell',
      'cells',
      'cellule',
      'cellules',
      'onion cell',
      'onion cells',
      'slide',
      'specimen',
      'mikorosikopi',
      'how to use a microscope',
    ],
    content: {
      en: {
        title: 'Using a light microscope',
        summary: 'Prepare a slide and observe cells under a light microscope.',
        materials: ['Light microscope', 'Glass slide and cover slip', 'Specimen (e.g. onion cells)', 'Dropper with water or stain'],
        steps: [
          {
            title: 'Place the microscope',
            body: 'Drag a microscope from the Library onto the bench.',
          },
          {
            title: 'Prepare the slide',
            body: 'Drag a glass slide onto the bench and add your specimen and a drop of water or stain.',
          },
          {
            title: 'Mount the slide',
            body: 'Place the slide on the stage and clip it so the specimen sits over the hole in the stage.',
          },
          {
            title: 'Switch on the light',
            body: 'Turn on the lamp and adjust the diaphragm so the field of view is evenly lit.',
          },
          {
            title: 'Focus on low power',
            body: 'Start with the lowest-power objective. Use the coarse focus first, then the fine focus until the image is sharp.',
          },
          {
            title: 'Observe and record',
            body: 'Switch to a higher power to see more detail. Record the magnification and draw what you see.',
          },
        ],
        tip: 'Total magnification = eyepiece × objective (for example 10× × 40× = 400×).',
      },
      fr: {
        title: 'Utiliser un microscope optique',
        summary: 'Préparez une lame et observez des cellules au microscope optique.',
        materials: ['Microscope optique', 'Lame et lamelle', 'Spécimen (par ex. cellules d’oignon)', 'Pipette avec eau ou colorant'],
        steps: [
          {
            title: 'Placez le microscope',
            body: 'Glissez un microscope depuis la Bibliothèque sur la paillasse.',
          },
          {
            title: 'Préparez la lame',
            body: 'Glissez une lame sur la paillasse et ajoutez votre spécimen avec une goutte d’eau ou de colorant.',
          },
          {
            title: 'Montez la lame',
            body: 'Placez la lame sur la platine et fixez-la pour que le spécimen soit au-dessus du trou de la platine.',
          },
          {
            title: 'Allumez la lumière',
            body: 'Allumez la lampe et réglez le diaphragme pour éclairer uniformément le champ de vision.',
          },
          {
            title: 'Mettez au point au faible grossissement',
            body: 'Commencez par l’objectif le plus faible. Utilisez la vis macrométrique puis la micrométrique jusqu’à une image nette.',
          },
          {
            title: 'Observez et notez',
            body: 'Passez à un grossissement plus fort pour voir plus de détails. Notez le grossissement et dessinez ce que vous observez.',
          },
        ],
        tip: 'Grossissement total = oculaire × objectif (par exemple 10× × 40× = 400×).',
      },
      rw: {
        title: 'Gukoresha mikorosikopi',
        summary: 'Tegura slide urebe uturemangingo (cells) muri mikorosikopi.',
        materials: ['Mikorosikopi', 'Glass slide na cover slip', 'Icyitegererezo (urugero onion cells)', 'Dropper irimo amazi cyangwa stain'],
        steps: [
          {
            title: 'Shyira mikorosikopi',
            body: 'Kurura mikorosikopi uvuye mu Bubiko ujye ku meza.',
          },
          {
            title: 'Tegura slide',
            body: 'Kurura glass slide ujye ku meza hanyuma wongeremo icyitegererezo cyawe n’itonyanga ry’amazi cyangwa stain.',
          },
          {
            title: 'Shyira slide ku stage',
            body: 'Shyira slide kuri stage hanyuma uyikomeze ku buryo icyitegererezo kiri hejuru y’umwobo wa stage.',
          },
          {
            title: 'Fungura urumuri',
            body: 'Fungura itara hanyuma ugorore diaphragm kugira urumuri rukwira hirya no hino.',
          },
          {
            title: 'Kora focus ku nzitizi nto',
            body: 'Tangira n’inzitizi (objective) ipima nkeya. Koresha coarse focus, hanyuma fine focus kugeza ishusho iri isukuye.',
          },
          {
            title: 'Reba wandike',
            body: 'Hindukira ku nzitizi ipima cyane urebe ibisobanuro birambuye. Andika magnification ushushanye ibyo ubonye.',
          },
        ],
        tip: 'Magnification yose = eyepiece × objective (urugero 10× × 40× = 400×).',
      },
    },
    video: {
      youtubeId: 'Kp28CsflBp8',
      title: 'Carolina Lab Skills: How to Use a Microscope',
      channel: 'Carolina Science',
      searchQuery: 'how to use a light microscope',
    },
  },
]
