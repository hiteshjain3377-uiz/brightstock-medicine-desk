// Deleted orders knowledge for the Bisionn Assistant.
// Describes how bill deletion works in MEDIco: who can delete, the counter approval flow,
// refunds and dues, the Deleted Bills history and its CSV export. Matches src/lib/order-deletion.ts,
// src/lib/order-deletion-access.ts and src/components/store/OrderDeletionUI.tsx.
import type { DeepKnowledgeEntry } from "./assistant-deep-knowledge";

const entry = (
  id: string,
  title: string,
  keywords: string[],
  question: string,
  points: string[],
  tip?: string,
): DeepKnowledgeEntry => ({
  id: `deleted-orders-${id}`,
  title,
  keywords,
  suggestedQuestion: question,
  answer: `**${title}**\n\n${points.map((p) => `• ${p}`).join("\n")}${tip ? `\n\n💡 ${tip}` : ""}`,
});

export const deletedOrdersKnowledge: DeepKnowledgeEntry[] = [
  entry(
    "how-to-delete",
    "How to Delete a Bill",
    ["delete order", "delete bill", "remove bill", "remove order", "cancel order", "cancel bill", "how to delete order", "how to delete bill", "delete a bill", "delete an order", "void bill"],
    "How do I delete a bill or order?",
    [
      "Open the bill from **Bills** (Orders) and choose delete, or use the delete action on the bill.",
      "Enter the **reason** for deleting. The reason is required and can be up to 500 characters.",
      "Confirm with **Delete bill**. The bill is marked as deleted and it no longer counts in your reports.",
      "A bill that is already deleted cannot be deleted again.",
      "Deleting is not possible while you are **offline**. Reconnect to the internet first.",
    ],
    "To return products that were sold correctly, use Customer Returns instead of deleting the whole bill.",
  ),
  entry(
    "who-can-delete",
    "Who Can Delete or Approve Deletions",
    ["who can delete order", "who can delete bill", "who approves deletion", "admin approve deletion", "staff delete bill", "counter delete bill", "deletion permission", "admin only delete", "who decides deletion"],
    "Who is allowed to delete a bill, and who approves a deletion request?",
    [
      "The **store admin** can delete a bill directly and can approve or reject deletion requests.",
      "**Counter staff** (cashiers using a counter or shared link) cannot delete a bill directly. They can only **send a request** and see the outcome of their requests.",
      "Only the store admin can decide deletion requests. Staff who try will get the message that only the store admin can decide them.",
    ],
  ),
  entry(
    "deletion-requests",
    "Deletion Requests from Counter Staff",
    ["deletion request", "deletion requests", "request to delete bill", "bill deletion request", "approve deletion", "reject deletion", "pending deletion", "deletion requests bell", "notification deletion request", "counter request delete"],
    "How do deletion requests from counter staff work?",
    [
      "A counter sends a deletion request with a reason. **The bill stays active** until the admin decides.",
      "The admin sees pending requests from the **Deletion requests** bell at the top of the screen, which shows the number of pending requests.",
      "The admin opens a request and chooses **Approve deletion** or **Reject request**. Approving deletes the bill; rejecting keeps it active.",
      "A bill can have only one pending request at a time. While a request is waiting, the same bill cannot be requested again.",
      "The counter that asked is notified when the request is approved or rejected.",
    ],
    "Check the Deletion requests bell regularly so counter requests do not wait too long.",
  ),
  entry(
    "refunds",
    "Refunds After a Deleted Bill",
    ["refund deleted bill", "refund after delete", "refund on deleted order", "money back deleted bill", "refund owed", "refund when deleting bill", "deleted bill refund"],
    "What happens to the money a customer already paid when a bill is deleted?",
    [
      "The amount already collected on the bill is shown as **Refund owed** in the deleted bill record, together with the original payment method (for example cash or UPI).",
      "**No refund is sent automatically.** The store must return the money to the customer by its own process.",
      "Only the paid amount is shown as a refund owed. Unpaid amounts are handled under dues.",
    ],
    "Pay back the refund owed as soon as you delete the bill, and keep a note of it in your cash register.",
  ),
  entry(
    "dues-reversal",
    "Dues Reversal When a Bill Is Deleted",
    ["dues deleted bill", "due reversed", "dues reversed", "khata deleted bill", "customer dues delete bill", "remove dues on delete", "reverse due on delete", "unpaid bill deletion dues"],
    "What happens to a customer's due when their bill is deleted?",
    [
      "The **unpaid part** of a bill that was put on the customer's dues (Khata) is taken off the customer's dues when the deletion is approved.",
      "Deleted bills show a **Dues removed** line when an amount was reversed, so you can check the customer's balance.",
      "Money already paid on the bill is not counted as a due. It appears as a refund owed instead.",
    ],
    "After deleting a bill for a customer with dues, open the customer's dues to confirm the balance is correct.",
  ),
  entry(
    "deleted-bills-history",
    "Deleted Bills History",
    ["deleted bills", "deleted bills history", "deletion history", "history of deleted bills", "where are deleted bills", "see deleted bills", "deleted orders history", "deletion records"],
    "Where can I see the bills that were deleted?",
    [
      "Every deletion is kept in **Deleted Bills**, under the bills section. Nothing is removed silently.",
      "Each record shows the bill number, amount, bill date, items, who deleted or requested it, the date, the reason, and who approved or rejected it.",
      "Use the **filters** All, Deleted, Pending and Rejected, and the **search** box, which searches by bill number, person or reason.",
      "Tap **View details** to see the customer, payment method, bill type, items, approval and any refund owed or dues removed.",
    ],
  ),
  entry(
    "export-deleted",
    "Exporting Deleted Bills to CSV",
    ["export deleted bills", "download deleted bills", "deleted bills csv", "deletion csv", "export deletion history", "deleted orders export", "deleted bills excel"],
    "Can I export the deleted bills list?",
    [
      "Yes. Press **Export CSV** in the Deleted Bills section. The file contains the records that match your current filter and search.",
      "Press **Download CSV** to save the prepared file.",
      "If no records match, the software tells you there is nothing to export.",
    ],
    "Export the deleted bills each month and give them to your accountant with your other records.",
  ),
  entry(
    "after-deletion-effects",
    "What Deleted Bills Do to Reports",
    ["deleted bill reports", "deleted bill sales", "deleted order sales report", "deleted bill in analytics", "deleted bill cash register", "deleted bill effect on reports"],
    "Do deleted bills still count in my sales reports?",
    [
      "A deleted bill is kept in the system with the status **deleted**, so it is **dropped from sales reports** and analytics.",
      "The original bill is saved as a snapshot, so you can always see what was deleted in Deleted Bills.",
    ],
  ),
  entry(
    "deletion-vs-return",
    "Deleting a Bill vs Customer Return",
    ["delete or return", "return or delete", "customer return vs delete", "when to delete bill", "when to return items", "wrong item sold"],
    "Should I delete the bill or process a customer return?",
    [
      "**Delete the bill** when the whole sale was entered by mistake or must be cancelled.",
      "**Use Customer Return** when the customer brings back some products from a sale that was correct. Stock and dues are then adjusted for the returned items only.",
    ],
  ),
  entry(
    "offline-and-local",
    "Deleting Bills Offline or on the Local Plan",
    ["delete bill offline", "delete order offline", "deletion no internet", "delete local plan bill", "local plan deletion", "deletion not working offline", "deletion unavailable"],
    "Can I delete a bill when the internet is down or on the Local plan?",
    [
      "**Offline:** deleting or requesting deletion needs an internet connection. Bills made offline cannot be deleted until you are back online.",
      "**Local plan:** deletion approval is not available for bills stored only on the device. No Local data is sent for this action.",
    ],
  ),
];
