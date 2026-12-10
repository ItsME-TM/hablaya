/**
 * Talk missions: goals for a scene, so a role-play has something to achieve. Lola reports which goals the
 * learner has reached (the GOALS line in src/lib/talkFormat.ts) and the Talk page ticks them off.
 * Keyed by scenario id (see SCENARIOS in lessons.ts). Each goal has an example line for when they're stuck.
 */

export type MissionGoal = { en: string; hint: string };

export const MISSIONS: Record<string, MissionGoal[]> = {
  meet: [
    { en: "Say your name", hint: "Me llamo…" },
    { en: "Say where you're from", hint: "Soy de…" },
    { en: "Ask Lola a question back", hint: "¿Y tú, de dónde eres?" },
  ],
  cafe: [
    { en: "Order a drink", hint: "Quiero un café con leche, por favor." },
    { en: "Order something to eat", hint: "Y también un pan dulce." },
    { en: "Ask how much it is", hint: "¿Cuánto es?" },
  ],
  restaurant: [
    { en: "Order a drink", hint: "Para tomar, un agua, por favor." },
    { en: "Order a main dish", hint: "Quiero los tacos al pastor." },
    { en: "Ask for a recommendation", hint: "¿Qué me recomienda?" },
    { en: "Ask for the bill", hint: "La cuenta, por favor." },
  ],
  market: [
    { en: "Ask for a fruit and a quantity", hint: "Quiero un kilo de mangos." },
    { en: "Ask the price", hint: "¿Cuánto cuestan?" },
    { en: "Bargain for a better price", hint: "¿Me lo deja más barato?" },
  ],
  clothes: [
    { en: "Say what you're looking for", hint: "Busco una camisa." },
    { en: "Give your size or a colour", hint: "Talla mediana, en azul." },
    { en: "Ask to try it on", hint: "¿Me lo puedo probar?" },
  ],
  directions: [
    { en: "Say where you want to go", hint: "Busco la estación de tren." },
    { en: "Ask if it's far", hint: "¿Está lejos?" },
    { en: "Thank them", hint: "¡Muchas gracias!" },
  ],
  hotel: [
    { en: "Say you have a reservation and give your name", hint: "Tengo una reservación a nombre de…" },
    { en: "Say how many nights", hint: "Tres noches." },
    { en: "Ask about breakfast or the wifi", hint: "¿A qué hora es el desayuno?" },
  ],
  airport: [
    { en: "Say where you're flying to", hint: "Viajo a Cancún." },
    { en: "Answer about your luggage", hint: "Tengo una maleta." },
    { en: "Ask for the gate or boarding time", hint: "¿Cuál es la puerta?" },
  ],
  taxi: [
    { en: "Give your destination", hint: "Al centro, por favor." },
    { en: "Ask how long it takes", hint: "¿Cuánto tiempo tarda?" },
    { en: "Ask the fare", hint: "¿Cuánto le debo?" },
  ],
  tickets: [
    { en: "Say where and when you want to go", hint: "Un boleto a Puebla para mañana." },
    { en: "Say one-way or round trip", hint: "De ida y vuelta." },
    { en: "Ask the price", hint: "¿Cuánto cuesta?" },
  ],
  plans: [
    { en: "Suggest an activity", hint: "¿Vamos al cine?" },
    { en: "Agree on a day and time", hint: "El sábado a las seis." },
    { en: "Agree where to meet", hint: "Nos vemos en el parque." },
  ],
  doctor: [
    { en: "Say what hurts", hint: "Me duele la cabeza." },
    { en: "Say how long you've felt this way", hint: "Desde hace dos días." },
    { en: "Ask what you should do", hint: "¿Qué debo hacer?" },
  ],
  pharmacy: [
    { en: "Describe your symptoms", hint: "Tengo tos y fiebre." },
    { en: "Ask for something for it", hint: "¿Tiene algo para el resfriado?" },
    { en: "Ask how often to take it", hint: "¿Cada cuántas horas lo tomo?" },
  ],
  phone: [
    { en: "Ask for an appointment", hint: "Quiero hacer una cita." },
    { en: "Agree on a day and time", hint: "¿El jueves a las cuatro?" },
    { en: "Give your name", hint: "Me llamo…" },
  ],
  apartment: [
    { en: "Ask how many rooms there are", hint: "¿Cuántos cuartos tiene?" },
    { en: "Ask the rent", hint: "¿Cuánto es la renta?" },
    { en: "Say when you could move in", hint: "Puedo mudarme el próximo mes." },
  ],
};

export const missionFor = (scenarioId: string | null): MissionGoal[] | null => (scenarioId && MISSIONS[scenarioId]) || null;
