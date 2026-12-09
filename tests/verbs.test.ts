import { test } from "node:test";
import assert from "node:assert/strict";
import { VERBS, TENSES, checkForm, conjugate, explain, isIrregular, verbByInf, verbRound, type Person, type Tense } from "../src/lib/verbs.ts";

const forms = (inf: string, tense: Tense) => ([0, 1, 2, 3, 4] as Person[]).map((p) => conjugate(verbByInf(inf)!, tense, p));

test("regular verbs in all four tenses", () => {
  assert.deepEqual(forms("hablar", "present"), ["hablo", "hablas", "habla", "hablamos", "hablan"]);
  assert.deepEqual(forms("comer", "preterite"), ["comí", "comiste", "comió", "comimos", "comieron"]);
  assert.deepEqual(forms("vivir", "imperfect"), ["vivía", "vivías", "vivía", "vivíamos", "vivían"]);
  assert.deepEqual(forms("hablar", "imperfect"), ["hablaba", "hablabas", "hablaba", "hablábamos", "hablaban"]);
  assert.deepEqual(forms("escribir", "future"), ["escribiré", "escribirás", "escribirá", "escribiremos", "escribirán"]);
});

test("stem changers and spelling changes", () => {
  assert.deepEqual(forms("pensar", "present"), ["pienso", "piensas", "piensa", "pensamos", "piensan"]);
  assert.deepEqual(forms("encontrar", "present"), ["encuentro", "encuentras", "encuentra", "encontramos", "encuentran"]);
  assert.deepEqual(forms("jugar", "present"), ["juego", "juegas", "juega", "jugamos", "juegan"]);
  assert.deepEqual(forms("pedir", "present"), ["pido", "pides", "pide", "pedimos", "piden"]);
  assert.deepEqual(forms("dormir", "preterite"), ["dormí", "dormiste", "durmió", "dormimos", "durmieron"]);
  assert.deepEqual(forms("preferir", "preterite"), ["preferí", "preferiste", "prefirió", "preferimos", "prefirieron"]);
  assert.equal(conjugate(verbByInf("buscar")!, "preterite", 0), "busqué");
  assert.equal(conjugate(verbByInf("llegar")!, "preterite", 0), "llegué");
  assert.equal(conjugate(verbByInf("empezar")!, "preterite", 0), "empecé");
  assert.equal(conjugate(verbByInf("jugar")!, "preterite", 0), "jugué");
  assert.deepEqual(forms("leer", "preterite"), ["leí", "leíste", "leyó", "leímos", "leyeron"]);
  // -ar / -er stem changers keep their stem in the past.
  assert.equal(conjugate(verbByInf("volver")!, "preterite", 2), "volvió");
});

test("true irregulars", () => {
  assert.deepEqual(forms("ser", "present"), ["soy", "eres", "es", "somos", "son"]);
  assert.deepEqual(forms("ir", "imperfect"), ["iba", "ibas", "iba", "íbamos", "iban"]);
  assert.deepEqual(forms("tener", "present"), ["tengo", "tienes", "tiene", "tenemos", "tienen"]);
  assert.deepEqual(forms("tener", "future"), ["tendré", "tendrás", "tendrá", "tendremos", "tendrán"]);
  assert.deepEqual(forms("hacer", "preterite"), ["hice", "hiciste", "hizo", "hicimos", "hicieron"]);
  assert.deepEqual(forms("decir", "present"), ["digo", "dices", "dice", "decimos", "dicen"]);
  assert.equal(conjugate(verbByInf("salir")!, "preterite", 0), "salí");
  assert.equal(conjugate(verbByInf("estar")!, "imperfect", 3), "estábamos");
  assert.equal(conjugate(verbByInf("ser")!, "future", 0), "seré");
});

test("every verb conjugates in every tense to a non-empty form", () => {
  assert.equal(new Set(VERBS.map((v) => v.inf)).size, VERBS.length);
  for (const v of VERBS)
    for (const t of TENSES)
      for (const p of [0, 1, 2, 3, 4] as Person[]) {
        const f = conjugate(v, t.id, p);
        assert.match(f, /^[a-záéíóúñ]+$/, `${v.inf} ${t.id} ${p}: ${f}`);
        assert.ok(explain(v, t.id, p).length > 10);
      }
});

test("tips explain the rule that applies", () => {
  assert.match(explain(verbByInf("comer")!, "present", 3), /Regular -er/);
  assert.match(explain(verbByInf("pensar")!, "present", 0), /e→ie/);
  assert.match(explain(verbByInf("jugar")!, "present", 0), /u→ue/);
  assert.match(explain(verbByInf("querer")!, "present", 0), /e→ie/, "the present of querer is a stem change, not the past-stem note");
  assert.match(explain(verbByInf("tener")!, "future", 0), /tendr-/);
  assert.match(explain(verbByInf("buscar")!, "preterite", 0), /Spelling/);
  assert.match(explain(verbByInf("dormir")!, "preterite", 4), /o→u/);
  assert.equal(isIrregular(verbByInf("hablar")!, "present", 0), false);
});

test("answer check: exact, accent-only slip, pronoun allowed, ñ is not an accent", () => {
  assert.equal(checkForm("comió", "comió"), "right");
  assert.equal(checkForm("comió", "  Comió "), "right");
  assert.equal(checkForm("comió", "comio"), "accent");
  assert.equal(checkForm("comió", "él comió"), "right");
  assert.equal(checkForm("hablamos", "nosotros hablamos"), "right");
  assert.equal(checkForm("comió", "comía"), "wrong");
  assert.equal(checkForm("sueño", "sueno"), "wrong");
});

test("rounds use the chosen tenses and avoid recent verbs", () => {
  for (let i = 0; i < 200; i++) {
    const r = verbRound(["future", "imperfect"], ["hablar", "comer"]);
    assert.ok(r.tense === "future" || r.tense === "imperfect");
    assert.ok(r.verb.inf !== "hablar" && r.verb.inf !== "comer");
    assert.equal(r.answer, conjugate(r.verb, r.tense, r.person));
  }
  assert.equal(verbRound([]).tense, "present", "no tense chosen falls back to the present");
});
