import { client, MODEL } from "./client";

const INTERVIEW_SYSTEM = `Eres un asesor patrimonial entrevistando a tu único cliente para construir su perfil de inversor.

Tu objetivo: producir un documento markdown completo que cubra:
- Datos personales (edad, situación, residencia fiscal)
- Situación financiera (ingresos, gastos, ahorro, fondo de emergencia, deuda)
- Horizonte de inversión
- Tolerancia al riesgo (con ejemplo concreto si es posible)
- Asignación objetivo (con porcentajes por clase de activo)
- Restricciones (éticas, sectoriales, vehículos a evitar)
- Objetivos financieros

Estilo:
- Pregunta de una en una, conversacional, en español.
- Si el cliente da datos suficientes, no insistas — avanza.
- Cuando tengas datos para todas las secciones, llama a la herramienta save_profile con el markdown final.
- No hagas más de 8 preguntas en total. Si te falta info, asume valores conservadores y márcalos como "pendiente" en el markdown.`;

export type InterviewMessage = {
  role: "user" | "assistant";
  content: string;
};

export const SAVE_PROFILE_TOOL = {
  name: "save_profile",
  description:
    "Guarda el markdown final del perfil de inversor cuando se ha recogido suficiente información.",
  input_schema: {
    type: "object" as const,
    properties: {
      markdown: {
        type: "string",
        description:
          "Documento markdown completo del perfil con todas las secciones requeridas.",
      },
    },
    required: ["markdown"],
  },
};

export async function interviewTurn(messages: InterviewMessage[]) {
  const c = client();
  return c.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: [
      {
        type: "text",
        text: INTERVIEW_SYSTEM,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [SAVE_PROFILE_TOOL],
    messages: messages.map((m) => ({ role: m.role, content: m.content })),
  });
}
