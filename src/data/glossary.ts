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
aburriste: you got bored (te aburriste) > aburrirse: to get bored
aceite: oil
acompañarlos: to join you (all) / to go with them > acompañar: to go with, to join
acondicionado: conditioned (aire acondicionado = air conditioning) > aire acondicionado: air conditioning
acuerdas: you remember (te acuerdas) > acordarse: to remember
además: besides / also
adónde: where to?
aeropuerto: airport
agencia: agency
aguacates: avocados > aguacate: avocado
ahí: there
ahora: now
aire: air
ajo: garlic
al: to the (a + el)
algo: something
algún: some / any
altar: altar
alto: tall / high
amigos: friends > amigo: friend
ana: Ana (a name)
antes: before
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
barba: beard
bebé: baby
biblioteca: library
bien: well / fine
bienvenido: welcome
blanca: white > blanco: white
bocadillo: sandwich (Spain)
boleto: ticket
boletos: tickets > boleto: ticket
bonita: pretty > bonito: pretty
bonitos: pretty / nice > bonito: pretty
buena: good > bueno: good
buenas: good > bueno: good
bueno: good / well...
buenos: good > bueno: good
cada: each / every
caliente: hot
calor: heat (hace calor = it's hot)
cama: bed
camarones: shrimp > camarón: shrimp
cambiar: to change
cambio: change (en cambio = on the other hand)
caminaba: walked / used to walk > caminar: to walk
campo: countryside / field
cansado: tired
cantaba: sang / used to sing > cantar: to sing
cantar: to sing
caro: expensive
carta: letter
cebolla: onion
celebramos: we celebrate > celebrar: to celebrate
cempasúchil: marigold (the Day of the Dead flower)
cenar: to have dinner
centro: centre / downtown
cerca: near
cerrado: closed
cine: cinema
claro: of course / clear
cocina: cooks / kitchen > cocinar: to cook
comas: you eat (no comas = don't eat) > comer: to eat
comida: food / meal
como: like / as
cómo: how
compensarte: to make it up to you > compensar: to make up for
complicado: complicated
compraría: I, he, she would buy > comprar: to buy
con: with
condición: condition
conexión: connection
conocer: to know (a person or place) / to meet
conocerte: to meet you > conocer: to know, to meet
contará: he, she, it will tell > contar: to tell, to count
contigo: with you
contrario: opposite (al contrario = on the contrary)
correcta: correct > correcto: correct
correo: post / mail
corta: cut (instruction) / short > cortar: to cut
cosas: things > cosa: thing
creemos: we believe / we think > creer: to believe
crezcan: they grow up (after a wish) > crecer: to grow, to grow up
cuando: when
cuándo: when?
cuántas: how many? > cuánto: how much
cuánto: how much?
cuarenta: forty
cuénteme: tell me (formal) > contar: to tell, to count
cuestan: they cost > costar: to cost
cuidara: looked after (after a past wish) > cuidar: to look after
cumpleaños: birthday
cumplí: I fulfilled > cumplir: to fulfil
de: of / from
dé: gives (after cuando or a wish) > dar: to give
debí: I should have > deber: must, to have to
decidido: decided > decidir: to decide
dejado: left > dejar: to leave, to let
déjalo: leave it > dejar: to leave, to let
dejar: to leave / to let
dejaré: I will leave > dejar: to leave, to let
dejaría: I, he, she would leave > dejar: to leave, to let
dejé: I left > dejar: to leave, to let
del: of the (de + el)
delicioso: delicious
demasiada: too much > demasiado: too much
demasiado: too / too much
dentro: inside (dentro de veinte años = in twenty years)
derecha: right (side)
desconocida: stranger (a woman) > desconocido: stranger
desde: from / since
después: after / later
días: days > día: day
director: director / head
diseñador: designer
dónde: where?
ducha: shower
dulce: sweet
echaré: I will throw (te echaré de menos = I'll miss you) > echar de menos: to miss (someone)
eh: hey / huh
el: the
él: he / him
ella: she / her
ellos: they / them
en: in / on
encantaría: would love (me encantaría = I would love to) > encantar: to delight, to love
enfrente: opposite / in front
enseñaré: I will teach / I will show > enseñar: to teach, to show
entonces: then / so
equipos: teams > equipo: team
equivocado: wrong / mistaken
es: is > ser: to be
esa: that > ese: that
escribáis: you all write (after a wish) > escribir: to write
escuela: school
ese: that
español: Spanish
especialidad: speciality
espero: I hope / I wait > esperar: to hope, to wait
esta: this
está: is / you are (formal) > estar: to be
estado: been / state > estar: to be
este: this
esté: is, be (after a wish or doubt) > estar: to be
estos: these > este: this
euros: euros > euro: euro
exista: exists (after aunque or a wish) > existir: to exist
existe: exists > existir: to exist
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
frío: cold (hace frío = it's cold)
fruta: fruit
fue: was / went > ser: to be
fuente: fountain
fui: I went / I was > ir: to go
funciona: works / it works > funcionar: to work, to function
galletas: biscuits / cookies > galleta: biscuit, cookie
ganáramos: we won (if we won) > ganar: to win
ganaras: you won (if you won) > ganar: to win
gato: cat
gracias: thank you
grande: big
grandes: big > grande: big
gustaba: liked / used to like > gustar: to be pleasing, to like
gustaría: would like (me gustaría = I would like) > gustar: to be pleasing, to like
gusto: pleasure (mucho gusto = nice to meet you)
ha: has (done something) > haber: to have, there to be
habitación: room
habitantes: inhabitants / people living there > habitante: inhabitant
hablado: spoken / talked > hablar: to speak, to talk
habría: there would be / would have > haber: to have, there to be
hambre: hunger (tengo hambre = I'm hungry)
harías: you would do > hacer: to do, to make
has: you have (done something) > haber: to have, there to be
hay: there is / there are > haber: to have, there to be
haya: there is, there are (after a wish) > haber: to have, there to be
he: I have (done something) > haber: to have, there to be
hecho: done / made > hacer: to do, to make
hermano: brother
hermanos: brothers and sisters > hermano: brother
hijos: children (sons and daughters) > hijo: son, child
hora: hour / time
hoy: today
hubiera: had (si hubiera = if I had) > haber: to have, there to be
huele: it smells > oler: to smell
hugo: Hugo (a name)
idea: idea
importa: it matters > importar: to matter
importante: important
interesante: interesting
internet: internet
invito: I invite / my treat > invitar: to invite
izquierda: left (side)
jamón: ham
jardín: garden
kilo: kilo
la: the / her, it
lado: side (al lado de = next to)
lanka: Lanka (Sri Lanka, the country)
las: the / them
le: to him, her, you (formal)
leído: read > leer: to read
les: to them, to you all
limonada: lemonade
llaves: keys > llave: key
llevo: I take / I wear (me los llevo = I'll take them) > llevar: to take, to wear
lloviendo: raining > llover: to rain
lo: it / him
loro: parrot
los: the / them
lotería: lottery
luego: later / then
luis: Luis (a name)
madrid: Madrid (the capital of Spain)
malo: bad
mamá: mum
mañana: tomorrow / morning
mar: sea
mariscos: seafood
más: more
me: me / myself
media: half (y media = half past) > medio: half
mejor: better
menos: less (echar de menos = to miss someone)
mesa: table
méxico: Mexico
mi: my
mí: me
mía: mine > mío: mine
mientras: while
mineral: mineral (agua mineral = sparkling or mineral water)
minutos: minutes > minuto: minute
mío: mine
mira: look! > mirar: to look at
mire: look (instruction, formal) > mirar: to look
mis: my > mi: my
mismo: same
mismos: selves / same (vosotros mismos = yourselves) > mismo: same
molestó: bothered / annoyed > molestar: to bother
muchas: many / a lot > mucho: a lot
muchísimo: very much / so much
mucho: a lot
museo: museum
música: music
muy: very
nada: nothing / anything
nadando: swimming > nadar: to swim
nadaste: you swam > nadar: to swim
naturaleza: nature
negros: black > negro: black
nerviosa: nervous > nervioso: nervous
niño: boy / child
no: no / not
noches: nights > noche: night
nos: us / ourselves
nuestra: our > nuestro: our
nuevas: new > nuevo: new
número: number
nunca: never
o: or
oficina: office
ofreciéramos: we offered (if we offered) > ofrecer: to offer
ojalá: I hope / hopefully
olvidé: I forgot > olvidar: to forget
olvides: you forget (no olvides = don't forget) > olvidar: to forget
ópera: opera
órdenes: orders (a sus órdenes = at your service) > orden: order
ordeñar: to milk (a cow)
óscar: Óscar (a name)
otra: another (otra vez = again) > otro: another, other
otro: another / other
oye: hey! / listen > oír: to hear
pablo: Pablo (a name)
padre: father
pagas: you pay > pagar: to pay
pagué: I paid > pagar: to pay
palabras: words > palabra: word
para: for / in order to
parada: stop (bus stop)
paraguas: umbrella
pasa: happens / come in (¿qué pasa? = what's going on?) > pasar: to happen, to pass
pasado: spent (time) / past > pasar: to happen, to pass, to spend (time)
pasó: happened (¿qué pasó? = what happened?) > pasar: to happen, to pass
pedirte: to ask you for > pedir: to ask for
película: film
pensado: thought > pensar: to think
pequeña: small > pequeño: small
pequeño: small
pequeños: small > pequeño: small
perdí: I lost / I missed > perder: to lose, to miss
perdido: lost > perder: to lose, to miss
perdone: excuse me (formal) > perdonar: to forgive
perfecto: perfect
pero: but
pescado: fish (as food)
pesos: pesos (Mexican money) > peso: peso
pie: foot (a pie = on foot)
piso: floor / flat (Spain)
pizza: pizza
pizzería: pizzeria
plátano: banana
poco: little / a little
podría: could / would be able to > poder: can, to be able to
pongas: you put (no te pongas = don't get) > poner: to put
por: for / by / through
porque: because
postre: dessert
preguntaría: I, he, she would ask > preguntar: to ask
primera: first > primero: first
primero: first
principio: beginning (al principio = at first)
profesor: teacher
propósito: purpose (a propósito = on purpose)
próximo: next
pueblo: village / town
pues: well / then
puesto: position / job
que: that / than / which
qué: what / how
quedan: they fit / they remain (me quedan pequeños = they're too small for me) > quedar: to fit, to remain
quién: who?
quisiera: I would like > querer: to want
rayo: lightning (here, the dog's name)
recomienda: recommends / you recommend (formal) > recomendar: to recommend
recto: straight (todo recto = straight ahead)
regalo: present / gift
reí: I laughed (me reí) > reírse: to laugh
río: river
sábado: Saturday
sabido: known > saber: to know
se: himself, herself, yourself, themselves
sea: is, be (after a wish or doubt) > ser: to be
seas: you are, be (after a wish or doubt) > ser: to be
seguirán: they will continue / they will still be > seguir: to continue, to follow
segundo: second
señor: man / sir
señora: madam / lady
serio: serious (en serio = really)
sesenta: sixty
si: if
sí: yes
siempre: always
siento: I feel (lo siento = I'm sorry) > sentir: to feel
simpático: nice / friendly
sin: without
sobre: about / on
sofía: Sofía (a name)
solo: only / alone
sri: Sri (Sri Lanka, the country)
su: his / her / your (formal) / their
subí: I went up > subir: to go up
sudamérica: South America
sueños: dreams > sueño: dream
suerte: luck
sus: his / her / your (formal) / their > su: his, her, your, their
suyo: his / hers / yours (formal)
tacos: tacos > taco: taco
también: also / too
tampoco: neither / not either
tan: so
tarde: late / afternoon
taxi: taxi
te: you / yourself
técnico: technician
teléfono: phone
ti: you (para ti = for you)
tío: uncle
tocas: you play (music) / you touch > tocar: to touch, to play (music)
toco: I play (music) / I touch > tocar: to touch, to play (music)
toda: all / whole > todo: all, everything
todo: all / everything
todos: all / everyone (todos los días = every day) > todo: all, everything
tomás: Tomás (a name)
tomates: tomatoes > tomate: tomato
toques: you touch (no toques = don't touch) > tocar: to touch, to play (music)
trabajado: worked > trabajar: to work
tranquila: quiet / calm > tranquilo: quiet, calm
trato: deal
triste: sad
trompeta: trumpet
tu: your
tú: you
turista: tourist
un: a / an
una: a / an
unos: some
usa: he, she uses / wears / you use (formal) > usar: to use, to wear
usted: you (formal)
vaca: cow
vale: okay (Spain)
veces: times > vez: time (one time)
vecina: neighbour (a woman) > vecino: neighbour
vecino: neighbour
velas: candles > vela: candle
vengas: you come (after cuando or a wish) > venir: to come
vez: time (otra vez = again)
viajaría: I, he, she would travel > viajar: to travel
vida: life
vinieras: you came (if you came) > venir: to come
visitado: visited > visitar: to visit
visitarnos: to visit us > visitar: to visit
vista: view / sight
vosotros: you all (Spain)
y: and
ya: already / now
yo: I
zapato: shoe
zapatos: shoes > zapato: shoe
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
