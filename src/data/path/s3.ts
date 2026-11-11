import { L, type SectionData } from "./build.ts";

export const S3: SectionData = {
  title: "Viajero",
  cefr: "A2",
  blurb: "Travel with confidence and start talking about the past.",
  units: [
    {
      title: "Travel",
      lessons: [
        L("aeropuerto", "At the airport", "✈️", [["¿Dónde está la puerta de embarque?", "Where is the boarding gate?"], ["Mi vuelo está retrasado", "My flight is delayed"], ["Aquí está mi pasaporte", "Here is my passport"], ["Tengo una maleta", "I have one suitcase"], ["¿A qué hora embarcamos?", "What time do we board?"], ["Perdí mi vuelo", "I missed my flight"]]),
        L("hotel", "At the hotel", "🏨", [["Tengo una reservación", "I have a reservation"], ["Una habitación doble", "A double room"], ["¿El desayuno está incluido?", "Is breakfast included?"], ["¿A qué hora es la salida?", "What time is checkout?"], ["La llave no funciona", "The key doesn't work"], ["¿Hay wifi en la habitación?", "Is there wifi in the room?"]]),
        L("problemas", "Travel problems", "😵", [["Perdí mi maleta", "I lost my suitcase"], ["Me robaron la cartera", "My wallet was stolen"], ["No hay agua caliente", "There's no hot water"], ["¿Dónde está la embajada?", "Where is the embassy?"], ["Necesito llamar a la policía", "I need to call the police"], ["El aire acondicionado no funciona", "The air conditioning doesn't work"]]),
        L("turismo", "Sightseeing", "📸", [["¿Qué hay que ver aquí?", "What is there to see here?"], ["¿Cuánto cuesta la entrada?", "How much is the entrance fee?"], ["¿Puede tomarnos una foto?", "Can you take a photo of us?"], ["Quiero visitar las pirámides", "I want to visit the pyramids"], ["¿A qué hora cierra el museo?", "What time does the museum close?"], ["Es un lugar hermoso", "It's a beautiful place"]]),
      ],
    },
    {
      title: "Yesterday",
      lessons: [
        L("pasado1", "Past: -ar verbs", "⏪", [["Ayer trabajé mucho", "Yesterday I worked a lot"], ["Hablé con mi madre", "I spoke with my mother"], ["Compré pan", "I bought bread"], ["¿Estudiaste anoche?", "Did you study last night?"], ["Ella cocinó la cena", "She cooked dinner"], ["Caminamos por el parque", "We walked through the park"]]),
        L("pasado2", "Past: -er and -ir verbs", "🍴", [["Comí tacos", "I ate tacos"], ["Bebí demasiado café", "I drank too much coffee"], ["Viví en España dos años", "I lived in Spain for two years"], ["¿Saliste anoche?", "Did you go out last night?"], ["Él escribió un mensaje", "He wrote a message"], ["Aprendimos mucho", "We learned a lot"]]),
        L("marcadores", "Time in the past", "🕰️", [["anoche", "last night"], ["la semana pasada", "last week"], ["hace dos días", "two days ago"], ["el año pasado", "last year"], ["Llegué hace una hora", "I arrived an hour ago"], ["Nos conocimos el mes pasado", "We met last month"]]),
        L("findesemana", "My weekend", "🛋️", [["El sábado descansé", "On Saturday I rested"], ["Visité a mis abuelos", "I visited my grandparents"], ["Vimos una película", "We watched a movie"], ["Me levanté tarde", "I got up late"], ["Cené con amigos", "I had dinner with friends"], ["¿Qué hiciste el domingo?", "What did you do on Sunday?"]]),
      ],
    },
    {
      title: "Irregular past",
      lessons: [
        L("fui", "I went / I was", "🚶", [["Fui al mercado", "I went to the market"], ["¿Adónde fuiste?", "Where did you go?"], ["Fue un día increíble", "It was an incredible day"], ["Fuimos a la playa", "We went to the beach"], ["Ellos fueron a la fiesta", "They went to the party"], ["La película fue aburrida", "The movie was boring"]]),
        L("hice", "I did / I made", "🔨", [["Hice la tarea", "I did the homework"], ["¿Qué hiciste ayer?", "What did you do yesterday?"], ["Hizo mucho calor", "It was very hot"], ["Hicimos un pastel", "We made a cake"], ["No hice nada", "I did nothing"], ["Hicieron mucho ruido", "They made a lot of noise"]]),
        L("tuve", "I had / I was (there)", "📌", [["Tuve un problema", "I had a problem"], ["Estuve en casa todo el día", "I was at home all day"], ["No pude dormir", "I couldn't sleep"], ["Tuvimos suerte", "We were lucky"], ["¿Dónde estuviste?", "Where were you?"], ["Tuve que trabajar", "I had to work"]]),
        L("dije", "I said / I saw", "🗣️", [["Le dije la verdad", "I told him the truth"], ["¿Qué dijiste?", "What did you say?"], ["Vi a tu hermano", "I saw your brother"], ["Me dio un regalo", "He/She gave me a gift"], ["Vine en autobús", "I came by bus"], ["No vi el mensaje", "I didn't see the message"]]),
      ],
    },
    {
      title: "Work & study",
      lessons: [
        L("oficina", "At the office", "🖥️", [["Tengo una reunión a las diez", "I have a meeting at ten"], ["Mi jefe es exigente", "My boss is demanding"], ["Estoy muy ocupado", "I'm very busy"], ["Trabajo desde casa", "I work from home"], ["Termino a las seis", "I finish at six"], ["Necesito unas vacaciones", "I need a vacation"]]),
        L("escuela", "School", "🏫", [["Tengo un examen mañana", "I have an exam tomorrow"], ["No hice la tarea de español", "I didn't do the Spanish homework"], ["La clase empieza a las nueve", "Class starts at nine"], ["Estudio en la universidad", "I study at university"], ["¿Cuál es tu materia favorita?", "What's your favorite subject?"], ["Aprobé el examen", "I passed the exam"]]),
        L("horario", "Schedules", "🗒️", [["Trabajo de lunes a viernes", "I work Monday to Friday"], ["Tengo el día libre", "I have the day off"], ["Empiezo temprano", "I start early"], ["Salgo del trabajo a las cinco", "I leave work at five"], ["¿Estás libre el jueves?", "Are you free on Thursday?"], ["Siempre llego a tiempo", "I always arrive on time"]]),
        L("habilidades", "What I can do", "💪", [["Sé cocinar", "I know how to cook"], ["Puedo ayudarte", "I can help you"], ["No sé nadar", "I can't swim"], ["Hablo un poco de español", "I speak a little Spanish"], ["¿Sabes manejar?", "Do you know how to drive?"], ["Puedo hacerlo solo", "I can do it alone"]]),
      ],
    },
    {
      title: "Me, myself",
      lessons: [
        L("reflexivos", "Morning routine", "⏰", [["Me despierto a las seis", "I wake up at six"], ["Me ducho por la mañana", "I shower in the morning"], ["Me visto rápido", "I get dressed quickly"], ["Me acuesto a las once", "I go to bed at eleven"], ["Se levanta temprano", "He/She gets up early"], ["Nos vemos mañana", "See you tomorrow"]]),
        L("arreglarse", "Getting ready", "🪥", [["Me cepillo los dientes", "I brush my teeth"], ["Me peino", "I comb my hair"], ["Se maquilla en el coche", "She does her makeup in the car"], ["Me pongo los zapatos", "I put on my shoes"], ["Me quito la chaqueta", "I take off my jacket"], ["Ya estoy listo", "I'm ready now"]]),
        L("estados", "Moods", "🎭", [["Me siento mejor", "I feel better"], ["Estoy aburrido", "I'm bored"], ["Me preocupo demasiado", "I worry too much"], ["Se enoja fácilmente", "He/She gets angry easily"], ["Estoy emocionado por el viaje", "I'm excited about the trip"], ["Me divierto mucho contigo", "I have a lot of fun with you"]]),
        L("comparar", "Comparing", "⚖️", [["Es más grande que mi casa", "It's bigger than my house"], ["Soy menos alto que tú", "I'm less tall than you"], ["Es tan caro como el otro", "It's as expensive as the other one"], ["Este es el mejor", "This one is the best"], ["Es la peor película", "It's the worst movie"], ["Tengo más tiempo que antes", "I have more time than before"]]),
      ],
    },
    {
      title: "Phone & tech",
      lessons: [
        L("llamadas", "Phone calls", "📞", [["¿Bueno? ¿Quién habla?", "Hello? Who's speaking?"], ["¿Puedo hablar con María?", "Can I speak with María?"], ["Te llamo más tarde", "I'll call you later"], ["No te escucho bien", "I can't hear you well"], ["Se cortó la llamada", "The call dropped"], ["¿Puede dejarle un mensaje?", "Can you leave him/her a message?"]]),
        L("mensajes", "Texting", "💬", [["Te mando un mensaje", "I'll send you a message"], ["¿Cuál es tu número?", "What's your number?"], ["Mándame la ubicación", "Send me the location"], ["No tengo batería", "I have no battery"], ["Ya te respondí", "I already answered you"], ["Te envío una foto", "I'll send you a photo"]]),
        L("internet", "Online", "🌐", [["¿Cuál es la contraseña del wifi?", "What's the wifi password?"], ["No hay señal", "There's no signal"], ["El internet está lento", "The internet is slow"], ["Lo busqué en internet", "I looked it up online"], ["Olvidé mi contraseña", "I forgot my password"], ["Descargué la aplicación", "I downloaded the app"]]),
        L("citas", "Appointments", "📋", [["Quiero hacer una cita", "I want to make an appointment"], ["¿Tiene algo para el martes?", "Do you have anything for Tuesday?"], ["Necesito cambiar mi cita", "I need to change my appointment"], ["¿Puede ser por la tarde?", "Can it be in the afternoon?"], ["Tengo que cancelar", "I have to cancel"], ["Le confirmo mañana", "I'll confirm tomorrow"]]),
      ],
    },
  ],
};
