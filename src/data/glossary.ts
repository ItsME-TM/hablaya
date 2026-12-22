/**
 * Meanings for words in the stories (and common words in general) that aren't in the verb, noun or lesson lists.
 * "word: meaning", or "word: meaning > base form" when Review should keep another form (vinieras > venir: to come).
 * tests/wordLookup.test.ts checks that every story word has a meaning.
 */
const LINES = `
a: to / at
abuela: grandmother
abuelo: grandfather
abuelos: grandparents > abuelo: grandfather
aceite: oil
acompañarlos: to join you (all) / to go with them > acompañar: to go with, to join
acondicionado: conditioned (aire acondicionado = air conditioning) > aire acondicionado: air conditioning
aeropuerto: airport
agencia: agency
aguacates: avocados > aguacate: avocado
ahora: now
aire: air
ajo: garlic
al: to the (a + el)
algo: something
algún: some / any
altar: altar
amigos: friends > amigo: friend
añade: add (instruction) / he, she adds > añadir: to add
años: years > año: year
aprendiendo: learning > aprender: to learn
aquí: here
arena: sand
así: like this / so
aunque: although / even if
autobús: bus
avisarte: to let you know > avisar: to let someone know
ay: oh! / ouch!
ayer: yesterday
ayudaba: helped / used to help > ayudar: to help
bien: well / fine
boletos: tickets > boleto: ticket
bonita: pretty > bonito: pretty
buenas: good > bueno: good
bueno: good / well...
buenos: good > bueno: good
cada: each / every
caliente: hot
camarones: shrimp > camarón: shrimp
cambiar: to change
cambio: change (en cambio = on the other hand)
caminaba: walked / used to walk > caminar: to walk
campo: countryside / field
cansado: tired
caro: expensive
cebolla: onion
celebramos: we celebrate > celebrar: to celebrate
cempasúchil: marigold (the Day of the Dead flower)
cenar: to have dinner
centro: centre / downtown
cerca: near
cerrado: closed
cocina: cooks / kitchen > cocinar: to cook
claro: of course / clear
comida: food / meal
como: like / as
cómo: how
compensarte: to make it up to you > compensar: to make up for
compraría: I, he, she would buy > comprar: to buy
con: with
conocer: to know (a person or place) / to meet
conocerte: to meet you > conocer: to know, to meet
contigo: with you
contrario: opposite (al contrario = on the contrary)
correcta: correct > correcto: correct
corta: cut (instruction) / short > cortar: to cut
cosas: things > cosa: thing
creemos: we believe / we think > creer: to believe
cuando: when
cuándo: when?
cuánto: how much?
cuarenta: forty
cuénteme: tell me (formal) > contar: to tell, to count
de: of / from
debí: I should have > deber: must, to have to
del: of the (de + el)
déjalo: leave it > dejar: to leave, to let
dejaría: I, he, she would leave > dejar: to leave, to let
delicioso: delicious
demasiada: too much > demasiado: too much
derecha: right (side)
después: after / later
días: days > día: day
diseñador: designer
dónde: where?
dulce: sweet
eh: hey / huh
el: the
él: he / him
ella: she / her
ellos: they / them
en: in / on
encantaría: would love (me encantaría = I would love to) > encantar: to delight, to love
enfrente: opposite / in front
entonces: then / so
equipos: teams > equipo: team
es: is > ser: to be
escuela: school
español: Spanish
especialidad: speciality
espero: I hope / I wait > esperar: to hope, to wait
esta: this
está: is / you are (formal) > estar: to be
estado: been / state > estar: to be
este: this
esté: is, be (after a wish or doubt) > estar: to be
experiencia: experience
familia: family
favor: favour (por favor = please)
feliz: happy
fiesta: party
fin: end (fin de semana = weekend)
flores: flowers > flor: flower
fotos: photos > foto: photo
fría: cold > frío: cold
fríelos: fry them > freír: to fry
fue: was / went > ser: to be
fui: I went / I was > ir: to go
funciona: works / it works > funcionar: to work, to function
ganáramos: we won (if we won) > ganar: to win
ganaras: you won (if you won) > ganar: to win
gracias: thank you
grandes: big > grande: big
gustaba: liked / used to like > gustar: to be pleasing, to like
gustaría: would like (me gustaría = I would like) > gustar: to be pleasing, to like
gusto: pleasure (mucho gusto = nice to meet you)
habitación: room
habría: there would be / would have > haber: to have, there to be
harías: you would do > hacer: to do, to make
hay: there is / there are > haber: to have, there to be
he: I have (done something) > haber: to have, there to be
hecho: done / made > hacer: to do, to make
hermano: brother
hermanos: brothers and sisters > hermano: brother
hora: hour / time
hoy: today
huele: it smells > oler: to smell
importa: it matters > importar: to matter
interesante: interesting
invito: I invite / my treat > invitar: to invite
izquierda: left (side)
kilo: kilo
la: the / her, it
lado: side (al lado de = next to)
lanka: Lanka (Sri Lanka, the country)
las: the / them
le: to him, her, you (formal)
les: to them, to you all
limonada: lemonade
llaves: keys > llave: key
lo: it / him
los: the / them
lotería: lottery
luego: later / then
madrid: Madrid (the capital of Spain)
mañana: tomorrow / morning
mar: sea
mariscos: seafood
más: more
me: me / myself
mesa: table
méxico: Mexico
mi: my
mí: me
mineral: mineral (agua mineral = sparkling or mineral water)
minutos: minutes > minuto: minute
mira: look! > mirar: to look at
mis: my > mi: my
mismo: same
molestó: bothered / annoyed > molestar: to bother
muchas: many / a lot > mucho: a lot
mucho: a lot
museo: museum
música: music
muy: very
nada: nothing / anything
nadaste: you swam > nadar: to swim
niño: boy / child
no: no / not
noches: nights > noche: night
nos: us / ourselves
nuevas: new > nuevo: new
número: number
nunca: never
o: or
ofreciéramos: we offered (if we offered) > ofrecer: to offer
ojalá: I hope / hopefully
órdenes: orders (a sus órdenes = at your service) > orden: order
otro: another / other
oye: hey! / listen > oír: to hear
padre: father
pagas: you pay > pagar: to pay
para: for / in order to
parada: stop (bus stop)
pasa: happens / come in (¿qué pasa? = what's going on?) > pasar: to happen, to pass
pasó: happened (¿qué pasó? = what happened?) > pasar: to happen, to pass
pedirte: to ask you for > pedir: to ask for
pequeño: small
perdí: I lost / I missed > perder: to lose, to miss
perfecto: perfect
pero: but
pablo: Pablo (a name)
pie: foot (a pie = on foot)
pescado: fish (as food)
pesos: pesos (Mexican money) > peso: peso
poco: little / a little
podría: could / would be able to > poder: can, to be able to
pongas: you put (no te pongas = don't get) > poner: to put
por: for / by / through
porque: because
postre: dessert
primero: first
próximo: next
pueblo: village / town
puesto: position / job
que: that / than / which
qué: what / how
quién: who?
quisiera: I would like > querer: to want
recomienda: recommends / you recommend (formal) > recomendar: to recommend
recto: straight (todo recto = straight ahead)
río: river
sábado: Saturday
se: himself, herself, yourself, themselves
señora: madam / lady
si: if
sí: yes
siento: I feel (lo siento = I'm sorry) > sentir: to feel
sin: without
sofía: Sofía (a name)
sobre: about / on
solo: only / alone
sri: Sri (Sri Lanka, the country)
su: his / her / your (formal) / their
sudamérica: South America
suerte: luck
sus: his / her / your (formal) / their > su: his, her, your, their
tacos: tacos > taco: taco
también: also / too
tarde: late / afternoon
te: you / yourself
técnico: technician
toda: all / whole > todo: all, everything
todo: all / everything
tomás: Tomás (a name)
tomates: tomatoes > tomate: tomato
toques: you touch (no toques = don't touch) > tocar: to touch, to play (music)
trabajado: worked > trabajar: to work
trato: deal
triste: sad
tu: your
tú: you
un: a / an
una: a / an
velas: candles > vela: candle
viajaría: I, he, she would travel > viajar: to travel
vida: life
vinieras: you came (if you came) > venir: to come
visitarnos: to visit us > visitar: to visit
vista: view / sight
y: and
yo: I
`;

export type GlossaryEntry = { meaning: string; base?: string; baseMeaning?: string };

export const GLOSSARY: ReadonlyMap<string, GlossaryEntry> = new Map(
  LINES.trim()
    .split("\n")
    .map((line): [string, GlossaryEntry] => {
      const [entry, baseEntry] = line.split(" > ");
      const [word, meaning] = splitOnce(entry);
      if (!baseEntry) return [word, { meaning }];
      const [base, baseMeaning] = splitOnce(baseEntry);
      return [word, { meaning, base, baseMeaning }];
    }),
);

function splitOnce(text: string): [string, string] {
  const at = text.indexOf(": ");
  return [text.slice(0, at), text.slice(at + 2)];
}
