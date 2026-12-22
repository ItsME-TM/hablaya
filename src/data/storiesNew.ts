import type { Story } from "./stories.ts";
import { S } from "./storiesMore.ts";

/** Fifteen more stories (Dec 2026), level = section 1–6. New words go in glossary.ts, so tapping them works offline. */
export const NEW_STORIES: Story[] = [
  // Level 1 · A1
  S("cumpleanos", "A birthday surprise", "🎂", 1, [
    ["Ana", "¡Hola, Luis! ¿Qué día es hoy?", "Hi, Luis! What day is it today?"],
    ["Luis", "Hoy es viernes.", "Today is Friday."],
    ["Ana", "Sí, ¡y es tu cumpleaños!", "Yes, and it's your birthday!"],
    ["Luis", "¡Es verdad! Tengo treinta años.", "That's true! I'm thirty years old."],
    ["Ana", "Aquí tienes un regalo.", "Here's a present for you."],
    ["Luis", "¡Un libro de cocina! Gracias, Ana.", "A cookbook! Thanks, Ana."],
  ], [
    [1, "What day is it?", ["Monday", "Friday", "Sunday"], 1],
    [3, "How old is Luis?", ["Twenty", "Thirty", "Forty"], 1],
    [5, "What is the present?", ["A cookbook", "A cake", "A watch"], 0],
  ]),
  S("gato-perdido", "Where is the cat?", "🐈", 1, [
    ["Niña", "Mamá, ¿dónde está el gato?", "Mum, where's the cat?"],
    ["Mamá", "No sé. ¿Está en el jardín?", "I don't know. Is it in the garden?"],
    ["Niña", "No, no está en el jardín.", "No, it's not in the garden."],
    ["Mamá", "¿Está en la cocina?", "Is it in the kitchen?"],
    ["Niña", "Tampoco. ¡Mira! Está en tu cama.", "Not there either. Look! It's on your bed."],
    ["Mamá", "¡Y tiene mi zapato!", "And it has my shoe!"],
  ], [
    [2, "Is the cat in the garden?", ["Yes", "No", "They don't look there"], 1],
    [4, "Where is the cat?", ["On mum's bed", "In the kitchen", "Under the table"], 0],
    [5, "What does the cat have?", ["A fish", "A shoe", "A ball"], 1],
  ]),
  S("fruta-hermano", "The last banana", "🍌", 1, [
    ["Pablo", "Tengo hambre. ¿Hay fruta?", "I'm hungry. Is there any fruit?"],
    ["Rosa", "Sí, hay una manzana y un plátano.", "Yes, there's an apple and a banana."],
    ["Pablo", "Quiero el plátano, por favor.", "I want the banana, please."],
    ["Rosa", "No, el plátano es para mí.", "No, the banana is for me."],
    ["Pablo", "¿Y la manzana?", "And the apple?"],
    ["Rosa", "La manzana es para ti. ¡Y es muy buena!", "The apple is for you. And it's very good!"],
  ], [
    [1, "What fruit is there?", ["An apple and a banana", "Two oranges", "Only an apple"], 0],
    [2, "What does Pablo want?", ["The apple", "The banana", "Water"], 1],
    [5, "What does Pablo get?", ["Nothing", "The banana", "The apple"], 2],
  ]),
  // Level 2 · A1+
  S("zapatos-nuevos", "New shoes", "👟", 2, [
    ["Clienta", "Buenos días. Busco unos zapatos negros.", "Good morning. I'm looking for some black shoes."],
    ["Vendedor", "Claro. ¿Qué número usa?", "Of course. What size do you wear?"],
    ["Clienta", "El treinta y ocho.", "Thirty-eight."],
    ["Vendedor", "Tenemos estos. Cuestan sesenta euros.", "We have these. They cost sixty euros."],
    ["Clienta", "Son bonitos, pero me quedan pequeños.", "They're nice, but they're too small for me."],
    ["Vendedor", "No hay problema. Aquí tiene el treinta y nueve.", "No problem. Here's a thirty-nine."],
    ["Clienta", "¡Perfecto! Me los llevo.", "Perfect! I'll take them."],
  ], [
    [0, "What colour shoes does she want?", ["Brown", "Black", "White"], 1],
    [4, "What's wrong with the first pair?", ["They're too small", "They're too expensive", "They're ugly"], 0],
    [6, "What does she do in the end?", ["She leaves", "She buys them", "She orders online"], 1],
  ]),
  S("llueve", "Rain on Saturday", "🌧️", 2, [
    ["Marcos", "¿Quieres ir al parque hoy?", "Do you want to go to the park today?"],
    ["Julia", "No puedo. Está lloviendo mucho.", "I can't. It's raining a lot."],
    ["Marcos", "Es verdad. ¿Vamos al cine?", "That's true. Shall we go to the cinema?"],
    ["Julia", "Buena idea. ¿A qué hora empieza la película?", "Good idea. What time does the film start?"],
    ["Marcos", "A las cinco y media.", "At half past five."],
    ["Julia", "Vale. ¡Y no olvides tu paraguas!", "Okay. And don't forget your umbrella!"],
  ], [
    [1, "Why can't they go to the park?", ["It's raining", "It's closed", "Julia is tired"], 0],
    [4, "What time does the film start?", ["Five o'clock", "Half past five", "Half past six"], 1],
    [5, "What must Marcos bring?", ["The tickets", "An umbrella", "Some food"], 1],
  ]),
  S("vecino-ruido", "The noisy neighbour", "🎺", 2, [
    ["Carmen", "Hola, soy tu vecina del segundo piso.", "Hi, I'm your neighbour from the second floor."],
    ["Hugo", "¡Mucho gusto! Soy Hugo.", "Nice to meet you! I'm Hugo."],
    ["Carmen", "Hugo, ¿tocas la trompeta por la noche?", "Hugo, do you play the trumpet at night?"],
    ["Hugo", "Sí, toco todos los días a las once.", "Yes, I play every day at eleven."],
    ["Carmen", "Es que mi bebé duerme a esa hora.", "The thing is, my baby sleeps at that time."],
    ["Hugo", "¡Ay, perdón! Desde hoy toco por la tarde.", "Oh, sorry! From today I'll play in the afternoon."],
  ], [
    [0, "Where does Carmen live?", ["Next door", "On the second floor", "On the fifth floor"], 1],
    [3, "When does Hugo play?", ["At eleven at night", "In the morning", "At weekends"], 0],
    [5, "What will Hugo do now?", ["Stop playing", "Play in the afternoon", "Move house"], 1],
  ]),
  // Level 3 · A2
  S("tren-perdido", "The missed train", "🚆", 3, [
    ["Nora", "¿Por qué llegaste tan tarde?", "Why did you arrive so late?"],
    ["Iván", "Perdí el tren de las ocho.", "I missed the eight o'clock train."],
    ["Nora", "¿Otra vez? ¿Qué pasó?", "Again? What happened?"],
    ["Iván", "Dejé el boleto en casa y tuve que volver.", "I left the ticket at home and had to go back."],
    ["Nora", "¿Y cómo viniste?", "And how did you come?"],
    ["Iván", "Tomé un taxi. Pagué cuarenta euros.", "I took a taxi. I paid forty euros."],
    ["Nora", "¡Con ese dinero compras cuatro boletos!", "With that money you could buy four tickets!"],
  ], [
    [1, "What did Iván miss?", ["The bus", "The train", "The meeting"], 1],
    [3, "What did he leave at home?", ["His ticket", "His phone", "His keys"], 0],
    [5, "How much did the taxi cost?", ["Four euros", "Fourteen euros", "Forty euros"], 2],
  ]),
  S("primer-dia", "First day at work", "💼", 3, [
    ["Jefa", "Bienvenido, Óscar. ¿Encontraste bien la oficina?", "Welcome, Óscar. Did you find the office all right?"],
    ["Óscar", "Sí, pero subí al piso equivocado.", "Yes, but I went up to the wrong floor."],
    ["Jefa", "¿Y con quién hablaste?", "And who did you talk to?"],
    ["Óscar", "Con un señor muy simpático. Me dio un café.", "To a very nice man. He gave me a coffee."],
    ["Jefa", "¿Alto y con barba blanca?", "Tall, with a white beard?"],
    ["Óscar", "Sí. Le dije que el café estaba malo.", "Yes. I told him the coffee was bad."],
    ["Jefa", "Óscar, ese señor es el director.", "Óscar, that man is the director."],
  ], [
    [1, "What went wrong?", ["He was late", "He went to the wrong floor", "He lost his bag"], 1],
    [3, "What did the man give him?", ["A coffee", "A key", "A book"], 0],
    [6, "Who was the man?", ["A client", "The cook", "The director"], 2],
  ]),
  // Level 4 · A2+
  S("mudanza", "Moving house", "📦", 4, [
    ["Laura", "¿Te acuerdas de nuestra primera casa?", "Do you remember our first house?"],
    ["Beto", "Claro. Era muy pequeña y siempre hacía frío.", "Of course. It was very small and it was always cold."],
    ["Laura", "Pero desde la ventana se veía el mar.", "But you could see the sea from the window."],
    ["Beto", "Y el vecino cantaba ópera en la ducha.", "And the neighbour used to sing opera in the shower."],
    ["Laura", "¡Es verdad! Mientras cocinábamos, él cantaba.", "That's true! While we were cooking, he was singing."],
    ["Beto", "Esta casa es más grande, pero demasiado tranquila.", "This house is bigger, but too quiet."],
    ["Laura", "Entonces tendrás que cantar tú.", "Then you'll have to sing."],
  ], [
    [1, "What was the first house like?", ["Big and warm", "Small and cold", "New and quiet"], 1],
    [2, "What could they see from the window?", ["The sea", "The mountains", "A park"], 0],
    [5, "What's the problem with the new house?", ["It's too small", "It's too quiet", "It's too cold"], 1],
  ]),
  S("gimnasio", "The gym plan", "🏋️", 4, [
    ["Entrenadora", "¿Cuántas veces vienes a la semana?", "How many times a week do you come?"],
    ["Raúl", "Antes venía tres veces, pero ahora vengo una.", "I used to come three times, but now I come once."],
    ["Entrenadora", "Tienes que dormir más y comer mejor.", "You have to sleep more and eat better."],
    ["Raúl", "¿Puedo comer pizza los viernes?", "Can I eat pizza on Fridays?"],
    ["Entrenadora", "Sí, pero solo una. No comas tres.", "Yes, but only one. Don't eat three."],
    ["Raúl", "¿Cómo sabes que como tres?", "How do you know I eat three?"],
    ["Entrenadora", "Porque trabajo en la pizzería los viernes.", "Because I work at the pizzeria on Fridays."],
  ], [
    [1, "How often does Raúl come now?", ["Once a week", "Three times a week", "Every day"], 0],
    [2, "What does the trainer tell him to do?", ["Run more", "Sleep more and eat better", "Drink water"], 1],
    [6, "How does she know about the pizzas?", ["A friend told her", "She works there", "He told her"], 1],
  ]),
  S("perro-parque", "The dog at the park", "🐕", 4, [
    ["Policía", "Perdone, ¿es suyo este perro?", "Excuse me, is this dog yours?"],
    ["Emilio", "Sí, se llama Rayo. ¿Qué ha hecho?", "Yes, his name is Rayo. What has he done?"],
    ["Policía", "Estaba nadando en la fuente.", "He was swimming in the fountain."],
    ["Emilio", "Lo siento. Cuando hace calor, no me escucha.", "I'm sorry. When it's hot, he doesn't listen to me."],
    ["Policía", "Además, se comió el bocadillo de un turista.", "Besides, he ate a tourist's sandwich."],
    ["Emilio", "¡Rayo! ¿De qué era el bocadillo?", "Rayo! What kind of sandwich was it?"],
    ["Policía", "De jamón. Y ahora mire: quiere el mío.", "Ham. And now look: he wants mine."],
  ], [
    [2, "What was the dog doing?", ["Sleeping", "Swimming in the fountain", "Chasing cats"], 1],
    [4, "What did the dog eat?", ["A tourist's sandwich", "An ice cream", "The flowers"], 0],
    [6, "What does the dog want now?", ["Water", "To go home", "The police officer's sandwich"], 2],
  ]),
  // Level 5 · B1
  S("ciudad-campo", "City or countryside?", "🌾", 5, [
    ["Teresa", "He decidido dejar la ciudad.", "I've decided to leave the city."],
    ["Bruno", "¿En serio? ¿Adónde piensas ir?", "Really? Where are you thinking of going?"],
    ["Teresa", "A un pueblo con cien habitantes. Quiero que mis hijos crezcan cerca de la naturaleza.", "To a village of a hundred people. I want my children to grow up close to nature."],
    ["Bruno", "Es importante que haya buena conexión, si trabajas desde casa.", "It's important that there's a good connection, if you work from home."],
    ["Teresa", "Ya lo he pensado. La biblioteca tiene internet.", "I've already thought of that. The library has internet."],
    ["Bruno", "Te echaré de menos.", "I'll miss you."],
    ["Teresa", "Cuando vengas a visitarnos, te enseñaré a ordeñar una vaca.", "When you come to visit us, I'll teach you to milk a cow."],
  ], [
    [2, "Why does Teresa want to move?", ["For her children to grow up near nature", "For a better job", "To save money"], 0],
    [4, "Where will she get internet?", ["At home", "At the library", "At a café"], 1],
    [6, "What will she teach Bruno?", ["To cook", "To ride a horse", "To milk a cow"], 2],
  ]),
  S("telefono-olvidado", "A day without a phone", "📵", 5, [
    ["Irene", "Hoy he pasado todo el día sin teléfono.", "Today I've spent the whole day without a phone."],
    ["Gabriel", "¿Lo has perdido?", "Have you lost it?"],
    ["Irene", "No, lo olvidé en casa. Al principio estaba nerviosa.", "No, I forgot it at home. At first I was nervous."],
    ["Gabriel", "Yo no podría vivir sin el mío.", "I couldn't live without mine."],
    ["Irene", "Pues he leído un libro y he hablado con una desconocida en el tren.", "Well, I've read a book and talked to a stranger on the train."],
    ["Gabriel", "¿Y no te aburriste?", "And didn't you get bored?"],
    ["Irene", "Para nada. Mañana lo dejaré en casa a propósito.", "Not at all. Tomorrow I'll leave it at home on purpose."],
  ], [
    [2, "Where was the phone?", ["At home", "On the train", "At work"], 0],
    [4, "Who did Irene talk to?", ["Her boss", "A stranger", "An old friend"], 1],
    [6, "What will she do tomorrow?", ["Buy a new phone", "Leave the phone at home on purpose", "Take two phones"], 1],
  ]),
  // Level 6 · B1+/B2
  S("herencia", "The strange inheritance", "🗝️", 6, [
    ["Abogada", "Su tío le ha dejado una casa, con una condición.", "Your uncle has left you a house, on one condition."],
    ["Martín", "Ojalá no sea nada complicado.", "I hope it's nothing complicated."],
    ["Abogada", "Quería que usted cuidara de su loro.", "He wanted you to look after his parrot."],
    ["Martín", "Si hubiera sabido que tenía un loro, lo habría visitado más.", "If I had known he had a parrot, I would have visited him more."],
    ["Abogada", "El loro habla mucho. Dicen que sabe dónde está el dinero.", "The parrot talks a lot. They say it knows where the money is."],
    ["Martín", "¿Y qué dice?", "And what does it say?"],
    ["Abogada", "Que se lo contará cuando le dé galletas.", "That it will tell you when you give it biscuits."],
  ], [
    [2, "What is the condition?", ["To sell the house", "To look after a parrot", "To live there a year"], 1],
    [4, "What does the parrot know?", ["Where the money is", "Who the lawyer is", "How to sing"], 0],
    [6, "What does the parrot want?", ["A bigger cage", "Freedom", "Biscuits"], 2],
  ]),
  S("carta-futuro", "A letter to the future", "✉️", 6, [
    ["Profesor", "Quiero que escribáis una carta para vosotros mismos, dentro de veinte años.", "I want you to write a letter to yourselves, twenty years from now."],
    ["Alba", "¿Y si para entonces ya no existe el correo?", "And what if the post doesn't exist any more by then?"],
    ["Profesor", "Aunque no exista, las palabras seguirán ahí.", "Even if it doesn't exist, the words will still be there."],
    ["Alba", "Yo me preguntaría si cumplí mis sueños.", "I would ask myself if I fulfilled my dreams."],
    ["Profesor", "Yo escribí la mía a los quince años.", "I wrote mine when I was fifteen."],
    ["Alba", "¿Y qué decía?", "And what did it say?"],
    ["Profesor", "«Espero que no seas profesor». Me reí muchísimo.", "'I hope you aren't a teacher.' I laughed so much."],
  ], [
    [0, "When will they read the letter?", ["Next year", "In twenty years", "Tomorrow"], 1],
    [4, "How old was the teacher when he wrote his?", ["Five", "Fifteen", "Twenty"], 1],
    [6, "What did his letter hope?", ["That he wasn't a teacher", "That he was rich", "That he was happy"], 0],
  ]),
];
