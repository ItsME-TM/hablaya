import type { Story } from "./stories.ts";

/** Compact form (also used by storiesNew.ts): lines as [speaker, Spanish, English], questions as [after line, prompt, options, answer index]. */
export function S(
  id: string,
  title: string,
  emoji: string,
  level: number,
  lines: [string, string, string][],
  questions: [number, string, string[], number][],
): Story {
  return {
    id,
    title,
    emoji,
    level,
    lines: lines.map(([speaker, es, en]) => ({ speaker, es, en })),
    questions: questions.map(([afterLine, prompt, options, answer]) => ({ afterLine, prompt, options, answer })),
  };
}

/** Stories for every stage of the path (level = section 1–6). */
export const MORE_STORIES: Story[] = [
  // Level 1 · A1
  S("mercado", "At the market", "🥑", 1, [
    ["Vendedora", "¡Buenos días! ¿Qué necesita?", "Good morning! What do you need?"],
    ["Ana", "Quiero tres aguacates, por favor.", "I want three avocados, please."],
    ["Vendedora", "Aquí tiene. ¿Algo más?", "Here you go. Anything else?"],
    ["Ana", "Sí, un kilo de tomates. ¿Cuánto es?", "Yes, a kilo of tomatoes. How much is it?"],
    ["Vendedora", "Son cincuenta pesos.", "That's fifty pesos."],
    ["Ana", "Muy bien. ¡Gracias!", "Very good. Thanks!"],
  ], [
    [1, "How many avocados does Ana want?", ["Two", "Three", "Ten"], 1],
    [3, "What else does she buy?", ["Tomatoes", "Bread", "Milk"], 0],
    [5, "How much does it cost?", ["Fifteen pesos", "Fifty pesos", "Five pesos"], 1],
  ]),
  S("familia-foto", "The family photo", "📷", 1, [
    ["Luis", "Mira, esta es mi familia.", "Look, this is my family."],
    ["Carla", "¡Qué bonita! ¿Quién es él?", "How nice! Who is he?"],
    ["Luis", "Es mi hermano Pablo. Tiene veinte años.", "He's my brother Pablo. He's twenty."],
    ["Carla", "¿Y la señora?", "And the lady?"],
    ["Luis", "Es mi abuela. Ella cocina muy bien.", "She's my grandmother. She cooks very well."],
    ["Carla", "¡Quiero conocer a tu abuela!", "I want to meet your grandmother!"],
  ], [
    [2, "Who is Pablo?", ["His father", "His brother", "His friend"], 1],
    [3, "How old is Pablo?", ["Twelve", "Twenty", "Thirty"], 1],
    [4, "What is the grandmother good at?", ["Dancing", "Cooking", "Singing"], 1],
  ]),
  // Level 2 · A1+
  S("autobus", "The wrong bus", "🚌", 2, [
    ["Marta", "Perdón, ¿este autobús va al centro?", "Excuse me, does this bus go downtown?"],
    ["Chofer", "No, señora. Este va al aeropuerto.", "No, ma'am. This one goes to the airport."],
    ["Marta", "¡Ay, no! ¿Dónde está la parada correcta?", "Oh no! Where is the right stop?"],
    ["Chofer", "Está enfrente, al otro lado de la calle.", "It's opposite, on the other side of the street."],
    ["Marta", "¿Y qué número es?", "And what number is it?"],
    ["Chofer", "El número doce. Pasa cada diez minutos.", "Number twelve. It comes every ten minutes."],
  ], [
    [1, "Where does this bus go?", ["Downtown", "To the airport", "To the beach"], 1],
    [3, "Where is the right stop?", ["Across the street", "Next to the bank", "Very far"], 0],
    [5, "How often does bus 12 come?", ["Every hour", "Every ten minutes", "Every two minutes"], 1],
  ]),
  S("restaurante", "Dinner for two", "🍽️", 2, [
    ["Mesera", "Buenas noches. ¿Mesa para dos?", "Good evening. Table for two?"],
    ["Diego", "Sí, por favor. Cerca de la ventana.", "Yes, please. Near the window."],
    ["Mesera", "¿Qué van a tomar?", "What will you have to drink?"],
    ["Elena", "Un agua mineral y una limonada.", "A sparkling water and a lemonade."],
    ["Diego", "¿Qué nos recomienda para comer?", "What do you recommend for us to eat?"],
    ["Mesera", "Los tacos de pescado. Son la especialidad de la casa.", "The fish tacos. They're the house speciality."],
    ["Elena", "Perfecto, dos órdenes, por favor.", "Perfect, two orders, please."],
  ], [
    [1, "Where do they want to sit?", ["Near the window", "Outside", "Near the kitchen"], 0],
    [3, "What does Elena order to drink?", ["Coffee and tea", "Water and lemonade", "Two beers"], 1],
    [6, "What do they order to eat?", ["Fish tacos", "Chicken soup", "Pizza"], 0],
  ]),
  // Level 3 · A2
  S("fin-de-semana", "A weekend at the beach", "🏖️", 3, [
    ["Sara", "¿Qué hiciste el fin de semana?", "What did you do at the weekend?"],
    ["Raúl", "Fui a la playa con mis amigos.", "I went to the beach with my friends."],
    ["Sara", "¡Qué bien! ¿Nadaste?", "How nice! Did you swim?"],
    ["Raúl", "Sí, pero el agua estaba muy fría.", "Yes, but the water was very cold."],
    ["Sara", "¿Y comieron mariscos?", "And did you eat seafood?"],
    ["Raúl", "Comimos camarones. Después, perdí mis llaves en la arena.", "We ate shrimp. Afterwards, I lost my keys in the sand."],
    ["Sara", "¡No puede ser! ¿Las encontraste?", "No way! Did you find them?"],
    ["Raúl", "Sí, un perro las encontró. ¡Qué suerte!", "Yes, a dog found them. How lucky!"],
  ], [
    [1, "Where did Raúl go?", ["To the mountains", "To the beach", "To the museum"], 1],
    [3, "How was the water?", ["Very cold", "Very hot", "Perfect"], 0],
    [7, "Who found the keys?", ["Raúl", "A friend", "A dog"], 2],
  ]),
  S("hotel-problema", "A problem at the hotel", "🏨", 3, [
    ["Huésped", "Buenas noches. Hay un problema en mi habitación.", "Good evening. There's a problem in my room."],
    ["Recepcionista", "Lo siento mucho. ¿Qué pasó?", "I'm very sorry. What happened?"],
    ["Huésped", "No hay agua caliente y el aire acondicionado no funciona.", "There's no hot water and the air conditioning doesn't work."],
    ["Recepcionista", "Voy a llamar al técnico ahora mismo.", "I'm going to call the technician right now."],
    ["Huésped", "Gracias. Estoy muy cansado, llegué hoy de Madrid.", "Thanks. I'm very tired, I arrived from Madrid today."],
    ["Recepcionista", "Le cambio de habitación. La 305 tiene vista al mar.", "I'll change your room. Room 305 has a sea view."],
  ], [
    [2, "What doesn't work?", ["The TV and the wifi", "The hot water and the air conditioning", "The key"], 1],
    [4, "Where did the guest arrive from?", ["Madrid", "Mexico City", "Lima"], 0],
    [5, "What is special about room 305?", ["It's bigger", "It has a sea view", "It's free"], 1],
  ]),
  // Level 4 · A2+
  S("abuelo", "When grandpa was young", "👴", 4, [
    ["Nieta", "Abuelo, ¿cómo era tu vida cuando eras niño?", "Grandpa, what was your life like when you were a kid?"],
    ["Abuelo", "Vivíamos en un pueblo pequeño. No teníamos televisión.", "We lived in a small village. We didn't have a television."],
    ["Nieta", "¿Y qué hacías todo el día?", "And what did you do all day?"],
    ["Abuelo", "Jugaba en el río con mis hermanos y ayudaba a mi padre en el campo.", "I played in the river with my brothers and helped my father in the fields."],
    ["Nieta", "¿Ibas a la escuela?", "Did you go to school?"],
    ["Abuelo", "Sí, caminaba una hora cada mañana. ¡Y nunca llegaba tarde!", "Yes, I walked an hour every morning. And I was never late!"],
  ], [
    [1, "Where did grandpa live?", ["In a big city", "In a small village", "By the sea"], 1],
    [3, "Where did he play?", ["In the river", "In the park", "At school"], 0],
    [5, "How long did he walk to school?", ["Ten minutes", "An hour", "Two hours"], 1],
  ]),
  S("receta-abuela", "Grandma's recipe", "🍲", 4, [
    ["Abuela", "Primero, corta la cebolla y el ajo.", "First, chop the onion and the garlic."],
    ["Mateo", "¿Así? ¿Muy pequeño?", "Like this? Very small?"],
    ["Abuela", "Sí, perfecto. Ahora fríelos en un poco de aceite.", "Yes, perfect. Now fry them in a little oil."],
    ["Mateo", "¿Y después qué hago?", "And then what do I do?"],
    ["Abuela", "Añade los tomates y la sal. No pongas demasiada sal.", "Add the tomatoes and the salt. Don't put too much salt."],
    ["Mateo", "¡Huele delicioso!", "It smells delicious!"],
    ["Abuela", "Déjalo veinte minutos. Y no lo toques, ¿eh?", "Leave it twenty minutes. And don't touch it, okay?"],
  ], [
    [0, "What does Mateo chop first?", ["Potatoes", "Onion and garlic", "Tomatoes"], 1],
    [4, "What does grandma warn him about?", ["Too much salt", "Too much oil", "Too much heat"], 0],
    [6, "How long should it cook?", ["Five minutes", "Twenty minutes", "An hour"], 1],
  ]),
  // Level 5 · B1
  S("entrevista", "The job interview", "👔", 5, [
    ["Directora", "Cuénteme un poco sobre su experiencia.", "Tell me a little about your experience."],
    ["Andrés", "He trabajado cinco años como diseñador en una agencia.", "I've worked five years as a designer at an agency."],
    ["Directora", "¿Por qué quiere cambiar de trabajo?", "Why do you want to change jobs?"],
    ["Andrés", "Me gustaría aprender cosas nuevas y trabajar en equipos más grandes.", "I'd like to learn new things and work in bigger teams."],
    ["Directora", "Si le ofreciéramos el puesto, ¿cuándo podría empezar?", "If we offered you the position, when could you start?"],
    ["Andrés", "Podría empezar el próximo mes.", "I could start next month."],
    ["Directora", "Perfecto. Le llamaremos el viernes.", "Perfect. We'll call you on Friday."],
  ], [
    [1, "How long has Andrés worked as a designer?", ["One year", "Five years", "Ten years"], 1],
    [3, "Why does he want a new job?", ["More money", "To learn new things", "To work from home"], 1],
    [6, "When will they call him?", ["Tomorrow", "On Friday", "Next month"], 1],
  ]),
  S("amigas", "Two friends make up", "🕊️", 5, [
    ["Lucía", "Oye, quería pedirte perdón por lo de ayer.", "Hey, I wanted to say sorry about yesterday."],
    ["Valeria", "Me molestó que no vinieras a mi fiesta.", "It bothered me that you didn't come to my party."],
    ["Lucía", "Lo sé. Tuve un problema en el trabajo, pero debí avisarte.", "I know. I had a problem at work, but I should have told you."],
    ["Valeria", "Bueno, espero que todo esté bien ahora.", "Well, I hope everything is fine now."],
    ["Lucía", "Sí. ¿Te invito a cenar el sábado para compensarte?", "Yes. Can I take you to dinner on Saturday to make up for it?"],
    ["Valeria", "¡Trato hecho! Pero tú pagas el postre también.", "Deal! But you pay for dessert too."],
  ], [
    [1, "Why is Valeria upset?", ["Lucía forgot her birthday", "Lucía didn't come to her party", "Lucía was late"], 1],
    [2, "Why didn't Lucía come?", ["She was sick", "A problem at work", "She forgot"], 1],
    [5, "What does Valeria add to the deal?", ["Lucía pays for dessert", "They go dancing", "She chooses the restaurant"], 0],
  ]),
  // Level 6 · B1+/B2
  S("si-ganara", "If I won the lottery", "🎰", 6, [
    ["Pedro", "¿Qué harías si ganaras la lotería?", "What would you do if you won the lottery?"],
    ["Inés", "Primero, dejaría mi trabajo. Luego viajaría por toda Sudamérica.", "First, I'd quit my job. Then I'd travel all over South America."],
    ["Pedro", "Yo compraría una casa en la playa para toda mi familia.", "I'd buy a house on the beach for my whole family."],
    ["Inés", "¿Y si tu familia no quisiera vivir contigo?", "And what if your family didn't want to live with you?"],
    ["Pedro", "¡Entonces la compraría solo para mí!", "Then I'd buy it just for me!"],
    ["Inés", "Bueno, ojalá ganáramos algún día. Aunque nunca compramos boletos.", "Well, I wish we'd win someday. Although we never buy tickets."],
  ], [
    [1, "What would Inés do first?", ["Buy a house", "Quit her job", "Give it away"], 1],
    [2, "What would Pedro buy?", ["A car", "A beach house", "A restaurant"], 1],
    [5, "What's the problem with their dream?", ["They never buy tickets", "They don't like travelling", "They already won"], 0],
  ]),
  S("dia-de-muertos", "Day of the Dead", "🕯️", 6, [
    ["Mariana", "Mañana ponemos el altar para mis abuelos.", "Tomorrow we're setting up the altar for my grandparents."],
    ["Tom", "¿Qué se pone en el altar?", "What goes on the altar?"],
    ["Mariana", "Fotos, velas, flores de cempasúchil y la comida que más les gustaba.", "Photos, candles, marigold flowers and the food they liked most."],
    ["Tom", "¿No es un día triste?", "Isn't it a sad day?"],
    ["Mariana", "Al contrario. Creemos que vienen a visitarnos, así que lo celebramos con música.", "On the contrary. We believe they come to visit us, so we celebrate with music."],
    ["Tom", "Me encantaría acompañarlos, si no les importa.", "I'd love to join you, if you don't mind."],
    ["Mariana", "¡Claro que no! Mi abuela habría estado feliz de conocerte.", "Of course not! My grandmother would have been happy to meet you."],
  ], [
    [2, "Which flowers go on the altar?", ["Roses", "Marigolds", "Sunflowers"], 1],
    [4, "How do they feel about the day?", ["It's very sad", "They celebrate it", "They ignore it"], 1],
    [5, "What does Tom ask?", ["To join them", "To take photos", "To cook"], 0],
  ]),
];
