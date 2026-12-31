// Who writes the plans of the trial: the shared door to the models, and a stand-in for the tests.
import type { Ask } from "./ask.ts";
import type { Place } from "./places.ts";
import { chooseProviders as choose, type Env, type Provider } from "../_shared/provider.ts";
export { CHAIN, type Message, type Provider, ProviderError, type Said, type Shape } from "../_shared/provider.ts";

// Plans without a model, always in the same way: for the tests.
export const mock: Provider = {
  name: "mock", model: "none",
  say(messages) {
    const { ask, places, walk } = JSON.parse(messages[1].content) as { ask: Ask; places: Place[]; walk?: { id: string }[][] };
    const score = (p: Place) => ask.interests.filter((i) => p.about.includes(i.toLowerCase())).length;
    const sights = places.filter((p) => p.kind === "attraction").sort((a, b) => score(b) - score(a)), food = places.filter((p) => p.kind === "restaurant");
    const count = { easy: 2, normal: 3, full: 4 }[ask.pace], [h1, h2] = [ask.startTime, ask.endTime].map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
    const days = Array.from({ length: ask.days }, (_, i) => {
      const stops: { id: string; minutes: number; note: string }[] = [];
      let left = h2 - h1 - 60;
      // A change of the stand-in takes the last stop of every day away.
      for (const p of walk ? walk[i].slice(0, -1).map((w) => places.find((x) => x.id === w.id)) : [sights.shift(), food.shift(), ...sights.splice(0, count - 1)]) {
        if (!p || left < p.minutes + 45) continue;
        left -= p.minutes + 45;
        stops.push({ id: p.id, minutes: p.minutes, note: p.about });
      }
      return { title: `Day ${i + 1}`, start: "", stops };
    });
    return Promise.resolve({ text: JSON.stringify({ days, reply: "One stop less every day.", done: true, endTime: "" }), tokensIn: 0, tokensOut: 0, cost: 0, model: "none" });
  },
};

export const chooseProviders = (env: Env, chain: unknown = null): Provider[] => choose(env, chain, undefined, mock);
