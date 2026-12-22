/** Sentences for Echo that grow a piece at a time. Each step is said and repeated in full. */
export type EchoLadder = { en: string; steps: string[] };

/** "Quiero | un café" -> ["Quiero", "Quiero un café"]. */
const ladder = (pieces: string, en: string): EchoLadder => {
  const parts = pieces.split(" | ");
  return { en, steps: parts.map((_, i) => parts.slice(0, i + 1).join(" ")) };
};

/** Easiest first: a game starts near the top and moves down the list. */
export const ECHO_LADDERS: EchoLadder[] = [
  ladder("Quiero | un café | con leche | por favor", "I want a coffee with milk, please"),
  ladder("Me llamo | Lola | y soy | de México", "My name is Lola and I'm from Mexico"),
  ladder("Tengo | dos hermanos | y una hermana | muy simpática", "I have two brothers and a very nice sister"),
  ladder("Hoy | hace sol | y vamos | a la playa", "Today it's sunny and we're going to the beach"),
  ladder("Mi casa | está cerca | de la estación | de tren", "My house is near the train station"),
  ladder("Me gusta | leer | en el parque | por la mañana", "I like reading in the park in the morning"),
  ladder("Todos los días | me levanto | a las siete | y desayuno | con mi familia", "Every day I get up at seven and have breakfast with my family"),
  ladder("Ayer | fui al mercado | y compré | fruta fresca | para la semana", "Yesterday I went to the market and bought fresh fruit for the week"),
  ladder("Mañana | voy a cenar | con mis amigos | en un restaurante | del centro", "Tomorrow I'm going to have dinner with my friends in a downtown restaurant"),
  ladder("Cuando era niño | vivía | en un pueblo | muy pequeño | cerca del mar", "When I was a child I lived in a very small village near the sea"),
  ladder("Necesito | comprar un regalo | para mi madre | porque mañana | es su cumpleaños", "I need to buy a present for my mother because tomorrow is her birthday"),
  ladder("Si tengo tiempo | este fin de semana | voy a visitar | a mis abuelos | en el campo", "If I have time this weekend I'm going to visit my grandparents in the country"),
  ladder("He perdido | las llaves | de mi casa | y no sé | dónde buscarlas", "I've lost my house keys and I don't know where to look for them"),
  ladder("Espero | que tengas | un buen viaje | y que vuelvas | muy pronto", "I hope you have a good trip and come back very soon"),
  ladder("Me gustaría | vivir en España | un año entero | para aprender | bien el idioma", "I'd like to live in Spain for a whole year to learn the language well"),
  ladder("Si pudiera | viajar ahora mismo | iría a Perú | para conocer | Machu Picchu", "If I could travel right now I'd go to Peru to see Machu Picchu"),
];
