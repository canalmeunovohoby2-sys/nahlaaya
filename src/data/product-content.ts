import type { ProductCategory } from '../types/product'

type CatalogCategory = Exclude<ProductCategory, 'ofertas'>

export interface ProductContent {
  category: CatalogCategory
  description: string
}

export const productContent: Record<string, ProductContent> = {
  afaq: {
    category: 'feminino',
    description: `Afaq é uma fragrância feminina floral frutada luminosa e sofisticada, criada para mulheres que apreciam perfumes marcantes com assinatura cremosa e elegante. Sua abertura combina o frescor suculento da pera com o toque vibrante do cassis, evoluindo para um buquê floral opulento e envolvente. No fundo, madeiras aveludadas garantem rastro duradouro e refinado na pele.

Pirâmide Olfativa:
- Notas de Topo: Pera e Cassis (Groselha Preta).
- Notas de Coração: Tuberosa e Jasmim.
- Notas de Fundo: Cashmeran e Sândalo.

Ocasiões de Uso: Ideal para eventos especiais, jantares, encontros e momentos em que você deseja transmitir elegância e presença. Excelente fixação e projeção equilibrada.`,
  },
  alkawn: {
    category: 'masculino',
    description: `Alkawn é um perfume masculino amadeirado aromático de personalidade forte, que equilibra frescor especiado com uma base quente e envolvente. Feito para homens modernos e seguros, entrega uma evolução elegante que transita com facilidade entre compromissos profissionais e ocasiões noturnas.

Pirâmide Olfativa:
- Notas de Topo: Bergamota, Limão Siciliano e Especiarias Frescas.
- Notas de Coração: Lavanda, Cardamomo e Notas Aromáticas.
- Notas de Fundo: Madeira de Cedro, Âmbar e Almíscar.

Ocasiões de Uso: Versátil para uso diário sofisticado, ambiente de trabalho, reuniões e encontros noturnos em climas amenos.`,
  },
  amerati: {
    category: 'compartilhavel',
    description: `Ameerati é uma fragrância compartilhável cítrica verde e almiscarada, conhecida pela sensação de limpeza sofisticada, frescor revigorante e conforto na pele. Sua composição equilibrada une acordes frutados crocantes a um fundo amadeirado macio, agradando quem busca um perfume assinatura leve e marcante ao mesmo tempo.

Pirâmide Olfativa:
- Notas de Topo: Maçã Verde, Notas Cítricas e Acordes Verdes.
- Notas de Coração: Notas Amadeiradas Suaves e Flores Brancas.
- Notas de Fundo: Almíscar Branco e Notas Atalcadas Limpas.

Ocasiões de Uso: Perfeito para dias quentes, rotina de trabalho, pós-banho sofisticado e uso diário com alta sensação de frescor.`,
  },
  asad: {
    category: 'masculino',
    description: `Asad é um perfume masculino âmbar especiado intenso, quente e extremamente sedutor. Reconhecido pela potência e pelo rastro inconfundível, combina especiarias vibrantes e um toque frutado na saída com um coração encorpado de café e tabaco, repousando sobre uma base rica de baunilha e âmbar.

Pirâmide Olfativa:
- Notas de Topo: Pimenta Preta, Abacaxi e Tabaco.
- Notas de Coração: Café, Patchouli e Íris.
- Notas de Fundo: Baunilha, Âmbar, Benjoim, Madeiras Secas e Ládano.

Ocasiões de Uso: Excelente escolha para noites frias, festas, baladas, jantares e eventos formais onde se busca máxima projeção e longa duração.`,
  },
  'asad-bourbon': {
    category: 'masculino',
    description: `Asad Bourbon traz uma interpretação licorosa, envolvente e profundamente sofisticada da linha Asad. Combinando especiarias aromáticas e ameixa suculenta com um coração quente de cacau e noz-moscada, finaliza com a cremosidade intensa da baunilha Bourbon e madeiras nobres.

Pirâmide Olfativa:
- Notas de Topo: Pimenta Rosa, Lavanda e Ameixa Mirabelle.
- Notas de Coração: Cacau, Davana e Noz-Moscada.
- Notas de Fundo: Baunilha Bourbon, Âmbar e Vetiver.

Ocasiões de Uso: Ideal para encontros românticos, noites de outono e inverno, eventos sociais e momentos que pedem um perfume quente e sofisticado.`,
  },
  'assad-elixir': {
    category: 'masculino',
    description: `Asad Elixir é uma fragrância masculina intensa, concentrada e magnética, desenvolvida para entregar profundidade máxima e rastro poderoso. O contraste entre especiarias quentes, açafrão e toranja abre caminho para um coração resinoso e amadeirado, sustentado por baunilha escura e incenso.

Pirâmide Olfativa:
- Notas de Topo: Pimenta Rosa, Açafrão e Toranja.
- Notas de Coração: Tabaco, Cedro e Baunilha.
- Notas de Fundo: Olíbano, Patchouli e Âmbar Seco.

Ocasiões de Uso: Indicado para ocasiões noturnas especiais, clima frio e eventos em que você deseja deixar uma assinatura olfativa marcante.`,
  },
  'attar-al-wesal': {
    category: 'masculino',
    description: `Attar Al Wesal é um perfume masculino âmbar especiado envolvente que combina frescor aromático na abertura com doçura quente e especiada na evolução. O contraste entre pera, hortelã e lavanda com canela e baunilha preta cria uma fragrância sedutora e de excelente desempenho.

Pirâmide Olfativa:
- Notas de Topo: Pera, Lavanda, Hortelã, Bergamota e Limão.
- Notas de Coração: Canela, Sálvia Esclaréia e Cominho.
- Notas de Fundo: Casca de Baunilha Preta, Âmbar, Patchouli e Cedro.

Ocasiões de Uso: Perfeito para saídas noturnas, encontros, festas e dias mais frescos em que perfumes adocicados e especiados se destacam.`,
  },
  basir: {
    category: 'masculino',
    description: `Basir é uma fragrância masculina amadeirada aromática elegante e equilibrada, pensada para homens que valorizam sofisticação discreta e presença constante. Combina nuances cítricas energizantes com especiarias nobres e um fundo amadeirado limpo e confortável.

Pirâmide Olfativa:
- Notas de Topo: Bergamota, Mandarina e Pimenta Rosa.
- Notas de Coração: Gerânio, Lavanda e Cardamomo.
- Notas de Fundo: Vetiver, Sândalo e Âmbar Cinzento.

Ocasiões de Uso: Ótimo como perfume assinatura para trabalho, dia a dia, compromissos sociais e climas variados.`,
  },
  'club-de-nuit-woman': {
    category: 'feminino',
    description: `Club de Nuit Woman é um clássico feminino floral frutado chique, radiante e atemporal. Sua saída cítrica e vibrante evolui para um buquê clássico de rosas e jasmim com toque moderno de lichia, assentando sobre uma base elegante de patchouli, baunilha e almíscar.

Pirâmide Olfativa:
- Notas de Topo: Laranja, Bergamota, Toranja e Pêssego.
- Notas de Coração: Rosa, Jasmim, Gerânio e Lichia.
- Notas de Fundo: Patchouli, Baunilha, Almíscar e Vetiver.

Ocasiões de Uso: Extremamente versátil, acompanha desde o ambiente profissional elegante até festas, casamentos e jantares especiais.`,
  },
  'delilah-blanc': {
    category: 'feminino',
    description: `Delilah Blanc é uma fragrância feminina floral frutada almiscarada delicada, luminosa e viciante. Une o dulçor aveludado do pêssego branco com flores brancas cremosas e um fundo macio de almíscar e baunilha, transmitindo feminilidade moderna e elegância natural.

Pirâmide Olfativa:
- Notas de Topo: Pêssego Branco, Bergamota e Mandarina.
- Notas de Coração: Flor de Laranjeira, Vetiver e Petália.
- Notas de Fundo: Almíscar e Baunilha.

Ocasiões de Uso: Ideal para uso diurno, primavera e verão, encontros ao ar livre, trabalho e ocasiões que pedem leveza sofisticada.`,
  },
  'delilah-rose': {
    category: 'feminino',
    description: `Delilah Rose é um perfume feminino floral frutado romântico e envolvente, protagonizado pela elegância da rosa turca combinada ao frescor exótico da lichia e do ruibarbo. Sua evolução revela cremosidade floral e um fundo confortável de baunilha e cashmeran.

Pirâmide Olfativa:
- Notas de Topo: Ruibarbo, Lichia e Bergamota.
- Notas de Coração: Rosa Turca, Peônia e Lírio.
- Notas de Fundo: Almíscar Branco, Baunilha e Cashmeran.

Ocasiões de Uso: Perfeito para encontros românticos, eventos diurnos, celebrações especiais e mulheres que amam perfumes florais com toque frutado refinado.`,
  },
  'dubai-s-chocolate': {
    category: 'compartilhavel',
    description: `Dubai's Chocolate é uma fragrância gourmand oriental irresistível, inspirada na famosa sobremesa árabe de chocolate com pistache. Cremoso, envolvente e deliciosamente adocicado sem perder a elegância, combina notas torradas de pistache e avelã com chocolate ao leite, caramelo e baunilha.

Pirâmide Olfativa:
- Notas de Topo: Pistache Torrado, Avelã e Cardamomo Suave.
- Notas de Coração: Chocolate ao Leite, Pralinê e Caramelo.
- Notas de Fundo: Baunilha Cremosa, Fava Tonka e Âmbar.

Ocasiões de Uso: Ideal para amantes de perfumes doces e gourmands, noites frescas, encontros e momentos aconchegantes.`,
  },
  'durrat-al-aroos': {
    category: 'feminino',
    description: `Durrat Al Aroos é uma joia da perfumaria árabe feminina, combinando almíscar branco aveludado, baunilha cremosa e um toque sutilmente especiado e amadeirado. É uma fragrância envolvente, sensual e reconfortante, conhecida por criar uma aura limpa e adocicada na pele.

Pirâmide Olfativa:
- Notas de Topo: Almíscar Branco e Óleo de Cipriol (Nagarmotha).
- Notas de Coração: Baunilha, Açafrão e Cardamomo.
- Notas de Fundo: Cumarina e Madeira Guaiac.

Ocasiões de Uso: Excelente para encontros, noites especiais e dias amenos, com fixação prolongada e rastro elegante.`,
  },
  eclaire: {
    category: 'feminino',
    description: `Eclaire é um perfume feminino gourmand cremoso e envolvente, feito para quem ama fragrâncias doces com textura aveludada de sobremesa fina. A combinação de caramelo dourado, acorde lácteo e mel se funde a flores brancas suaves e uma base rica de baunilha e pralinê.

Pirâmide Olfativa:
- Notas de Topo: Caramelo, Leite e Açúcar.
- Notas de Coração: Mel e Flores Brancas.
- Notas de Fundo: Baunilha, Pralinê e Almíscar.

Ocasiões de Uso: Perfeito para noites, clima ameno ou frio, encontros e momentos em que você quer um perfume doce marcante e altamente elogiado.`,
  },
  'fackar-gold': {
    category: 'compartilhavel',
    description: `Fackar Gold é uma fragrância compartilhável âmbar especiada intensa e sofisticada, que une frescor cítrico picante na saída com a riqueza floral da tuberosa e notas solares. Seu fundo quente de âmbar, cashmeran e couro garante personalidade luxuosa e longa duração.

Pirâmide Olfativa:
- Notas de Topo: Toranja, Pimenta Rosa e Cardamomo.
- Notas de Coração: Tuberosa, Notas Solares e Artemísia.
- Notas de Fundo: Âmbar, Cashmeran, Ládano e Couro.

Ocasiões de Uso: Indicado para eventos noturnos, festas, jantares sofisticados e climas mais amenos.`,
  },
  'fada-masculino': {
    category: 'masculino',
    description: `Fada Masculino é uma fragrância masculina aromática amadeirada de presença marcante, desenvolvida para homens que buscam equilíbrio entre frescor revigorante e intensidade amadeirada. Sua evolução mantém a sensação de energia e elegância ao longo de todo o dia.

Pirâmide Olfativa:
- Notas de Topo: Notas Cítricas Frescas e Ervas Aromáticas.
- Notas de Coração: Especiarias Suaves e Lavanda.
- Notas de Fundo: Madeiras Nobres, Cedro e Almíscar.

Ocasiões de Uso: Versátil para rotina diária, trabalho, passeios e encontros informais em qualquer estação.`,
  },
  'fakhar-woman-rose': {
    category: 'feminino',
    description: `Fakhar Woman Rose é um perfume feminino floral opulento, radiante e extremamente feminino. Sua abertura frutada e luminosa dá lugar a um buquê luxuoso de flores brancas, tuberosa, jasmim e rosas, finalizado por uma base cremosa de baunilha, ambroxan e almíscar branco.

Pirâmide Olfativa:
- Notas de Topo: Frutas, Lírio, Romã e Aldeídos.
- Notas de Coração: Tuberosa, Jasmim, Gardênia, Ylang-Ylang, Madressilva, Rosa e Peônia.
- Notas de Fundo: Baunilha, Ambroxan, Almíscar Branco e Sândalo.

Ocasiões de Uso: Excelente para festas, casamentos, eventos sociais e uso diário sofisticado.`,
  },
  'hannah-al-nashahwa': {
    category: 'feminino',
    description: `Hannah Al Nashwa é uma fragrância feminina floral frutada adocicada que celebra a feminilidade vibrante e envolvente. Combina frutas suculentas e notas cítricas luminosas com um coração floral delicado e um fundo quente de baunilha e almíscar.

Pirâmide Olfativa:
- Notas de Topo: Frutas Vermelhas e Bergamota.
- Notas de Coração: Flores Brancas, Rosa e Jasmim.
- Notas de Fundo: Baunilha, Âmbar Suave e Almíscar.

Ocasiões de Uso: Ideal para encontros, passeios especiais, primavera e noites agradáveis.`,
  },
  'her-confession': {
    category: 'feminino',
    description: `Her Confession é um perfume feminino floral oriental misterioso, cremoso e envolvente. O toque especiado da canela e um acorde lácteo aveludado abrem caminho para um coração hipnótico de tuberosa, jasmim e incenso suave, repousando sobre baunilha e fava tonka.

Pirâmide Olfativa:
- Notas de Topo: Canela e Acorde Lactônico.
- Notas de Coração: Tuberosa, Jasmim, Incenso e Mahonial.
- Notas de Fundo: Baunilha, Fava Tonka e Almíscar.

Ocasiões de Uso: Perfeito para noites especiais, encontros românticos e momentos em que você busca uma fragrância sensual e inesquecível.`,
  },
  'jardin-de-reve': {
    category: 'feminino',
    description: `Jardin de Rêve é uma fragrância feminina floral frutada elegante, inspirada na leveza e no encanto de um jardim florido ao entardecer. Combina notas cítricas frescas com flores delicadas e um fundo limpo e confortável de almíscar e madeiras suaves.

Pirâmide Olfativa:
- Notas de Topo: Bergamota, Mandarina e Pera Fresca.
- Notas de Coração: Peônia, Rosa e Jasmim.
- Notas de Fundo: Almíscar Branco e Cedro Suave.

Ocasiões de Uso: Ótima escolha para o dia a dia, ambiente de trabalho, brunchs e dias ensolarados.`,
  },
  'la-voie': {
    category: 'feminino',
    description: `La Voie é um perfume feminino floral branco luminoso, moderno e elegante. A combinação radiante de flor de laranjeira e bergamota evolui para um coração rico de tuberosa e jasmim indiano, sustentado pela doçura equilibrada da baunilha de Madagascar e almíscar branco.

Pirâmide Olfativa:
- Notas de Topo: Flor de Laranjeira e Bergamota.
- Notas de Coração: Tuberosa e Jasmim Indiano.
- Notas de Fundo: Baunilha de Madagascar, Almíscar Branco e Cedro da Virgínia.

Ocasiões de Uso: Muito versátil, funciona perfeitamente no trabalho, eventos diurnos, encontros e celebrações elegantes.`,
  },
  'lychee-musk': {
    category: 'feminino',
    description: `Lychee Musk é uma fragrância feminina floral frutada almiscarada fresca, suculenta e encantadora. O protagonismo vibrante da lichia se une a pétalas de rosa e peônia, repousando sobre uma nuvem macia de almíscar branco e baunilha delicada.

Pirâmide Olfativa:
- Notas de Topo: Lichia e Frutas Vermelhas Frescas.
- Notas de Coração: Rosa e Peônia.
- Notas de Fundo: Almíscar Branco e Baunilha Suave.

Ocasiões de Uso: Ideal para dias quentes, primavera e verão, passeios ao ar livre e para quem ama perfumes frutados limpos e femininos.`,
  },
  malek: {
    category: 'masculino',
    description: `Malek é um perfume masculino amadeirado especiado oriental de presença imponente e refinada. Combina especiarias aromáticas e cítricos vibrantes na saída com um coração elegante e uma base robusta de madeiras nobres, âmbar e patchouli.

Pirâmide Olfativa:
- Notas de Topo: Bergamota, Pimenta Preta e Cardamomo.
- Notas de Coração: Lavanda, Sálvia e Notas Amadeiradas.
- Notas de Fundo: Âmbar, Cedro, Patchouli e Almíscar.

Ocasiões de Uso: Indicado para eventos formais, reuniões importantes, jantares e noites mais frescas.`,
  },
  mussaman: {
    category: 'compartilhavel',
    description: `Mussaman é uma fragrância compartilhável amadeirada especiada exótica e sofisticada, que une o frescor da mandarina e da lavanda ao luxo do açafrão. Sua evolução revela madeiras aromáticas, incenso e âmbar quente, entregando personalidade única e marcante.

Pirâmide Olfativa:
- Notas de Topo: Mandarina, Lavanda e Açafrão.
- Notas de Coração: Madeira de Cedro, Gerânio e Akigalawood.
- Notas de Fundo: Incenso, Âmbar e Ládano.

Ocasiões de Uso: Perfeito para noites elegantes, clima ameno ou frio e pessoas que buscam fragrâncias árabes autorais e distintas.`,
  },
  'philos-messenger': {
    category: 'compartilhavel',
    description: `Philos Messenger é uma fragrância compartilhável amadeirada especiada com abertura cítrica vibrante e energizante. O encontro de bergamota, toranja e gengibre com um fundo seco e elegante de cedro, âmbar e almíscar resulta em um perfume moderno e altamente versátil.

Pirâmide Olfativa:
- Notas de Topo: Bergamota, Toranja e Gengibre.
- Notas de Coração: Notas Especiadas e Aromáticas.
- Notas de Fundo: Cedro, Âmbar e Almíscar.

Ocasiões de Uso: Excelente para o dia a dia sofisticado, trabalho, viagens e climas quentes ou amenos.`,
  },
  'royal-amber': {
    category: 'compartilhavel',
    description: `Royal Amber é um perfume compartilhável âmbar baunilha luxuoso, opulento e de altíssima fixação. Sua saída frutada e verde com melão e abacaxi abre caminho para um coração adocicado e envolvente, finalizando em uma base rica de âmbar dourado, baunilha e almíscar.

Pirâmide Olfativa:
- Notas de Topo: Bergamota e Notas Verdes.
- Notas de Coração: Melão, Abacaxi, Notas Doces e Âmbar.
- Notas de Fundo: Notas Amadeiradas, Baunilha e Almíscar.

Ocasiões de Uso: Ideal para eventos noturnos, festas, ocasiões especiais e para quem procura projeção marcante e rastro duradouro.`,
  },
  'sabah-al-ward': {
    category: 'feminino',
    description: `Sabah Al Ward é um dos perfumes femininos árabes mais desejados, combinando sensualidade oriental floral com cremosidade envolvente. A saída vibrante de pimenta rosa e mandarina encontra a intensidade da semente de cacau, flor de laranjeira e jasmim sambac sobre uma base quente de baunilha e fava tonka.

Pirâmide Olfativa:
- Notas de Topo: Pimenta Rosa e Mandarina.
- Notas de Coração: Semente de Cacau, Flor de Laranjeira e Jasmim Sambac.
- Notas de Fundo: Baunilha, Fava Tonka e Patchouli.

Ocasiões de Uso: Perfeito para encontros românticos, jantares, noites especiais e dias amenos.`,
  },
  'sabah-warg-sugar': {
    category: 'feminino',
    description: `Sabah Warg Sugar traz uma leitura ainda mais doce, envolvente e delicada do universo Sabah Al Ward. Combina frutas suculentas açucaradas e flores brancas luminosas com uma base irresistível de baunilha cremosa, caramelo suave e almíscar.

Pirâmide Olfativa:
- Notas de Topo: Mandarina e Frutas Vermelhas Açucaradas.
- Notas de Coração: Flor de Laranjeira e Jasmim.
- Notas de Fundo: Baunilha, Caramelo Suave e Almíscar.

Ocasiões de Uso: Ideal para mulheres que amam perfumes doces e femininos, encontros e momentos especiais.`,
  },
  'salvo-elixir': {
    category: 'masculino',
    description: `Salvo Elixir é um perfume masculino aromático especiado intenso, encorpado e marcante. A combinação quente de canela, noz-moscada, cardamomo e toranja na abertura evolui para um coração aromático de lavanda, sustentado por sândalo, âmbar e vetiver.

Pirâmide Olfativa:
- Notas de Topo: Canela, Noz-Moscada, Cardamomo e Toranja.
- Notas de Coração: Lavanda.
- Notas de Fundo: Alcaçuz, Sândalo, Âmbar, Patchouli e Vetiver do Haiti.

Ocasiões de Uso: Excelente para noites frias, eventos noturnos, jantares e ocasiões formais que exigem presença forte.`,
  },
  'shagaf-al-ward': {
    category: 'feminino',
    description: `Shagaf Al Ward é uma fragrância feminina floral oriental sofisticada e envolvente, construída em torno de um buquê intenso de flores brancas e rosas. A combinação de jasmim, osmanthus, rosa de maio e tuberosa repousa sobre uma base quente e elegante de âmbar e cedro.

Pirâmide Olfativa:
- Notas de Topo: Jasmim, Osmanthus e Rosa de Maio.
- Notas de Coração: Tuberosa Indiana e Narciso.
- Notas de Fundo: Âmbar e Cedro.

Ocasiões de Uso: Indicado para eventos sociais, casamentos, jantares e mulheres que apreciam florais marcantes e elegantes.`,
  },
  'tharwah-gold': {
    category: 'feminino',
    description: `Tharwah Gold é um perfume feminino oriental floral elegante, luminoso e sofisticado. O contraste refinado entre lavanda aromática e bergamota na abertura evolui para flores brancas cremosas, finalizando com baunilha quente, âmbar dourado e vetiver.

Pirâmide Olfativa:
- Notas de Topo: Lavanda e Bergamota.
- Notas de Coração: Flor de Laranjeira e Jasmim Egípcio.
- Notas de Fundo: Baunilha, Âmbar e Vetiver.

Ocasiões de Uso: Versátil para compromissos elegantes, trabalho, jantares e eventos especiais.`,
  },
  yara: {
    category: 'feminino',
    description: `Yara é um fenômeno da perfumaria árabe feminina, famoso por seu aroma cremoso, delicado e extremamente aconchegante. Une notas suaves de orquídea, heliotrópio e tangerina a um coração gourmand de frutas tropicais, descansando sobre baunilha macia, almíscar e sândalo.

Pirâmide Olfativa:
- Notas de Topo: Orquídea, Heliotrópio e Tangerina.
- Notas de Coração: Acorde Gourmand e Frutas Tropicais.
- Notas de Fundo: Baunilha, Almíscar e Sândalo.

Ocasiões de Uso: Perfeito como perfume assinatura diário, encontros e momentos em que você busca doçura cremosa e conforto.`,
  },
  'yara-elixir': {
    category: 'feminino',
    description: `Yara Elixir entrega uma faceta mais intensa, suculenta e envolvente da linha Yara. Combinando frutas vermelhas adocicadas e notas cítricas vibrantes com flores delicadas e uma base cremosa de baunilha, caramelo e âmbar, oferece rastro marcante e apaixonante.

Pirâmide Olfativa:
- Notas de Topo: Morango Glaceado e Tangerina.
- Notas de Coração: Flores Brancas e Gardênia.
- Notas de Fundo: Baunilha Cremosa, Caramelo, Âmbar e Almíscar.

Ocasiões de Uso: Ideal para encontros, festas, saídas noturnas e para quem ama perfumes doces com alta fixação.`,
  },
  'yara-moi': {
    category: 'feminino',
    description: `Yara Moi é uma fragrância feminina floral amadeirada almiscarada elegante e envolvente. Combina a delicadeza do jasmim e a suculência do pêssego com um coração quente de caramelo e âmbar, finalizado por sândalo cremoso e patchouli.

Pirâmide Olfativa:
- Notas de Topo: Jasmim e Pêssego.
- Notas de Coração: Caramelo e Âmbar.
- Notas de Fundo: Sândalo e Patchouli.

Ocasiões de Uso: Muito versátil, acompanha desde o dia a dia elegante até jantares e encontros noturnos.`,
  },
  zuhoor: {
    category: 'feminino',
    description: `Zuhoor é um perfume feminino floral frutado oriental delicado, luminoso e acolhedor. Sua abertura frutada fresca dá lugar a um buquê clássico de rosas, jasmim e flor de laranjeira, repousando sobre uma base suave de baunilha, âmbar e almíscar branco.

Pirâmide Olfativa:
- Notas de Topo: Notas Frutadas Frescas e Bergamota.
- Notas de Coração: Rosa, Jasmim e Flor de Laranjeira.
- Notas de Fundo: Baunilha, Âmbar e Almíscar Branco.

Ocasiões de Uso: Excelente para uso diário, trabalho, encontros diurnos e momentos que pedem feminilidade e leveza.`,
  },
}
