import { L, type SectionData } from "./build.ts";

export const S2: SectionData = {
  title: "Explorador",
  cefr: "A1+",
  blurb: "Get things done: shop, eat out, find your way and make plans.",
  units: [
    {
      title: "Shopping",
      lessons: [
        L("numeros3", "Numbers to 100", "💯", [["treinta", "thirty"], ["cuarenta y cinco", "forty-five"], ["cincuenta", "fifty"], ["setenta", "seventy"], ["noventa y nueve", "ninety-nine"], ["cien", "one hundred"]]),
        L("precios", "Prices", "🏷️", [["¿Cuánto cuestan estos zapatos?", "How much are these shoes?"], ["Cuesta veinte pesos", "It costs twenty pesos"], ["Es muy caro", "It's very expensive"], ["Es barato", "It's cheap"], ["¿Tiene algo más barato?", "Do you have something cheaper?"], ["Está en oferta", "It's on sale"]]),
        L("tallas", "Sizes & trying on", "👗", [["¿Tiene una talla más grande?", "Do you have a bigger size?"], ["Me queda pequeño", "It's too small for me"], ["¿Puedo probármelo?", "Can I try it on?"], ["Me queda bien", "It fits me well"], ["Busco una camisa blanca", "I'm looking for a white shirt"], ["Solo estoy mirando", "I'm just looking"]]),
        L("pagar", "Paying", "💳", [["¿Puedo pagar con tarjeta?", "Can I pay by card?"], ["Solo efectivo", "Cash only"], ["Me lo llevo", "I'll take it"], ["¿Me da una bolsa?", "Can I have a bag?"], ["Aquí tiene el cambio", "Here is your change"], ["Necesito el recibo", "I need the receipt"]]),
      ],
    },
    {
      title: "At home",
      lessons: [
        L("casa", "Rooms", "🏠", [["la cocina", "the kitchen"], ["el dormitorio", "the bedroom"], ["la sala", "the living room"], ["Mi casa es pequeña", "My house is small"], ["Vivo en un apartamento", "I live in an apartment"], ["El baño está arriba", "The bathroom is upstairs"]]),
        L("muebles", "Furniture", "🛋️", [["la mesa", "the table"], ["la silla", "the chair"], ["la cama", "the bed"], ["El libro está en la mesa", "The book is on the table"], ["Hay una ventana grande", "There is a big window"], ["No hay sillas", "There are no chairs"]]),
        L("tareas", "Chores", "🧹", [["Limpio la casa", "I clean the house"], ["Lavo los platos", "I wash the dishes"], ["Tengo que cocinar", "I have to cook"], ["Saco la basura", "I take out the trash"], ["Hago la cama", "I make the bed"], ["Lavo la ropa los sábados", "I do laundry on Saturdays"]]),
        L("ubicacion", "Where things are", "📍", [["Está debajo de la cama", "It's under the bed"], ["Está al lado de la puerta", "It's next to the door"], ["Está encima de la silla", "It's on top of the chair"], ["Está dentro de la caja", "It's inside the box"], ["Está detrás del sofá", "It's behind the sofa"], ["Está entre la mesa y la pared", "It's between the table and the wall"]]),
      ],
    },
    {
      title: "Around the city",
      lessons: [
        L("lugares", "Places in town", "🏙️", [["el banco", "the bank"], ["la farmacia", "the pharmacy"], ["el supermercado", "the supermarket"], ["Voy al mercado", "I'm going to the market"], ["¿Hay un parque cerca?", "Is there a park nearby?"], ["La estación está en el centro", "The station is downtown"]]),
        L("transporte", "Getting around", "🚌", [["Tomo el autobús", "I take the bus"], ["¿Dónde está la parada?", "Where is the stop?"], ["Voy en metro", "I go by subway"], ["Necesito un taxi", "I need a taxi"], ["Voy a pie", "I go on foot"], ["¿Este autobús va al centro?", "Does this bus go downtown?"]]),
        L("boletos", "Tickets", "🎟️", [["Un boleto, por favor", "One ticket, please"], ["Ida y vuelta", "Round trip"], ["¿A qué hora sale el tren?", "What time does the train leave?"], ["¿Cuánto tarda?", "How long does it take?"], ["El tren llega tarde", "The train is late"], ["¿De qué andén sale?", "Which platform does it leave from?"]]),
        L("perdido", "Lost in town", "🗺️", [["Estoy perdido", "I'm lost"], ["¿Cómo llego al museo?", "How do I get to the museum?"], ["Gire a la derecha en la esquina", "Turn right at the corner"], ["Cruce la calle", "Cross the street"], ["Está a dos cuadras", "It's two blocks away"], ["¿Puede mostrarme en el mapa?", "Can you show me on the map?"]]),
      ],
    },
    {
      title: "Eating out",
      lessons: [
        L("restaurante", "At the restaurant", "🍽️", [["Una mesa para dos", "A table for two"], ["¿Me trae el menú?", "Can you bring me the menu?"], ["¿Qué me recomienda?", "What do you recommend?"], ["Para mí, el pollo", "For me, the chicken"], ["De postre, un flan", "For dessert, a flan"], ["Estamos listos para pedir", "We're ready to order"]]),
        L("alergias", "Allergies & diets", "🥜", [["Soy vegetariano", "I'm vegetarian"], ["Soy alérgico a las nueces", "I'm allergic to nuts"], ["Sin carne, por favor", "No meat, please"], ["¿Esto lleva leche?", "Does this have milk?"], ["No como cerdo", "I don't eat pork"], ["¿Es picante?", "Is it spicy?"]]),
        L("sabores", "Tastes", "😋", [["Está muy rico", "It's very tasty"], ["Está demasiado salado", "It's too salty"], ["Es dulce", "It's sweet"], ["La sopa está fría", "The soup is cold"], ["Me encantan los tacos", "I love tacos"], ["Pica mucho", "It's very spicy"]]),
        L("propina", "Bill & tip", "🧾", [["¿Nos trae la cuenta?", "Can you bring us the bill?"], ["¿Está incluida la propina?", "Is the tip included?"], ["Pagamos por separado", "We're paying separately"], ["Yo invito", "It's on me"], ["Hay un error en la cuenta", "There's a mistake in the bill"], ["Todo estuvo excelente", "Everything was excellent"]]),
      ],
    },
    {
      title: "Body & health",
      lessons: [
        L("cuerpo", "The body", "🦵", [["la cabeza", "the head"], ["la mano", "the hand"], ["el estómago", "the stomach"], ["la espalda", "the back"], ["los ojos", "the eyes"], ["Me lavo las manos", "I wash my hands"]]),
        L("enfermo", "Feeling sick", "🤒", [["Me duele la cabeza", "My head hurts"], ["Estoy enfermo", "I'm sick"], ["Tengo fiebre", "I have a fever"], ["Tengo tos", "I have a cough"], ["Me duele el estómago", "My stomach hurts"], ["No me siento bien", "I don't feel well"]]),
        L("farmacia", "At the pharmacy", "💊", [["Necesito algo para el dolor", "I need something for the pain"], ["¿Tiene pastillas para la gripe?", "Do you have flu pills?"], ["¿Cada cuántas horas?", "Every how many hours?"], ["Dos veces al día", "Twice a day"], ["¿Necesito receta?", "Do I need a prescription?"], ["Busco una crema solar", "I'm looking for sunscreen"]]),
        L("doctor", "At the doctor", "🩺", [["Necesito ver a un médico", "I need to see a doctor"], ["Me duele aquí", "It hurts here"], ["Desde ayer", "Since yesterday"], ["Tome mucha agua", "Drink lots of water"], ["Tiene que descansar", "You have to rest"], ["¿Es grave?", "Is it serious?"]]),
      ],
    },
    {
      title: "Making plans",
      lessons: [
        L("planes", "Going to…", "🗓️", [["Voy a estudiar esta noche", "I'm going to study tonight"], ["Vamos a comer juntos", "We're going to eat together"], ["¿Qué vas a hacer mañana?", "What are you going to do tomorrow?"], ["Voy a visitar a mi familia", "I'm going to visit my family"], ["Va a llover", "It's going to rain"], ["No voy a salir", "I'm not going to go out"]]),
        L("invitar", "Invitations", "🎉", [["¿Quieres ir al cine?", "Do you want to go to the movies?"], ["¿Vamos a tomar algo?", "Shall we go for a drink?"], ["Claro que sí", "Of course"], ["Lo siento, no puedo", "Sorry, I can't"], ["¿A qué hora quedamos?", "What time shall we meet?"], ["Nos vemos a las ocho", "See you at eight"]]),
        L("meses", "Months & dates", "📆", [["enero", "January"], ["agosto", "August"], ["diciembre", "December"], ["¿Qué fecha es hoy?", "What's the date today?"], ["Es el primero de marzo", "It's the first of March"], ["Mi viaje es en julio", "My trip is in July"]]),
        L("cuando", "When?", "⏳", [["Ahora mismo", "Right now"], ["Más tarde", "Later"], ["La próxima semana", "Next week"], ["Todos los días", "Every day"], ["A veces", "Sometimes"], ["Nunca llego tarde", "I never arrive late"]]),
      ],
    },
  ],
};
