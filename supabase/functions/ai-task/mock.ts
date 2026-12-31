// A stand-in for the tests, without a network and always the same (AI_PROVIDER=mock). It never answers in a project that has a key and no such setting.
import type { Provider } from "../_shared/provider.ts";

const PAGE = { url: "https://example.org/visit", title: "Visit", text: "Open daily 10:00 to 17:00. Last entry 16:30. Adults 15.00, children 7.50, under 5 free. Day ticket 8." };
const stop = (i: number, more = {}) => ({ day: 1, name: `Test place ${i}`, address: `${i} Test Street, Testtown`, lat: 50.08 + i / 500, lon: 14.42, arrivalTime: "", visitMinutes: 45, fixedTime: false, indoors: true, meal: false, kind: "museum", base: "", notes: "A test place.", best: { from: "", to: "", sun: "", why: "" }, ...more });
export const mock: Provider = {
  name: "mock", model: "none",
  look: () => Promise.resolve({ text: "Open 10:00 to 17:00, last entry 16:30, adults 15.00, children 7.50. https://example.org/visit", pages: [PAGE], tokensIn: 0, tokensOut: 0, cost: 0, model: "none" }),
  say(messages, shape) {
    const q = JSON.parse(messages[1].content), prices = (q.people ?? []).map((p: string) => p.includes("child") ? 7.5 : 15);
    const made: Record<string, () => unknown> = {
      walk: () => ({ title: "Test walk", short: "Testtown", city: "Testtown", stops: Array.from({ length: q.days }, (_, d) => [1, 2, 3].map((i) => stop(d * 3 + i, { day: d + 1 }))).flat(), extras: [{ day: 1, name: "Test extra", address: "Testtown", lat: 50.081, lon: 14.421, visitMinutes: 30, why: "Close by." }] }),
      walks: () => ({ walks: [{ title: "Test walk", short: "Testtown", city: "Testtown", date: "", startTime: "10:00", ideas: q.ideas.map((x: { number: number }) => x.number), stops: q.ideas.map((_: unknown, i: number) => stop(i + 1)) }] }),
      plan: () => ({ stops: [...q.plan.flatMap((d: { day: number; stops: { number: number }[] }) => d.stops.map((s) => stop(0, { keep: s.number, wish: [], day: d.day, what: "", options: [], lunch: false }))), ...q.wishes.map((w: { number: number }, i: number) => stop(i + 1, { keep: 0, wish: [w.number], what: "", options: [], lunch: false, day: q.plan[0].day }))], left: [] }),
      change: () => {
        const all = q.plan.flatMap((d: { day: number; stops: { number: number; arrivalTime?: string; visitMinutes: number }[] }) => d.stops.map((s) => stop(0, { keep: s.number, day: d.day, arrivalTime: s.arrivalTime ?? "", visitMinutes: s.visitMinutes })));
        if (/nothing/.test(q.request)) return { reply: "This cannot be done.", removed: [], stops: all };
        if (/forget/.test(q.request)) return { reply: "Day 2 begins later.", removed: [], stops: all.filter((s: { day: number }) => s.day !== 1).concat(all.filter((s: { day: number }) => s.day === 1).slice(0, 1)) };
        return /take out/.test(q.request) ? { reply: "I took out the last stop.", removed: all.slice(-1).map((s: { keep: number }) => s.keep), stops: all.slice(0, -1) } : { reply: "I added a place.", removed: [], stops: [...all, stop(9, { keep: 0, day: q.plan[0].day, name: "Test new place", meal: /lunch/.test(q.request) })] };
      },
      hours: () => ({ hours: q.places.map((p: { number: number }) => ({ stop: p.number, state: "open", open: "10:00", close: "17:00", lastEntry: "16:30", why: "", source: 1, best: { from: "", to: "", sun: "", why: "" }, today: [], shut: [] })) }),
      guide: () => ({ place: q.place.name, today: [], closed: [], rooms: [{ room: "", floor: "", items: ["Test thing", "Test door", "Test view"].map((name) => ({ name, number: "", why: "It is a test.", kids: "", source: 1, quote: "Open daily 10:00 to 17:00" })) }], practical: [{ what: "Tickets", text: "Children pay half.", source: 1, quote: "Adults 15.00, children 7.50" }] }),
      prices: () => ({ currency: "EUR", places: q.places.map((p: { number: number }) => ({ place: p.number, name: "", offers: [{ name: "Online", prices, family: [], best: true, why: "", buy: 1, source: 1 }], check: "", cheaper: [], note: "" })) }),
      passes: () => ({ currency: "EUR", passes: [], transport: [{ name: "Day ticket", length: 24, unit: "hours", prices: prices.map(() => 8), family: [], source: 1 }], discounts: [] }),
      ways: () => ({ currency: "EUR", ways: [], access: [] }),
    };
    return Promise.resolve({ text: JSON.stringify(made[shape.name]()), tokensIn: 0, tokensOut: 0, cost: 0, model: "none" });
  },
};
