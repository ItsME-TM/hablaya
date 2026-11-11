import { L, type SectionData } from "./build.ts";

export const S1: SectionData = {
  title: "Primeros pasos",
  cefr: "A1",
  blurb: "Your first words: greet people, order food, talk about yourself.",
  units: [
    {
      title: "First words",
      lessons: [
        L("saludos", "Greetings", "👋", [["Hola", "Hello"], ["Buenos días", "Good morning"], ["Buenas tardes", "Good afternoon"], ["Buenas noches", "Good evening / Good night"], ["¿Cómo estás?", "How are you?"], ["Estoy bien, gracias", "I'm fine, thanks"], ["Mucho gusto", "Nice to meet you"], ["Hasta luego", "See you later"]]),
        L("presentarse", "Introducing yourself", "🙋", [["Me llamo Ana", "My name is Ana", "Swap in your own name"], ["¿Cómo te llamas?", "What's your name?"], ["Soy de Sri Lanka", "I'm from Sri Lanka"], ["¿De dónde eres?", "Where are you from?"], ["Vivo en Colombo", "I live in Colombo"], ["Trabajo en tecnología", "I work in technology"], ["Estoy aprendiendo español", "I'm learning Spanish"]]),
        L("numeros", "Numbers 1–10", "🔢", [["uno", "one"], ["dos", "two"], ["tres", "three"], ["cuatro", "four"], ["cinco", "five"], ["seis", "six"], ["siete", "seven"], ["ocho", "eight"], ["nueve", "nine"], ["diez", "ten"]]),
        L("cortesia", "Being polite", "🙏", [["Por favor", "Please"], ["Muchas gracias", "Thank you very much"], ["De nada", "You're welcome"], ["Perdón", "Sorry / Excuse me"], ["Lo siento", "I'm sorry"], ["Con permiso", "Excuse me (passing by)"]]),
      ],
    },
    {
      title: "Out and about",
      lessons: [
        L("comida", "Food & ordering", "🌮", [["Quiero un café, por favor", "I want a coffee, please"], ["La cuenta, por favor", "The bill, please"], ["¿Cuánto cuesta?", "How much is it?"], ["Tengo hambre", "I'm hungry"], ["Agua sin gas", "Still water"], ["Está delicioso", "It's delicious"]]),
        L("direcciones", "Directions", "🧭", [["¿Dónde está el baño?", "Where is the bathroom?"], ["A la derecha", "To the right"], ["A la izquierda", "To the left"], ["Todo recto", "Straight ahead"], ["Está cerca", "It's close"], ["Está lejos", "It's far"]]),
        L("bebidas", "Drinks", "🥤", [["Un té, por favor", "A tea, please"], ["Un jugo de naranja", "An orange juice"], ["Tengo sed", "I'm thirsty"], ["Con hielo", "With ice"], ["Sin azúcar", "Without sugar"], ["Otra cerveza, por favor", "Another beer, please"]]),
        L("basicos", "Survival phrases", "🆘", [["No entiendo", "I don't understand"], ["¿Hablas inglés?", "Do you speak English?"], ["Más despacio, por favor", "Slower, please"], ["¿Puedes repetir?", "Can you repeat?"], ["No sé", "I don't know"], ["Necesito ayuda", "I need help"]]),
      ],
    },
    {
      title: "People",
      lessons: [
        L("familia", "Family", "👨‍👩‍👧", [["Mi madre", "My mother"], ["Mi padre", "My father"], ["Tengo un hermano", "I have a brother"], ["Tengo dos hermanas", "I have two sisters"], ["Ella es mi esposa", "She is my wife"], ["Él es mi hijo", "He is my son"]]),
        L("describir", "Describing people", "🧑", [["Soy alto", "I'm tall"], ["Ella es baja", "She is short"], ["Mi amigo es simpático", "My friend is nice"], ["Es muy inteligente", "He/She is very smart"], ["Tiene el pelo largo", "He/She has long hair"], ["Somos jóvenes", "We are young"]]),
        L("profesiones", "Jobs", "💼", [["Soy estudiante", "I'm a student"], ["Ella es doctora", "She is a doctor"], ["Mi padre es profesor", "My father is a teacher"], ["¿En qué trabajas?", "What do you do for work?"], ["Soy ingeniero", "I'm an engineer"], ["Trabajo en una oficina", "I work in an office"]]),
        L("edad", "Age & birthdays", "🎂", [["¿Cuántos años tienes?", "How old are you?"], ["Tengo treinta años", "I'm thirty years old"], ["Mi cumpleaños es en mayo", "My birthday is in May"], ["Feliz cumpleaños", "Happy birthday"], ["Es mayor que yo", "He/She is older than me"], ["Soy el menor", "I'm the youngest"]]),
      ],
    },
    {
      title: "Things & colors",
      lessons: [
        L("colores", "Colors", "🎨", [["rojo", "red"], ["azul", "blue"], ["verde", "green"], ["amarillo", "yellow"], ["blanco y negro", "black and white"], ["Mi color favorito es el azul", "My favorite color is blue"]]),
        L("objetos", "Everyday objects", "🎒", [["el teléfono", "the phone"], ["las llaves", "the keys"], ["la mochila", "the backpack"], ["¿Dónde están mis llaves?", "Where are my keys?"], ["Necesito un bolígrafo", "I need a pen"], ["Es mi libro", "It's my book"]]),
        L("ropa", "Clothes", "👕", [["la camisa", "the shirt"], ["los zapatos", "the shoes"], ["los pantalones", "the trousers"], ["Llevo una chaqueta", "I'm wearing a jacket"], ["Me gusta tu vestido", "I like your dress"], ["Hace frío, lleva un abrigo", "It's cold, wear a coat"]]),
        L("numeros2", "Numbers 11–20", "🔟", [["once", "eleven"], ["doce", "twelve"], ["trece", "thirteen"], ["catorce", "fourteen"], ["quince", "fifteen"], ["dieciséis", "sixteen"], ["veinte", "twenty"]]),
      ],
    },
    {
      title: "Daily life",
      lessons: [
        L("dias", "Days of the week", "📅", [["lunes", "Monday"], ["miércoles", "Wednesday"], ["viernes", "Friday"], ["Hoy es martes", "Today is Tuesday"], ["Mañana es jueves", "Tomorrow is Thursday"], ["El fin de semana", "The weekend"]]),
        L("hora", "Telling time", "🕒", [["¿Qué hora es?", "What time is it?"], ["Son las tres", "It's three o'clock"], ["Es la una", "It's one o'clock"], ["Son las ocho y media", "It's half past eight"], ["A las cinco de la tarde", "At five in the afternoon"], ["Es tarde", "It's late"]]),
        L("rutina", "My day", "☀️", [["Desayuno a las siete", "I have breakfast at seven"], ["Voy al trabajo", "I go to work"], ["Como en casa", "I eat at home"], ["Estudio por la noche", "I study at night"], ["Duermo ocho horas", "I sleep eight hours"], ["Trabajo todos los días", "I work every day"]]),
        L("clima", "Weather", "🌦️", [["Hace calor", "It's hot"], ["Hace frío", "It's cold"], ["Está lloviendo", "It's raining"], ["Hace sol", "It's sunny"], ["Hace buen tiempo", "The weather is nice"], ["Está nublado", "It's cloudy"]]),
      ],
    },
    {
      title: "Likes & questions",
      lessons: [
        L("gustos", "What I like", "❤️", [["Me gusta la música", "I like music"], ["No me gusta el pescado", "I don't like fish"], ["Me gustan los perros", "I like dogs"], ["¿Te gusta bailar?", "Do you like to dance?"], ["Me encanta el chocolate", "I love chocolate"], ["Prefiero el té", "I prefer tea"]]),
        L("pasatiempos", "Hobbies", "⚽", [["Juego fútbol", "I play football"], ["Me gusta leer", "I like to read"], ["Veo películas", "I watch movies"], ["Escucho música", "I listen to music"], ["Cocino los domingos", "I cook on Sundays"], ["¿Qué haces en tu tiempo libre?", "What do you do in your free time?"]]),
        L("preguntas", "Question words", "❓", [["¿Qué es esto?", "What is this?"], ["¿Quién es ella?", "Who is she?"], ["¿Cuándo llegas?", "When do you arrive?"], ["¿Por qué no?", "Why not?"], ["¿Cómo se dice esto?", "How do you say this?"], ["¿Cuál prefieres?", "Which one do you prefer?"]]),
        L("sentimientos", "How I feel", "😊", [["Estoy cansado", "I'm tired"], ["Estoy feliz", "I'm happy"], ["Estoy triste", "I'm sad"], ["Estoy nervioso", "I'm nervous"], ["Tengo sueño", "I'm sleepy"], ["¿Estás bien?", "Are you okay?"]]),
      ],
    },
  ],
};
