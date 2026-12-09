// Dados fixos da corrida de dinossauros de Porto Nyanzaru (Tumba da Aniquilação, D&D 5e 2014).
// Tabela "Dinossauros de Corrida" do livro (p. 38) + roteiro da sessão 2 + DM Doc.

export const ID = "tumba-corrida";
export const K_MESA = `${ID}/mesa`;
export const kJog = (pid) => `${ID}/j/${pid}`;
export const CANAL_LOG = "dicecloud-roller/roll"; // mesmo Log da mesa da extensão DiceCloud
export const CANAL_TELAO = `${ID}/telao`;
export const MODAL_ID = `${ID}/modal`;
export const MAX_CORREDORES = 12;
export const MAX_JOGADORES = 3; // jogadores por prova, além dos PNJs

// Imagens de licença livre do Wikimedia Commons, carregadas direto de lá (com crédito na aba Placar).
const FP = (f) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=360`;
export const IMG_COMMONS = {
  chifre: { url: FP("Triceratops BW.jpg"), credito: "Nobu Tamura, CC BY 2.5" },
  rocha: { url: FP("Triceratops-000242.jpg"), credito: "Nobu Tamura / MathKnight, CC BY-SA 4.0" },
  casco: { url: FP("Euoplocephalus BW transparent.png"), credito: "Nobu Tamura, CC BY-SA 3.0" },
  placa: { url: FP("Stegosaurus BW.jpg"), credito: "Nobu Tamura, CC BY 2.5" },
  brasa: { url: FP('Dimetrodon grandis in "high walk" pose.png'), credito: "PrehistoryByLiam, CC BY-SA 4.0" },
  mandibula: { url: FP("Allosaurus fragilis illustration 2.png"), credito: "MakairodonX, CC BY 4.0" },
  garra: { url: FP("202005 Deinonychus antirrhopus.png"), credito: "DataBase Center for Life Science (DBCLS), CC BY 4.0" },
  bico: { url: FP("Edmontosaurus annectens.png"), credito: "Connor Ashbridge, CC BY 4.0" },
  sopro: { url: FP("Life reconstruction of Corythosaurus casuarius.png"), credito: "Connor Ashbridge, CC BY-SA 4.0" },
  faisca: { url: FP("Dilophosaurus wetherilli.PNG"), credito: "Leandra Walters (Senter & Robins), CC BY 2.5" },
};

// Por espécie: quantas patas usa para correr e uma curiosidade para a tela de escolha.
export const ESPECIE_INFO = {
  tiranossauro: { patas: 2, curio: [
    "Enxerga em profundidade como uma águia e fareja carne a quilômetros de distância.",
    "Enlouquece com coceira: os bracinhos não alcançam, e ele se esfrega em qualquer parede, barraca ou cavaleiro que estiver perto."] },
  alossauro: { patas: 2, curio: [
    "Ataca abrindo a boca bem larga e batendo a cabeça de cima para baixo, como um machado.",
    "Tem pavor de araras: um grito de papagaio na arquibancada e ele empaca no meio da pista."] },
  deinonico: { patas: 2, curio: [
    "Tem penas e corre com a garra em foice do pé levantada, para não gastar a ponta no chão.",
    "Coleciona coisas brilhantes: uma moeda jogada na pista e ele sai correndo atrás dela."] },
  hadrossauro: { patas: 2, curio: [
    "Mastiga com centenas de dentes que se renovam a vida toda e vive em manadas barulhentas.",
    "Canta quando está feliz: se o cavaleiro assobia junto, ele corre como nunca."] },
  triceratopo: { patas: 4, curio: [
    "Usa o escudo enorme do pescoço para se exibir e a cabeça de quase 2 metros para empurrar rivais.",
    "Não suporta ser ultrapassado pela esquerda: vira a cabeça e dá uma chifrada no vizinho."] },
  anquilossauro: { patas: 4, curio: [
    "Tem placas de osso até nas pálpebras, e a clava da cauda quebra a perna de um predador.",
    "Adora creme de chocolate com nozes: um pote na frente do focinho vale mais que qualquer chicote."] },
  estegossauro: { patas: 4, curio: [
    "Tem o cérebro do tamanho de uma noz e se defende balançando a cauda cheia de espinhos.",
    "Cochila em pé quando o sol esquenta as placas: o cavaleiro distraído acorda parado no meio da pista."] },
  dilofossauro: { patas: 2, curio: [
    "Tem duas cristas finas de osso no alto da cabeça, que usa para se exibir.",
    "Só cospe veneno nas histórias dos bardos: na pista, cospe caroço de manga no cavaleiro do lado."] },
  dimetrodonte: { patas: 4, curio: [
    "Nem é dinossauro: é parente distante dos mamíferos e esquenta o corpo virando a vela das costas para o sol.",
    "Morre de ciúmes da própria vela: se alguém encosta nela, ele para tudo para morder o culpado."] },
};

// d: deslocamento [falha, sucesso]; louco: o * da tabela (chicote que falha por 5+ enlouquece o bicho)
export const TIPOS = {
  dimetrodonte: { arma: "Mordida", nome: "Dimetrodonte", d: [9, 15], cd: 8, louco: true, ca: 12, pv: 19, atk: 3, dano: "2d6+1", icone: "🦎" },
  hadrossauro: { arma: "Cauda", nome: "Hadrossauro", d: [12, 15], cd: 10, louco: false, ca: 11, pv: 19, atk: 4, dano: "1d10+1", icone: "🦕" },
  outro: { arma: "Cauda", nome: "Outro (anquilossauro, estegossauro…)", d: [12, 18], cd: 12, louco: false, ca: 12, pv: 24, atk: 3, dano: "1d8+2", icone: "🐊" },
  deinonico: { arma: "Garras", nome: "Deinônico", d: [12, 18], cd: 15, louco: true, ca: 13, pv: 26, atk: 4, dano: "1d8+2", icone: "🦖" },
  triceratopo: { arma: "Chifrada", nome: "Tricerátopo jovem", d: [15, 21], cd: 14, louco: false, ca: 13, pv: 38, atk: 5, dano: "1d10+1", icone: "🦏" },
  alossauro: { arma: "Mordida", nome: "Alossauro jovem", d: [15, 24], cd: 16, louco: true, ca: 13, pv: 30, atk: 6, dano: "1d10+3", icone: "🦖" },
  tiranossauro: { arma: "Mordida", nome: "Tiranossauro jovem", d: [15, 30], cd: 18, louco: true, ca: 13, pv: 36, atk: 6, dano: "1d12+3", icone: "🦖" },
};

// cav: piloto PNJ (vazio = só corre se um jogador montar). jess: dinossauro da Jessamine. estabulo: opção extra para jogador.
export const MONTARIAS = {
  // ---- Quatro patas ----
  trovao: { nome: "Trovão da Montanha", tipo: "dimetrodonte", cav: "", mod: 0, jess: true, cor: "#e0a33a", nota: "Velho e enorme para a raça; carrega um cavaleiro Médio." },
  tesouro: { nome: "Tesouro Mortal", tipo: "outro", icone: "🐢", cav: "Kwilgok, o guia tortle", mod: 3, cor: "#5aa469", nota: "Anquilossauro." },
  zongo: { nome: "Zongo", tipo: "triceratopo", cav: "Faroul e Gondolo", mod: 3, cor: "#c97b3c", nota: "O tricerátopo que solta gases." },
  ubtao: { ficha: { cd: 14, atk: 5, dano: "1d10+1", ca: 13, pv: 38 }, nome: "Favorito de Ubtao", tipo: "triceratopo", cav: "Mwaba Nkosi, caçador de recompensas", mod: 3, cor: "#2fa7a0", nota: "PNJ genérico. Em sequência de vitórias." },
  grung: { ficha: { cd: 12, atk: 3, dano: "1d8+2", ca: 12, pv: 24 }, nome: "Amassa Grung", tipo: "outro", icone: "🐢", cav: "Zaida Obasi, ex-gladiadora", mod: 2, cor: "#7d8f3a", nota: "PNJ genérico. Anquilossauro jovem." },
  casco: { nome: "Casco de Ferro", tipo: "outro", icone: "🐢", cav: "", mod: 0, estabulo: true, cor: "#8a8f99", nota: "Anquilossauro teimoso do estábulo." },
  chifre: { nome: "Chifre Rubro", tipo: "triceratopo", cav: "", mod: 0, estabulo: true, cor: "#b8433a", nota: "Tricerátopo jovem do estábulo." },
  brasa: { nome: "Brasa Lenta", tipo: "dimetrodonte", cav: "", mod: 0, estabulo: true, cor: "#d4793a", nota: "Dimetrodonte do estábulo. Fácil de guiar, lento." },
  placa: { nome: "Placa Velha", tipo: "outro", esp: "estegossauro", icone: "🦕", cav: "", mod: 0, estabulo: true, cor: "#6f9a5a", nota: "Estegossauro calmo do estábulo. Lento, mas ninguém passa por cima." },
  // ---- Duas patas ----
  esmaga: { nome: "Esmaga Ossos", tipo: "alossauro", cav: "", mod: 0, jess: true, cor: "#d9534f", nota: "Jovem e mal-humorado." },
  banana: { ficha: { cd: 10, atk: 3, dano: "1d10+1", ca: 11, pv: 19 }, nome: "Doce de Banana", tipo: "hadrossauro", cav: "Tiryk, filho de Ekene-Afa", mod: 5, cor: "#e8d44d", nota: "O favorito." },
  princesa: { ficha: { cd: 12, atk: 4, dano: "1d8+2", ca: 13, pv: 26 }, nome: "Princesa da Selva", tipo: "deinonico", cav: "Pipo, o aprendiz assustado", mod: 1, cor: "#e36fa8", nota: "PNJ genérico. O cavaleiro morre de medo." },
  pestinha: { nome: "Pestinha", tipo: "alossauro", cav: "Mestra Adaeze, treinadora famosa", mod: 4, cor: "#9b4dca", nota: "PNJ genérico. Alossauro de treinador famoso." },
  bico: { nome: "Bico de Pato", tipo: "hadrossauro", cav: "", mod: 0, estabulo: true, cor: "#e3b04b", nota: "Hadrossauro manso do estábulo." },
  garra: { nome: "Garra Ligeira", tipo: "deinonico", cav: "", mod: 0, estabulo: true, cor: "#3fa7d6", nota: "Deinônico nervoso do estábulo." },
  mandibula: { nome: "Mandíbula", tipo: "alossauro", cav: "", mod: 0, estabulo: true, cor: "#a33b3b", nota: "Alossauro do estábulo. Rápido e difícil." },
  // ---- Livre ----
  honker: { ficha: { cd: 18, atk: 6, dano: "1d12+3", ca: 13, pv: 46 }, nome: "Grande Honker", tipo: "tiranossauro", cav: "", mod: 0, jess: true, cor: "#8e5bd6", nota: "Era do Jabari. A multidão adora." },
  escotilhas: { nome: "Fecha-as-Escotilhas", tipo: "alossauro", cav: "Dark, a gnoma do Pégaso Destemido", mod: 3, cor: "#4b6cb7", nota: "É o alossauro que enlouquece depois da corrida (cena 12)." },
  suculenta: { nome: "Aposta Suculenta", tipo: "outro", icone: "🦕", cav: "Canker Keel, o anão albino", mod: 3, cor: "#c9c9c9", nota: "Estegossauro. Canker adora tej." },
  marcadorsal: { nome: "Marcadorsal", tipo: "tiranossauro", cav: "Velho Bakari", mod: 3, cor: "#6b4f3a", nota: "PNJ genérico. Tiranossauro na última corrida." },
  rocha: { nome: "Rocha Viva", tipo: "triceratopo", cav: "", mod: 0, estabulo: true, cor: "#7a7f6b", nota: "Tricerátopo do estábulo. Aguenta pancada." },
  sopro: { nome: "Sopro de Vento", tipo: "hadrossauro", cav: "", mod: 0, estabulo: true, cor: "#9fd36b", nota: "Hadrossauro do estábulo. Fácil, mas frágil." },
  faisca: { nome: "Faísca", tipo: "deinonico", esp: "dilofossauro", cav: "", mod: 0, estabulo: true, cor: "#f28c28", nota: "Dilofossauro do estábulo, com a mesma ficha de um deinônico." },
};

// Batem com os 8 "!" do mapa do percurso (da largada, bandeira verde, ao Grande Coliseu, bandeira vermelha).
// Os 8 estágios seguem o Tomb of Annihilation Companion; leia = narração para a mesa; dica = perigo para o mestre.
export const TRECHOS = [
  { nome: "Trono Dourado", leia: "A largada estoura e os dinossauros sobem a colina do Trono Dourado. Das sacadas, os príncipes mercadores erguem taças; Kwayothe aponta para vocês e ri. Na ponte estreita, os cavaleiros se espremem ombro a ombro.",
    dica: "Na ponte, um rival tenta empurrar um PJ: For contra For. Quem perde faz Des CD 10 ou cai na multidão (1d6 de dano) e anda só o número menor neste trecho. Use −5 ou anule o ganho como achar justo." },
  { nome: "Templo de Savras", leia: "Na frente do templo do deus da adivinhação, sacerdotes de olhos vendados jogam pétalas e bênçãos em quem passa rente à escadaria.",
    dica: "Quem arriscar a beira da pista (Adestrar normal, sem chicote) recebe a bênção: +5 no próximo trecho. Quem chicotear aqui é vaiado pelos clérigos." },
  { nome: "Templo de Gond", leia: "O Bairro do Porto ferve de engrenagens: as bombas d'água do templo de Gond disparam jatos para o alto, e o chão vira lama escorregadia.",
    dica: "Jatos d'água: cada cavaleiro faz Des CD 12; quem falhar tem desvantagem no teste do próximo trecho (marque D)." },
  { nome: "Templo de Sune", leia: "A pista passa pela ponte do farol, ao lado do spa sagrado de Sune. Vapor perfumado sobe das fontes e devotos se banham sem pressa nenhuma.",
    dica: "Os herbívoros adoram a água: hadrossauros e tricerátopos fazem o teste com desvantagem, a menos que o cavaleiro gaste a ação puxando a rédea (Atletismo CD 12)." },
  { nome: "Bairro dos Mercadores", leia: "Os subúrbios do Bairro Mercante são um circo: serpentinas, purpurina, vendedores de espetinho de lagarto e um macaco roubando chapéus no meio da pista.",
    dica: "Serpentinas e purpurina: Sab CD 11 de cada cavaleiro ou desvantagem neste trecho. Boa hora para Zongo soltar gases e assustar o vizinho (−5 para quem estiver atrás dele)." },
  { nome: "Cidade Velha", leia: "Fora dos muros, a pista beira a Corrida do Carrasco. Uma revoada de lagartos voadores cruza o caminho e os dinossauros esticam o pescoço, famintos.",
    dica: "Lagartos voadores: quem falhar o teste para para caçar (anda só o menor). O fosso: quem falhar por 5 ou mais fica pendurado na beira; um aliado pode ajudar. Chicote aqui é perigoso nos dinossauros com *." },
  { nome: "Grande Souk", leia: "A corrida invade o Grande Souk, o mercado sob toldos vermelhos e brancos. Barracas de tej, frutas e tecidos voam para os lados; os vendedores xingam em seis línguas.",
    dica: "Barracas no caminho: Des CD 12 ou −5 no trecho. Canker sempre pega uma caneca de tej (+2 para ele). Quem parar para beber ganha vantagem no próximo trecho e desvantagem em Sabedoria até o fim da corrida." },
  { nome: "Grande Coliseu", leia: "Último salto sobre o canal e a reta final até o Grande Coliseu. A multidão ruge nas arquibancadas e o mestre de cerimônias grita os nomes dos cavaleiros.",
    dica: "Salto do canal: quem falhar por 5 ou mais cai na água e não anda neste trecho. Se algum PJ chegar a 0 PV em qualquer momento, os palhaços do rodeio correm com uma poção de cura da Wakanga." },
];

// Percurso no mapa, em fração da imagem (largura, altura). Proporção do mapa: 2240 x 1616.
export const MAPA_PROP = 2240 / 1616;
const P = (x, y) => [x / 2000, y / 1443];
export const ROTA = [
  P(490, 790), P(560, 705), P(640, 650), P(720, 600), P(778, 560), // largada → 1
  P(870, 505), P(960, 465), P(1060, 420), P(1150, 375), P(1207, 340), // → 2
  P(1290, 300), P(1400, 285), P(1500, 300), P(1525, 370), P(1450, 430), P(1330, 425), P(1310, 500), P(1380, 540), P(1453, 545), // → 3
  P(1560, 530), P(1635, 500), P(1660, 420), P(1645, 310), P(1600, 240), // → 4
  P(1500, 215), P(1380, 245), P(1290, 240), P(1200, 180), P(1090, 190), P(990, 260), P(893, 350), // → 5
  P(760, 372), P(650, 385), P(540, 405), P(440, 360), P(312, 285), // → 6
  P(255, 215), P(330, 240), P(420, 330), P(500, 440), P(525, 540), P(575, 640), P(676, 760), // → 7
  P(630, 890), P(720, 930), P(745, 1010), P(830, 1070), P(1000, 1075), P(1128, 1100), // → 8
  P(1140, 1200), P(1095, 1260), P(1040, 1220), P(985, 1190), // arena
];
export const PONTOS = [4, 9, 18, 23, 30, 35, 42, 48]; // índice na ROTA de cada "!"

export const PREMIOS = [250, 100, 50];

export const CORRIDAS = [
  { id: "quatro", nome: "1ª prova: quatro patas", livre: false, patas: 4, montarias: ["trovao", "tesouro", "zongo", "ubtao", "grung", "casco", "chifre", "brasa", "placa"], trechos: 8, premios: PREMIOS, desc: "Só quadrúpedes." },
  { id: "duas", nome: "2ª prova: duas patas", livre: false, patas: 2, montarias: ["esmaga", "banana", "princesa", "pestinha", "bico", "garra", "mandibula"], trechos: 8, premios: PREMIOS, desc: "Só bípedes." },
  { id: "livre", nome: "3ª prova: livre", livre: true, montarias: ["honker", "escotilhas", "suculenta", "marcadorsal", "rocha", "sopro", "faisca", "casco", "chifre", "brasa", "placa", "bico", "garra", "mandibula"], trechos: 8, premios: PREMIOS, desc: "Vale tudo: os dinossauros podem se atacar." },
];
