import { L, type SectionData } from "./build.ts";

export const S4: SectionData = {
  title: "Narrador",
  cefr: "A2+",
  blurb: "Tell stories, give instructions and share what you think.",
  units: [
    {
      title: "When I was a kid",
      lessons: [
        L("infancia", "Childhood", "🧒", [["Cuando era niño, vivía en el campo", "When I was a kid, I lived in the countryside"], ["Jugaba con mis primos", "I used to play with my cousins"], ["Mi abuela cocinaba muy bien", "My grandmother cooked very well"], ["Íbamos a la playa cada verano", "We went to the beach every summer"], ["Tenía un perro pequeño", "I had a small dog"], ["Me gustaba dibujar", "I used to like drawing"]]),
        L("solia", "I used to…", "🔁", [["Antes fumaba", "I used to smoke"], ["Solía correr todos los días", "I used to run every day"], ["Antes no me gustaba el café", "I didn't use to like coffee"], ["Siempre llegábamos tarde", "We always arrived late"], ["Trabajaba en un banco", "I used to work at a bank"], ["Veíamos la tele juntos", "We used to watch TV together"]]),
        L("escena", "Setting the scene", "🌆", [["Era un día soleado", "It was a sunny day"], ["Hacía mucho frío", "It was very cold"], ["Había mucha gente", "There were a lot of people"], ["Eran las diez de la noche", "It was ten at night"], ["La casa era muy vieja", "The house was very old"], ["Estaba muy cansado", "I was very tired"]]),
        L("mientras", "Meanwhile…", "⏯️", [["Dormía cuando sonó el teléfono", "I was sleeping when the phone rang"], ["Mientras cocinaba, llegó mi hermano", "While I was cooking, my brother arrived"], ["Llovía cuando salimos", "It was raining when we left"], ["Estaba en casa cuando me llamaste", "I was at home when you called me"], ["Leía mientras ella trabajaba", "I was reading while she worked"], ["Caminaba y de repente te vi", "I was walking and suddenly I saw you"]]),
      ],
    },
    {
      title: "It, him, her",
      lessons: [
        L("lola", "It / them", "👉", [["Lo tengo", "I have it"], ["No la conozco", "I don't know her"], ["Los compré ayer", "I bought them yesterday"], ["¿Lo quieres?", "Do you want it?"], ["La vi en el mercado", "I saw her at the market"], ["No lo sé todavía", "I don't know it yet"]]),
        L("leles", "To him / to her", "🎁", [["Le di las llaves", "I gave him/her the keys"], ["Les escribí un correo", "I wrote them an email"], ["¿Me prestas tu coche?", "Will you lend me your car?"], ["Te digo la verdad", "I'm telling you the truth"], ["Nos trajo flores", "He/She brought us flowers"], ["Le pregunté su nombre", "I asked him/her his/her name"]]),
        L("gustar2", "More than 'like'", "💘", [["Me interesa la historia", "I'm interested in history"], ["Me molesta el ruido", "The noise bothers me"], ["Le encanta viajar", "He/She loves to travel"], ["Nos falta tiempo", "We're short on time"], ["Me duelen los pies", "My feet hurt"], ["¿Te importa si me siento?", "Do you mind if I sit?"]]),
        L("dobles", "Give it to me", "🤲", [["Dámelo", "Give it to me"], ["Te lo explico", "I'll explain it to you"], ["Se lo dije ayer", "I told him/her yesterday"], ["¿Me lo puedes enviar?", "Can you send it to me?"], ["Te la presento", "I'll introduce her to you"], ["No me lo creo", "I don't believe it"]]),
      ],
    },
    {
      title: "Do this!",
      lessons: [
        L("mandatos", "Commands", "☝️", [["Ven aquí", "Come here"], ["Espera un momento", "Wait a moment"], ["Dime la verdad", "Tell me the truth"], ["Habla más alto", "Speak louder"], ["Abre la puerta", "Open the door"], ["Ten cuidado", "Be careful"]]),
        L("nohagas", "Don't!", "🚫", [["No te preocupes", "Don't worry"], ["No toques eso", "Don't touch that"], ["No me digas", "You don't say"], ["No llegues tarde", "Don't be late"], ["No lo olvides", "Don't forget it"], ["No tengas miedo", "Don't be afraid"]]),
        L("indicaciones", "Giving directions", "🚦", [["Siga derecho hasta el semáforo", "Go straight until the traffic light"], ["Doble a la izquierda en la segunda calle", "Turn left at the second street"], ["Pase el puente", "Go past the bridge"], ["Baje en la próxima parada", "Get off at the next stop"], ["Suba por las escaleras", "Go up the stairs"], ["Tome la primera salida", "Take the first exit"]]),
        L("receta", "Recipes", "👩‍🍳", [["Corta la cebolla", "Chop the onion"], ["Añade un poco de sal", "Add a little salt"], ["Mezcla todo bien", "Mix everything well"], ["Hierve el agua", "Boil the water"], ["Fríe los huevos", "Fry the eggs"], ["Déjalo enfriar", "Let it cool"]]),
      ],
    },
    {
      title: "Nature",
      lessons: [
        L("clima2", "Weather in detail", "⛈️", [["Hay una tormenta", "There's a storm"], ["Hace mucho viento", "It's very windy"], ["Está nevando en las montañas", "It's snowing in the mountains"], ["Mañana va a hacer sol", "Tomorrow it's going to be sunny"], ["La temperatura bajó mucho", "The temperature dropped a lot"], ["Hay mucha humedad", "It's very humid"]]),
        L("animales", "Animals", "🐕", [["Tengo un gato negro", "I have a black cat"], ["El perro ladra mucho", "The dog barks a lot"], ["Vimos un caballo blanco", "We saw a white horse"], ["Los pájaros cantan", "The birds sing"], ["Me dan miedo las arañas", "I'm scared of spiders"], ["Hay vacas en el campo", "There are cows in the field"]]),
        L("campo", "Outdoors", "🏞️", [["Vamos a la montaña", "Let's go to the mountain"], ["El río está limpio", "The river is clean"], ["Acampamos cerca del lago", "We camped near the lake"], ["Me encanta el bosque", "I love the forest"], ["Subimos al volcán", "We climbed the volcano"], ["El mar está tranquilo", "The sea is calm"]]),
        L("ambiente", "The environment", "♻️", [["Hay que reciclar", "We have to recycle"], ["No tires basura", "Don't litter"], ["El aire está contaminado", "The air is polluted"], ["Ahorro agua", "I save water"], ["Uso menos plástico", "I use less plastic"], ["Hay que cuidar el planeta", "We have to take care of the planet"]]),
      ],
    },
    {
      title: "Have you ever…?",
      lessons: [
        L("perfecto", "I have done", "✅", [["He comido demasiado", "I've eaten too much"], ["Hemos llegado", "We've arrived"], ["¿Has terminado?", "Have you finished?"], ["Ha llovido toda la semana", "It's rained all week"], ["He perdido mis llaves", "I've lost my keys"], ["Han cerrado la tienda", "They've closed the shop"]]),
        L("experiencias", "Experiences", "🌎", [["¿Has estado en México?", "Have you been to Mexico?"], ["Nunca he probado el mole", "I've never tried mole"], ["He viajado a muchos países", "I've traveled to many countries"], ["¿Alguna vez has visto nieve?", "Have you ever seen snow?"], ["He leído ese libro dos veces", "I've read that book twice"], ["Nunca he montado a caballo", "I've never ridden a horse"]]),
        L("yatodavia", "Already / not yet", "⌛", [["Ya comí", "I already ate"], ["Todavía no he terminado", "I haven't finished yet"], ["¿Ya llegaste?", "Have you arrived yet?"], ["Aún no lo sé", "I still don't know"], ["Ya no vivo allí", "I don't live there anymore"], ["Todavía estoy esperando", "I'm still waiting"]]),
        L("noticias", "Sharing news", "📰", [["¿Sabes qué pasó?", "Do you know what happened?"], ["Me he cambiado de trabajo", "I've changed jobs"], ["Se han casado", "They've gotten married"], ["Hemos comprado una casa", "We've bought a house"], ["¡Qué buena noticia!", "What great news!"], ["No me lo puedo creer", "I can't believe it"]]),
      ],
    },
    {
      title: "What I think",
      lessons: [
        L("opiniones", "Opinions", "💭", [["Creo que tienes razón", "I think you're right"], ["Pienso que es buena idea", "I think it's a good idea"], ["En mi opinión, es muy caro", "In my opinion, it's very expensive"], ["Me parece interesante", "It seems interesting to me"], ["No estoy seguro", "I'm not sure"], ["Depende de la situación", "It depends on the situation"]]),
        L("acuerdo", "Agreeing & disagreeing", "🤝", [["Estoy de acuerdo", "I agree"], ["No estoy de acuerdo contigo", "I don't agree with you"], ["Tienes toda la razón", "You're absolutely right"], ["Puede ser", "Could be"], ["Para nada", "Not at all"], ["Yo también lo creo", "I think so too"]]),
        L("preferencias", "Preferences", "🎚️", [["Prefiero quedarme en casa", "I prefer to stay home"], ["Me da igual", "I don't mind either way"], ["Mejor vamos mañana", "Let's go tomorrow instead"], ["Lo que más me gusta es la comida", "What I like most is the food"], ["Tengo ganas de salir", "I feel like going out"], ["No me apetece cocinar", "I don't feel like cooking"]]),
        L("razones", "Giving reasons", "🧩", [["No fui porque estaba enfermo", "I didn't go because I was sick"], ["Por eso llegué tarde", "That's why I arrived late"], ["Como llovía, nos quedamos", "Since it was raining, we stayed"], ["Lo hice para ayudarte", "I did it to help you"], ["Gracias a ti, lo logré", "Thanks to you, I made it"], ["Así que decidí volver", "So I decided to come back"]]),
      ],
    },
  ],
};
