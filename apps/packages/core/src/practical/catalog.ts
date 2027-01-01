import type { Practical } from './types'

/**
 * Curriculum practicals. Each practical is written against one school level so
 * a student can pick S5 and only see S5 work. More levels are added as
 * teachers review them.
 *
 * Kinyarwanda scientific vocabulary is still being checked by chemistry
 * teachers; the numbers and the apparatus steps are the reviewed part.
 */
export const practicals: Practical[] = [
  {
    id: 'fractional-distillation',
    subject: 'chemistry',
    level: 'S5',
    title: 'Fractional distillation',
    topic: 'Separation of liquid mixtures',
    minutes: 25,
    interactive: true,
    content: {
      en: {
        goal: 'Separate a mixture of two liquids with different boiling points by fractional distillation, and collect the more volatile liquid as the first fraction.',
        prediction: {
          prompt:
            'The mixture contains liquid A (b.p. 60 °C) and liquid B (b.p. 100 °C). Which liquid will collect in the receiving flask first?',
          options: ['Liquid A', 'Liquid B', 'Both at the same time'],
          answer: 0,
          feedback:
            'Liquid A is more volatile, so it vaporises first and is enriched at the top of the column.',
        },
        materials: [
          'Round-bottom distillation flask with the liquid mixture',
          'Heating mantle',
          'Fractionating column with packing beads',
          'Distillation head',
          'Thermometer',
          'Liebig condenser',
          'Cooling-water inlet tube (lower port)',
          'Cooling-water outlet tube (upper port)',
          'Receiving adapter',
          'Receiving flask',
          'Retort stand and clamps',
          'Boiling chips',
        ],
        steps: [
          {
            title: 'Set up the heat source',
            body: 'Place the heating mantle on the bench and stand the round-bottom flask on it. Add boiling chips to the flask.',
          },
          {
            title: 'Fit the fractionating column',
            body: 'Connect the neck of the flask to the bottom of the column. The column must stand vertically above the flask, with the packing beads visible through the glass.',
          },
          {
            title: 'Add the distillation head and thermometer',
            body: 'Connect the head to the top of the column. Push the thermometer through the top port until its bulb sits in the vapour path just before the condenser.',
          },
          {
            title: 'Connect the condenser',
            body: 'Join the side arm of the head to the vapour inlet of the Liebig condenser. Slope the condenser slightly downwards towards the receiving flask.',
          },
          {
            title: 'Circulate the cooling water',
            body: 'Connect the water supply to the lower jacket port (water in) and the upper jacket port to the drain (water out). Water must flow through the jacket, never through the vapour tube.',
          },
          {
            title: 'Collect the distillate',
            body: 'Connect the condenser outlet to the receiving adapter and place the receiving flask underneath. Keep the apparatus open to the air so pressure cannot build up.',
          },
          {
            title: 'Heat slowly and watch the thermometer',
            body: 'Switch on the mantle and raise the heat gradually. When vapour reaches the head the thermometer rises and the first drops collect.',
          },
          {
            title: 'Change the receiving flask',
            body: 'When the temperature starts to rise above about 80 °C, most of liquid A has been collected. Swap in a clean flask to collect the second fraction.',
          },
        ],
        observation: [
          'The thermometer stays close to 60 °C while the first fraction distils.',
          'The first fraction is richer in liquid A than the original mixture.',
          'Once most of A has distilled, the temperature climbs towards 100 °C.',
          'The distillation flask slowly empties while the receiving flask fills.',
          'The condenser stays cold because cooling water enters at the lower port.',
        ],
        explanation: [
          'Fractional distillation separates liquids by their different boiling points.',
          'The more volatile liquid boils first, so its vapour is richer in that component.',
          'The packing in the column gives a large surface for repeated condensation and evaporation, so the vapour becomes purer as it rises.',
          'The condenser removes heat from the vapour, turning it back into a liquid that can be collected.',
          'Cooling water enters at the bottom so the jacket stays full and the coldest water meets the coolest vapour.',
          'The distillate is the liquid collected; the residue is what remains in the distillation flask.',
        ],
        preQuestions: [
          {
            id: 'pre-1',
            prompt: 'Which method separates two liquids with different boiling points?',
            options: ['Filtration', 'Fractional distillation', 'Decantation'],
            answer: 1,
            explanation: 'Fractional distillation uses the difference in boiling points.',
          },
          {
            id: 'pre-2',
            prompt: 'What is the main job of the fractionating column?',
            options: [
              'To cool the water supply',
              'To give repeated condensation and evaporation',
              'To hold the receiving flask',
            ],
            answer: 1,
            explanation:
              'The packing creates surfaces where vapour condenses and re-evaporates many times.',
          },
          {
            id: 'pre-3',
            prompt: 'Why is the thermometer placed in the distillation head?',
            options: [
              'To measure the liquid in the flask',
              'To measure the vapour entering the condenser',
              'To measure the cooling water',
            ],
            answer: 1,
            explanation: 'It must read the temperature of the vapour that is about to condense.',
          },
        ],
        questions: [
          {
            id: 'q-1',
            prompt: 'Why does cooling water enter the condenser at the lower port?',
            options: [
              'So the jacket fills and stays cold along its whole length',
              'Because water is heavier than glass',
              'To push the vapour back into the flask',
            ],
            answer: 0,
            explanation:
              'Filling from the bottom keeps the jacket full and gives the best cooling.',
          },
          {
            id: 'q-2',
            prompt: 'What is the purpose of the packing beads in the column?',
            options: [
              'They filter solid impurities',
              'They increase the surface area for condensation and evaporation',
              'They stop the liquid from boiling',
            ],
            answer: 1,
            explanation:
              'More surface area means more condensation–evaporation cycles and a better separation.',
          },
          {
            id: 'q-3',
            prompt: 'Which fraction contains more liquid A?',
            options: ['The first fraction', 'The second fraction', 'Both contain the same'],
            answer: 0,
            explanation: 'A has the lower boiling point, so it distils first.',
          },
          {
            id: 'q-4',
            prompt: 'As liquid A is used up, what happens to the boiling point of the mixture?',
            options: ['It falls', 'It stays at 60 °C', 'It rises towards 100 °C'],
            answer: 2,
            explanation:
              'The mixture becomes richer in B, so its boiling point moves towards that of B.',
          },
          {
            id: 'q-5',
            prompt: 'What is the residue?',
            options: [
              'The liquid collected in the receiving flask',
              'The liquid left in the distillation flask',
              'The cooling water',
            ],
            answer: 1,
            explanation: 'The residue is what remains behind after distillation.',
          },
          {
            id: 'q-6',
            prompt: 'Why are boiling chips added to the flask?',
            options: [
              'To colour the liquid',
              'To prevent sudden, uneven boiling',
              'To raise the boiling point',
            ],
            answer: 1,
            explanation: 'They give bubbles a place to form, so boiling is smooth.',
          },
        ],
      },
      fr: {
        goal: "Séparer un mélange de deux liquides de points d'ébullition différents par distillation fractionnée et recueillir le liquide le plus volatil dans la première fraction.",
        prediction: {
          prompt:
            'Le mélange contient le liquide A (ébullition 60 °C) et le liquide B (ébullition 100 °C). Quel liquide sera recueilli en premier dans le ballon récepteur ?',
          options: ['Le liquide A', 'Le liquide B', 'Les deux en même temps'],
          answer: 0,
          feedback:
            "Le liquide A est plus volatil : il s'évapore en premier et s'enrichit en haut de la colonne.",
        },
        materials: [
          'Ballon à fond rond contenant le mélange',
          'Chauffe-ballon',
          'Colonne à fractionnement avec garnissage',
          'Tête de distillation',
          'Thermomètre',
          'Réfrigérant de Liebig',
          "Tube d'arrivée d'eau (port inférieur)",
          "Tube de sortie d'eau (port supérieur)",
          'Adaptateur de réception',
          'Ballon récepteur',
          'Support et pinces',
          'Pierres ponce',
        ],
        steps: [
          {
            title: 'Installer le chauffage',
            body: "Placez le chauffe-ballon sur la paillasse et posez le ballon à fond rond dessus. Ajoutez des pierres ponce dans le ballon.",
          },
          {
            title: 'Monter la colonne',
            body: "Reliez le col du ballon au bas de la colonne. La colonne doit être verticale au-dessus du ballon, avec le garnissage visible à travers le verre.",
          },
          {
            title: 'Ajouter la tête et le thermomètre',
            body: "Fixez la tête sur le haut de la colonne. Enfoncez le thermomètre par le port supérieur jusqu'à ce que son réservoir soit dans le trajet de la vapeur, juste avant le réfrigérant.",
          },
          {
            title: 'Brancher le réfrigérant',
            body: "Reliez le bras latéral de la tête à l'entrée vapeur du réfrigérant de Liebig. Inclinez légèrement le réfrigérant vers le ballon récepteur.",
          },
          {
            title: "Faire circuler l'eau de refroidissement",
            body: "Branchez l'arrivée d'eau sur le port inférieur de la chemise et la sortie sur le port supérieur. L'eau circule dans la chemise, jamais dans le tube à vapeur.",
          },
          {
            title: 'Recueillir le distillat',
            body: "Reliez la sortie du réfrigérant à l'adaptateur de réception et placez le ballon récepteur dessous. L'appareil doit rester ouvert à l'air.",
          },
          {
            title: 'Chauffer doucement et suivre le thermomètre',
            body: "Allumez le chauffe-ballon et augmentez la chaleur progressivement. Quand la vapeur atteint la tête, la température monte et les premières gouttes tombent.",
          },
          {
            title: 'Changer le ballon récepteur',
            body: "Quand la température dépasse environ 80 °C, l'essentiel du liquide A est recueilli. Remplacez le ballon par un ballon propre pour la deuxième fraction.",
          },
        ],
        observation: [
          "Le thermomètre reste proche de 60 °C pendant la première fraction.",
          'La première fraction est plus riche en liquide A que le mélange initial.',
          'Quand A est presque épuisé, la température monte vers 100 °C.',
          'Le ballon de distillation se vide lentement tandis que le ballon récepteur se remplit.',
          "Le réfrigérant reste froid car l'eau entre par le port inférieur.",
        ],
        explanation: [
          "La distillation fractionnée sépare les liquides selon leurs points d'ébullition.",
          'Le liquide le plus volatil bout en premier, sa vapeur est donc plus riche en ce composé.',
          "Le garnissage offre une grande surface où la vapeur se condense et s'évapore plusieurs fois : elle devient plus pure en montant.",
          'Le réfrigérant retire la chaleur de la vapeur et la retransforme en liquide.',
          "L'eau entre par le bas pour que la chemise reste pleine et que l'eau la plus froide rencontre la vapeur la plus froide.",
          'Le distillat est le liquide recueilli ; le résidu est ce qui reste dans le ballon.',
        ],
        preQuestions: [
          {
            id: 'pre-1',
            prompt: 'Quelle méthode sépare deux liquides de points d’ébullition différents ?',
            options: ['La filtration', 'La distillation fractionnée', 'La décantation'],
            answer: 1,
            explanation: 'La distillation fractionnée utilise la différence de points d’ébullition.',
          },
          {
            id: 'pre-2',
            prompt: 'Quel est le rôle principal de la colonne à fractionnement ?',
            options: [
              "Refroidir l'eau",
              'Permettre des condensations et évaporations répétées',
              'Tenir le ballon récepteur',
            ],
            answer: 1,
            explanation: 'Le garnissage multiplie les cycles de condensation et d’évaporation.',
          },
          {
            id: 'pre-3',
            prompt: 'Pourquoi place-t-on le thermomètre dans la tête de distillation ?',
            options: [
              'Pour mesurer le liquide du ballon',
              'Pour mesurer la vapeur qui entre dans le réfrigérant',
              "Pour mesurer l'eau de refroidissement",
            ],
            answer: 1,
            explanation: 'Il doit indiquer la température de la vapeur sur le point de se condenser.',
          },
        ],
        questions: [
          {
            id: 'q-1',
            prompt: "Pourquoi l'eau de refroidissement entre-t-elle par le port inférieur ?",
            options: [
              'Pour que la chemise reste pleine et froide sur toute sa longueur',
              "Parce que l'eau est plus lourde que le verre",
              'Pour repousser la vapeur dans le ballon',
            ],
            answer: 0,
            explanation: 'Remplir par le bas garde la chemise pleine et refroidit mieux.',
          },
          {
            id: 'q-2',
            prompt: 'À quoi sert le garnissage de la colonne ?',
            options: [
              'Il filtre les impuretés solides',
              'Il augmente la surface pour la condensation et l’évaporation',
              'Il empêche le liquide de bouillir',
            ],
            answer: 1,
            explanation: 'Plus de surface signifie plus de cycles et une meilleure séparation.',
          },
          {
            id: 'q-3',
            prompt: 'Quelle fraction contient le plus de liquide A ?',
            options: ['La première fraction', 'La deuxième fraction', 'Les deux autant'],
            answer: 0,
            explanation: 'A a le point d’ébullition le plus bas, il distille en premier.',
          },
          {
            id: 'q-4',
            prompt: 'Quand le liquide A s’épuise, que devient le point d’ébullition du mélange ?',
            options: ['Il baisse', 'Il reste à 60 °C', 'Il monte vers 100 °C'],
            answer: 2,
            explanation: 'Le mélange s’enrichit en B, donc son point d’ébullition s’en approche.',
          },
          {
            id: 'q-5',
            prompt: 'Qu’appelle-t-on le résidu ?',
            options: [
              'Le liquide recueilli dans le ballon récepteur',
              'Le liquide resté dans le ballon de distillation',
              "L'eau de refroidissement",
            ],
            answer: 1,
            explanation: 'Le résidu est ce qui reste après la distillation.',
          },
          {
            id: 'q-6',
            prompt: 'Pourquoi ajoute-t-on des pierres ponce ?',
            options: [
              'Pour colorer le liquide',
              'Pour éviter une ébullition brusque et irrégulière',
              "Pour augmenter le point d'ébullition",
            ],
            answer: 1,
            explanation: 'Elles permettent aux bulles de se former régulièrement.',
          },
        ],
      },
      rw: {
        goal: "Gutandukanya amazi abiri afite ubushyuhe butandukanye bwo guteka (boiling points) hakoreshejwe uburyo bwa fractional distillation, hanyuma ufate amazi y'ubwoko A ashyushye vuba nk'igice cya mbere (first fraction).",
        prediction: {
          prompt:
            "Mu mvange harimo amazi A (agateka kuri 60 °C) n'amazi B (agateka kuri 100 °C). Ni ayahe mazi azabanza kugera mu cupa ryakira (receiving flask)?",
          options: ['Amazi A', 'Amazi B', 'Yombi icyarimwe'],
          answer: 0,
          feedback:
            "Amazi A ashyushye vuba kurusha B, ni yo y'umwuka mbere kandi agera hejuru y'inkingi ari menshi.",
        },
        materials: [
          'Icupa ry\'umubumbe (round-bottom flask) ririmo imvange',
          'Igishyushya (heating mantle)',
          'Inkingi yo gutandukanya (fractionating column) ifite udushyashya two kuzuza',
          "Umutwe w'ugutandukanya (distillation head)",
          "Igipimo cy'ubushyuhe (thermometer)",
          'Igikonjesha Liebig (condenser)',
          "Umuyoboro w'amazi yinjira (hejuru y'epfo)",
          "Umuyoboro w'amazi asohoka (hejuru y'hejuru)",
          'Igihuzi cyo kwakira (receiving adapter)',
          'Icupa ryakira (receiving flask)',
          'Igiti cyo gushyigikira n’ibikarabiro (retort stand and clamps)',
          'Uduce dutuma guteka neza (boiling chips)',
        ],
        steps: [
          {
            title: 'Shyiraho aho gushyushya',
            body: "Shyira igishyushya ku meza, hanyuma ushyire icupa ry'umubumbe hejuru yacyo. Ongeramo uduce dutuma guteka neza.",
          },
          {
            title: 'Huza inkingi yo gutandukanya',
            body: "Huza ijosi ry'icupa n'epfo y'inkingi. Inkingi igomba guhagarara itambitse hejuru y'icupa, kandi udushyashya two kuzuza tugaragara mu ikirahuri.",
          },
          {
            title: "Ongeraho umutwe n'igipimo cy'ubushyuhe",
            body: "Huza umutwe hejuru y'inkingi. Injiza igipimo cy'ubushyuhe mu mwobo wo hejuru kugeza urubundo rwarwo ruri mu nzira y'umwuka, mbere y'igikonjesha.",
          },
          {
            title: 'Huza igikonjesha',
            body: "Huza ukuboko kuruhande kw'umutwe n'aho umwuka winjira mu gikonjesha Liebig. Manuka igikonjesha gato werekeza ku cupa ryakira.",
          },
          {
            title: "Zengurutsa amazi yo gukonjesha",
            body: "Huza amazi yinjira ku mwobo wo hasi w'igikonjesha, n'amazi asohoka ku mwobo wo hejuru. Amazi agomba kugenda mu gikonjesha aho gukonjesha, atari mu muyoboro w'umwuka.",
          },
          {
            title: 'Kwakira amazi yadomowe',
            body: "Huza aho igikonjesha gisohokera n'igihuzi cyo kwakira, hanyuma ushyire icupa ryakira munsi yacyo. Aparato igomba kuguma ifunguye ku mwuka kugira ngo imbaraga zidakura.",
          },
          {
            title: "Shyushya buhoro kandi urebe igipimo cy'ubushyuhe",
            body: "Fungura igishyushya kandi wongere ubushyuhe buhoro. Igihe umwuka ugereye ku mutwe, igipimo kizamuka kandi amatontsi ya mbere atangira kugwa.",
          },
          {
            title: 'Hindura icupa ryakira',
            body: "Igihe ubushyuhe busaze 80 °C, amazi A hafi ya yose yaba yarakiriwe. Shyiraho icupa gishya kugira ngo wakire igice cya kabiri (second fraction).",
          },
        ],
        observation: [
          "Igipimo cy'ubushyuhe kiguma hafi ya 60 °C mu gihe igice cya mbere gidomoka.",
          'Igice cya mbere kirimo amazi A menshi kurusha imvange y’umwimerere.',
          'Igihe A hafi yarangiye, ubushyuhe buzamuka werekeza kuri 100 °C.',
          "Icupa ry'uguteka riragenda ryera mu gihe icupa ryakira ryuzura.",
          "Igikonjesha kiguma gikonje kuko amazi yinjiye ku mwobo wo hasi.",
        ],
        explanation: [
          'Fractional distillation itandukanya amazi hashingiwe ku bushyuhe butandukanye bwo guteka.',
          "Amazi ashyushye vuba (volatile) abanza guteka, bityo umwuka wawo uba urimo uwo mwazi mwinshi.",
          "Udushyashya mu nkingi dutanga ahantu hanini ho gukonjesha no kongera gushyushya, bityo umwuka ugenda uba uwera uko uzamuka.",
          "Igikonjesha gikura ubushyuhe mu mwuka, bigatuma uhinduka amazi ashobora kwakirwa.",
          "Amazi yo gukonjesha yinjira hepfo kugira ngo igikonjesha kigume cyuzuye kandi amazi akonje ahure n'umwuka ukonje.",
          "Distillate ni amazi yakiriwe; residue ni ibisigaye mu cupa ry'uguteka.",
        ],
        preQuestions: [
          {
            id: 'pre-1',
            prompt: 'Ni ubuhe buryo butandukanya amazi abiri afite ubushyuhe butandukanye bwo guteka?',
            options: ['Gushungura (filtration)', 'Fractional distillation', 'Gutandukanya amazi ataretse (decantation)'],
            answer: 1,
            explanation: 'Fractional distillation ikoresha itandukaniro ry’ubushyuhe bwo guteka.',
          },
          {
            id: 'pre-2',
            prompt: 'Ni iki inkingi yo gutandukanya ikora cyane?',
            options: [
              'Gukonjesha amazi',
              'Gutanga ahantu ho gukonjesha no kongera gushyushya kenshi',
              'Gufata icupa ryakira',
            ],
            answer: 1,
            explanation: 'Udushyashya dutuma umwuka ukonjesha no kongera gushyushya kenshi.',
          },
          {
            id: 'pre-3',
            prompt: "Kuki igipimo cy'ubushyuhe gishyirwa mu mutwe w'ugutandukanya?",
            options: [
              "Gupima amazi ari mu cupa",
              "Gupima umwuka winjira mu gikonjesha",
              "Gupima amazi yo gukonjesha",
            ],
            answer: 1,
            explanation: 'Kigomba gupima ubushyuhe bw’umwuka ugiye gukonjesha.',
          },
        ],
        questions: [
          {
            id: 'q-1',
            prompt: "Kuki amazi yo gukonjesha yinjira mu mwobo wo hasi w'igikonjesha?",
            options: [
              'Kugira ngo igikonjesha kigume cyuzuye kandi gikonje hose',
              'Kuko amazi aremereye kurusha ikirahuri',
              'Kugira ngo asubize umwuka mu cupa',
            ],
            answer: 0,
            explanation: 'Kwinjiza hepfo bituma igikonjesha kiguma cyuzuye kandi gikonjesha neza.',
          },
          {
            id: 'q-2',
            prompt: 'Udushyashya two mu nkingi dutuma iki?',
            options: [
              'Dushungura ibinyabuzima byanduye',
              'Twongera ahantu ho gukonjesha no kongera gushyushya',
              'Tubujije amazi guteka',
            ],
            answer: 1,
            explanation: 'Ahantu hanini hatuma habaho gukonjesha no kongera gushyushya kenshi.',
          },
          {
            id: 'q-3',
            prompt: 'Ni iyihe gice irimo amazi A menshi?',
            options: ['Igice cya mbere', 'Igice cya kabiri', 'Byombi birimo kimwe'],
            answer: 0,
            explanation: 'A ifite ubushyuhe buke bwo guteka, bityo ibanza kudomoka.',
          },
          {
            id: 'q-4',
            prompt: 'Igihe amazi A arangiye, ubushyuhe bwo guteka buhinduka gute?',
            options: ['Bugabanuka', 'Buguma kuri 60 °C', 'Buzamuka werekeza kuri 100 °C'],
            answer: 2,
            explanation: 'Imvange irushaho kugira B, bityo ubushyuhe bwayo bwegera ubwa B.',
          },
          {
            id: 'q-5',
            prompt: 'Residue ni iki?',
            options: [
              "Amazi yakiriwe mu cupa ryakira",
              "Amazi asigaye mu cupa ry'uguteka",
              'Amazi yo gukonjesha',
            ],
            answer: 1,
            explanation: 'Residue ni ibisigaye nyuma y’ugutandukanya.',
          },
          {
            id: 'q-6',
            prompt: 'Kuki dushyira uduce dutuma guteka neza mu cupa?',
            options: [
              'Kugira ngo amazi yirengagize ibara',
              'Kugira ngo hatabaho guteka gukaze kandi gutari kumwe',
              'Kugira ngo ubushyuhe bwo guteka bwiyongere',
            ],
            answer: 1,
            explanation: 'Dutuma utubuto dushobora gukora neza, bityo guteka kugenda buhoro.',
          },
        ],
      },
    },
  },
  {
    id: 'acid-base-titration',
    subject: 'chemistry',
    level: 'S5',
    title: 'Acid–base titration',
    topic: 'Volumetric analysis',
    minutes: 20,
    interactive: false,
    content: {
      en: {
        goal: 'Find the volume of sodium hydroxide solution that exactly neutralises a measured volume of hydrochloric acid, using an indicator.',
        prediction: {
          prompt: 'The acid is in the flask. Where does the indicator go?',
          options: ['Into the acid before titrating', 'Only at the end point', 'Into the burette'],
          answer: 0,
          feedback: 'The indicator goes into the acid so the colour change marks the end point.',
        },
        materials: [
          'Burette',
          'Pipette and pipette filler',
          'Conical flask',
          'Hydrochloric acid solution',
          'Sodium hydroxide solution',
          'Methyl orange or phenolphthalein indicator',
          'White tile',
        ],
        steps: [
          {
            title: 'Rinse and fill the burette',
            body: 'Rinse the burette with sodium hydroxide, then fill it and record the starting reading at eye level.',
          },
          {
            title: 'Measure the acid',
            body: 'Pipette a known volume of hydrochloric acid into a clean conical flask and add two or three drops of indicator.',
          },
          {
            title: 'Titrate',
            body: 'Run the sodium hydroxide in while swirling. Slow down to drop by drop as the colour begins to change.',
          },
          {
            title: 'Read the end point',
            body: 'Stop at the first permanent colour change, record the final burette reading and repeat for a concordant result.',
          },
        ],
        observation: [
          'The indicator changes colour sharply at the end point.',
          'Repeating the titration gives readings within 0.10 cm³ of each other.',
        ],
        explanation: [
          'The reaction is HCl + NaOH → NaCl + H₂O.',
          'At the end point the moles of acid and base are in the ratio shown by the equation.',
          'Concordant readings reduce random error in the calculated volume.',
        ],
        preQuestions: [
          {
            id: 'pre-1',
            prompt: 'What is the end point of a titration?',
            options: [
              'When the indicator changes colour permanently',
              'When the burette is empty',
              'When the flask is full',
            ],
            answer: 0,
            explanation: 'The end point is the first permanent colour change.',
          },
        ],
        questions: [
          {
            id: 'q-1',
            prompt: 'Why rinse the burette with the solution it will contain?',
            options: [
              'To remove water that would dilute the solution',
              'To warm the burette',
              'To make the colour clearer',
            ],
            answer: 0,
            explanation: 'Leftover water would change the concentration.',
          },
          {
            id: 'q-2',
            prompt: 'Why repeat the titration?',
            options: [
              'To use more chemicals',
              'To get concordant readings and reduce random error',
              'To change the indicator',
            ],
            answer: 1,
            explanation: 'Concordant titres are more reliable.',
          },
        ],
      },
      fr: {
        goal: "Déterminer le volume de solution d'hydroxyde de sodium qui neutralise exactement un volume mesuré d'acide chlorhydrique, à l'aide d'un indicateur.",
        prediction: {
          prompt: "L'acide est dans le erlenmeyer. Où met-on l'indicateur ?",
          options: ["Dans l'acide avant le dosage", 'Seulement à la fin', 'Dans la burette'],
          answer: 0,
          feedback: "L'indicateur est versé dans l'acide : le changement de couleur marque l'équivalence.",
        },
        materials: [
          'Burette',
          'Pipette et poire',
          'Erlenmeyer',
          'Solution d’acide chlorhydrique',
          'Solution d’hydroxyde de sodium',
          'Hélianthine ou phénolphtaléine',
          'Carré de papier blanc',
        ],
        steps: [
          {
            title: 'Rincer et remplir la burette',
            body: "Rincez la burette avec la solution d'hydroxyde de sodium, remplissez-la et notez la lecture initiale à hauteur des yeux.",
          },
          {
            title: "Mesurer l'acide",
            body: "Prélevez un volume connu d'acide avec la pipette dans un erlenmeyer propre et ajoutez deux ou trois gouttes d'indicateur.",
          },
          {
            title: 'Doser',
            body: "Versez l'hydroxyde de sodium en agitant. Ralentissez goutte à goutte quand la couleur commence à changer.",
          },
          {
            title: "Lire l'équivalence",
            body: "Arrêtez au premier virage permanent, notez la lecture finale et répétez pour obtenir des résultats concordants.",
          },
        ],
        observation: [
          "L'indicateur change de couleur nettement à l'équivalence.",
          'Les dosages répétés donnent des volumes à 0,10 cm³ près.',
        ],
        explanation: [
          'La réaction est HCl + NaOH → NaCl + H₂O.',
          "À l'équivalence, les quantités d'acide et de base respectent les proportions de l'équation.",
          'Des lectures concordantes réduisent les erreurs aléatoires.',
        ],
        preQuestions: [
          {
            id: 'pre-1',
            prompt: "Qu'est-ce que l'équivalence d'un dosage ?",
            options: [
              "Le moment où l'indicateur change de couleur durablement",
              'Quand la burette est vide',
              'Quand l’erlenmeyer est plein',
            ],
            answer: 0,
            explanation: "C'est le premier changement de couleur permanent.",
          },
        ],
        questions: [
          {
            id: 'q-1',
            prompt: 'Pourquoi rincer la burette avec sa propre solution ?',
            options: [
              "Pour enlever l'eau qui diluerait la solution",
              'Pour chauffer la burette',
              'Pour rendre la couleur plus nette',
            ],
            answer: 0,
            explanation: "L'eau restante modifierait la concentration.",
          },
          {
            id: 'q-2',
            prompt: 'Pourquoi répéter le dosage ?',
            options: [
              'Pour utiliser plus de produits',
              'Pour obtenir des lectures concordantes et réduire les erreurs',
              "Pour changer d'indicateur",
            ],
            answer: 1,
            explanation: 'Des volumes concordants donnent un résultat plus fiable.',
          },
        ],
      },
      rw: {
        goal: "Kumenya ingano y'amazi ya sodium hydroxide ahura neza n'ingano y'amazi ya hydrochloric acid, hifashishijwe ikimenyetso (indicator).",
        prediction: {
          prompt: "Acid iri mu cupa. Ikimenyetso (indicator) gishyirwa he?",
          options: ['Mu acid mbere yo kuyigereranya', 'Gusa ku mpera', 'Mu burette'],
          answer: 0,
          feedback: "Ikimenyetso gishyirwa mu acid kugira ngo guhinduka kw'amabara kwerekane aho bigera.",
        },
        materials: [
          'Burette',
          'Pipette n’igikoresho cyo gukurura',
          'Icupa ry’umubumbe (conical flask)',
          'Amazi ya hydrochloric acid',
          'Amazi ya sodium hydroxide',
          'Ikimenyetso methyl orange cyangwa phenolphthalein',
          'Urukaro rwera',
        ],
        steps: [
          {
            title: 'Oza burette hanyuma uyuzuze',
            body: "Oza burette n'amazi ya sodium hydroxide, uyuzuze, hanyuma wandike umubare w'amatangiro ureba ku rwego rw'amaso.",
          },
          {
            title: 'Pima acid',
            body: "Koresha pipette upime ingano y'amazi ya hydrochloric acid uyashyire mu cupa ryera, hanyuma wongereho amatontsi abiri cyangwa atatu y'ikimenyetso.",
          },
          {
            title: 'Geregeranya',
            body: "Tera amazi ya sodium hydroxide uhindagurika. Gabanya cyane iyo amabara atangiye guhinduka.",
          },
          {
            title: 'Soma aho bihuriye',
            body: "Hagarara aho amabara ahindutse burundu, wandike umubare wa nyuma, hanyuma usubiremo kugira ngo ubone umubare umwe.",
          },
        ],
        observation: [
          'Ikimenyetso gihindura amabara cyane aho bigera.',
          'Gusubiramo bigenda bitanga amanota agera ku 0,10 cm³.',
        ],
        explanation: [
          'Reaction ni HCl + NaOH → NaCl + H₂O.',
          'Aho bihuriye, ingano ya acid na base zingana n’uko equation ibivuga.',
          'Gusubiramo bigabanya amakosa mu mubare ubaze.',
        ],
        preQuestions: [
          {
            id: 'pre-1',
            prompt: 'Aho bigera mu kugereranya ni iki?',
            options: [
              'Igihe ikimenyetso gihinduye amabara burundu',
              'Igihe burette irangiye',
              'Igihe icupa cyuzuye',
            ],
            answer: 0,
            explanation: 'Ni igihe amabara ahindutse burundu.',
          },
        ],
        questions: [
          {
            id: 'q-1',
            prompt: 'Kuki oza burette n’amazi azajyamo?',
            options: [
              'Kugira ngo ukureho amazi yagabanya urugero',
              'Kugira ngo burette ishyushe',
              'Kugira ngo amabara yerekane neza',
            ],
            answer: 0,
            explanation: 'Amazi asigaye yahindura urugero rw’amazi.',
          },
          {
            id: 'q-2',
            prompt: 'Kuki dusubiramo kugereranya?',
            options: [
              'Kugira ngo dukoreshe ibintu byinshi',
              'Kugira ngo tubone amanota amwe kandi tugabanye amakosa',
              'Kugira ngo duhindure ikimenyetso',
            ],
            answer: 1,
            explanation: 'Amanota amwe atuma umubare wizewe kurushaho.',
          },
        ],
      },
    },
  },
]

export function practicalById(id: string): Practical | undefined {
  return practicals.find((practical) => practical.id === id)
}
