/**
 * Unit guidebooks: short grammar and culture tips shown at /learn/guide/<unit number>.
 * One entry per unit, in path order (index 0 = Unit 1). The unit's key phrases are added from its lessons.
 */
export type Guide = { tips: { title: string; body: string }[] };

const g = (...tips: [string, string][]): Guide => ({ tips: tips.map(([title, body]) => ({ title, body })) });

export const GUIDES: Guide[] = [
  // Section 1 · Primeros pasos
  g(
    ["Upside-down marks", "Spanish questions and exclamations start with ¿ and ¡: ¿Cómo estás? ¡Hola! They tell you the tone before you read it."],
    ["Time of day", "Buenos días until about noon, buenas tardes until dark, buenas noches for evening and for goodnight."],
    ["Tú is friendly", "Use tú with friends and people your age (¿Cómo estás?). Usted is more formal (¿Cómo está?)."],
  ),
  g(
    ["Polite magic words", "Por favor (please) and gracias (thanks) go a long way. Mexicans often add 'muy amable' (very kind)."],
    ["Asking to repeat", "No entiendo and ¿Puedes repetir? are your best friends. Nobody minds: they'll slow down for you."],
    ["Un / una", "Nouns are masculine or feminine: un café, una cerveza. Most -o words are masculine, most -a words feminine."],
  ),
  g(
    ["Mi and tu", "Mi madre (my mother), tu padre (your father). Add -s for plural: mis hermanas, tus amigos."],
    ["Ser for who you are", "Ser describes identity and lasting traits: Soy alto. Ella es doctora. Somos jóvenes."],
    ["Tener años", "Age uses tener (to have): Tengo treinta años = I am thirty, literally 'I have thirty years'."],
  ),
  g(
    ["Adjectives come after", "El coche rojo (the red car), la casa blanca. Adjectives also match: rojo/roja, rojos/rojas."],
    ["El / la / los / las", "'The' changes with gender and number: el libro, la mesa, los zapatos, las llaves."],
    ["Llevar = wear", "Llevo una chaqueta = I'm wearing a jacket. Llevar also means 'to carry' and 'to take'."],
  ),
  g(
    ["Telling time", "Es la una (it's one o'clock) but Son las tres (it's three). Y media = half past, y cuarto = quarter past."],
    ["Hace for weather", "Most weather uses hacer: hace calor, hace frío, hace sol. Rain and snow: está lloviendo, está nevando."],
    ["Days are lowercase", "lunes, martes, miércoles… and months too: enero, mayo. 'El lunes' = on Monday."],
  ),
  g(
    ["Gustar works backwards", "Me gusta el café = coffee pleases me. Use gustan with plurals: Me gustan los perros."],
    ["Estar for feelings", "Estar is for how you are right now: Estoy cansado, Estoy feliz. Ser is for what you are."],
    ["Question words wear accents", "¿Qué? ¿Quién? ¿Cuándo? ¿Dónde? ¿Por qué? Without the question, porque means 'because'."],
  ),
  // Section 2 · Explorador
  g(
    ["Big numbers", "Thirty-one and up use y: treinta y uno, cuarenta y cinco. Cien is exactly 100; ciento uno is 101."],
    ["Asking prices", "¿Cuánto cuesta? for one thing, ¿Cuánto cuestan? for several. At markets, a friendly '¿me lo deja en…?' asks for a discount."],
    ["Lo for 'it'", "Me lo llevo = I'll take it. Lo replaces a masculine thing, la a feminine one."],
  ),
  g(
    ["Hay = there is / are", "Hay una ventana. Hay dos sillas. No hay agua. One word for both singular and plural."],
    ["Estar for location", "Where things are always uses estar: El libro está en la mesa. ¿Dónde está el baño?"],
    ["Tener que", "Tener que + verb = have to: Tengo que cocinar. Tengo que limpiar la casa."],
  ),
  g(
    ["Al and del", "a + el = al, de + el = del: Voy al mercado. Está cerca del parque."],
    ["Ir en / a pie", "Transport uses en: en autobús, en metro, en taxi. But on foot is a pie."],
    ["Commands for directions", "Directions often use the formal command: gire (turn), siga (keep going), cruce (cross)."],
  ),
  g(
    ["Ordering politely", "Me trae…? (Can you bring me…?) and Para mí… (For me…) sound natural. Quisiera is extra polite."],
    ["Llevar in food", "¿Esto lleva leche? = Does this contain milk? Very useful for allergies and diets."],
    ["Tipping", "In Mexico a 10–15% propina is normal in restaurants. Ask '¿Está incluida la propina?' if unsure."],
  ),
  g(
    ["Doler like gustar", "Me duele la cabeza (my head hurts), me duelen los pies (my feet hurt). Body parts take el/la, not 'my'."],
    ["Tener for symptoms", "Tengo fiebre, tengo tos, tengo frío. Many feelings use tener where English uses 'to be'."],
    ["Pharmacies help", "Mexican pharmacists give advice and often have a doctor next door. 'Necesito algo para…' = I need something for…"],
  ),
  g(
    ["Ir a + verb", "The easy future: Voy a estudiar (I'm going to study), Va a llover (it's going to rain)."],
    ["Quedar", "¿A qué hora quedamos? = What time shall we meet? Quedar is everyday Spanish for making plans."],
    ["Frequency words", "siempre (always), a veces (sometimes), nunca (never). Nunca can go first: Nunca llego tarde."],
  ),
  // Section 3 · Viajero
  g(
    ["Travel vocab", "La maleta (suitcase), el vuelo (flight), la puerta de embarque (gate), el pasaporte (passport)."],
    ["Reservación vs reserva", "Mexico says reservación; Spain says reserva. Both are understood everywhere."],
    ["Stay calm phrases", "Perdí… (I lost…), Me robaron… (…was stolen), Necesito ayuda. Short sentences work best under stress."],
  ),
  g(
    ["The simple past (-ar)", "-é, -aste, -ó, -amos, -aron: hablé, hablaste, habló, hablamos, hablaron."],
    ["The simple past (-er/-ir)", "-í, -iste, -ió, -imos, -ieron: comí, comiste, comió, comimos, comieron."],
    ["Hace = ago", "Hace dos días = two days ago. Llegué hace una hora = I arrived an hour ago."],
  ),
  g(
    ["Ir and ser share a past", "Fui = I went AND I was. Context tells you which: Fui al mercado / Fue un día increíble."],
    ["Irregular stems", "hacer → hice, tener → tuve, estar → estuve, poder → pude, decir → dije. No accents on these!"],
    ["Hizo for weather", "Past weather: Hizo calor (it was hot), Hizo mucho frío."],
  ),
  g(
    ["Saber vs poder", "Sé cocinar = I know how to cook (a skill). Puedo ayudarte = I can help you (ability right now)."],
    ["Days off", "Tengo el día libre = I have the day off. De lunes a viernes = Monday to Friday."],
    ["Aprobar", "Aprobé el examen = I passed the exam. Reprobar (Mexico) or suspender (Spain) = to fail."],
  ),
  g(
    ["Reflexive verbs", "Actions you do to yourself take me/te/se: me ducho, te levantas, se viste."],
    ["Body parts again", "Me lavo las manos = I wash my hands. Spanish uses 'the hands', not 'my hands', with reflexives."],
    ["Comparisons", "más… que (more… than), menos… que (less… than), tan… como (as… as). Mejor = better, peor = worse."],
  ),
  g(
    ["Answering the phone", "Mexico: ¿Bueno? Spain: ¿Diga? Elsewhere: ¿Aló? All mean 'Hello?'"],
    ["Te + verb", "Te llamo (I'll call you), te mando (I'll send you). The present often means the near future."],
    ["Cita", "Una cita = an appointment (doctor, salon) and also a date (romantic). Context helps!"],
  ),
  // Section 4 · Narrador
  g(
    ["The imperfect", "For 'used to' and background: -aba for -ar (jugaba), -ía for -er/-ir (tenía, vivía)."],
    ["Only 3 irregulars", "ser → era, ir → iba, ver → veía. Everything else is regular in the imperfect."],
    ["Imperfect vs simple past", "Background (imperfect) + event (simple past): Dormía cuando sonó el teléfono."],
  ),
  g(
    ["Lo, la, los, las", "Direct objects: Lo tengo (I have it), La vi (I saw her), Los compré (I bought them)."],
    ["Le and les", "Indirect objects (to/for someone): Le di las llaves (I gave him/her the keys)."],
    ["Le + lo = se lo", "Two pronouns together: le lo becomes se lo. Se lo dije = I told him/her (it)."],
  ),
  g(
    ["Tú commands", "Most are the 'he/she' present form: habla, espera, abre. Irregulars: ven, di, haz, ten, pon, sal."],
    ["Negative commands change", "No hables, no toques, no tengas miedo. They use a different form (the subjunctive)."],
    ["Pronouns stick to commands", "Dime (tell me), Dámelo (give it to me), Déjalo (leave it). Add an accent to keep the stress."],
  ),
  g(
    ["Weather in the past", "Hacía frío (it was cold, background) vs Hizo frío ayer (yesterday it was cold, whole day)."],
    ["Me da miedo", "Me dan miedo las arañas = Spiders scare me. Works like gustar."],
    ["Hay que", "Hay que reciclar = One must recycle. A general 'we need to' with no subject."],
  ),
  g(
    ["The present perfect", "haber + -ado/-ido: he comido, has terminado, hemos llegado. Used a lot in Spain, less in Mexico."],
    ["Irregular participles", "hecho (done), dicho (said), visto (seen), escrito (written), puesto (put), vuelto (returned)."],
    ["Ya and todavía", "Ya = already / anymore. Todavía (no) = still / not yet. Todavía no he terminado."],
  ),
  g(
    ["Giving opinions", "Creo que…, Pienso que…, Me parece que… all introduce what you think."],
    ["Agreeing", "Estoy de acuerdo (I agree), Tienes razón (you're right), Para nada (not at all)."],
    ["Linking reasons", "porque (because), por eso (that's why), como (since, at the start), así que (so)."],
  ),
  // Section 5 · Conversador
  g(
    ["The simple future", "Add -é, -ás, -á, -emos, -án to the whole verb: hablaré, comerás, vivirá."],
    ["Irregular futures", "tener → tendré, venir → vendré, hacer → haré, decir → diré, poder → podré, salir → saldré."],
    ["Future of probability", "¿Dónde estará? = I wonder where he is. The future can express a guess about now."],
  ),
  g(
    ["The conditional", "Add -ía to the whole verb: hablaría, comería. Irregulars use the future stems: tendría, haría."],
    ["Polite requests", "¿Podría…? ¿Le importaría…? Quisiera… are softer than ¿Puede…? and Quiero."],
    ["Advice", "Deberías + verb (you should). Yo que tú… (if I were you…) is very natural."],
  ),
  g(
    ["Meet the subjunctive", "After wanting something from someone else: Quiero que vengas (I want you to come)."],
    ["How to form it", "Take the yo form, drop -o, swap the vowel: hablo → hable, como → coma, tengo → tenga."],
    ["Ojalá", "Ojalá (que) + subjunctive = I hope / hopefully. Ojalá no llueva. From Arabic 'if God wills'."],
  ),
  g(
    ["Each other", "Nos conocemos = we know each other. Se quieren = they love each other."],
    ["Echar de menos", "Te echo de menos = I miss you (Spain and Mexico). Mexico also says Te extraño."],
    ["Soft apologies", "No quise ofenderte (I didn't mean to offend you), Fue sin querer (it was an accident)."],
  ),
  g(
    ["Usted at work", "Interviews, emails and meetings usually use usted: ¿Cuándo podría empezar?"],
    ["Email formulas", "Le escribo para… (I'm writing to…), Quedo atento/a a su respuesta, Un saludo cordial."],
    ["Llegar a un acuerdo", "To reach an agreement. Trato hecho = It's a deal."],
  ),
  g(
    ["Story connectors", "primero, luego, después, de repente, al final, sin embargo, además, por lo tanto."],
    ["Reported speech", "Me dijo que vendría (he said he'd come). Present → imperfect, future → conditional."],
    ["Reacting", "¿En serio? ¡No puede ser! ¡Qué suerte! ¡Qué pena! Reactions keep a conversation alive."],
  ),
  // Section 6 · Casi nativo
  g(
    ["Cuando + subjunctive", "For the future: Cuando llegues, avísame. For habits: Cuando llego, como (indicative)."],
    ["Para que", "Always subjunctive: Te lo digo para que lo sepas. Also sin que, a menos que, con tal de que."],
    ["Aunque", "Aunque llueva (even if it rains, maybe) vs Aunque llueve (even though it's raining, it is)."],
  ),
  g(
    ["Si + imperfect subjunctive", "Si tuviera tiempo, te ayudaría. Form: ellos past (tuvieron) → drop -ron → +ra: tuviera."],
    ["Si + pluperfect", "Si hubiera estudiado, habría aprobado = If I had studied, I would have passed."],
    ["Wishes", "Ojalá + imperfect subjunctive = I wish (now): Ojalá estuvieras aquí. Ojalá hubiera… = I wish I had…"],
  ),
  g(
    ["Mexican Spanish", "¿Qué onda? (what's up), ¡Qué padre! (how cool), No manches (no way), Órale (okay / wow)."],
    ["Ahorita", "Literally 'right now', but in Mexico it can mean in a minute… or much later. Context is everything."],
    ["Fillers", "pues, o sea, bueno, a ver, es que. Using them makes you sound natural and gives you time to think."],
  ),
  g(
    ["News language", "Según… (according to), se espera (is expected), anunció (announced). The passive se is common."],
    ["Money talk", "No me alcanza = I don't have enough (money / time). Vale la pena = it's worth it."],
    ["Se me cayó", "Accidents use se + me: Se me cayó el sistema, se me olvidó. It 'happened to me', not my fault!"],
  ),
  g(
    ["Building an argument", "Desde mi punto de vista, Lo que quiero decir es que, El problema es que, Hay que tener en cuenta."],
    ["Conceding", "Tienes razón en parte, pero…, Es cierto, aunque…, Puede que sí, pero no siempre."],
    ["Summing up", "En resumen, En pocas palabras, Al fin y al cabo (at the end of the day)."],
  ),
  g(
    ["La sobremesa", "Chatting at the table long after eating is a cherished habit across the Spanish-speaking world."],
    ["Day of the Dead", "On 1–2 November, families build altars with photos, marigolds and favourite foods to welcome back loved ones."],
    ["Many Spanishes", "Each country has its own words and accent: mate in Argentina, ¿qué más? in Colombia, che in Uruguay. All are 'correct'."],
  ),
];
