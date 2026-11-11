import { L, type SectionData } from "./build.ts";

export const S5: SectionData = {
  title: "Conversador",
  cefr: "B1",
  blurb: "Talk about the future, wishes, feelings and work like a real conversation partner.",
  units: [
    {
      title: "The future",
      lessons: [
        L("futuro", "I will", "🔮", [["Mañana te llamaré", "I'll call you tomorrow"], ["Viajaremos en diciembre", "We'll travel in December"], ["Lo haré más tarde", "I'll do it later"], ["Tendrás que esperar", "You'll have to wait"], ["Vendrán a las ocho", "They'll come at eight"], ["Algún día viviré en México", "Someday I'll live in Mexico"]]),
        L("predicciones", "Predictions", "🌠", [["Creo que ganará el partido", "I think he/she will win the match"], ["Seguro que te gustará", "I'm sure you'll like it"], ["Habrá mucha gente", "There will be a lot of people"], ["No pasará nada", "Nothing will happen"], ["Todo saldrá bien", "Everything will turn out fine"], ["Será difícil, pero posible", "It will be hard, but possible"]]),
        L("promesas", "Promises", "🤞", [["Te lo prometo", "I promise you"], ["No volverá a pasar", "It won't happen again"], ["Estaré allí a tiempo", "I'll be there on time"], ["Te ayudaré con la mudanza", "I'll help you with the move"], ["No se lo diré a nadie", "I won't tell anyone"], ["Te escribiré cuando llegue", "I'll write to you when I arrive"]]),
        L("metas", "Goals", "🎯", [["Quiero mejorar mi español", "I want to improve my Spanish"], ["Pienso cambiar de trabajo", "I'm planning to change jobs"], ["Mi meta es correr un maratón", "My goal is to run a marathon"], ["Estoy ahorrando para un viaje", "I'm saving for a trip"], ["Espero terminar este año", "I hope to finish this year"], ["Voy a dejar de fumar", "I'm going to quit smoking"]]),
      ],
    },
    {
      title: "Would & could",
      lessons: [
        L("condicional", "I would", "🌈", [["Me gustaría viajar más", "I would like to travel more"], ["Yo no lo haría", "I wouldn't do it"], ["Sería genial", "It would be great"], ["Compraría una casa en la playa", "I would buy a house on the beach"], ["¿Qué harías tú?", "What would you do?"], ["Viviría en otro país", "I would live in another country"]]),
        L("pedir", "Polite requests", "🎩", [["¿Podría ayudarme, por favor?", "Could you help me, please?"], ["¿Le importaría esperar un momento?", "Would you mind waiting a moment?"], ["Quisiera una mesa cerca de la ventana", "I would like a table near the window"], ["¿Sería posible cambiar la fecha?", "Would it be possible to change the date?"], ["¿Me podría decir la hora?", "Could you tell me the time?"], ["Le agradecería su ayuda", "I would appreciate your help"]]),
        L("consejos", "Advice", "🦉", [["Deberías descansar más", "You should rest more"], ["Yo que tú, hablaría con ella", "If I were you, I'd talk to her"], ["Tienes que ir al médico", "You have to go to the doctor"], ["¿Por qué no lo intentas?", "Why don't you try it?"], ["Es mejor que esperes", "It's better that you wait"], ["Te recomiendo este libro", "I recommend this book to you"]]),
        L("suposiciones", "Guessing", "🤔", [["Estará en casa", "He/She is probably at home"], ["Serán las tres", "It's probably three o'clock"], ["Tal vez llegue tarde", "Maybe he/she will arrive late"], ["A lo mejor llueve", "Maybe it will rain"], ["Debe de estar cansado", "He must be tired"], ["Quizás tengas razón", "Perhaps you're right"]]),
      ],
    },
    {
      title: "Wishes (subjunctive)",
      lessons: [
        L("quieroque", "I want you to…", "🪄", [["Quiero que vengas", "I want you to come"], ["Necesito que me ayudes", "I need you to help me"], ["Prefiero que no fumes aquí", "I'd rather you didn't smoke here"], ["Mi madre quiere que estudie", "My mother wants me to study"], ["Te pido que me escuches", "I'm asking you to listen to me"], ["No quiero que te vayas", "I don't want you to leave"]]),
        L("esperoque", "I hope that…", "🌟", [["Espero que estés bien", "I hope you're well"], ["Ojalá que no llueva", "Hopefully it won't rain"], ["Que tengas un buen día", "Have a good day"], ["Espero que te guste", "I hope you like it"], ["Ojalá pueda ir", "I hope I can go"], ["Que te mejores pronto", "Get well soon"]]),
        L("esimportante", "It's important that…", "❗", [["Es importante que duermas bien", "It's important that you sleep well"], ["Es necesario que lleguemos temprano", "It's necessary that we arrive early"], ["Es mejor que lo hagas hoy", "It's better that you do it today"], ["Es posible que venga mañana", "It's possible he/she will come tomorrow"], ["Es raro que no conteste", "It's strange that he/she doesn't answer"], ["Es una lástima que no puedas venir", "It's a pity you can't come"]]),
        L("emociones2", "Feelings about things", "🎢", [["Me alegra que estés aquí", "I'm glad you're here"], ["Me molesta que llegues tarde", "It bothers me that you arrive late"], ["Siento que estés enfermo", "I'm sorry you're sick"], ["Me sorprende que no lo sepas", "I'm surprised you don't know"], ["Tengo miedo de que se pierda", "I'm afraid he/she will get lost"], ["Me encanta que cocines", "I love that you cook"]]),
      ],
    },
    {
      title: "Relationships",
      lessons: [
        L("amistad", "Friendship", "🧑‍🤝‍🧑", [["Nos conocemos desde hace años", "We've known each other for years"], ["Es mi mejor amigo", "He's my best friend"], ["Siempre puedo contar con ella", "I can always count on her"], ["Nos llevamos muy bien", "We get along very well"], ["Hace tiempo que no nos vemos", "We haven't seen each other in a while"], ["Te echo de menos", "I miss you"]]),
        L("conflictos", "Conflict", "⚡", [["Tuvimos una discusión", "We had an argument"], ["No me hables así", "Don't talk to me like that"], ["Estoy harto de esto", "I'm fed up with this"], ["No fue mi culpa", "It wasn't my fault"], ["Tenemos que hablar", "We need to talk"], ["Me hiciste sentir mal", "You made me feel bad"]]),
        L("disculpas", "Apologies", "🕊️", [["Perdóname, me equivoqué", "Forgive me, I was wrong"], ["No quise ofenderte", "I didn't mean to offend you"], ["Fue sin querer", "It was an accident"], ["No te preocupes, no pasa nada", "Don't worry, it's nothing"], ["Te debo una disculpa", "I owe you an apology"], ["Empecemos de nuevo", "Let's start over"]]),
        L("carino", "Affection", "🥰", [["Te quiero mucho", "I love you a lot"], ["Estoy orgulloso de ti", "I'm proud of you"], ["Me haces muy feliz", "You make me very happy"], ["Cuídate mucho", "Take good care of yourself"], ["Eres muy importante para mí", "You're very important to me"], ["Gracias por estar aquí", "Thanks for being here"]]),
      ],
    },
    {
      title: "Working life",
      lessons: [
        L("entrevista", "Job interview", "👔", [["Tengo cinco años de experiencia", "I have five years of experience"], ["Soy responsable y puntual", "I'm responsible and punctual"], ["Me gustaría trabajar con ustedes", "I'd like to work with you"], ["¿Cuál sería mi horario?", "What would my schedule be?"], ["Aprendo rápido", "I learn fast"], ["¿Cuándo podría empezar?", "When could I start?"]]),
        L("reuniones", "Meetings", "📊", [["Empecemos la reunión", "Let's start the meeting"], ["¿Alguien tiene preguntas?", "Does anyone have questions?"], ["Quisiera añadir algo", "I'd like to add something"], ["Volvamos al tema", "Let's get back to the topic"], ["Lo revisamos la próxima semana", "We'll review it next week"], ["Estamos atrasados con el proyecto", "We're behind on the project"]]),
        L("correos", "Emails", "📧", [["Le escribo para confirmar la cita", "I'm writing to confirm the appointment"], ["Adjunto el documento", "I'm attaching the document"], ["Quedo atento a su respuesta", "I look forward to your reply"], ["Gracias por su pronta respuesta", "Thank you for your quick reply"], ["Le envío la información solicitada", "I'm sending you the requested information"], ["Un saludo cordial", "Kind regards"]]),
        L("negociar", "Negotiating", "💰", [["¿Podemos llegar a un acuerdo?", "Can we reach an agreement?"], ["Es mi última oferta", "It's my final offer"], ["Necesito pensarlo", "I need to think about it"], ["¿Hay algún descuento?", "Is there any discount?"], ["Me parece justo", "That seems fair to me"], ["Trato hecho", "It's a deal"]]),
      ],
    },
    {
      title: "Telling stories",
      lessons: [
        L("conectores", "Connecting ideas", "🔗", [["Primero fuimos al centro", "First we went downtown"], ["Luego comimos algo", "Then we ate something"], ["Sin embargo, no encontré nada", "However, I didn't find anything"], ["Además, estaba lloviendo", "Besides, it was raining"], ["Al final todo salió bien", "In the end everything turned out fine"], ["Por lo tanto, decidimos quedarnos", "Therefore, we decided to stay"]]),
        L("anecdota", "An anecdote", "📖", [["Te cuento lo que me pasó", "Let me tell you what happened to me"], ["Resulta que perdí el tren", "It turns out I missed the train"], ["De repente empezó a llover", "Suddenly it started to rain"], ["No sabía qué hacer", "I didn't know what to do"], ["Menos mal que me ayudaron", "Thank goodness they helped me"], ["Fue una experiencia inolvidable", "It was an unforgettable experience"]]),
        L("reacciones", "Reactions", "😲", [["¿En serio?", "Seriously?"], ["¡No puede ser!", "It can't be!"], ["¡Qué suerte!", "How lucky!"], ["¡Qué pena!", "What a shame!"], ["¿Y luego qué pasó?", "And then what happened?"], ["¡Qué susto!", "What a scare!"]]),
        L("rumores", "He said that…", "🗞️", [["Me dijo que vendría", "He/She told me he/she would come"], ["Dicen que va a nevar", "They say it's going to snow"], ["Me contó que estaba cansada", "She told me she was tired"], ["Escuché que se mudaron", "I heard they moved"], ["Preguntó si podíamos ayudar", "He/She asked if we could help"], ["Parece que no hay clases", "It seems there are no classes"]]),
      ],
    },
  ],
};
