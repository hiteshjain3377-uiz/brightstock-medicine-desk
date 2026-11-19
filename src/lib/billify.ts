// Shows the word "order" as "bill" in user-facing text (assistant answers, help guides).
// Keeps phrases where "order" means sequence/sorting, not a customer order.
const PROTECTED = /\b(in order to|in order|display order|sort order|item order|order of|alphabetical order|reorder|order tickets?)\b/gi;

export function billify(text: string): string {
  if (!text) return text;
  const saved: string[] = [];
  let t = text.replace(PROTECTED, (m) => {
    saved.push(m);
    return `\u0000${saved.length - 1}\u0000`;
  });
  t = t
    .replace(/\b(an|An) order/g, (_m, a) => `${a === "An" ? "A" : "a"} bill`)
    .replace(/\bORDERS\b/g, "BILLS")
    .replace(/\bORDER\b/g, "BILL")
    .replace(/\bOrders\b/g, "Bills")
    .replace(/\borders\b/g, "bills")
    .replace(/\bOrder\b/g, "Bill")
    .replace(/\border\b/g, "bill");
  return t.replace(/\u0000(\d+)\u0000/g, (_m, i) => saved[Number(i)]);
}
