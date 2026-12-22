/**
 * Scenes for Conversation Quest: the other person says something, the learner picks the reply that fits.
 * The first reply is the right one (the game shuffles them); `why` explains it after a miss. Wrong replies are correct
 * Spanish that just doesn't fit, so nobody learns a mistake.
 */
export type QuestReply = { es: string; en: string };
export type QuestStep = { es: string; en: string; replies: QuestReply[]; why: string };
export type QuestScene = { id: string; emoji: string; title: string; who: string; steps: QuestStep[] };

type Pair = [es: string, en: string];
const step = ([es, en]: Pair, replies: [right: Pair, wrong: Pair, wrong: Pair], why: string): QuestStep => ({
  es,
  en,
  replies: replies.map(([replyEs, replyEn]) => ({ es: replyEs, en: replyEn })),
  why,
});

export const QUEST_SCENES: QuestScene[] = [
  {
    id: "cafe",
    emoji: "☕",
    title: "Breakfast at the café",
    who: "Waiter",
    steps: [
      step(["¡Buenos días! ¿Qué quiere tomar?", "Good morning! What would you like to drink?"], [
        ["Un café con leche, por favor.", "A coffee with milk, please."],
        ["Son las diez de la mañana.", "It's ten in the morning."],
        ["Me llamo Ana, mucho gusto.", "My name is Ana, nice to meet you."],
      ], "«Tomar» is to drink here, so answer with a drink."),
      step(["¿Grande o pequeño?", "Large or small?"], [
        ["Pequeño, gracias.", "Small, thanks."],
        ["Sí, claro.", "Yes, of course."],
        ["Está cerrado.", "It's closed."],
      ], "It's a choice between two, so «sí» doesn't answer it."),
      step(["¿Algo para comer?", "Anything to eat?"], [
        ["Sí, un pan con queso.", "Yes, bread with cheese."],
        ["Sí, un vaso de agua.", "Yes, a glass of water."],
        ["No, no soy de aquí.", "No, I'm not from here."],
      ], "«Comer» is to eat. Water is something to drink."),
      step(["Lo siento, no hay queso. Hay jamón.", "Sorry, there's no cheese. There's ham."], [
        ["Está bien, con jamón entonces.", "That's fine, with ham then."],
        ["Muy bien, con queso.", "Very good, with cheese."],
        ["El jamón está cansado.", "The ham is tired."],
      ], "«No hay queso» = there is no cheese left."),
      step(["¿Es para llevar?", "Is it to take away?"], [
        ["No, es para tomar aquí.", "No, it's to have here."],
        ["No, no llevo sombrero.", "No, I'm not wearing a hat."],
        ["Sí, llego mañana.", "Yes, I arrive tomorrow."],
      ], "«Para llevar» means to take away. «Llevar» can also mean to wear, but not here."),
      step(["Son cuatro euros con cincuenta.", "That's four euros fifty."], [
        ["¿Puedo pagar con tarjeta?", "Can I pay by card?"],
        ["Tengo cuatro hermanos.", "I have four brothers and sisters."],
        ["Son las cuatro y media.", "It's half past four."],
      ], "«Son … euros» is the price, so now you pay."),
    ],
  },
  {
    id: "taxi",
    emoji: "🚕",
    title: "Taxi to the station",
    who: "Driver",
    steps: [
      step(["Buenas tardes. ¿Adónde va?", "Good afternoon. Where are you going?"], [
        ["A la estación de tren, por favor.", "To the train station, please."],
        ["Vengo del hotel.", "I'm coming from the hotel."],
        ["Voy muy bien, gracias.", "I'm doing very well, thanks."],
      ], "«¿Adónde?» asks where to. «Vengo de» says where from."),
      step(["¿A qué hora sale su tren?", "What time does your train leave?"], [
        ["Sale a las seis.", "It leaves at six."],
        ["Sale del andén seis.", "It leaves from platform six."],
        ["Son seis personas.", "There are six people."],
      ], "«¿A qué hora?» needs a time: «a las…»."),
      step(["Hay mucho tráfico hoy.", "There's a lot of traffic today."], [
        ["¿Hay otro camino más rápido?", "Is there another, faster way?"],
        ["Sí, me gusta el tráfico.", "Yes, I like the traffic."],
        ["¿Cuánto cuesta el tren?", "How much is the train?"],
      ], "You're in a hurry, so ask for a faster way."),
      step(["Podemos ir por la playa. Son diez minutos.", "We can go along the beach. It's ten minutes."], [
        ["Perfecto, vamos por la playa.", "Perfect, let's go along the beach."],
        ["No, no sé nadar.", "No, I can't swim."],
        ["Diez euros es muy caro.", "Ten euros is very expensive."],
      ], "«Son diez minutos» is how long it takes, not the price."),
      step(["¿Lleva maletas?", "Do you have any suitcases?"], [
        ["Sí, dos maletas en el maletero.", "Yes, two suitcases in the boot."],
        ["Sí, dos boletos de tren.", "Yes, two train tickets."],
        ["No, no es mi maestra.", "No, she isn't my teacher."],
      ], "«Maletas» are suitcases. «Boletos» are tickets."),
      step(["Ya llegamos. Son doce euros.", "Here we are. That's twelve euros."], [
        ["Aquí tiene. Quédese con el cambio.", "Here you are. Keep the change."],
        ["Mucho gusto, soy doce.", "Nice to meet you, I'm twelve."],
        ["¿Me trae la carta, por favor?", "Could you bring me the menu, please?"],
      ], "Pay the driver. «Quédese con el cambio» leaves a tip."),
    ],
  },
  {
    id: "doctor",
    emoji: "🩺",
    title: "At the doctor's",
    who: "Doctor",
    steps: [
      step(["Hola, pase. ¿Qué le pasa?", "Hello, come in. What's the matter?"], [
        ["Me duele la garganta.", "My throat hurts."],
        ["Paso por la puerta.", "I go through the door."],
        ["No pasa nadie.", "Nobody is coming past."],
      ], "«¿Qué le pasa?» = what's wrong? Say what hurts: «me duele…»."),
      step(["¿Desde cuándo?", "Since when?"], [
        ["Desde el lunes.", "Since Monday."],
        ["Hasta el lunes.", "Until Monday."],
        ["Desde mi casa.", "From my house."],
      ], "«Desde cuándo» asks when it started: «desde» + a day."),
      step(["¿Tiene fiebre?", "Do you have a fever?"], [
        ["Sí, anoche tuve treinta y nueve.", "Yes, last night I had thirty-nine (degrees)."],
        ["Sí, tengo treinta y nueve años.", "Yes, I'm thirty-nine years old."],
        ["No, tengo hambre.", "No, I'm hungry."],
      ], "A fever is measured in degrees. «Tengo … años» is your age."),
      step(["¿Es alérgico a algún medicamento?", "Are you allergic to any medicine?"], [
        ["Sí, a la penicilina.", "Yes, to penicillin."],
        ["Sí, a las ocho.", "Yes, at eight."],
        ["Sí, a mi hermana.", "Yes, my sister."],
      ], "Name the medicine: «a la…»."),
      step(["Tome esta pastilla cada ocho horas.", "Take this pill every eight hours."], [
        ["¿Antes o después de comer?", "Before or after eating?"],
        ["¿Ocho pastillas cada hora?", "Eight pills every hour?"],
        ["No, no tengo reloj.", "No, I don't have a watch."],
      ], "«Cada ocho horas» = one every eight hours. Asking about food is a good question."),
      step(["Después de comer. Y descanse mucho.", "After eating. And rest a lot."], [
        ["De acuerdo. Muchas gracias, doctora.", "All right. Thank you very much, doctor."],
        ["Sí, voy a correr diez kilómetros.", "Yes, I'm going to run ten kilometres."],
        ["Que aproveche.", "Enjoy your meal."],
      ], "«Descanse» = rest. Running isn't resting!"),
    ],
  },
  {
    id: "hotel",
    emoji: "🏨",
    title: "Checking in",
    who: "Receptionist",
    steps: [
      step(["Bienvenido. ¿Tiene una reserva?", "Welcome. Do you have a reservation?"], [
        ["Sí, a nombre de García.", "Yes, under the name García."],
        ["Sí, a la derecha.", "Yes, on the right."],
        ["No, gracias, ya comí.", "No thanks, I've already eaten."],
      ], "«A nombre de» gives the name on the reservation."),
      step(["¿Cuántas noches se queda?", "How many nights are you staying?"], [
        ["Tres noches.", "Three nights."],
        ["Buenas noches.", "Good night."],
        ["A las tres.", "At three."],
      ], "«¿Cuántas?» asks how many, so answer with a number."),
      step(["¿Me permite su pasaporte?", "May I have your passport?"], [
        ["Claro, aquí tiene.", "Of course, here you are."],
        ["Claro, aquí está la llave.", "Of course, here's the key."],
        ["Paso, gracias.", "I'll pass, thanks."],
      ], "«Aquí tiene» is what you say when you hand something over."),
      step(["Su habitación está en el quinto piso.", "Your room is on the fifth floor."], [
        ["¿Hay ascensor?", "Is there a lift?"],
        ["¿Hay cinco camas?", "Are there five beds?"],
        ["¿A qué hora sale el avión?", "What time does the plane leave?"],
      ], "«Quinto piso» = fifth floor. That's a lot of stairs!"),
      step(["Sí, al fondo del pasillo.", "Yes, at the end of the corridor."], [
        ["Gracias. ¿Y a qué hora es el desayuno?", "Thanks. And what time is breakfast?"],
        ["Gracias. ¿Dónde está el ascensor?", "Thanks. Where's the lift?"],
        ["No me gusta el fondo.", "I don't like the bottom."],
      ], "They've just told you where the lift is: «al fondo del pasillo»."),
      step(["De siete a diez. ¿Necesita algo más?", "From seven to ten. Do you need anything else?"], [
        ["Sí, la contraseña del wifi, por favor.", "Yes, the wifi password, please."],
        ["Sí, son las siete.", "Yes, it's seven o'clock."],
        ["No, no soy más alto.", "No, I'm not taller."],
      ], "«¿Algo más?» = anything else? Ask for what you need."),
    ],
  },
  {
    id: "market",
    emoji: "🍅",
    title: "Shopping at the market",
    who: "Seller",
    steps: [
      step(["¡Hola! ¿Qué le pongo?", "Hi! What can I get you?"], [
        ["Un kilo de tomates, por favor.", "A kilo of tomatoes, please."],
        ["Me pongo la chaqueta.", "I'm putting my jacket on."],
        ["Pongo la mesa.", "I'm setting the table."],
      ], "At a market «¿qué le pongo?» means what can I get you?"),
      step(["¿Maduros o verdes?", "Ripe or green?"], [
        ["Maduros, son para hoy.", "Ripe, they're for today."],
        ["Azules, por favor.", "Blue, please."],
        ["Verdes, son para comer ahora.", "Green, they're to eat right now."],
      ], "«Maduro» = ripe. Green tomatoes need a few more days."),
      step(["Aquí tiene. ¿Algo más?", "Here you are. Anything else?"], [
        ["¿A cuánto están las naranjas?", "How much are the oranges?"],
        ["¿Cuántos años tienen las naranjas?", "How old are the oranges?"],
        ["¿Dónde viven las naranjas?", "Where do the oranges live?"],
      ], "«¿A cuánto están?» asks today's price."),
      step(["A dos euros el kilo.", "Two euros a kilo."], [
        ["Entonces deme dos kilos.", "Then give me two kilos."],
        ["Entonces son dos hermanas.", "Then they're two sisters."],
        ["Entonces vuelvo ayer.", "Then I'll come back yesterday."],
      ], "Good price! «Deme» = give me."),
      step(["¿Quiere una bolsa?", "Do you want a bag?"], [
        ["No, gracias, traigo la mía.", "No thanks, I've brought my own."],
        ["No, gracias, no fumo.", "No thanks, I don't smoke."],
        ["Sí, quiero un kilo de bolsas.", "Yes, I want a kilo of bags."],
      ], "«Traigo la mía» = I've brought mine."),
      step(["En total son siete euros.", "That's seven euros in total."], [
        ["Tenga, diez euros.", "Here you are, ten euros."],
        ["Tengo siete años.", "I'm seven years old."],
        ["Hoy es siete de mayo.", "Today is the seventh of May."],
      ], "«Son siete euros» is the total. «Tenga» = here you are."),
    ],
  },
];
